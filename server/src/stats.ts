import type { PrismaClient } from '@prisma/client';
import {
  HANGAME_GAME_TYPE,
  HANGAME_MODES,
  KO_SPEECH_LEVELS,
  KOKOA_SCENARIOS,
  KOREAN_COURSE_ID,
  type DataBucket,
  type HangameMode,
  type HangameStatsSummaryDTO,
  type KokoaScenario,
  type KokoaStatsSummaryDTO,
  type KoreanActivityPointDTO,
  type KoreanMasteryStatsDTO,
  type KoreanMilestoneDTO,
  type KoreanSpeechLevel,
  type KoreanStatsOverviewDTO,
  type KoreanStatsSkillBreakdownDTO,
  type StatsRange,
} from '@triolingo/shared';
import {
  buildUserStats,
  computeKnownStatus,
  formatDateKey,
  parseKokoaConfig,
  safeJsonParse,
} from './services.js';

interface HangameMeta {
  mode?: HangameMode;
  accuracyPercent?: number;
  durationSeconds?: number;
}

function parseSpeechLevel(val: string | null | undefined, fallback: KoreanSpeechLevel): KoreanSpeechLevel {
  return (KO_SPEECH_LEVELS as readonly string[]).includes(val ?? '')
    ? (val as KoreanSpeechLevel)
    : fallback;
}

function parseScenario(val: string | null | undefined): KokoaScenario | null {
  return (KOKOA_SCENARIOS as readonly string[]).includes(val ?? '')
    ? (val as KokoaScenario)
    : null;
}

function parseHangameMode(val: string | null | undefined): HangameMode {
  return (HANGAME_MODES as readonly string[]).includes(val ?? '')
    ? (val as HangameMode)
    : 'jamo_rush';
}

export async function buildKoreanStatsOverview(
  prisma: PrismaClient,
  userId: string,
  bucket: DataBucket,
  range: StatsRange
): Promise<KoreanStatsOverviewDTO> {
  const [
    user,
    stats,
    koCourse,
    lessonProgress,
    srsRows,
    activities,
    kokoaSessions,
    hangameScores,
    arenaAttempts,
    hangulMasteryRows,
    sandboxLogs,
  ] = await Promise.all([
    prisma.userProfile.findUniqueOrThrow({ where: { id: userId } }),
    buildUserStats(prisma, userId, bucket),
    prisma.course.findUnique({
      where: { id: KOREAN_COURSE_ID },
      include: {
        units: {
          orderBy: { order: 'asc' },
          include: {
            lessons: { select: { id: true, xpReward: true, estimatedMinutes: true } },
          },
        },
        vocabulary: { select: { id: true, lessonId: true, term: true, translation: true } },
      },
    }),
    prisma.userLessonProgress.findMany({
      where: {
        userId,
        lesson: { unit: { courseId: KOREAN_COURSE_ID } },
      },
      include: { lesson: { select: { xpReward: true, estimatedMinutes: true } } },
    }),
    prisma.srsState.findMany({
      where: {
        userId,
        vocabulary: { courseId: KOREAN_COURSE_ID },
      },
    }),
    prisma.dailyActivity.findMany({
      where: { userId },
      orderBy: { dateKey: 'asc' },
    }),
    prisma.callSession.findMany({
      where: {
        userId,
        courseId: KOREAN_COURSE_ID,
        studio: 'kokoa',
      },
      include: { turns: true },
      orderBy: { startedAt: 'desc' },
    }),
    prisma.gameScore.findMany({
      where: {
        userId,
        courseId: KOREAN_COURSE_ID,
        gameType: HANGAME_GAME_TYPE,
      },
      orderBy: { playedAt: 'desc' },
    }),
    prisma.challengeAttempt.findMany({
      where: {
        userId,
        courseId: KOREAN_COURSE_ID,
      },
    }),
    prisma.hangulMastery.findMany({
      where: { userId },
    }),
    prisma.hangameSandboxLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 60,
    }),
  ]);

  const kokoaConfig = parseKokoaConfig(user.kokoaConfigJson);

  // Course mastery
  const completedLessonIds = new Set(
    lessonProgress.filter((p) => p.completed).map((p) => p.lessonId)
  );
  const srsByVocab = new Map(srsRows.map((s) => [s.vocabularyId, s]));

  const totalUnits = koCourse?.units.length ?? 0;
  let completedUnits = 0;
  let totalLessons = 0;
  let completedLessons = 0;

  for (const unit of koCourse?.units ?? []) {
    const unitTotal = unit.lessons.length;
    totalLessons += unitTotal;
    const unitDone = unit.lessons.filter((l) => completedLessonIds.has(l.id)).length;
    completedLessons += unitDone;
    if (unitTotal > 0 && unitDone === unitTotal) {
      completedUnits += 1;
    }
  }

  let knownWords = 0;
  let learningWords = 0;
  let unseenWords = 0;
  for (const v of koCourse?.vocabulary ?? []) {
    const status = computeKnownStatus(
      srsByVocab.get(v.id),
      Boolean(v.lessonId && completedLessonIds.has(v.lessonId))
    );
    if (status === 'known') knownWords += 1;
    else if (status === 'learning') learningWords += 1;
    else unseenWords += 1;
  }
  const totalWords = koCourse?.vocabulary.length ?? 0;

  // Speech level distribution across Kokoa sessions
  const speechLevelDistribution: Record<KoreanSpeechLevel, number> = {
    banmal: 0,
    haeyoche: 0,
    hasipsioche: 0,
  };
  for (const s of kokoaSessions) {
    const lvl = parseSpeechLevel(s.speechLevel, kokoaConfig.defaultSpeechLevel);
    speechLevelDistribution[lvl] += 1;
  }

  // Kokoa summary
  let kokoaTotalTurns = 0;
  let kokoaTotalDurationSec = 0;
  let kokoaTotalXp = 0;
  let kokoaInterruptedCount = 0;
  let kokoaHangulSum = 0;
  let kokoaHangulCount = 0;
  const scenarioCounts = new Map<KokoaScenario, number>();
  const kokoaTurnsByDate = new Map<string, number>();

  for (const s of kokoaSessions) {
    kokoaTotalDurationSec += s.durationSeconds;
    kokoaTotalXp += s.xpEarned;
    const sc = parseScenario(s.scenario);
    if (sc) scenarioCounts.set(sc, (scenarioCounts.get(sc) ?? 0) + 1);

    for (const t of s.turns) {
      if (t.interrupted) kokoaInterruptedCount += 1;
      if (t.role === 'user') {
        kokoaTotalTurns += 1;
        if (typeof t.hangulRatio === 'number' && Number.isFinite(t.hangulRatio)) {
          kokoaHangulSum += t.hangulRatio;
          kokoaHangulCount += 1;
        }
        const dayKey = formatDateKey(t.createdAt);
        kokoaTurnsByDate.set(dayKey, (kokoaTurnsByDate.get(dayKey) ?? 0) + 1);
      }
    }
  }

  let favoriteScenario: KokoaScenario | null = null;
  let bestScenarioCount = 0;
  for (const [sc, count] of scenarioCounts.entries()) {
    if (count > bestScenarioCount) {
      bestScenarioCount = count;
      favoriteScenario = sc;
    }
  }

  let preferredSpeechLevel: KoreanSpeechLevel = kokoaConfig.defaultSpeechLevel;
  let bestLevelCount = 0;
  for (const lvl of KO_SPEECH_LEVELS) {
    if (speechLevelDistribution[lvl] > bestLevelCount) {
      bestLevelCount = speechLevelDistribution[lvl];
      preferredSpeechLevel = lvl;
    }
  }

  const kokoaSummary: KokoaStatsSummaryDTO = {
    totalSessions: kokoaSessions.length,
    totalTurns: kokoaTotalTurns,
    totalMinutes: Math.round(kokoaTotalDurationSec / 60),
    avgHangulRatio:
      kokoaHangulCount > 0 ? Number((kokoaHangulSum / kokoaHangulCount).toFixed(2)) : 0,
    interruptedCount: kokoaInterruptedCount,
    favoriteScenario,
    preferredSpeechLevel,
  };

  // Hangame summary
  const modeHighScores: Record<HangameMode, number> = {
    jamo_rush: 0,
    hangul_blaster: 0,
    particle_quiz: 0,
  };
  let hangameHighScore = 0;
  let hangameBestCombo = 0;
  let hangameTotalItemsCleared = 0;
  let hangameAccuracySum = 0;
  let hangameAccuracyCount = 0;
  let hangameTotalXp = 0;
  let hangameTotalDurationSec = 0;
  const hangameRoundsByDate = new Map<string, number>();

  for (const gs of hangameScores) {
    const meta = safeJsonParse<HangameMeta>(gs.metadataJson, {});
    const mode = parseHangameMode(meta.mode);
    modeHighScores[mode] = Math.max(modeHighScores[mode], gs.score);
    hangameHighScore = Math.max(hangameHighScore, gs.score);
    hangameBestCombo = Math.max(hangameBestCombo, gs.maxCombo);
    hangameTotalItemsCleared += gs.wordsCleared;
    hangameTotalXp += gs.xpEarned;
    hangameTotalDurationSec +=
      typeof meta.durationSeconds === 'number' && meta.durationSeconds > 0
        ? meta.durationSeconds
        : 60;
    if (typeof meta.accuracyPercent === 'number' && Number.isFinite(meta.accuracyPercent)) {
      hangameAccuracySum += meta.accuracyPercent;
      hangameAccuracyCount += 1;
    }
    const dayKey = formatDateKey(gs.playedAt);
    hangameRoundsByDate.set(dayKey, (hangameRoundsByDate.get(dayKey) ?? 0) + 1);
  }

  const hangameSummary: HangameStatsSummaryDTO = {
    totalRounds: hangameScores.length,
    highScore: hangameHighScore,
    bestCombo: hangameBestCombo,
    totalItemsCleared: hangameTotalItemsCleared,
    avgAccuracyPercent:
      hangameAccuracyCount > 0
        ? Math.round(hangameAccuracySum / hangameAccuracyCount)
        : 0,
    modeHighScores,
  };

  // Hangul accuracy combining lessons, SRS, and Hangame
  const lessonCorrect = lessonProgress.reduce((a, p) => a + p.totalCorrect, 0);
  const lessonAnswered = lessonProgress.reduce((a, p) => a + p.totalAnswered, 0);
  const srsCorrect = srsRows.reduce((a, s) => a + s.correctReviews, 0);
  const srsTotal = srsRows.reduce((a, s) => a + s.totalReviews, 0);

  let hangulAccuracy = 0;
  if (lessonAnswered + srsTotal > 0) {
    const baseAcc = ((lessonCorrect + srsCorrect) / (lessonAnswered + srsTotal)) * 100;
    hangulAccuracy =
      hangameAccuracyCount > 0
        ? Math.round((baseAcc + hangameSummary.avgAccuracyPercent) / 2)
        : Math.round(baseAcc);
  } else if (hangameAccuracyCount > 0) {
    hangulAccuracy = hangameSummary.avgAccuracyPercent;
  }

  const courseStats: KoreanMasteryStatsDTO = {
    courseId: KOREAN_COURSE_ID,
    totalUnits,
    completedUnits,
    totalLessons,
    completedLessons,
    completionPercent:
      totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0,
    knownWords,
    learningWords,
    unseenWords,
    totalWords,
    hangulAccuracy: Math.max(0, Math.min(100, hangulAccuracy)),
    speechLevelDistribution,
  };

  // Skill breakdown
  const lessonAttempts = lessonProgress.reduce((a, p) => a + p.attempts, 0);
  const lessonXp = lessonProgress.reduce(
    (a, p) => a + p.attempts * Math.round(p.lesson.xpReward * 0.8),
    0
  );
  const lessonMinutes = lessonProgress.reduce(
    (a, p) => a + p.attempts * p.lesson.estimatedMinutes,
    0
  );

  const srsXp = srsRows.reduce((a, s) => a + s.correctReviews * 5 + (s.totalReviews - s.correctReviews) * 2, 0);
  const srsMinutes = srsTotal > 0 ? Math.max(1, Math.round(srsTotal * 0.5)) : 0;

  const arenaXp = arenaAttempts.reduce((a, c) => a + c.xpEarned, 0);
  const arenaMinutes = arenaAttempts.length * 3;

  const skills: KoreanStatsSkillBreakdownDTO = {
    lessons: { xp: lessonXp, minutes: lessonMinutes, sessions: lessonAttempts },
    srs: { xp: srsXp, minutes: srsMinutes, sessions: srsTotal },
    kokoa: {
      xp: kokoaTotalXp,
      minutes: kokoaSummary.totalMinutes,
      sessions: kokoaSummary.totalSessions,
    },
    hangame: {
      xp: hangameTotalXp,
      minutes: hangameScores.length > 0 ? Math.max(1, Math.round(hangameTotalDurationSec / 60)) : 0,
      sessions: hangameScores.length,
    },
    arena: { xp: arenaXp, minutes: arenaMinutes, sessions: arenaAttempts.length },
  };

  // Activity timeline (explicit UTC formatting to match ISO dateKey boundaries)
  const activityByDate = new Map(activities.map((a) => [a.dateKey, a]));
  const now = new Date();
  const shortDateFmt = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  const weekdayFmt = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    timeZone: 'UTC',
  });

  const activity: KoreanActivityPointDTO[] = [];
  if (range === '7d' || range === '30d') {
    const days = range === '7d' ? 7 : 30;
    for (let offset = days - 1; offset >= 0; offset--) {
      const d = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000);
      const key = formatDateKey(d);
      const row = activityByDate.get(key);
      activity.push({
        date: key,
        label: range === '7d' ? weekdayFmt.format(d) : shortDateFmt.format(d),
        xp: row?.xpEarned ?? 0,
        minutes: row?.minutesStudied ?? 0,
        lessonsCount: row?.lessonsCount ?? 0,
        reviewsCount: row?.reviewsCount ?? 0,
        kokoaTurns: kokoaTurnsByDate.get(key) ?? 0,
        hangameRounds: hangameRoundsByDate.get(key) ?? 0,
      });
    }
  } else {
    const allDates = Array.from(
      new Set([
        ...activityByDate.keys(),
        ...kokoaTurnsByDate.keys(),
        ...hangameRoundsByDate.keys(),
      ])
    )
      .sort()
      .slice(-90);
    for (const key of allDates) {
      const row = activityByDate.get(key);
      const parsedDate = new Date(`${key}T00:00:00.000Z`);
      activity.push({
        date: key,
        label: shortDateFmt.format(parsedDate),
        xp: row?.xpEarned ?? 0,
        minutes: row?.minutesStudied ?? 0,
        lessonsCount: row?.lessonsCount ?? 0,
        reviewsCount: row?.reviewsCount ?? 0,
        kokoaTurns: kokoaTurnsByDate.get(key) ?? 0,
        hangameRounds: hangameRoundsByDate.get(key) ?? 0,
      });
    }
  }

  // Milestones
  const pct = (value: number, target: number) =>
    Math.min(100, Math.round((Math.max(0, value) / target) * 100));

  const milestones: KoreanMilestoneDTO[] = [
    {
      id: 'first_korean_lesson',
      title: 'First Korean Lesson',
      description: 'Complete your first Korean A1 lesson.',
      achieved: completedLessons >= 1,
      progressPercent: pct(completedLessons, 1),
    },
    {
      id: 'hangul_vocab_10',
      title: 'Hangul Word Builder',
      description: 'Reach learning or known status on 10 Korean words.',
      achieved: knownWords + learningWords >= 10,
      progressPercent: pct(knownWords + learningWords, 10),
    },
    {
      id: 'kokoa_first_chat',
      title: 'First Kokoa Conversation',
      description: 'Finish a Korean speaking session with Kokoa.',
      achieved: kokoaSummary.totalSessions >= 1,
      progressPercent: pct(kokoaSummary.totalSessions, 1),
    },
    {
      id: 'hangame_first_round',
      title: 'Hangame Challenger',
      description: 'Complete a round in Jamo Rush, Hangul Blaster, or Particle Quiz.',
      achieved: hangameSummary.totalRounds >= 1,
      progressPercent: pct(hangameSummary.totalRounds, 1),
    },
    {
      id: 'streak_7_days',
      title: '7-Day Korean Streak',
      description: 'Study Korean 7 days in a row.',
      achieved: stats.longestStreak >= 7,
      progressPercent: pct(stats.longestStreak, 7),
    },
    {
      id: 'xp_500',
      title: '500 XP Milestone',
      description: 'Earn 500 lifetime XP.',
      achieved: stats.totalXp >= 500,
      progressPercent: pct(stats.totalXp, 500),
    },
  ];

  // 12-week (84-day) GitHub-style activity heatmap
  const heatmap: Array<{ date: string; xp: number; minutes: number; reviews: number; level: 0 | 1 | 2 | 3 | 4 }> = [];
  for (let i = 83; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const key = formatDateKey(d);
    const row = activityByDate.get(key);
    const xp = row?.xpEarned ?? 0;
    const level: 0 | 1 | 2 | 3 | 4 =
      xp <= 0 ? 0 : xp < 25 ? 1 : xp < 60 ? 2 : xp < 120 ? 3 : 4;
    heatmap.push({
      date: key,
      xp,
      minutes: row?.minutesStudied ?? 0,
      reviews: row?.reviewsCount ?? 0,
      level,
    });
  }

  // Hangul mastery breakdown by group
  const consonantsMastered = hangulMasteryRows.filter(
    (r) => r.mastered && r.category.includes('consonant')
  ).length;
  const vowelsMastered = hangulMasteryRows.filter(
    (r) => r.mastered && r.category.includes('vowel')
  ).length;
  const hangulMasterySummary = {
    totalJamo: 40,
    masteredJamo: hangulMasteryRows.filter((r) => r.mastered).length,
    consonantsMastered,
    consonantsTotal: 19,
    vowelsMastered,
    vowelsTotal: 21,
    batchimTotal: 7,
    grammarRulesUnlocked: Math.min(12, completedLessons),
  };

  // SRS Retention, Card Maturity & 7-Day Forecast
  const totalSrsReviews = srsRows.reduce((s, r) => s + r.totalReviews, 0);
  const correctSrsReviews = srsRows.reduce((s, r) => s + r.correctReviews, 0);
  const averageEaseFactor =
    srsRows.length > 0
      ? Number((srsRows.reduce((s, r) => s + r.easeFactor, 0) / srsRows.length).toFixed(2))
      : 2.5;
  const matureCards = srsRows.filter((r) => r.intervalDays >= 14).length;
  const learningCards = srsRows.filter((r) => r.intervalDays < 14).length;
  const newCards = Math.max(0, totalWords - srsRows.length);
  const srsBreakdown = {
    retentionRate: totalSrsReviews > 0 ? Math.round((correctSrsReviews / totalSrsReviews) * 100) : 0,
    averageEaseFactor,
    matureCards,
    learningCards,
    newCards,
  };

  const forecast7d = Array.from({ length: 7 }, (_, i) => {
    const dayStart = new Date(now.getTime() + i * 24 * 60 * 60 * 1000);
    dayStart.setUTCHours(0, 0, 0, 0);
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
    const dueCount = srsRows.filter((r) => {
      const t = r.nextReviewAt.getTime();
      if (i === 0) return t < dayEnd.getTime();
      return t >= dayStart.getTime() && t < dayEnd.getTime();
    }).length;
    return {
      date: formatDateKey(dayStart),
      label: i === 0 ? 'Today' : shortDateFmt.format(dayStart),
      dueCount,
    };
  });

  // Sandbox accuracy & weak spots aggregation
  const sandboxCompleted = sandboxLogs.reduce((s, l) => s + l.completedCount, 0);
  const sandboxCorrect = sandboxLogs.reduce((s, l) => s + l.correctCount, 0);
  const sandboxAcc = sandboxCompleted > 0 ? Math.round((sandboxCorrect / sandboxCompleted) * 100) : 0;
  const listenLogs = sandboxLogs.filter((l) => l.mode === 'listen_write');
  const listenAcc =
    listenLogs.reduce((s, l) => s + l.completedCount, 0) > 0
      ? Math.round(
          (listenLogs.reduce((s, l) => s + l.correctCount, 0) /
            listenLogs.reduce((s, l) => s + l.completedCount, 0)) *
            100
        )
      : sandboxAcc;

  const vocabById = new Map((koCourse?.vocabulary ?? []).map((v) => [v.id, v]));
  const weakMap = new Map<string, { itemId: string; target: string; missCount: number; source: 'hangame' | 'srs'; translation?: string }>();
  for (const log of sandboxLogs) {
    const missed = safeJsonParse<Array<{ itemId?: string; target?: string }>>(log.missedJson, []);
    for (const m of missed) {
      if (!m.target) continue;
      const key = m.itemId ?? m.target;
      const rawVocabId = key.replace(/^(word|sent):/, '');
      const vocab = vocabById.get(rawVocabId);
      const prev = weakMap.get(key);
      if (prev) {
        prev.missCount += 1;
      } else {
        weakMap.set(key, {
          itemId: key,
          target: m.target,
          missCount: 1,
          source: 'hangame',
          translation: vocab?.translation,
        });
      }
    }
  }
  for (const srs of srsRows) {
    const misses = srs.totalReviews - srs.correctReviews;
    if (misses <= 0) continue;
    const vocab = vocabById.get(srs.vocabularyId);
    if (!vocab) continue;
    const key = `word:${srs.vocabularyId}`;
    const prev = weakMap.get(key);
    if (prev) {
      prev.missCount += misses;
    } else {
      weakMap.set(key, {
        itemId: key,
        target: vocab.term,
        missCount: misses,
        source: 'srs',
        translation: vocab.translation,
      });
    }
  }
  const weakSpots = Array.from(weakMap.values())
    .sort((a, b) => b.missCount - a.missCount || a.target.localeCompare(b.target))
    .slice(0, 5);

  const skillAccuracy = {
    reading: courseStats.hangulAccuracy,
    listening: listenAcc,
    writing: sandboxAcc || courseStats.hangulAccuracy,
    grammar: srsBreakdown.retentionRate || courseStats.hangulAccuracy,
    speaking: Math.round((kokoaSummary.avgHangulRatio || 0) * 100),
    hangame: hangameSummary.avgAccuracyPercent || sandboxAcc,
  };

  return {
    koreanOnly: true,
    range,
    generatedAt: now.toISOString(),
    stats,
    course: courseStats,
    skills,
    activity,
    kokoa: kokoaSummary,
    hangame: hangameSummary,
    milestones,
    heatmap,
    hangulMasterySummary,
    srsBreakdown,
    forecast7d,
    skillAccuracy,
    weakSpots,
    totalHoursStudied: Number((stats.totalMinutesStudied / 60).toFixed(1)),
  };
}
