import { z } from 'zod';
import type { CefrLevel, UserProfileDTO, UserStatsDTO } from './types.js';

// ============================================================================
// Korean-Only Edition Constants & Routes
// ============================================================================

export const KOREAN_COURSE_ID = 'course-ko' as const;
export const KOREAN_LANGUAGE_CODE = 'ko' as const;
export const KOREAN_SPEECH_LOCALE = 'ko-KR' as const;

export const EDITION_ROUTES = {
  home: '/',
  learn: '/learn',
  hangul: '/hangul',
  kokoa: '/kokoa',
  stats: '/stats',
  hangame: '/hangame',
  shop: '/shop',
  resources: '/resources',
  review: '/review',
  library: '/library',
  arena: '/arena',
  profile: '/profile',
} as const;

export type EditionRouteKey = keyof typeof EDITION_ROUTES;
export type EditionRoutePath = (typeof EDITION_ROUTES)[EditionRouteKey];

export const KO_SPEECH_LEVELS = ['banmal', 'haeyoche', 'hasipsioche'] as const;
export type KoreanSpeechLevel = (typeof KO_SPEECH_LEVELS)[number];

export const KOKOA_PERSONALITIES = ['chill', 'slang', 'coach', 'banter'] as const;
export type KokoaPersonality = (typeof KOKOA_PERSONALITIES)[number];

export const KOKOA_VOICE_PRESETS = ['warm', 'energetic', 'deep', 'tutor'] as const;
export type KokoaVoicePreset = (typeof KOKOA_VOICE_PRESETS)[number];

export const KOKOA_SCENARIOS = [
  'casual',
  'cafe',
  'travel',
  'convenience_store',
  'free',
] as const;
export type KokoaScenario = (typeof KOKOA_SCENARIOS)[number];

export const STATS_RANGES = ['7d', '30d', 'all'] as const;
export type StatsRange = (typeof STATS_RANGES)[number];

export const HANGAME_MODES = ['jamo_rush', 'hangul_blaster', 'particle_quiz'] as const;
export type HangameMode = (typeof HANGAME_MODES)[number];

export const HANGAME_DIFFICULTIES = ['beginner', 'intermediate', 'advanced'] as const;
export type HangameDifficulty = (typeof HANGAME_DIFFICULTIES)[number];

export const HANGAME_GAME_TYPE = 'hangame' as const;

// ============================================================================
// Hangul Decomposition, Normalization & Answer Evaluation Helpers
// ============================================================================

const HANGUL_SYLLABLE_START = 0xac00;
const HANGUL_SYLLABLE_END = 0xd7a3;

export const HANGUL_INITIAL_JAMO = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ',
  'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
] as const;

export const HANGUL_MEDIAL_JAMO = [
  'ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ',
  'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ',
] as const;

export const HANGUL_FINAL_JAMO = [
  '', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ',
  'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
] as const;

export interface HangulDecomposition {
  initial: string;
  medial: string;
  final: string;
}

export function isHangulSyllable(char: string): boolean {
  if (!char) return false;
  const code = char.charCodeAt(0);
  return code >= HANGUL_SYLLABLE_START && code <= HANGUL_SYLLABLE_END;
}

export function isHangulChar(char: string): boolean {
  if (!char) return false;
  const code = char.charCodeAt(0);
  return (
    (code >= HANGUL_SYLLABLE_START && code <= HANGUL_SYLLABLE_END) ||
    (code >= 0x3131 && code <= 0x318e) ||
    (code >= 0x1100 && code <= 0x11ff)
  );
}

export function decomposeHangulSyllable(char: string): HangulDecomposition | null {
  if (!isHangulSyllable(char)) return null;
  const offset = char.charCodeAt(0) - HANGUL_SYLLABLE_START;
  const finalIdx = offset % 28;
  const medialIdx = ((offset - finalIdx) / 28) % 21;
  const initialIdx = Math.floor(offset / (28 * 21));
  return {
    initial: HANGUL_INITIAL_JAMO[initialIdx] ?? '',
    medial: HANGUL_MEDIAL_JAMO[medialIdx] ?? '',
    final: HANGUL_FINAL_JAMO[finalIdx] ?? '',
  };
}

export function composeHangulSyllable(
  initial: string,
  medial: string,
  final = ''
): string | null {
  const initialIdx = (HANGUL_INITIAL_JAMO as readonly string[]).indexOf(initial);
  const medialIdx = (HANGUL_MEDIAL_JAMO as readonly string[]).indexOf(medial);
  const finalIdx = (HANGUL_FINAL_JAMO as readonly string[]).indexOf(final);
  if (initialIdx === -1 || medialIdx === -1 || finalIdx === -1) return null;
  const code =
    HANGUL_SYLLABLE_START + (initialIdx * 21 + medialIdx) * 28 + finalIdx;
  return String.fromCharCode(code);
}

/**
 * NFC-safe Korean normalizer. Unlike `normalizeAnswer(..., true)`, this never
 * decomposes Hangul syllables into NFD Jamo streams.
 */
export function normalizeKoreanText(text: string): string {
  return text
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/[¡¿!?.,;:"'()«»—–~\-·]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectHangulRatio(text: string): number {
  let hangulCount = 0;
  let relevantCount = 0;
  for (const ch of text.normalize('NFC')) {
    if (/\s/.test(ch)) continue;
    if (isHangulChar(ch)) {
      hangulCount += 1;
      relevantCount += 1;
    } else if (/[\p{L}\p{N}]/u.test(ch)) {
      relevantCount += 1;
    }
  }
  if (relevantCount === 0) return 0;
  return Number((hangulCount / relevantCount).toFixed(2));
}

function toJamoSequence(text: string): string {
  let out = '';
  for (const ch of text.normalize('NFC')) {
    const parts = decomposeHangulSyllable(ch);
    if (parts) {
      out += parts.initial + parts.medial + parts.final;
    } else {
      out += ch;
    }
  }
  return out;
}

function simpleEditDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array<number>(n + 1).fill(0)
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

export interface KoreanAnswerEvaluation {
  isCorrect: boolean;
  isExact: boolean;
  isSpacingHint: boolean;
  isJamoTypoHint: boolean;
  matchedTarget: string;
}

export function evaluateKoreanAnswer(
  userInput: string,
  expected: string,
  acceptedAlternatives: string[] = []
): KoreanAnswerEvaluation {
  const candidates = [expected, ...acceptedAlternatives].filter(Boolean);
  const normUser = normalizeKoreanText(userInput);
  if (!normUser) {
    return {
      isCorrect: false,
      isExact: false,
      isSpacingHint: false,
      isJamoTypoHint: false,
      matchedTarget: expected,
    };
  }

  for (const cand of candidates) {
    if (normUser === normalizeKoreanText(cand)) {
      return {
        isCorrect: true,
        isExact: true,
        isSpacingHint: false,
        isJamoTypoHint: false,
        matchedTarget: cand,
      };
    }
  }

  const userNoSpace = normUser.replace(/\s+/g, '');
  const userJamo = toJamoSequence(userNoSpace);

  for (const cand of candidates) {
    const candNoSpace = normalizeKoreanText(cand).replace(/\s+/g, '');
    if (userNoSpace === candNoSpace) {
      return {
        isCorrect: true,
        isExact: false,
        isSpacingHint: true,
        isJamoTypoHint: false,
        matchedTarget: cand,
      };
    }

    const candJamo = toJamoSequence(candNoSpace);
    const maxJamoDist = candJamo.length >= 10 ? 2 : candJamo.length >= 5 ? 1 : 0;
    if (maxJamoDist > 0 && simpleEditDistance(userJamo, candJamo) <= maxJamoDist) {
      return {
        isCorrect: true,
        isExact: false,
        isSpacingHint: false,
        isJamoTypoHint: true,
        matchedTarget: cand,
      };
    }
  }

  return {
    isCorrect: false,
    isExact: false,
    isSpacingHint: false,
    isJamoTypoHint: false,
    matchedTarget: expected,
  };
}

// ============================================================================
// Kokoa (Korean Conversation Partner) Contracts
// ============================================================================

export interface KokoaConfigDTO {
  nickname: string;
  personality: KokoaPersonality;
  voicePreset: KokoaVoicePreset;
  voiceName: string;
  pitch: number;
  rate: number;
  defaultSpeechLevel: KoreanSpeechLevel;
  showRomanization: boolean;
  showHangulBreakdown: boolean;
  hoodieColor: string;
  headphonesColor: string;
  hairColor: string;
  skinColor: string;
}

export const DEFAULT_KOKOA_CONFIG: KokoaConfigDTO = {
  nickname: 'Kokoa',
  personality: 'chill',
  voicePreset: 'warm',
  voiceName: 'auto',
  pitch: 1.0,
  rate: 0.95,
  defaultSpeechLevel: 'haeyoche',
  showRomanization: true,
  showHangulBreakdown: true,
  hoodieColor: '#4F46E5',
  headphonesColor: '#FF6B4A',
  hairColor: '#1E1B4B',
  skinColor: '#F6D0B1',
};

export interface KokoaGrammarTipDTO {
  original: string;
  corrected: string;
  explanation: string;
  speechLevelNote?: string;
}

export interface KokoaTurnDTO {
  id: string;
  role: 'user' | 'kokoa';
  text: string;
  romanization?: string;
  translation?: string;
  correction?: string;
  grammarTips?: KokoaGrammarTipDTO[];
  speechLevel: KoreanSpeechLevel;
  hangulRatio: number;
  interrupted?: boolean;
  createdAt: string;
}

export interface KokoaSessionDTO {
  id: string;
  courseId: typeof KOREAN_COURSE_ID;
  languageCode: typeof KOREAN_LANGUAGE_CODE;
  scenario: KokoaScenario;
  cefrLevel: CefrLevel;
  speechLevel: KoreanSpeechLevel;
  status: 'active' | 'ended';
  durationSeconds: number;
  xpEarned: number;
  startedAt: string;
  endedAt: string | null;
  turns: KokoaTurnDTO[];
}

export interface KokoaStartResponseDTO {
  session: KokoaSessionDTO;
  suggestedReplies: Array<{
    text: string;
    romanization: string;
    translation: string;
  }>;
  engine: string;
}

export interface KokoaTurnResponseDTO {
  sessionId: string;
  userTurn: KokoaTurnDTO;
  kokoaTurn: KokoaTurnDTO;
  suggestedReplies: Array<{
    text: string;
    romanization: string;
    translation: string;
  }>;
  detectedTopic?: string;
  speechLevelFeedback?: string;
  engine: string;
}

export interface KokoaEndResponseDTO {
  session: KokoaSessionDTO;
  xpEarned: number;
  summary: {
    userTurns: number;
    avgHangulRatio: number;
    grammarTipsCount: number;
    speechLevelUsed: KoreanSpeechLevel;
  };
  stats: UserStatsDTO;
}

export interface KokoaHistoryResponseDTO {
  sessions: KokoaSessionDTO[];
}

export interface KokoaConfigResponseDTO {
  kokoaConfig: KokoaConfigDTO;
  user: UserProfileDTO;
}

export const KokoaConfigSchema = z.object({
  nickname: z.string().trim().min(1).max(24).default('Kokoa'),
  personality: z.enum(KOKOA_PERSONALITIES).default('chill'),
  voicePreset: z.enum(KOKOA_VOICE_PRESETS).default('warm'),
  voiceName: z.string().max(120).default('auto'),
  pitch: z.number().min(0.6).max(1.4).default(1.0),
  rate: z.number().min(0.65).max(1.3).default(0.95),
  defaultSpeechLevel: z.enum(KO_SPEECH_LEVELS).default('haeyoche'),
  showRomanization: z.boolean().default(true),
  showHangulBreakdown: z.boolean().default(true),
  hoodieColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#4F46E5'),
  headphonesColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#FF6B4A'),
  hairColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#1E1B4B'),
  skinColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#F6D0B1'),
});

export const UpdateKokoaConfigSchema = KokoaConfigSchema.partial();

export const StartKokoaCallSchema = z.object({
  courseId: z.literal(KOREAN_COURSE_ID).default(KOREAN_COURSE_ID),
  scenario: z.enum(KOKOA_SCENARIOS).default('casual'),
  cefrLevel: z.enum(['A1', 'A2', 'B1', 'B2']).default('A1'),
  speechLevel: z.enum(KO_SPEECH_LEVELS).default('haeyoche'),
});

export const SendKokoaTurnSchema = z.object({
  sessionId: z.string().min(1),
  transcript: z.string().trim().min(1, 'Transcript cannot be empty').max(600),
  speechLevel: z.enum(KO_SPEECH_LEVELS).optional(),
  interruptedPrevious: z.boolean().optional().default(false),
  interruptedKokoaText: z.string().max(600).optional(),
});

export const EndKokoaCallSchema = z.object({
  sessionId: z.string().min(1),
  durationSeconds: z.number().int().min(1).max(7200),
});

export type KokoaConfigInput = z.infer<typeof KokoaConfigSchema>;
export type UpdateKokoaConfigInput = z.infer<typeof UpdateKokoaConfigSchema>;
export type StartKokoaCallInput = z.infer<typeof StartKokoaCallSchema>;
export type SendKokoaTurnInput = z.infer<typeof SendKokoaTurnSchema>;
export type EndKokoaCallInput = z.infer<typeof EndKokoaCallSchema>;

// ============================================================================
// `/stats` — Korean Edition Stats Overview Contracts
// ============================================================================

export const StatsRangeSchema = z.enum(STATS_RANGES).default('7d');

export const GetStatsOverviewQuerySchema = z.object({
  range: StatsRangeSchema,
});

export interface SkillMetricDTO {
  xp: number;
  minutes: number;
  sessions: number;
}

export interface KoreanStatsSkillBreakdownDTO {
  lessons: SkillMetricDTO;
  srs: SkillMetricDTO;
  kokoa: SkillMetricDTO;
  hangame: SkillMetricDTO;
  arena: SkillMetricDTO;
}

export interface KoreanActivityPointDTO {
  date: string; // YYYY-MM-DD
  label: string;
  xp: number;
  minutes: number;
  lessonsCount: number;
  reviewsCount: number;
  kokoaTurns: number;
  hangameRounds: number;
}

export interface KoreanMasteryStatsDTO {
  courseId: typeof KOREAN_COURSE_ID;
  totalUnits: number;
  completedUnits: number;
  totalLessons: number;
  completedLessons: number;
  completionPercent: number;
  knownWords: number;
  learningWords: number;
  unseenWords: number;
  totalWords: number;
  hangulAccuracy: number; // 0..100
  speechLevelDistribution: Record<KoreanSpeechLevel, number>;
}

export interface KokoaStatsSummaryDTO {
  totalSessions: number;
  totalTurns: number;
  totalMinutes: number;
  avgHangulRatio: number; // 0..1
  interruptedCount: number;
  favoriteScenario: KokoaScenario | null;
  preferredSpeechLevel: KoreanSpeechLevel;
}

export interface HangameStatsSummaryDTO {
  totalRounds: number;
  highScore: number;
  bestCombo: number;
  totalItemsCleared: number;
  avgAccuracyPercent: number; // 0..100
  modeHighScores: Record<HangameMode, number>;
}

export interface KoreanMilestoneDTO {
  id: string;
  title: string;
  description: string;
  achieved: boolean;
  progressPercent: number;
  achievedAt?: string;
}

export interface HeatmapCellDTO {
  date: string;
  xp: number;
  minutes: number;
  reviews: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface HangulMasterySummaryDTO {
  totalJamo: number;
  masteredJamo: number;
  consonantsMastered: number;
  consonantsTotal: number;
  vowelsMastered: number;
  vowelsTotal: number;
  batchimTotal: number;
  grammarRulesUnlocked: number;
}

export interface SrsBreakdownDTO {
  retentionRate: number;
  averageEaseFactor: number;
  matureCards: number;
  learningCards: number;
  newCards: number;
}

export interface SrsForecastPointDTO {
  date: string;
  label: string;
  dueCount: number;
}

export interface SkillAccuracySplitDTO {
  reading: number;
  listening: number;
  writing: number;
  grammar: number;
  speaking: number;
  hangame: number;
}

export interface WeakSpotDTO {
  itemId: string;
  target: string;
  missCount: number;
  source: 'hangame' | 'srs';
  translation?: string;
}

export interface KoreanStatsOverviewDTO {
  koreanOnly: true;
  range: StatsRange;
  generatedAt: string;
  stats: UserStatsDTO;
  course: KoreanMasteryStatsDTO;
  skills: KoreanStatsSkillBreakdownDTO;
  activity: KoreanActivityPointDTO[];
  kokoa: KokoaStatsSummaryDTO;
  hangame: HangameStatsSummaryDTO;
  milestones: KoreanMilestoneDTO[];
  heatmap?: HeatmapCellDTO[];
  hangulMasterySummary?: HangulMasterySummaryDTO;
  srsBreakdown?: SrsBreakdownDTO;
  forecast7d?: SrsForecastPointDTO[];
  skillAccuracy?: SkillAccuracySplitDTO;
  weakSpots?: WeakSpotDTO[];
  totalHoursStudied?: number;
}

export type GetStatsOverviewQuery = z.infer<typeof GetStatsOverviewQuerySchema>;

// ============================================================================
// `/hangame` — Hangul Arcade & Jamo Trainer Contracts
// ============================================================================

export interface HangamePromptDTO {
  id: string;
  mode: HangameMode;
  difficulty: HangameDifficulty;
  prompt: string;
  targetHangul: string;
  romanization: string;
  translation: string;
  jamoPieces?: string[]; // Shuffled initial/medial/final pieces for `jamo_rush`
  options?: string[]; // Choice options for `particle_quiz` or blitz fallback
  correctAnswer: string;
  acceptedAnswers?: string[];
  hint?: string;
}

export const GetHangameSessionQuerySchema = z.object({
  mode: z.enum(HANGAME_MODES).default('jamo_rush'),
  difficulty: z.enum(HANGAME_DIFFICULTIES).default('beginner'),
  limit: z.coerce.number().int().min(3).max(25).default(10),
});

export interface HangameSessionResponseDTO {
  sessionId: string;
  courseId: typeof KOREAN_COURSE_ID;
  mode: HangameMode;
  difficulty: HangameDifficulty;
  timeLimitSeconds: number;
  baseXpPerCorrect: number;
  prompts: HangamePromptDTO[];
}

export const HangameRoundResultItemSchema = z.object({
  promptId: z.string().min(1),
  userAnswer: z.string().max(120),
  isCorrect: z.boolean(),
  responseTimeMs: z.number().int().min(0).max(120000),
});

export const SubmitHangameScoreSchema = z.object({
  sessionId: z.string().min(1).optional(),
  courseId: z.literal(KOREAN_COURSE_ID).default(KOREAN_COURSE_ID),
  mode: z.enum(HANGAME_MODES),
  difficulty: z.enum(HANGAME_DIFFICULTIES).default('beginner'),
  score: z.number().int().min(0).max(1000000),
  maxCombo: z.number().int().min(0).max(1000),
  itemsCleared: z.number().int().min(0).max(1000),
  accuracyPercent: z.number().int().min(0).max(100),
  durationSeconds: z.number().int().min(1).max(3600),
  results: z.array(HangameRoundResultItemSchema).max(50).optional().default([]),
});

export interface HangameScoreDTO {
  id: string;
  gameType: typeof HANGAME_GAME_TYPE;
  courseId: typeof KOREAN_COURSE_ID;
  mode: HangameMode;
  difficulty: HangameDifficulty;
  score: number;
  maxCombo: number;
  itemsCleared: number;
  accuracyPercent: number;
  durationSeconds: number;
  xpEarned: number;
  playedAt: string;
}

export interface HangameLeaderboardEntryDTO {
  rank: number;
  userId: string;
  displayName: string;
  username: string;
  avatarColor: string;
  score: number;
  mode: HangameMode;
  maxCombo: number;
  playedAt: string;
}

export interface HangameScoresResponseDTO {
  courseId: typeof KOREAN_COURSE_ID;
  highScore: number;
  modeHighScores: Record<HangameMode, number>;
  recentScores: HangameScoreDTO[];
  leaderboard: HangameLeaderboardEntryDTO[];
}

export interface HangameSubmitResponseDTO {
  gameScore: HangameScoreDTO;
  xpEarned: number;
  isPersonalBest: boolean;
  stats: UserStatsDTO;
}

export type GetHangameSessionQuery = z.infer<typeof GetHangameSessionQuerySchema>;
export type HangameRoundResultItem = z.infer<typeof HangameRoundResultItemSchema>;
export type SubmitHangameScoreInput = z.infer<typeof SubmitHangameScoreSchema>;
