import type { DialogueLineDTO, MatchingPair } from '../../../packages/shared/src/types.js';
import type { SeedExercise, SeedLesson } from '../types.js';

export interface CompactVocab {
  term: string;
  translation: string;
  phonetic: string;
  partOfSpeech: string;
  exampleSentence: string;
  exampleTranslation: string;
}

export interface CompactGrammar {
  title: string;
  summary: string;
  explanation: string;
  examples: Array<{ target: string; translation: string; highlight?: string }>;
}

export interface CompactLessonSpec {
  order: number;
  title: string;
  subtitle: string;
  theme: string;
  estimatedMinutes: number;
  xpReward: number;
  grammar: CompactGrammar;
  vocab: [CompactVocab, CompactVocab, CompactVocab];
  mc: {
    prompt: string;
    instruction: string;
    options: [string, string, string, string];
    correctAnswer: string;
    audioText?: string;
    hint?: string;
  };
  fill: {
    prompt: string;
    targetText: string;
    translation: string;
    correctAnswer: string;
    acceptedAnswers?: string[];
    hint?: string;
  };
  third:
    | {
        kind: 'word_bank';
        prompt: string;
        translation: string;
        wordBank: string[];
        correctAnswer: string;
        audioText?: string;
      }
    | {
        kind: 'dialogue_builder';
        prompt: string;
        correctAnswer: string;
        dialogueLines: DialogueLineDTO[];
      };
  fourth:
    | {
        kind: 'matching_pairs';
        prompt: string;
        pairs: [MatchingPair, MatchingPair, MatchingPair, MatchingPair];
      }
    | {
        kind: 'listening';
        prompt: string;
        audioText: string;
        phonetic: string;
        correctAnswer: string;
        acceptedAnswers?: string[];
      }
    | {
        kind: 'pronunciation';
        prompt: string;
        targetText: string;
        translation: string;
        phonetic: string;
      };
}

export function buildSwedishLesson(unitNum: number, spec: CompactLessonSpec): SeedLesson {
  const lessonId = `sv-u${unitNum}-l${spec.order}`;
  const gnId = `sv-gn-${unitNum}-${spec.order}`;
  const svHelpers = ['å', 'ä', 'ö', 'Å', 'Ä', 'Ö'];

  const exercises: SeedExercise[] = [
    {
      id: `${lessonId}-e1`,
      order: 1,
      type: 'multiple_choice',
      prompt: spec.mc.prompt,
      instruction: spec.mc.instruction,
      options: spec.mc.options,
      correctAnswer: spec.mc.correctAnswer,
      grammarNoteId: gnId,
      audioText: spec.mc.audioText ?? spec.mc.correctAnswer,
      hint: spec.mc.hint,
    },
    {
      id: `${lessonId}-e2`,
      order: 2,
      type: 'fill_blank',
      prompt: spec.fill.prompt,
      instruction: 'Type the missing Swedish word',
      targetText: spec.fill.targetText,
      translation: spec.fill.translation,
      correctAnswer: spec.fill.correctAnswer,
      acceptedAnswers: spec.fill.acceptedAnswers ?? [spec.fill.correctAnswer],
      grammarNoteId: gnId,
      diacriticHelpers: svHelpers,
      hint: spec.fill.hint,
    },
  ];

  if (spec.third.kind === 'word_bank') {
    exercises.push({
      id: `${lessonId}-e3`,
      order: 3,
      type: 'word_bank',
      prompt: spec.third.prompt,
      instruction: 'Tap the Swedish words in order',
      translation: spec.third.translation,
      wordBank: spec.third.wordBank,
      correctAnswer: spec.third.correctAnswer,
      audioText: spec.third.audioText ?? spec.third.correctAnswer,
      grammarNoteId: gnId,
    });
  } else {
    exercises.push({
      id: `${lessonId}-e3`,
      order: 3,
      type: 'dialogue_builder',
      prompt: spec.third.prompt,
      instruction: 'Complete the Swedish conversation',
      correctAnswer: spec.third.correctAnswer,
      dialogueLines: spec.third.dialogueLines,
      grammarNoteId: gnId,
    });
  }

  if (spec.fourth.kind === 'matching_pairs') {
    exercises.push({
      id: `${lessonId}-e4`,
      order: 4,
      type: 'matching_pairs',
      prompt: spec.fourth.prompt,
      instruction: 'Pair each Swedish expression with its meaning',
      correctAnswer: 'matched',
      pairs: spec.fourth.pairs,
    });
  } else if (spec.fourth.kind === 'listening') {
    exercises.push({
      id: `${lessonId}-e4`,
      order: 4,
      type: 'listening',
      prompt: spec.fourth.prompt,
      instruction: 'Listen and transcribe the Swedish phrase',
      audioText: spec.fourth.audioText,
      phonetic: spec.fourth.phonetic,
      correctAnswer: spec.fourth.correctAnswer,
      acceptedAnswers: spec.fourth.acceptedAnswers ?? [spec.fourth.correctAnswer],
      diacriticHelpers: svHelpers,
    });
  } else {
    exercises.push({
      id: `${lessonId}-e4`,
      order: 4,
      type: 'pronunciation',
      prompt: spec.fourth.prompt,
      instruction: 'Tap the microphone and pronounce clearly',
      targetText: spec.fourth.targetText,
      translation: spec.fourth.translation,
      phonetic: spec.fourth.phonetic,
      correctAnswer: spec.fourth.targetText,
      audioText: spec.fourth.targetText,
    });
  }

  return {
    id: lessonId,
    order: spec.order,
    title: spec.title,
    subtitle: spec.subtitle,
    theme: spec.theme,
    estimatedMinutes: spec.estimatedMinutes,
    xpReward: spec.xpReward,
    cefrLevel: 'A1',
    grammarNotes: [
      {
        id: gnId,
        title: spec.grammar.title,
        summary: spec.grammar.summary,
        explanation: spec.grammar.explanation,
        cefrLevel: 'A1',
        examples: spec.grammar.examples,
      },
    ],
    vocabulary: spec.vocab.map((v, idx) => ({
      id: `sv-v${unitNum}-${spec.order}-${idx + 1}`,
      term: v.term,
      translation: v.translation,
      phonetic: v.phonetic,
      partOfSpeech: v.partOfSpeech,
      exampleSentence: v.exampleSentence,
      exampleTranslation: v.exampleTranslation,
    })),
    exercises,
  };
}
