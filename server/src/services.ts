import type { PrismaClient, UserProfile } from '@prisma/client';
import {
  calculateAccountLevel,
  DEFAULT_KOKOA_CONFIG,
  type CefrLevel,
  type ChingoConfigDTO,
  type CourseDTO,
  type DataBucket,
  type DialogueLineDTO,
  type ExerciseDTO,
  type ExerciseType,
  type GrammarNoteDTO,
  type ImportCourseInput,
  type KnownWordStatus,
  type KokoaConfigDTO,
  type LessonDetailDTO,
  type LibraryCourseDTO,
  type MatchingPair,
  type SrsStateDTO,
  type TeachingPageDTO,
  type UserProfileDTO,
  type UserStatsDTO,
  type VocabularyItemDTO,
} from '@triolingo/shared';

export const DEFAULT_CHINGO_CONFIG: ChingoConfigDTO = {
  nickname: 'Chingo',
  personality: 'chill',
  voicePreset: 'warm',
  voiceName: 'auto',
  pitch: 0.96,
  rate: 0.98,
  hoodieColor: '#FF6B4A',
  headphonesColor: '#10B981',
  hairColor: '#1E1B4B',
  skinColor: '#F6D0B1',
};

export function parseChingoConfig(raw: string | null | undefined): ChingoConfigDTO {
  const parsed = safeJsonParse<Partial<ChingoConfigDTO>>(raw, {});
  return {
    ...DEFAULT_CHINGO_CONFIG,
    ...parsed,
  };
}

export function parseKokoaConfig(raw: string | null | undefined): KokoaConfigDTO {
  const parsed = safeJsonParse<Partial<KokoaConfigDTO>>(raw, {});
  return {
    ...DEFAULT_KOKOA_CONFIG,
    ...parsed,
  };
}

export function formatDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function mapUserProfile(user: UserProfile, bucket: DataBucket): UserProfileDTO {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    displayName: user.displayName,
    bio: user.bio,
    nativeLanguage: user.nativeLanguage,
    cefrGoal: user.cefrGoal as CefrLevel,
    avatarColor: user.avatarColor,
    preferredTheme: user.preferredTheme === 'dark' ? 'dark' : 'light',
    role: user.role === 'developer' ? 'developer' : 'learner',
    bucket,
    activeCourseId: user.activeCourseId,
    dailyXpGoal: user.dailyXpGoal,
    chingoConfig: parseChingoConfig(user.chingoConfigJson),
    createdAt: user.createdAt.toISOString(),
  };
}

export function mapGrammarNote(note: {
  id: string;
  title: string;
  summary: string;
  explanation: string;
  examplesJson: string;
  cefrLevel: string;
}): GrammarNoteDTO {
  return {
    id: note.id,
    title: note.title,
    summary: note.summary,
    explanation: note.explanation,
    examples: safeJsonParse(note.examplesJson, []),
    cefrLevel: note.cefrLevel as CefrLevel,
  };
}

export function mapSrsState(srs: {
  id: string;
  vocabularyId: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  retentionStrength: number;
  nextReviewAt: Date;
  lastReviewedAt: Date | null;
  totalReviews: number;
  correctReviews: number;
}): SrsStateDTO {
  return {
    id: srs.id,
    vocabularyId: srs.vocabularyId,
    easeFactor: srs.easeFactor,
    intervalDays: srs.intervalDays,
    repetitions: srs.repetitions,
    retentionStrength: srs.retentionStrength,
    nextReviewAt: srs.nextReviewAt.toISOString(),
    lastReviewedAt: srs.lastReviewedAt ? srs.lastReviewedAt.toISOString() : null,
    totalReviews: srs.totalReviews,
    correctReviews: srs.correctReviews,
  };
}

export async function buildUserStats(
  prisma: PrismaClient,
  userId: string,
  bucket: DataBucket
): Promise<UserStatsDTO> {
  const user = await prisma.userProfile.findUniqueOrThrow({
    where: { id: userId },
  });
  const todayKey = formatDateKey(new Date());
  const effectiveDailyXp = user.lastStudyDate === todayKey ? user.dailyXp : 0;

  const [progressRows, srsRows, activities] = await Promise.all([
    prisma.userLessonProgress.findMany({ where: { userId } }),
    prisma.srsState.findMany({
      where: { userId },
      include: { vocabulary: { select: { courseId: true } } },
    }),
    prisma.dailyActivity.findMany({ where: { userId } }),
  ]);

  const lessonsCompleted = progressRows.filter((p) => p.completed).length;
  const totalCorrect = progressRows.reduce((acc, p) => acc + p.totalCorrect, 0);
  const totalAnswered = progressRows.reduce((acc, p) => acc + p.totalAnswered, 0);
  const srsCorrect = srsRows.reduce((acc, s) => acc + s.correctReviews, 0);
  const srsTotal = srsRows.reduce((acc, s) => acc + s.totalReviews, 0);

  const combinedCorrect = totalCorrect + srsCorrect;
  const combinedTotal = totalAnswered + srsTotal;
  const accuracyRate =
    combinedTotal > 0 ? Math.round((combinedCorrect / combinedTotal) * 100) : 100;

  const wordsLearned = srsRows.filter((s) => s.repetitions >= 1).length;
  const now = new Date();
  const dueSrsCount = srsRows.filter(
    (s) => s.vocabulary.courseId === user.activeCourseId && s.nextReviewAt <= now
  ).length;

  const activityMap = new Map(activities.map((a) => [a.dateKey, a]));
  const weeklyXpHistory: UserStatsDTO['weeklyXpHistory'] = [];
  const weekdayFormatter = new Intl.DateTimeFormat('en-US', { weekday: 'short' });

  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(now.getTime() - offset * 24 * 60 * 60 * 1000);
    const key = formatDateKey(d);
    const act = activityMap.get(key);
    weeklyXpHistory.push({
      date: key,
      label: weekdayFormatter.format(d),
      xp: act?.xpEarned ?? 0,
      minutes: act?.minutesStudied ?? 0,
    });
  }

  return {
    id: user.id,
    displayName: user.displayName,
    username: user.username,
    email: user.email,
    bucket,
    activeCourseId: user.activeCourseId,
    totalXp: user.totalXp,
    accountLevel: calculateAccountLevel(user.totalXp),
    dailyXp: effectiveDailyXp,
    dailyXpGoal: user.dailyXpGoal,
    streakDays: user.streakDays,
    longestStreak: user.longestStreak,
    streakFreezes: user.streakFreezes,
    totalMinutesStudied: user.totalMinutesStudied,
    wordsLearned,
    accuracyRate,
    lessonsCompleted,
    lastStudyDate: user.lastStudyDate,
    weeklyXpHistory,
    dueSrsCount,
  };
}

export function computeKnownStatus(
  srsState?: { repetitions: number; retentionStrength: number } | null,
  lessonCompleted = false
): KnownWordStatus {
  if (srsState && (srsState.repetitions >= 2 || srsState.retentionStrength >= 75)) {
    return 'known';
  }
  if (srsState || lessonCompleted) {
    return 'learning';
  }
  return 'unseen';
}

export async function buildCoursesList(
  prisma: PrismaClient,
  userId: string
): Promise<CourseDTO[]> {
  const [courses, progressRows, srsRows, unitTestRows, examRows] = await Promise.all([
    prisma.course.findMany({
      include: {
        units: {
          orderBy: { order: 'asc' },
          include: {
            lessons: {
              orderBy: { order: 'asc' },
              include: {
                _count: { select: { exercises: true } },
              },
            },
          },
        },
        vocabulary: {
          select: { id: true },
        },
      },
    }),
    prisma.userLessonProgress.findMany({ where: { userId } }),
    prisma.srsState.findMany({ where: { userId } }),
    prisma.unitTestAttempt.findMany({ where: { userId } }),
    prisma.courseExamAttempt.findMany({ where: { userId } }),
  ]);

  const progressMap = new Map(progressRows.map((p) => [p.lessonId, p]));
  const learnedVocabIds = new Set(
    srsRows.filter((s) => s.repetitions >= 1).map((s) => s.vocabularyId)
  );

  const unitTestMap = new Map<string, { passed: boolean; bestScore: number }>();
  for (const attempt of unitTestRows) {
    const prev = unitTestMap.get(attempt.unitId);
    unitTestMap.set(attempt.unitId, {
      passed: Boolean(prev?.passed || attempt.passed),
      bestScore: Math.max(prev?.bestScore ?? 0, attempt.score),
    });
  }

  const examMap = new Map<string, { passed: boolean; bestScore: number }>();
  for (const attempt of examRows) {
    const prev = examMap.get(attempt.courseId);
    examMap.set(attempt.courseId, {
      passed: Boolean(prev?.passed || attempt.passed),
      bestScore: Math.max(prev?.bestScore ?? 0, attempt.score),
    });
  }

  return courses.map((course) => {
    let totalLessons = 0;
    let completedLessons = 0;
    let prevUnitPassed = true;

    const units = course.units.map((unit, uIdx) => {
      const lessons = unit.lessons.map((lesson) => {
        totalLessons += 1;
        const prog = progressMap.get(lesson.id);
        const completed = Boolean(prog?.completed);
        if (completed) completedLessons += 1;
        return {
          id: lesson.id,
          unitId: unit.id,
          order: lesson.order,
          title: lesson.title,
          subtitle: lesson.subtitle,
          theme: lesson.theme,
          estimatedMinutes: lesson.estimatedMinutes,
          xpReward: lesson.xpReward,
          cefrLevel: lesson.cefrLevel as CefrLevel,
          completed,
          bestScore: prog?.bestScore ?? 0,
          exerciseCount: lesson._count.exercises,
        };
      });

      const unitCompleted = lessons.filter((l) => l.completed).length;
      const testStats = unitTestMap.get(unit.id);
      const unitTestPassed = Boolean(testStats?.passed);
      const unitTestBestScore = testStats?.bestScore ?? 0;

      const locked = uIdx > 0 && !prevUnitPassed;
      const lockReason = locked
        ? `Pass Unit ${course.units[uIdx - 1].order}'s Unit Test (≥70%) to unlock`
        : undefined;
      prevUnitPassed = unitTestPassed;

      const completionPercent =
        lessons.length > 0 ? Math.round((unitCompleted / lessons.length) * 100) : 0;

      const avgScore =
        lessons.length > 0
          ? lessons.reduce((acc, l) => acc + l.bestScore, 0) / lessons.length
          : 0;
      const masteryPercent =
        lessons.length > 0
          ? Math.round(
              (unitCompleted / lessons.length) * 55 +
                (avgScore / 100) * 25 +
                (unitTestPassed ? 20 : 0)
            )
          : 0;
      const masteryLevel = Math.min(5, Math.floor(masteryPercent / 20));

      return {
        id: unit.id,
        courseId: course.id,
        order: unit.order,
        title: unit.title,
        description: unit.description,
        cefrLevel: unit.cefrLevel as CefrLevel,
        theme: unit.theme,
        locked,
        lockReason,
        completedLessons: unitCompleted,
        totalLessons: lessons.length,
        completionPercent,
        masteryPercent,
        masteryLevel,
        unitTestPassed,
        unitTestBestScore,
        unitTestPassThreshold: 70,
        lessons,
      };
    });

    const wordsLearned = course.vocabulary.filter((v) =>
      learnedVocabIds.has(v.id)
    ).length;

    const passedUnitsCount = units.filter((u) => u.unitTestPassed).length;
    const examStats = examMap.get(course.id);
    const examUnlocked = units.length > 0 && passedUnitsCount === units.length;
    const examPassed = Boolean(examStats?.passed);
    const examBestScore = examStats?.bestScore ?? 0;

    const completionPercent =
      totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

    return {
      id: course.id,
      code: course.code,
      name: course.name,
      nativeName: course.nativeName,
      flagEmoji: course.flagEmoji,
      speechLocale: course.speechLocale,
      description: course.description,
      diacritics: safeJsonParse<string[]>(course.diacriticsJson, []),
      totalLessons,
      completedLessons,
      completionPercent,
      wordsLearned,
      examUnlocked,
      examPassed,
      examBestScore,
      examPassThreshold: 75,
      units,
    };
  });
}

export async function buildLessonDetail(
  prisma: PrismaClient,
  lessonId: string,
  userId: string
): Promise<LessonDetailDTO | null> {
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: {
      unit: {
        include: {
          course: true,
        },
      },
      grammarNotes: true,
      vocabulary: {
        include: {
          srsStates: {
            where: { userId },
          },
        },
      },
      exercises: {
        orderBy: { order: 'asc' },
        include: {
          grammarNote: true,
        },
      },
      progress: {
        where: { userId },
      },
    },
  });

  if (!lesson) return null;

  const prog = lesson.progress[0];
  const course = lesson.unit.course;

  const exercises: ExerciseDTO[] = lesson.exercises.map((ex) => ({
    id: ex.id,
    order: ex.order,
    type: ex.type as ExerciseType,
    prompt: ex.prompt,
    instruction: ex.instruction,
    targetText: ex.targetText ?? undefined,
    translation: ex.translation ?? undefined,
    phonetic: ex.phonetic ?? undefined,
    options: ex.optionsJson ? safeJsonParse<string[]>(ex.optionsJson, []) : undefined,
    correctAnswer: ex.correctAnswer,
    acceptedAnswers: ex.acceptedAnswersJson
      ? safeJsonParse<string[]>(ex.acceptedAnswersJson, [])
      : undefined,
    wordBank: ex.wordBankJson ? safeJsonParse<string[]>(ex.wordBankJson, []) : undefined,
    pairs: ex.pairsJson ? safeJsonParse<MatchingPair[]>(ex.pairsJson, []) : undefined,
    dialogueLines: ex.dialogueLinesJson
      ? safeJsonParse<DialogueLineDTO[]>(ex.dialogueLinesJson, [])
      : undefined,
    grammarNote: ex.grammarNote ? mapGrammarNote(ex.grammarNote) : null,
    diacriticHelpers: ex.diacriticHelpersJson
      ? safeJsonParse<string[]>(ex.diacriticHelpersJson, [])
      : undefined,
    audioText: ex.audioText ?? undefined,
    hint: ex.hint ?? undefined,
  }));

  const vocabulary: VocabularyItemDTO[] = lesson.vocabulary.map((v) => {
    const srs = v.srsStates[0];
    return {
      id: v.id,
      courseId: v.courseId,
      lessonId: v.lessonId,
      term: v.term,
      translation: v.translation,
      phonetic: v.phonetic,
      partOfSpeech: v.partOfSpeech,
      exampleSentence: v.exampleSentence,
      exampleTranslation: v.exampleTranslation,
      audioLang: v.audioLang,
      srsState: srs ? mapSrsState(srs) : null,
      knownStatus: computeKnownStatus(srs, Boolean(prog?.completed)),
    };
  });

  return {
    id: lesson.id,
    unitId: lesson.unitId,
    courseId: course.id,
    languageCode: course.code,
    languageName: course.name,
    speechLocale: course.speechLocale,
    diacritics: safeJsonParse<string[]>(course.diacriticsJson, []),
    order: lesson.order,
    title: lesson.title,
    subtitle: lesson.subtitle,
    theme: lesson.theme,
    estimatedMinutes: lesson.estimatedMinutes,
    xpReward: lesson.xpReward,
    cefrLevel: lesson.cefrLevel as CefrLevel,
    completed: Boolean(prog?.completed),
    bestScore: prog?.bestScore ?? 0,
    exerciseCount: exercises.length,
    teachingPages: safeJsonParse<TeachingPageDTO[]>(lesson.teachingJson, []),
    exercises,
    grammarNotes: lesson.grammarNotes.map(mapGrammarNote),
    vocabulary,
  };
}

export async function buildCourseLibrary(
  prisma: PrismaClient,
  userId?: string
): Promise<LibraryCourseDTO[]> {
  const [courses, srsRows, progressRows] = await Promise.all([
    prisma.course.findMany({
      orderBy: { id: 'asc' },
      include: {
        units: {
          orderBy: { order: 'asc' },
          include: {
            lessons: {
              orderBy: { order: 'asc' },
              include: {
                grammarNotes: true,
                vocabulary: { orderBy: { id: 'asc' } },
                exercises: {
                  orderBy: { order: 'asc' },
                  include: { grammarNote: true },
                },
              },
            },
          },
        },
      },
    }),
    userId ? prisma.srsState.findMany({ where: { userId } }) : Promise.resolve([]),
    userId
      ? prisma.userLessonProgress.findMany({ where: { userId } })
      : Promise.resolve([]),
  ]);

  const srsMap = new Map(srsRows.map((s) => [s.vocabularyId, s]));
  const completedLessonsSet = new Set(
    progressRows.filter((p) => p.completed).map((p) => p.lessonId)
  );

  return courses.map((course) => {
    let totalLessons = 0;
    let totalVocabulary = 0;
    let totalExercises = 0;

    const units = course.units.map((unit) => ({
      id: unit.id,
      order: unit.order,
      title: unit.title,
      description: unit.description,
      cefrLevel: unit.cefrLevel as CefrLevel,
      theme: unit.theme,
      lessons: unit.lessons.map((lesson) => {
        totalLessons += 1;
        totalVocabulary += lesson.vocabulary.length;
        totalExercises += lesson.exercises.length;

        return {
          id: lesson.id,
          order: lesson.order,
          title: lesson.title,
          subtitle: lesson.subtitle,
          theme: lesson.theme,
          cefrLevel: lesson.cefrLevel as CefrLevel,
          estimatedMinutes: lesson.estimatedMinutes,
          xpReward: lesson.xpReward,
          teachingPages: safeJsonParse<TeachingPageDTO[]>(lesson.teachingJson, []),
          grammarNotes: lesson.grammarNotes.map(mapGrammarNote),
          vocabulary: lesson.vocabulary.map((v) => {
            const srs = srsMap.get(v.id);
            return {
              id: v.id,
              courseId: v.courseId,
              lessonId: v.lessonId,
              term: v.term,
              translation: v.translation,
              phonetic: v.phonetic,
              partOfSpeech: v.partOfSpeech,
              exampleSentence: v.exampleSentence,
              exampleTranslation: v.exampleTranslation,
              audioLang: v.audioLang,
              srsState: srs ? mapSrsState(srs) : null,
              knownStatus: computeKnownStatus(
                srs,
                completedLessonsSet.has(lesson.id)
              ),
            };
          }),
          exercises: lesson.exercises.map((ex) => ({
            id: ex.id,
            order: ex.order,
            type: ex.type as ExerciseType,
            prompt: ex.prompt,
            instruction: ex.instruction,
            targetText: ex.targetText ?? undefined,
            translation: ex.translation ?? undefined,
            phonetic: ex.phonetic ?? undefined,
            options: ex.optionsJson ? safeJsonParse<string[]>(ex.optionsJson, []) : undefined,
            correctAnswer: ex.correctAnswer,
            acceptedAnswers: ex.acceptedAnswersJson
              ? safeJsonParse<string[]>(ex.acceptedAnswersJson, [])
              : undefined,
            wordBank: ex.wordBankJson ? safeJsonParse<string[]>(ex.wordBankJson, []) : undefined,
            pairs: ex.pairsJson ? safeJsonParse<MatchingPair[]>(ex.pairsJson, []) : undefined,
            dialogueLines: ex.dialogueLinesJson
              ? safeJsonParse<DialogueLineDTO[]>(ex.dialogueLinesJson, [])
              : undefined,
            grammarNote: ex.grammarNote ? mapGrammarNote(ex.grammarNote) : null,
            diacriticHelpers: ex.diacriticHelpersJson
              ? safeJsonParse<string[]>(ex.diacriticHelpersJson, [])
              : undefined,
            audioText: ex.audioText ?? undefined,
            hint: ex.hint ?? undefined,
          })),
        };
      }),
    }));

    return {
      id: course.id,
      code: course.code,
      name: course.name,
      nativeName: course.nativeName,
      flagEmoji: course.flagEmoji,
      speechLocale: course.speechLocale,
      description: course.description,
      diacritics: safeJsonParse<string[]>(course.diacriticsJson, []),
      totalUnits: units.length,
      totalLessons,
      totalVocabulary,
      totalExercises,
      units,
    };
  });
}

export async function importCourseToDb(
  prisma: PrismaClient,
  courseData: ImportCourseInput
): Promise<LibraryCourseDTO> {
  await prisma.course.upsert({
    where: { id: courseData.id },
    update: {
      code: courseData.code,
      name: courseData.name,
      nativeName: courseData.nativeName,
      flagEmoji: courseData.flagEmoji,
      speechLocale: courseData.speechLocale,
      description: courseData.description,
      diacriticsJson: JSON.stringify(courseData.diacritics),
    },
    create: {
      id: courseData.id,
      code: courseData.code,
      name: courseData.name,
      nativeName: courseData.nativeName,
      flagEmoji: courseData.flagEmoji,
      speechLocale: courseData.speechLocale,
      description: courseData.description,
      diacriticsJson: JSON.stringify(courseData.diacritics),
    },
  });

  for (const unit of courseData.units) {
    await prisma.unit.upsert({
      where: { id: unit.id },
      update: {
        courseId: courseData.id,
        order: unit.order,
        title: unit.title,
        description: unit.description,
        cefrLevel: unit.cefrLevel,
        theme: unit.theme,
      },
      create: {
        id: unit.id,
        courseId: courseData.id,
        order: unit.order,
        title: unit.title,
        description: unit.description,
        cefrLevel: unit.cefrLevel,
        theme: unit.theme,
      },
    });

    for (const lesson of unit.lessons) {
      await prisma.lesson.upsert({
        where: { id: lesson.id },
        update: {
          unitId: unit.id,
          order: lesson.order,
          title: lesson.title,
          subtitle: lesson.subtitle,
          theme: lesson.theme,
          estimatedMinutes: lesson.estimatedMinutes,
          xpReward: lesson.xpReward,
          cefrLevel: lesson.cefrLevel,
          teachingJson: JSON.stringify(lesson.teachingPages ?? []),
        },
        create: {
          id: lesson.id,
          unitId: unit.id,
          order: lesson.order,
          title: lesson.title,
          subtitle: lesson.subtitle,
          theme: lesson.theme,
          estimatedMinutes: lesson.estimatedMinutes,
          xpReward: lesson.xpReward,
          cefrLevel: lesson.cefrLevel,
          teachingJson: JSON.stringify(lesson.teachingPages ?? []),
        },
      });

      for (const note of lesson.grammarNotes) {
        await prisma.grammarNote.upsert({
          where: { id: note.id },
          update: {
            lessonId: lesson.id,
            title: note.title,
            summary: note.summary,
            explanation: note.explanation,
            examplesJson: JSON.stringify(note.examples),
            cefrLevel: note.cefrLevel,
          },
          create: {
            id: note.id,
            lessonId: lesson.id,
            title: note.title,
            summary: note.summary,
            explanation: note.explanation,
            examplesJson: JSON.stringify(note.examples),
            cefrLevel: note.cefrLevel,
          },
        });
      }

      for (const vocab of lesson.vocabulary) {
        await prisma.vocabularyItem.upsert({
          where: { id: vocab.id },
          update: {
            courseId: courseData.id,
            lessonId: lesson.id,
            term: vocab.term,
            translation: vocab.translation,
            phonetic: vocab.phonetic,
            partOfSpeech: vocab.partOfSpeech,
            exampleSentence: vocab.exampleSentence,
            exampleTranslation: vocab.exampleTranslation,
            audioLang: courseData.speechLocale,
          },
          create: {
            id: vocab.id,
            courseId: courseData.id,
            lessonId: lesson.id,
            term: vocab.term,
            translation: vocab.translation,
            phonetic: vocab.phonetic,
            partOfSpeech: vocab.partOfSpeech,
            exampleSentence: vocab.exampleSentence,
            exampleTranslation: vocab.exampleTranslation,
            audioLang: courseData.speechLocale,
          },
        });
      }

      for (const ex of lesson.exercises) {
        await prisma.exercise.upsert({
          where: { id: ex.id },
          update: {
            lessonId: lesson.id,
            order: ex.order,
            type: ex.type,
            prompt: ex.prompt,
            instruction: ex.instruction,
            targetText: ex.targetText ?? null,
            translation: ex.translation ?? null,
            phonetic: ex.phonetic ?? null,
            optionsJson: ex.options ? JSON.stringify(ex.options) : null,
            correctAnswer: ex.correctAnswer,
            acceptedAnswersJson: ex.acceptedAnswers
              ? JSON.stringify(ex.acceptedAnswers)
              : null,
            wordBankJson: ex.wordBank ? JSON.stringify(ex.wordBank) : null,
            pairsJson: ex.pairs ? JSON.stringify(ex.pairs) : null,
            dialogueLinesJson: ex.dialogueLines
              ? JSON.stringify(ex.dialogueLines)
              : null,
            grammarNoteId: ex.grammarNoteId ?? null,
            diacriticHelpersJson: ex.diacriticHelpers
              ? JSON.stringify(ex.diacriticHelpers)
              : null,
            audioText: ex.audioText ?? null,
            hint: ex.hint ?? null,
          },
          create: {
            id: ex.id,
            lessonId: lesson.id,
            order: ex.order,
            type: ex.type,
            prompt: ex.prompt,
            instruction: ex.instruction,
            targetText: ex.targetText ?? null,
            translation: ex.translation ?? null,
            phonetic: ex.phonetic ?? null,
            optionsJson: ex.options ? JSON.stringify(ex.options) : null,
            correctAnswer: ex.correctAnswer,
            acceptedAnswersJson: ex.acceptedAnswers
              ? JSON.stringify(ex.acceptedAnswers)
              : null,
            wordBankJson: ex.wordBank ? JSON.stringify(ex.wordBank) : null,
            pairsJson: ex.pairs ? JSON.stringify(ex.pairs) : null,
            dialogueLinesJson: ex.dialogueLines
              ? JSON.stringify(ex.dialogueLines)
              : null,
            grammarNoteId: ex.grammarNoteId ?? null,
            diacriticHelpersJson: ex.diacriticHelpers
              ? JSON.stringify(ex.diacriticHelpers)
              : null,
            audioText: ex.audioText ?? null,
            hint: ex.hint ?? null,
          },
        });
      }
    }
  }

  const all = await buildCourseLibrary(prisma);
  return all.find((c) => c.id === courseData.id)!;
}
