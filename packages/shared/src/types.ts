export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2';

export type DataBucket = 'live' | 'dev';

export type CallScenario = 'casual' | 'cafe' | 'travel' | 'free';

export type ChingoPersonality = 'chill' | 'slang' | 'coach' | 'banter';

export type ChingoVoicePreset = 'warm' | 'energetic' | 'deep' | 'tutor';

export interface ChingoConfigDTO {
  nickname: string;
  personality: ChingoPersonality;
  voicePreset: ChingoVoicePreset;
  voiceName: string;
  pitch: number;
  rate: number;
  hoodieColor: string;
  headphonesColor: string;
  hairColor: string;
  skinColor: string;
}

export interface GameScoreDTO {
  id: string;
  gameType: string;
  courseId: string;
  score: number;
  maxCombo: number;
  wordsCleared: number;
  xpEarned: number;
  playedAt: string;
}

export interface CallTurnDTO {
  id: string;
  role: 'user' | 'chingo';
  text: string;
  translation?: string;
  correction?: string;
  interrupted?: boolean;
  createdAt: string;
}

export interface CallSessionDTO {
  id: string;
  courseId: string;
  languageCode: string;
  scenario: CallScenario;
  cefrLevel: CefrLevel;
  status: 'active' | 'ended';
  durationSeconds: number;
  xpEarned: number;
  startedAt: string;
  endedAt: string | null;
  turns: CallTurnDTO[];
}

export interface ChingoTurnResponse {
  sessionId: string;
  userTurn: CallTurnDTO;
  chingoTurn: CallTurnDTO;
  suggestedReplies: string[];
  detectedTopic?: string;
  engine?: string;
}

export type ExerciseType =
  | 'multiple_choice'
  | 'word_bank'
  | 'fill_blank'
  | 'matching_pairs'
  | 'listening'
  | 'dialogue_builder'
  | 'pronunciation';

export type SrsReviewMode = 'flashcard' | 'rapid_recall' | 'dictation';

export interface UserProfileDTO {
  id: string;
  email: string;
  username: string;
  displayName: string;
  bio: string;
  nativeLanguage: string;
  cefrGoal: CefrLevel;
  avatarColor: string;
  preferredTheme: 'light' | 'dark';
  role: 'learner' | 'developer';
  bucket: DataBucket;
  activeCourseId: string;
  dailyXpGoal: number;
  chingoConfig: ChingoConfigDTO;
  createdAt: string;
}

export interface AuthSessionResponse {
  token: string;
  bucket: DataBucket;
  user: UserProfileDTO;
  stats: UserStatsDTO;
}

export interface DemoAccountPreset {
  email: string;
  password: string;
  displayName: string;
  role: string;
  description: string;
}

export interface GrammarNoteDTO {
  id: string;
  title: string;
  summary: string;
  explanation: string;
  examples: Array<{
    target: string;
    translation: string;
    highlight?: string;
  }>;
  cefrLevel: CefrLevel;
}

export interface DialogueLineDTO {
  id: string;
  speaker: string;
  avatarColor: string;
  avatarInitials: string;
  text: string;
  translation: string;
  phonetic?: string;
  isBlank?: boolean;
  blankAnswer?: string;
  blankOptions?: string[];
  grammarNoteId?: string;
}

export interface MatchingPair {
  id: string;
  left: string;
  right: string;
}

export interface ExerciseDTO {
  id: string;
  order: number;
  type: ExerciseType;
  prompt: string;
  instruction: string;
  targetText?: string;
  translation?: string;
  phonetic?: string;
  options?: string[];
  correctAnswer: string;
  acceptedAnswers?: string[];
  wordBank?: string[];
  pairs?: MatchingPair[];
  dialogueLines?: DialogueLineDTO[];
  grammarNote?: GrammarNoteDTO | null;
  diacriticHelpers?: string[];
  audioText?: string;
  hint?: string;
}

export interface VocabularyItemDTO {
  id: string;
  courseId: string;
  lessonId?: string | null;
  term: string;
  translation: string;
  phonetic: string;
  partOfSpeech: string;
  exampleSentence: string;
  exampleTranslation: string;
  audioLang: string;
  srsState?: SrsStateDTO | null;
}

export interface SrsStateDTO {
  id: string;
  vocabularyId: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  retentionStrength: number; // 0..100
  nextReviewAt: string;
  lastReviewedAt: string | null;
  totalReviews: number;
  correctReviews: number;
}

export interface LessonSummaryDTO {
  id: string;
  unitId: string;
  order: number;
  title: string;
  subtitle: string;
  theme: string;
  estimatedMinutes: number;
  xpReward: number;
  cefrLevel: CefrLevel;
  completed: boolean;
  bestScore: number;
  exerciseCount: number;
}

export interface LessonDetailDTO extends LessonSummaryDTO {
  courseId: string;
  languageCode: string;
  languageName: string;
  speechLocale: string;
  diacritics: string[];
  exercises: ExerciseDTO[];
  grammarNotes: GrammarNoteDTO[];
  vocabulary: VocabularyItemDTO[];
}

export interface UnitDTO {
  id: string;
  courseId: string;
  order: number;
  title: string;
  description: string;
  cefrLevel: CefrLevel;
  theme: string;
  masteryPercent: number;
  masteryLevel: number; // 0..5 crowns/tiers
  lessons: LessonSummaryDTO[];
}

export interface CourseDTO {
  id: string;
  code: string;
  name: string;
  nativeName: string;
  flagEmoji: string;
  speechLocale: string;
  description: string;
  diacritics: string[];
  totalLessons: number;
  completedLessons: number;
  wordsLearned: number;
  units: UnitDTO[];
}

export interface AccountLevelDTO {
  level: number;
  title: string;
  totalXp: number;
  currentLevelXp: number;
  nextLevelXp: number;
  xpIntoLevel: number;
  xpToNextLevel: number;
  progressPercent: number;
}

export interface LibraryLessonDTO {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  theme: string;
  cefrLevel: CefrLevel;
  estimatedMinutes: number;
  xpReward: number;
  grammarNotes: GrammarNoteDTO[];
  vocabulary: VocabularyItemDTO[];
  exercises: ExerciseDTO[];
}

export interface LibraryUnitDTO {
  id: string;
  order: number;
  title: string;
  description: string;
  cefrLevel: CefrLevel;
  theme: string;
  lessons: LibraryLessonDTO[];
}

export interface LibraryCourseDTO {
  id: string;
  code: string;
  name: string;
  nativeName: string;
  flagEmoji: string;
  speechLocale: string;
  description: string;
  diacritics: string[];
  totalUnits: number;
  totalLessons: number;
  totalVocabulary: number;
  totalExercises: number;
  units: LibraryUnitDTO[];
}

export interface UserStatsDTO {
  id: string;
  displayName: string;
  username: string;
  email: string;
  bucket: DataBucket;
  activeCourseId: string;
  totalXp: number;
  accountLevel: AccountLevelDTO;
  dailyXp: number;
  dailyXpGoal: number;
  streakDays: number;
  longestStreak: number;
  streakFreezes: number;
  totalMinutesStudied: number;
  wordsLearned: number;
  accuracyRate: number;
  lessonsCompleted: number;
  lastStudyDate: string | null;
  weeklyXpHistory: Array<{
    date: string;
    label: string;
    xp: number;
    minutes: number;
  }>;
  dueSrsCount: number;
}
