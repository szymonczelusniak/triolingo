export interface AccountLevelInfo {
  level: number;
  title: string;
  totalXp: number;
  currentLevelXp: number;
  nextLevelXp: number;
  xpIntoLevel: number;
  xpToNextLevel: number;
  progressPercent: number;
}

const LEVEL_TITLES = [
  'Novice Explorer',
  'Curious Traveler',
  'Phrase Builder',
  'Dialogue Starter',
  'Steady Speaker',
  'Conversationist',
  'Culture Navigator',
  'Polyglot Apprentice',
  'Fluency Weaver',
  'Master Linguist',
];

export function xpThresholdForLevel(level: number): number {
  if (level <= 1) return 0;
  return Math.round((25 * (level - 1) * (level + 2)) / 2);
}

/**
 * Purely informational account leveling curve based on lifetime totalXp.
 * Has zero gating or gameplay restrictions.
 */
export function calculateAccountLevel(totalXp: number): AccountLevelInfo {
  const safeXp = Math.max(0, Math.floor(totalXp));
  let level = 1;
  while (safeXp >= xpThresholdForLevel(level + 1)) {
    level += 1;
  }

  const currentLevelXp = xpThresholdForLevel(level);
  const nextLevelXp = xpThresholdForLevel(level + 1);
  const span = Math.max(1, nextLevelXp - currentLevelXp);
  const xpIntoLevel = safeXp - currentLevelXp;
  const xpToNextLevel = Math.max(0, nextLevelXp - safeXp);
  const progressPercent = Math.min(100, Math.round((xpIntoLevel / span) * 100));

  const title =
    LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, level - 1)] ??
    'Master Linguist';

  return {
    level,
    title,
    totalXp: safeXp,
    currentLevelXp,
    nextLevelXp,
    xpIntoLevel,
    xpToNextLevel,
    progressPercent,
  };
}

export interface Sm2Input {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  quality: number; // 0 (total blackout) to 5 (perfect response)
  now?: Date;
}

export interface Sm2Result {
  easeFactor: number;
  intervalDays: number;
  intervalLabel: string;
  repetitions: number;
  nextReviewAt: Date;
  retentionStrength: number; // 0-100
}

export const SM2_MAX_INTERVAL_DAYS = 36500; // 100 years cap prevents SQLite/Date overflow
export const SM2_MIN_EASE_FACTOR = 1.3;
export const SM2_MAX_EASE_FACTOR = 3.0;

/**
 * Anki-calibrated SM-2 Spaced Repetition scheduling algorithm.
 * Produces distinct intervals for Again (10m), Hard, Good, and Easy with strict overflow guards.
 */
export function calculateSm2({
  easeFactor,
  intervalDays,
  repetitions,
  quality,
  now = new Date(),
}: Sm2Input): Sm2Result {
  const safeNow = Number.isFinite(now.getTime()) ? now : new Date();
  const clampedQ = Math.max(0, Math.min(5, Math.round(Number.isFinite(quality) ? quality : 0)));
  const safeEf = Math.max(
    SM2_MIN_EASE_FACTOR,
    Math.min(SM2_MAX_EASE_FACTOR, Number.isFinite(easeFactor) ? easeFactor : 2.5)
  );
  const safeInterval = Math.max(
    0,
    Math.min(SM2_MAX_INTERVAL_DAYS, Math.round(Number.isFinite(intervalDays) ? intervalDays : 0))
  );
  let nextReps = Math.max(0, Math.round(Number.isFinite(repetitions) ? repetitions : 0));
  let nextInterval = safeInterval;

  if (clampedQ < 3) {
    // Again: relearn in 10 minutes
    nextReps = 0;
    nextInterval = 0;
  } else if (clampedQ === 3) {
    // Hard
    if (nextReps === 0) nextInterval = 1;
    else if (nextReps === 1) nextInterval = 3;
    else nextInterval = Math.max(safeInterval + 1, Math.round(safeInterval * 1.2));
    nextReps += 1;
  } else if (clampedQ === 4) {
    // Good
    if (nextReps === 0) nextInterval = 2;
    else if (nextReps === 1) nextInterval = 6;
    else nextInterval = Math.max(safeInterval + 2, Math.round(safeInterval * safeEf));
    nextReps += 1;
  } else {
    // Easy (q === 5)
    if (nextReps === 0) nextInterval = 4;
    else if (nextReps === 1) nextInterval = 9;
    else nextInterval = Math.max(safeInterval + 4, Math.round(safeInterval * safeEf * 1.35));
    nextReps += 1;
  }

  nextInterval = Math.max(0, Math.min(SM2_MAX_INTERVAL_DAYS, nextInterval));

  const nextEfRaw =
    safeEf + (0.1 - (5 - clampedQ) * (0.08 + (5 - clampedQ) * 0.02));
  const nextEf = Math.max(
    SM2_MIN_EASE_FACTOR,
    Math.min(SM2_MAX_EASE_FACTOR, Number(nextEfRaw.toFixed(2)))
  );

  const offsetMs =
    nextInterval === 0
      ? 10 * 60 * 1000
      : nextInterval * 24 * 60 * 60 * 1000;
  const rawDate = new Date(safeNow.getTime() + offsetMs);
  const nextReviewAt = Number.isFinite(rawDate.getTime())
    ? rawDate
    : new Date(safeNow.getTime() + SM2_MAX_INTERVAL_DAYS * 24 * 60 * 60 * 1000);

  const intervalLabel = nextInterval === 0 ? '10m' : `${nextInterval}d`;

  // Compute intuitive retention strength (0-100) from repetitions, EF, and quality
  const baseStrength =
    clampedQ < 3
      ? 25
      : Math.min(100, Math.round(45 + nextReps * 14 + (nextEf - 1.3) * 12));

  return {
    easeFactor: nextEf,
    intervalDays: nextInterval,
    intervalLabel,
    repetitions: nextReps,
    nextReviewAt,
    retentionStrength: Math.max(10, Math.min(100, baseStrength)),
  };
}

/**
 * Normalizes text by trimming, collapsing spaces, lowercasing, and optionally stripping diacritics/punctuation.
 */
export function normalizeAnswer(text: string, stripDiacritics = false): string {
  let out = text
    .trim()
    .toLowerCase()
    .replace(/[¡¿!?.,;:"'()«»—–-]/g, '')
    .replace(/\s+/g, ' ');

  if (stripDiacritics) {
    out = out
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ł/g, 'l')
      .replace(/ß/g, 'ss');
  }
  return out.trim();
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array(n + 1).fill(0)
  );

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

export interface AnswerCheckResult {
  isCorrect: boolean;
  isExact: boolean;
  hasTypoOrDiacriticHint: boolean;
  matchedTarget: string;
}

/**
 * Checks a user's typed answer against expected answer(s) with typo & diacritic tolerance.
 */
export function evaluateTypedAnswer(
  userInput: string,
  expected: string,
  acceptedAlternatives: string[] = []
): AnswerCheckResult {
  const candidates = [expected, ...acceptedAlternatives].filter(Boolean);
  const normUserStrict = normalizeAnswer(userInput, false);
  const normUserLoose = normalizeAnswer(userInput, true);

  if (!normUserStrict) {
    return {
      isCorrect: false,
      isExact: false,
      hasTypoOrDiacriticHint: false,
      matchedTarget: expected,
    };
  }

  for (const cand of candidates) {
    if (normUserStrict === normalizeAnswer(cand, false)) {
      return {
        isCorrect: true,
        isExact: true,
        hasTypoOrDiacriticHint: false,
        matchedTarget: cand,
      };
    }
  }

  // Check diacritic-stripped match or small typo (edit distance <= 1 for short, <= 2 for >= 8 chars)
  for (const cand of candidates) {
    const normCandLoose = normalizeAnswer(cand, true);
    if (normUserLoose === normCandLoose) {
      return {
        isCorrect: true,
        isExact: false,
        hasTypoOrDiacriticHint: true,
        matchedTarget: cand,
      };
    }
    const maxDist = normCandLoose.length >= 8 ? 2 : normCandLoose.length >= 4 ? 1 : 0;
    if (maxDist > 0 && levenshteinDistance(normUserLoose, normCandLoose) <= maxDist) {
      return {
        isCorrect: true,
        isExact: false,
        hasTypoOrDiacriticHint: true,
        matchedTarget: cand,
      };
    }
  }

  return {
    isCorrect: false,
    isExact: false,
    hasTypoOrDiacriticHint: false,
    matchedTarget: expected,
  };
}
