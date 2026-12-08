import { z } from 'zod';

export const DataBucketSchema = z.enum(['live', 'dev']);

export const StartCallSchema = z.object({
  courseId: z.string().min(1).default('course-es'),
  scenario: z.enum(['casual', 'cafe', 'travel', 'free']).default('casual'),
  cefrLevel: z.enum(['A1', 'A2', 'B1', 'B2']).default('A1'),
});

export const SendCallTurnSchema = z.object({
  sessionId: z.string().min(1),
  transcript: z.string().trim().min(1, 'Transcript cannot be empty').max(600),
  interruptedPrevious: z.boolean().optional().default(false),
  interruptedChingoText: z.string().optional(),
});

export const ChingoConfigSchema = z.object({
  nickname: z.string().trim().min(1).max(24).default('Chingo'),
  personality: z.enum(['chill', 'slang', 'coach', 'banter']).default('chill'),
  voicePreset: z.enum(['warm', 'energetic', 'deep', 'tutor']).default('warm'),
  voiceName: z.string().max(120).default('auto'),
  pitch: z.number().min(0.6).max(1.4).default(0.96),
  rate: z.number().min(0.65).max(1.3).default(0.98),
  hoodieColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#FF6B4A'),
  headphonesColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#10B981'),
  hairColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#1E1B4B'),
  skinColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default('#F6D0B1'),
});

export const SubmitGameScoreSchema = z.object({
  courseId: z.string().min(1),
  score: z.number().int().min(0).max(1000000),
  maxCombo: z.number().int().min(0).max(1000),
  wordsCleared: z.number().int().min(0).max(1000),
});

export const SubmitUnitTestSchema = z.object({
  unitId: z.string().min(1),
  objectiveCorrect: z.number().int().min(0),
  objectiveTotal: z.number().int().min(1),
  writingText: z.string().trim().max(2500),
  devOverrideScore: z.number().int().min(0).max(100).optional(),
});

export const SubmitCourseExamSchema = z.object({
  courseId: z.string().min(1),
  readingCorrect: z.number().int().min(0),
  readingTotal: z.number().int().min(1),
  errorCorrect: z.number().int().min(0),
  errorTotal: z.number().int().min(1),
  clozeCorrect: z.number().int().min(0),
  clozeTotal: z.number().int().min(1),
  writingText: z.string().trim().max(3000),
  devOverrideScore: z.number().int().min(0).max(100).optional(),
});

export const BossTurnSchema = z.object({
  bossId: z.string().min(1),
  message: z.string().trim().min(1).max(600),
  turnNumber: z.number().int().min(1).max(10),
  currentGoalProgress: z.number().min(0).max(100).default(0),
  currentPatience: z.number().min(0).max(100).default(100),
  matchedKeywordsSoFar: z.array(z.string()).default([]),
  history: z
    .array(z.object({ role: z.enum(['user', 'boss']), text: z.string() }))
    .default([]),
});

export const SubmitErrorChallengeSchema = z.object({
  challengeId: z.string().min(1),
  selections: z.array(
    z.object({
      spanId: z.string().min(1),
      proposedFix: z.string().trim().max(120).optional().default(''),
    })
  ),
});

export const MarkWordKnownSchema = z.object({
  known: z.boolean(),
});

export const ImportCourseSchema = z.object({
  id: z.string().trim().min(3).max(60).regex(/^[a-z0-9-]+$/),
  code: z.string().trim().min(2).max(10).toLowerCase(),
  name: z.string().trim().min(2).max(60),
  nativeName: z.string().trim().min(2).max(60),
  flagEmoji: z.string().trim().min(1).max(12).default('🌍'),
  speechLocale: z.string().trim().min(2).max(20),
  description: z.string().trim().min(5).max(400),
  diacritics: z.array(z.string().max(4)).default([]),
  units: z
    .array(
      z.object({
        id: z.string().trim().min(2),
        order: z.number().int().min(1),
        title: z.string().trim().min(2),
        description: z.string().trim().min(2),
        cefrLevel: z.enum(['A1', 'A2', 'B1', 'B2']),
        theme: z.string().trim().min(2),
        lessons: z
          .array(
            z.object({
              id: z.string().trim().min(2),
              order: z.number().int().min(1),
              title: z.string().trim().min(2),
              subtitle: z.string().trim().min(2),
              theme: z.string().trim().min(2),
              estimatedMinutes: z.number().int().min(1).max(120).default(10),
              xpReward: z.number().int().min(5).max(200).default(25),
              cefrLevel: z.enum(['A1', 'A2', 'B1', 'B2']),
              teachingPages: z
                .array(
                  z.object({
                    id: z.string().min(1),
                    order: z.number().int().min(1),
                    title: z.string().min(1),
                    badge: z.string().min(1),
                    body: z.array(z.string()).min(1),
                    examples: z
                      .array(
                        z.object({
                          target: z.string(),
                          translation: z.string(),
                          note: z.string().optional(),
                          highlight: z.string().optional(),
                        })
                      )
                      .optional(),
                    contrastPair: z
                      .object({
                        title: z.string(),
                        left: z.object({ sentence: z.string(), explanation: z.string() }),
                        right: z.object({ sentence: z.string(), explanation: z.string() }),
                      })
                      .optional(),
                    table: z
                      .object({
                        caption: z.string().optional(),
                        headers: z.array(z.string()),
                        rows: z.array(z.array(z.string())),
                      })
                      .optional(),
                    tip: z.string().optional(),
                  })
                )
                .optional()
                .default([]),
              grammarNotes: z
                .array(
                  z.object({
                    id: z.string().trim().min(2),
                    title: z.string().trim().min(2),
                    summary: z.string().trim().min(2),
                    explanation: z.string().trim().min(2),
                    cefrLevel: z.enum(['A1', 'A2', 'B1', 'B2']),
                    examples: z
                      .array(
                        z.object({
                          target: z.string().min(1),
                          translation: z.string().min(1),
                          highlight: z.string().optional(),
                        })
                      )
                      .default([]),
                  })
                )
                .default([]),
              vocabulary: z
                .array(
                  z.object({
                    id: z.string().trim().min(2),
                    term: z.string().trim().min(1),
                    translation: z.string().trim().min(1),
                    phonetic: z.string().trim().default(''),
                    partOfSpeech: z.string().trim().default('phrase'),
                    exampleSentence: z.string().trim().default(''),
                    exampleTranslation: z.string().trim().default(''),
                  })
                )
                .default([]),
              exercises: z
                .array(
                  z.object({
                    id: z.string().trim().min(2),
                    order: z.number().int().min(1),
                    type: z.enum([
                      'multiple_choice',
                      'word_bank',
                      'fill_blank',
                      'matching_pairs',
                      'listening',
                      'dialogue_builder',
                      'pronunciation',
                    ]),
                    prompt: z.string().trim().min(1),
                    instruction: z.string().trim().min(1),
                    targetText: z.string().optional(),
                    translation: z.string().optional(),
                    phonetic: z.string().optional(),
                    options: z.array(z.string()).optional(),
                    correctAnswer: z.string().min(1),
                    acceptedAnswers: z.array(z.string()).optional(),
                    wordBank: z.array(z.string()).optional(),
                    pairs: z
                      .array(
                        z.object({
                          id: z.string(),
                          left: z.string(),
                          right: z.string(),
                        })
                      )
                      .optional(),
                    dialogueLines: z
                      .array(
                        z.object({
                          id: z.string(),
                          speaker: z.string(),
                          avatarColor: z.string(),
                          avatarInitials: z.string(),
                          text: z.string(),
                          translation: z.string(),
                          phonetic: z.string().optional(),
                          isBlank: z.boolean().optional(),
                          blankAnswer: z.string().optional(),
                          blankOptions: z.array(z.string()).optional(),
                          grammarNoteId: z.string().optional(),
                        })
                      )
                      .optional(),
                    grammarNoteId: z.string().optional(),
                    diacriticHelpers: z.array(z.string()).optional(),
                    audioText: z.string().optional(),
                    hint: z.string().optional(),
                  })
                )
                .min(1),
            })
          )
          .min(1),
      })
    )
    .min(1),
});

export const EndCallSchema = z.object({
  sessionId: z.string().min(1),
  durationSeconds: z.number().int().min(1).max(7200),
});

export const RegisterSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  displayName: z.string().trim().min(2, 'Display name must be at least 2 characters').max(50),
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(30)
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Username can only contain letters, numbers, _, ., -'),
  nativeLanguage: z.string().trim().min(2).max(40).default('English'),
  cefrGoal: z.enum(['A1', 'A2', 'B1', 'B2']).default('B1'),
  activeCourseId: z.string().min(1).default('course-es'),
  dailyXpGoal: z.number().int().min(10).max(500).default(50),
  bio: z.string().trim().max(240).optional().default(''),
  avatarColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().default('#4F46E5'),
  bucket: DataBucketSchema.default('live'),
});

export const LoginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1, 'Password is required'),
  bucket: DataBucketSchema.default('live'),
});

export const UpdateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(50).optional(),
  username: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[a-zA-Z0-9_.-]+$/)
    .optional(),
  bio: z.string().trim().max(240).optional(),
  nativeLanguage: z.string().trim().min(2).max(40).optional(),
  cefrGoal: z.enum(['A1', 'A2', 'B1', 'B2']).optional(),
  avatarColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  preferredTheme: z.enum(['light', 'dark']).optional(),
  activeCourseId: z.string().min(1).optional(),
  dailyXpGoal: z.number().int().min(10).max(500).optional(),
});

export const SubmitLessonSchema = z.object({
  lessonId: z.string().min(1),
  correctCount: z.number().int().min(0),
  totalCount: z.number().int().min(1),
  durationSeconds: z.number().int().min(1).max(7200),
  mistakes: z.array(z.string()).optional().default([]),
});

export const SubmitSrsReviewSchema = z.object({
  vocabularyId: z.string().min(1),
  quality: z.number().int().min(0).max(5), // SM-2 quality 0-5
  mode: z.enum(['flashcard', 'rapid_recall', 'dictation']).default('flashcard'),
});

export const UpdateUserSettingsSchema = z.object({
  displayName: z.string().trim().min(1).max(50).optional(),
  activeCourseId: z.string().min(1).optional(),
  dailyXpGoal: z.number().int().min(10).max(500).optional(),
  useStreakFreeze: z.boolean().optional(),
  buyStreakFreeze: z.boolean().optional(),
});

export type SubmitUnitTestInput = z.infer<typeof SubmitUnitTestSchema>;
export type SubmitCourseExamInput = z.infer<typeof SubmitCourseExamSchema>;
export type BossTurnInput = z.infer<typeof BossTurnSchema>;
export type SubmitErrorChallengeInput = z.infer<typeof SubmitErrorChallengeSchema>;
export type ImportCourseInput = z.infer<typeof ImportCourseSchema>;
export type ChingoConfigInput = z.infer<typeof ChingoConfigSchema>;
export type SubmitGameScoreInput = z.infer<typeof SubmitGameScoreSchema>;
export type StartCallInput = z.infer<typeof StartCallSchema>;
export type SendCallTurnInput = z.infer<typeof SendCallTurnSchema>;
export type EndCallInput = z.infer<typeof EndCallSchema>;
export type RegisterInput = z.infer<typeof RegisterSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;
export type SubmitLessonInput = z.infer<typeof SubmitLessonSchema>;
export type SubmitSrsReviewInput = z.infer<typeof SubmitSrsReviewSchema>;
export type UpdateUserSettingsInput = z.infer<typeof UpdateUserSettingsSchema>;
