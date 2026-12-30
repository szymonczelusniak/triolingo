import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { randomBytes, scryptSync } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import type { DataBucket } from '../packages/shared/src/types.js';
import { spanishCourse } from './seed-data/spanish.js';
import { polishCourse } from './seed-data/polish.js';
import { swedishCourse } from './seed-data/swedish.js';
import { koreanCourse } from './seed-data/korean.js';
import type { SeedCourse } from './seed-data/types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BUCKETS_DIR = path.join(__dirname, 'buckets');

function hashPassword(password: string): { hash: string; salt: string } {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

function formatDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

async function seedCourse(prisma: PrismaClient, courseData: SeedCourse) {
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
}

async function seedDevUsers(prisma: PrismaClient) {
  const today = new Date();
  const yesterday = new Date(today.getTime() - 1 * 24 * 60 * 60 * 1000);
  const twoDaysAgo = new Date(today.getTime() - 2 * 24 * 60 * 60 * 1000);
  const threeDaysAgo = new Date(today.getTime() - 3 * 24 * 60 * 60 * 1000);

  const devCreds = hashPassword('devpass123');
  const devUser = await prisma.userProfile.upsert({
    where: { email: 'dev@triolingo.test' },
    update: {},
    create: {
      id: 'dev-user-1',
      email: 'dev@triolingo.test',
      username: 'alex.dev',
      passwordHash: devCreds.hash,
      passwordSalt: devCreds.salt,
      displayName: 'Alex Dev (QA)',
      bio: 'QA & developer sandbox profile with pre-populated Spanish progress & SRS history.',
      nativeLanguage: 'English',
      cefrGoal: 'B2',
      avatarColor: '#4F46E5',
      preferredTheme: 'dark',
      role: 'developer',
      bucket: 'dev',
      activeCourseId: 'course-es',
      totalXp: 115,
      dailyXp: 25,
      dailyXpGoal: 50,
      streakDays: 4,
      longestStreak: 4,
      streakFreezes: 2,
      totalMinutesStudied: 34,
      lastStudyDate: formatDateKey(today),
    },
  });

  const devActivityCount = await prisma.dailyActivity.count({
    where: { userId: devUser.id },
  });
  if (devActivityCount === 0) {
    await prisma.dailyActivity.createMany({
      data: [
        {
          userId: devUser.id,
          dateKey: formatDateKey(threeDaysAgo),
          xpEarned: 30,
          minutesStudied: 10,
          lessonsCount: 1,
          reviewsCount: 4,
        },
        {
          userId: devUser.id,
          dateKey: formatDateKey(twoDaysAgo),
          xpEarned: 35,
          minutesStudied: 9,
          lessonsCount: 1,
          reviewsCount: 6,
        },
        {
          userId: devUser.id,
          dateKey: formatDateKey(yesterday),
          xpEarned: 25,
          minutesStudied: 8,
          lessonsCount: 0,
          reviewsCount: 8,
        },
        {
          userId: devUser.id,
          dateKey: formatDateKey(today),
          xpEarned: 25,
          minutesStudied: 7,
          lessonsCount: 1,
          reviewsCount: 2,
        },
      ],
    });
  }

  await prisma.userLessonProgress.upsert({
    where: {
      userId_lessonId: {
        userId: devUser.id,
        lessonId: 'es-u1-l1',
      },
    },
    update: {},
    create: {
      userId: devUser.id,
      lessonId: 'es-u1-l1',
      completed: true,
      bestScore: 92,
      attempts: 1,
      totalCorrect: 6,
      totalAnswered: 7,
      lastCompletedAt: today,
    },
  });

  const devDueVocab = ['es-v1', 'es-v2', 'es-v3', 'es-v4', 'es-v5', 'es-v6'];
  for (const vocabularyId of devDueVocab) {
    await prisma.srsState.upsert({
      where: {
        userId_vocabularyId: {
          userId: devUser.id,
          vocabularyId,
        },
      },
      update: {},
      create: {
        userId: devUser.id,
        vocabularyId,
        easeFactor: 2.5,
        intervalDays: 1,
        repetitions: 1,
        retentionStrength: 62,
        nextReviewAt: new Date(today.getTime() - 60 * 60 * 1000),
        lastReviewedAt: yesterday,
        totalReviews: 2,
        correctReviews: 2,
      },
    });
  }

  // Secondary Polish QA user in Dev bucket
  const qaCreds = hashPassword('qapass123');
  const qaUser = await prisma.userProfile.upsert({
    where: { email: 'qa.polish@triolingo.test' },
    update: {},
    create: {
      id: 'dev-user-2',
      email: 'qa.polish@triolingo.test',
      username: 'kasia.qa',
      passwordHash: qaCreds.hash,
      passwordSalt: qaCreds.salt,
      displayName: 'Kasia QA',
      bio: 'Testing Polish diacritics, Instrumental/Accusative notes, and audio dictation.',
      nativeLanguage: 'English',
      cefrGoal: 'B1',
      avatarColor: '#FF6B4A',
      preferredTheme: 'light',
      role: 'learner',
      bucket: 'dev',
      activeCourseId: 'course-pl',
      totalXp: 65,
      dailyXp: 35,
      dailyXpGoal: 30,
      streakDays: 2,
      longestStreak: 2,
      streakFreezes: 1,
      totalMinutesStudied: 22,
      lastStudyDate: formatDateKey(today),
    },
  });

  await prisma.userLessonProgress.upsert({
    where: {
      userId_lessonId: {
        userId: qaUser.id,
        lessonId: 'pl-u1-l1',
      },
    },
    update: {},
    create: {
      userId: qaUser.id,
      lessonId: 'pl-u1-l1',
      completed: true,
      bestScore: 100,
      attempts: 1,
      totalCorrect: 7,
      totalAnswered: 7,
      lastCompletedAt: today,
    },
  });

  for (const vocabularyId of ['pl-v1', 'pl-v2', 'pl-v3', 'pl-v4']) {
    await prisma.srsState.upsert({
      where: {
        userId_vocabularyId: {
          userId: qaUser.id,
          vocabularyId,
        },
      },
      update: {},
      create: {
        userId: qaUser.id,
        vocabularyId,
        easeFactor: 2.5,
        intervalDays: 1,
        repetitions: 1,
        retentionStrength: 68,
        nextReviewAt: new Date(today.getTime() - 30 * 60 * 1000),
        lastReviewedAt: yesterday,
        totalReviews: 1,
        correctReviews: 1,
      },
    });
  }

  // 3rd Dedicated AI Assistant QA account in Dev bucket (isolated from Alex Dev & Kasia QA)
  const aiCreds = hashPassword('aipass123');
  const aiUser = await prisma.userProfile.upsert({
    where: { email: 'ai.agent@triolingo.test' },
    update: {},
    create: {
      id: 'dev-user-ai',
      email: 'ai.agent@triolingo.test',
      username: 'ai.qa.agent',
      passwordHash: aiCreds.hash,
      passwordSalt: aiCreds.salt,
      displayName: 'AI Agent QA (Automated)',
      bio: 'Dedicated AI agent testing account — separate from user QA profiles so automated checks never touch your state.',
      nativeLanguage: 'English',
      cefrGoal: 'B2',
      avatarColor: '#8B5CF6',
      preferredTheme: 'dark',
      role: 'developer',
      bucket: 'dev',
      activeCourseId: 'course-es',
      totalXp: 115,
      dailyXp: 25,
      dailyXpGoal: 50,
      streakDays: 4,
      longestStreak: 4,
      streakFreezes: 2,
      totalMinutesStudied: 30,
      lastStudyDate: formatDateKey(today),
    },
  });

  await prisma.userLessonProgress.upsert({
    where: {
      userId_lessonId: {
        userId: aiUser.id,
        lessonId: 'es-u1-l1',
      },
    },
    update: {},
    create: {
      userId: aiUser.id,
      lessonId: 'es-u1-l1',
      completed: true,
      bestScore: 95,
      attempts: 1,
      totalCorrect: 6,
      totalAnswered: 7,
      lastCompletedAt: today,
    },
  });

  for (const vocabularyId of devDueVocab) {
    await prisma.srsState.upsert({
      where: {
        userId_vocabularyId: {
          userId: aiUser.id,
          vocabularyId,
        },
      },
      update: {},
      create: {
        userId: aiUser.id,
        vocabularyId,
        easeFactor: 2.5,
        intervalDays: 1,
        repetitions: 1,
        retentionStrength: 62,
        nextReviewAt: new Date(today.getTime() - 60 * 60 * 1000),
        lastReviewedAt: yesterday,
        totalReviews: 1,
        correctReviews: 1,
      },
    });
  }

  // Deterministic 12-week Korean study history for dev-user-1 so /stats heatmap & diagnostics render meaningfully
  for (let i = 0; i < 84; i++) {
    if (i % 7 === 3 && i > 10) continue; // realistic rest day
    const d = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
    const key = formatDateKey(d);
    const xp = ((i * 17) % 95) + 15;
    const mins = Math.max(5, Math.round(xp / 3.5));
    await prisma.dailyActivity.upsert({
      where: { userId_dateKey: { userId: 'dev-user-1', dateKey: key } },
      update: {},
      create: {
        userId: 'dev-user-1',
        dateKey: key,
        xpEarned: xp,
        minutesStudied: mins,
        lessonsCount: xp > 55 ? 2 : 1,
        reviewsCount: Math.round(xp / 6),
      },
    });
  }

  const starterJamo: Array<{ jamo: string; category: string; accuracy: number }> = [
    { jamo: 'ㄱ', category: 'basic_consonant', accuracy: 92 },
    { jamo: 'ㄴ', category: 'basic_consonant', accuracy: 88 },
    { jamo: 'ㄷ', category: 'basic_consonant', accuracy: 81 },
    { jamo: 'ㅁ', category: 'basic_consonant', accuracy: 90 },
    { jamo: 'ㅂ', category: 'basic_consonant', accuracy: 76 },
    { jamo: 'ㅏ', category: 'basic_vowel', accuracy: 94 },
    { jamo: 'ㅓ', category: 'basic_vowel', accuracy: 85 },
    { jamo: 'ㅗ', category: 'basic_vowel', accuracy: 87 },
    { jamo: 'ㅜ', category: 'basic_vowel', accuracy: 82 },
    { jamo: 'ㅣ', category: 'basic_vowel', accuracy: 95 },
  ];
  for (const item of starterJamo) {
    await prisma.hangulMastery.upsert({
      where: { userId_jamo: { userId: 'dev-user-1', jamo: item.jamo } },
      update: {},
      create: {
        userId: 'dev-user-1',
        jamo: item.jamo,
        category: item.category,
        practiceCount: 2,
        bestAccuracy: item.accuracy,
        mastered: item.accuracy >= 70,
        lastPracticedAt: yesterday,
      },
    });
  }

  const existingLogs = await prisma.hangameSandboxLog.count({ where: { userId: 'dev-user-1' } });
  if (existingLogs === 0) {
    await prisma.hangameSandboxLog.create({
      data: {
        userId: 'dev-user-1',
        mode: 'listen_write',
        contentType: 'words',
        completedCount: 12,
        correctCount: 9,
        streakBest: 4,
        durationSeconds: 190,
        xpEarned: 20,
        missedJson: JSON.stringify([
          { itemId: 'word:ko-v3', target: '죄송합니다', userAnswer: '제송합니다' },
          { itemId: 'word:ko-v50', target: '지하철', userAnswer: '지하절' },
          { itemId: 'word:ko-v51', target: '환승', userAnswer: '환성' },
        ]),
      },
    });
  }
}

async function seedLiveStarterUser(prisma: PrismaClient) {
  // Clean, authentic personal account with zero mock progress so you start fresh
  const creds = hashPassword('triolingo2026');
  await prisma.userProfile.upsert({
    where: { email: 'szymon@triolingo.app' },
    update: {},
    create: {
      id: 'live-user-szymon',
      email: 'szymon@triolingo.app',
      username: 'szymon',
      passwordHash: creds.hash,
      passwordSalt: creds.salt,
      displayName: 'Szymon',
      bio: 'Personal real-data profile — building authentic Spanish & Polish fluency from day one.',
      nativeLanguage: 'Polish',
      cefrGoal: 'B2',
      avatarColor: '#10B981',
      preferredTheme: 'light',
      role: 'learner',
      bucket: 'live',
      activeCourseId: 'course-es',
      totalXp: 0,
      dailyXp: 0,
      dailyXpGoal: 50,
      streakDays: 0,
      longestStreak: 0,
      streakFreezes: 2,
      totalMinutesStudied: 0,
      lastStudyDate: null,
    },
  });
}

export async function seedBucket(bucket: DataBucket) {
  mkdirSync(BUCKETS_DIR, { recursive: true });
  const dbPath = path.join(BUCKETS_DIR, bucket === 'dev' ? 'dev.db' : 'live.db');
  const prisma = new PrismaClient({
    datasources: { db: { url: `file:${dbPath}` } },
  });

  try {
    console.log(`Seeding [${bucket.toUpperCase()}] bucket at ${dbPath}...`);
    await seedCourse(prisma, spanishCourse);
    await seedCourse(prisma, polishCourse);
    await seedCourse(prisma, swedishCourse);
    await seedCourse(prisma, koreanCourse);

    if (bucket === 'dev') {
      await seedDevUsers(prisma);
    } else {
      await seedLiveStarterUser(prisma);
    }
    console.log(`Seed [${bucket.toUpperCase()}] completed successfully.`);
  } finally {
    await prisma.$disconnect();
  }
}

export async function main() {
  const arg = process.argv[2];
  if (arg === 'dev' || arg === 'live') {
    await seedBucket(arg);
  } else {
    await seedBucket('dev');
    await seedBucket('live');
  }
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith('seed.ts')
) {
  main().catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  });
}
