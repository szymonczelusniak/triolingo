import type {
  CefrLevel,
  DialogueLineDTO,
  ExerciseType,
  MatchingPair,
  TeachingPageDTO,
} from '../../packages/shared/src/types.js';

export interface SeedGrammarNote {
  id: string;
  title: string;
  summary: string;
  explanation: string;
  cefrLevel: CefrLevel;
  examples: Array<{ target: string; translation: string; highlight?: string }>;
}

export interface SeedExercise {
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
  grammarNoteId?: string;
  diacriticHelpers?: string[];
  audioText?: string;
  hint?: string;
}

export interface SeedVocab {
  id: string;
  term: string;
  translation: string;
  phonetic: string;
  partOfSpeech: string;
  exampleSentence: string;
  exampleTranslation: string;
}

export interface SeedLesson {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  theme: string;
  estimatedMinutes: number;
  xpReward: number;
  cefrLevel: CefrLevel;
  teachingPages?: TeachingPageDTO[];
  grammarNotes: SeedGrammarNote[];
  vocabulary: SeedVocab[];
  exercises: SeedExercise[];
}

export interface SeedUnit {
  id: string;
  order: number;
  title: string;
  description: string;
  cefrLevel: CefrLevel;
  theme: string;
  lessons: SeedLesson[];
}

export interface SeedCourse {
  id: string;
  code: string;
  name: string;
  nativeName: string;
  flagEmoji: string;
  speechLocale: string;
  description: string;
  diacritics: string[];
  units: SeedUnit[];
}
