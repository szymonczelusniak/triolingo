import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import type { PrismaClient, UserProfile } from '@prisma/client';
import {
  BossTurnSchema,
  calculateSm2,
  ChingoConfigSchema,
  DataBucketSchema,
  EndCallSchema,
  evaluateTypedAnswer,
  ImportCourseSchema,
  LoginSchema,
  MarkWordKnownSchema,
  RegisterSchema,
  SendCallTurnSchema,
  StartCallSchema,
  SubmitCourseExamSchema,
  SubmitErrorChallengeSchema,
  SubmitGameScoreSchema,
  SubmitLessonSchema,
  SubmitSrsReviewSchema,
  SubmitUnitTestSchema,
  UpdateProfileSchema,
  UpdateUserSettingsSchema,
  type CallScenario,
  type CefrLevel,
  type DataBucket,
  type DemoAccountPreset,
  type VocabularyItemDTO,
} from '@triolingo/shared';
import { getPrismaForBucket } from './buckets.js';
import {
  buildCourseExam,
  buildUnitTest,
  COURSE_EXAM_PASS_THRESHOLD,
  evaluateBossTurn,
  evaluateErrorChallenge,
  evaluateWritingHeuristic,
  getBossById,
  getBossScenarios,
  getErrorChallengeById,
  getErrorChallenges,
  UNIT_TEST_PASS_THRESHOLD,
} from './challenges.js';
import { generateChingoOpening, generateChingoReply } from './chingo.js';
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from './crypto.js';
import {
  buildCourseLibrary,
  buildCoursesList,
  buildLessonDetail,
  buildUserStats,
  computeKnownStatus,
  formatDateKey,
  importCourseToDb,
  mapSrsState,
  mapUserProfile,
  parseChingoConfig,
} from './services.js';

interface AuthedRequest extends Request {
  authUser?: UserProfile;
  authBucket?: DataBucket;
  db?: PrismaClient;
  sessionTokenHash?: string;
}

const SESSION_TTL_DAYS = 30;

const DEV_DEMO_ACCOUNTS: DemoAccountPreset[] = [
  {
    email: 'dev@triolingo.test',
    password: 'devpass123',
    displayName: 'Alex Dev (QA)',
    role: 'developer',
    description: 'Spanish A1 progress, 4-day streak, 115 XP, 6 due SRS cards',
  },
  {
    email: 'qa.polish@triolingo.test',
    password: 'qapass123',
    displayName: 'Kasia QA',
    role: 'learner',
    description: 'Polish A1 progress, 2-day streak, 65 XP, 4 due Polish cards',
  },
  {
    email: 'ai.agent@triolingo.test',
    password: 'aipass123',
    displayName: 'AI Agent QA (Automated)',
    role: 'developer',
    description: 'Dedicated AI testing profile (isolated from Alex Dev & Kasia QA)',
  },
];

function parseBucketHeader(req: Request): DataBucket {
  const headerVal = req.header('x-triolingo-bucket');
  const queryVal = typeof req.query.bucket === 'string' ? req.query.bucket : undefined;
  const parsed = DataBucketSchema.safeParse(headerVal ?? queryVal);
  return parsed.success ? parsed.data : 'live';
}

function extractBearerToken(req: Request): string | null {
  const auth = req.header('authorization');
  if (!auth) return null;
  const [scheme, token] = auth.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null;
  return token.trim();
}

async function createSessionForUser(
  prisma: PrismaClient,
  user: UserProfile,
  bucket: DataBucket,
  userAgent?: string
) {
  const { rawToken, tokenHash } = generateSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  await prisma.session.create({
    data: {
      tokenHash,
      userId: user.id,
      bucket,
      userAgent: userAgent ?? null,
      expiresAt,
    },
  });
  return rawToken;
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const rawToken = extractBearerToken(req);
    if (!rawToken) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const bucket = parseBucketHeader(req);
    const db = getPrismaForBucket(bucket);
    const tokenHash = hashSessionToken(rawToken);

    const session = await db.session.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!session || session.expiresAt <= new Date() || session.bucket !== bucket) {
      res.status(401).json({ error: 'Session expired or invalid for this data bucket' });
      return;
    }

    req.authUser = session.user;
    req.authBucket = bucket;
    req.db = db;
    req.sessionTokenHash = tokenHash;
    next();
  } catch (err) {
    next(err);
  }
}

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'triolingo-api',
      buckets: ['live', 'dev'],
      timestamp: new Date().toISOString(),
    });
  });

  // Public demo presets ONLY for Testing & Development bucket
  app.get('/api/auth/demo-accounts', (_req, res) => {
    res.json({
      bucket: 'dev',
      accounts: DEV_DEMO_ACCOUNTS,
    });
  });

  app.post('/api/auth/register', async (req, res, next) => {
    try {
      const parsed = RegisterSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
        return;
      }

      const {
        email,
        password,
        displayName,
        username,
        nativeLanguage,
        cefrGoal,
        activeCourseId,
        dailyXpGoal,
        bio,
        avatarColor,
        bucket,
      } = parsed.data;

      const db = getPrismaForBucket(bucket);

      const [existingEmail, existingUsername, courseExists] = await Promise.all([
        db.userProfile.findUnique({ where: { email } }),
        db.userProfile.findUnique({ where: { username } }),
        db.course.findUnique({ where: { id: activeCourseId } }),
      ]);

      if (existingEmail) {
        res.status(409).json({ error: `An account with ${email} already exists in the ${bucket} bucket.` });
        return;
      }
      if (existingUsername) {
        res.status(409).json({ error: `Username "${username}" is already taken.` });
        return;
      }
      if (!courseExists) {
        res.status(400).json({ error: 'Selected starting course not found' });
        return;
      }

      const { hash, salt } = hashPassword(password);
      const user = await db.userProfile.create({
        data: {
          email,
          username,
          passwordHash: hash,
          passwordSalt: salt,
          displayName,
          bio,
          nativeLanguage,
          cefrGoal,
          avatarColor,
          role: bucket === 'dev' ? 'developer' : 'learner',
          bucket,
          activeCourseId,
          dailyXpGoal,
          streakFreezes: 2,
        },
      });

      const token = await createSessionForUser(
        db,
        user,
        bucket,
        req.header('user-agent')
      );
      const stats = await buildUserStats(db, user.id, bucket);

      res.status(201).json({
        token,
        bucket,
        user: mapUserProfile(user, bucket),
        stats,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/login', async (req, res, next) => {
    try {
      const parsed = LoginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
        return;
      }

      const { email, password, bucket } = parsed.data;
      const db = getPrismaForBucket(bucket);

      const user = await db.userProfile.findUnique({ where: { email } });
      if (!user || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
        res.status(401).json({ error: 'Invalid email or password for this data bucket' });
        return;
      }

      const token = await createSessionForUser(
        db,
        user,
        bucket,
        req.header('user-agent')
      );
      const stats = await buildUserStats(db, user.id, bucket);

      res.json({
        token,
        bucket,
        user: mapUserProfile(user, bucket),
        stats,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/auth/logout', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      await req.db!.session.deleteMany({
        where: { tokenHash: req.sessionTokenHash! },
      });
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const user = req.authUser!;
      const bucket = req.authBucket!;
      const stats = await buildUserStats(req.db!, user.id, bucket);
      res.json({
        bucket,
        user: mapUserProfile(user, bucket),
        stats,
      });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/auth/profile', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const parsed = UpdateProfileSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
        return;
      }

      const db = req.db!;
      const user = req.authUser!;
      const bucket = req.authBucket!;

      if (parsed.data.username && parsed.data.username !== user.username) {
        const taken = await db.userProfile.findUnique({
          where: { username: parsed.data.username },
        });
        if (taken) {
          res.status(409).json({ error: `Username "${parsed.data.username}" is already taken.` });
          return;
        }
      }

      if (parsed.data.activeCourseId) {
        const course = await db.course.findUnique({
          where: { id: parsed.data.activeCourseId },
        });
        if (!course) {
          res.status(404).json({ error: 'Course not found' });
          return;
        }
      }

      const updated = await db.userProfile.update({
        where: { id: user.id },
        data: parsed.data,
      });
      const stats = await buildUserStats(db, updated.id, bucket);

      res.json({
        user: mapUserProfile(updated, bucket),
        stats,
      });
    } catch (err) {
      next(err);
    }
  });

  // Protected Domain Routes (strictly user + bucket scoped)
  app.get('/api/courses', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const courses = await buildCoursesList(req.db!, req.authUser!.id);
      res.json({ courses });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/library', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const library = await buildCourseLibrary(req.db!, req.authUser!.id);
      res.json({ library });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/library/import', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const parsed = ImportCourseSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid course template', details: parsed.error.flatten() });
        return;
      }

      const course = await importCourseToDb(req.db!, parsed.data);
      res.status(201).json({ course });
    } catch (err) {
      next(err);
    }
  });

  app.get(
    '/api/courses/:courseId/vocabulary',
    requireAuth,
    async (req: AuthedRequest, res, next) => {
      try {
        const courseId = String(req.params.courseId);
        const [items, completedProgress] = await Promise.all([
          req.db!.vocabularyItem.findMany({
            where: { courseId },
            include: {
              srsStates: { where: { userId: req.authUser!.id } },
            },
            orderBy: { id: 'asc' },
          }),
          req.db!.userLessonProgress.findMany({
            where: { userId: req.authUser!.id, completed: true },
            select: { lessonId: true },
          }),
        ]);
        const completedLessonIds = new Set(completedProgress.map((p) => p.lessonId));

        const vocabulary: VocabularyItemDTO[] = items.map((v) => {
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
            knownStatus: computeKnownStatus(
              srs,
              Boolean(v.lessonId && completedLessonIds.has(v.lessonId))
            ),
          };
        });

        res.json({ vocabulary });
      } catch (err) {
        next(err);
      }
    }
  );

  app.get('/api/lessons/:lessonId', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const lesson = await buildLessonDetail(
        req.db!,
        String(req.params.lessonId),
        req.authUser!.id
      );
      if (!lesson) {
        res.status(404).json({ error: 'Lesson not found' });
        return;
      }

      // Enforce unit lock if previous unit's Unit Test has not been passed
      const courses = await buildCoursesList(req.db!, req.authUser!.id);
      const course = courses.find((c) => c.id === lesson.courseId);
      const unit = course?.units.find((u) => u.id === lesson.unitId);
      if (unit?.locked) {
        res.status(403).json({
          error: unit.lockReason ?? 'Unit is locked. Pass the previous Unit Test first.',
        });
        return;
      }

      res.json({ lesson });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/exercises/check', (req, res) => {
    const { input, expected, acceptedAnswers } = req.body ?? {};
    if (typeof input !== 'string' || typeof expected !== 'string') {
      res.status(400).json({ error: 'Invalid input or expected answer' });
      return;
    }
    const result = evaluateTypedAnswer(
      input,
      expected,
      Array.isArray(acceptedAnswers) ? acceptedAnswers : []
    );
    res.json(result);
  });

  app.post('/api/lessons/submit', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const parsed = SubmitLessonSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
        return;
      }

      const db = req.db!;
      const user = req.authUser!;
      const bucket = req.authBucket!;
      const { lessonId, correctCount, totalCount, durationSeconds } = parsed.data;

      const lesson = await db.lesson.findUnique({
        where: { id: lessonId },
        include: { vocabulary: true },
      });

      if (!lesson) {
        res.status(404).json({ error: 'Lesson not found' });
        return;
      }

      const scorePercent = Math.min(
        100,
        Math.round((Math.min(correctCount, totalCount) / totalCount) * 100)
      );
      const earnedXp = Math.max(
        10,
        Math.round(lesson.xpReward * (0.5 + 0.5 * (scorePercent / 100)))
      );
      const minutesToAdd = Math.max(1, Math.round(durationSeconds / 60));

      const existingProgress = await db.userLessonProgress.findUnique({
        where: {
          userId_lessonId: {
            userId: user.id,
            lessonId,
          },
        },
      });

      await db.userLessonProgress.upsert({
        where: {
          userId_lessonId: {
            userId: user.id,
            lessonId,
          },
        },
        update: {
          completed: true,
          bestScore: Math.max(existingProgress?.bestScore ?? 0, scorePercent),
          attempts: { increment: 1 },
          totalCorrect: { increment: Math.min(correctCount, totalCount) },
          totalAnswered: { increment: totalCount },
          lastCompletedAt: new Date(),
        },
        create: {
          userId: user.id,
          lessonId,
          completed: true,
          bestScore: scorePercent,
          attempts: 1,
          totalCorrect: Math.min(correctCount, totalCount),
          totalAnswered: totalCount,
          lastCompletedAt: new Date(),
        },
      });

      let newlyUnlockedVocab = 0;
      const now = new Date();
      for (const vocab of lesson.vocabulary) {
        const existingSrs = await db.srsState.findUnique({
          where: {
            userId_vocabularyId: {
              userId: user.id,
              vocabularyId: vocab.id,
            },
          },
        });
        if (!existingSrs) {
          newlyUnlockedVocab += 1;
          await db.srsState.create({
            data: {
              userId: user.id,
              vocabularyId: vocab.id,
              easeFactor: 2.5,
              intervalDays: 1,
              repetitions: 1,
              retentionStrength: 60,
              nextReviewAt: now,
              lastReviewedAt: now,
              totalReviews: 1,
              correctReviews: 1,
            },
          });
        }
      }

      const todayKey = formatDateKey(now);
      const yesterdayKey = formatDateKey(new Date(now.getTime() - 24 * 60 * 60 * 1000));

      let nextStreak = user.streakDays;
      let nextFreezes = user.streakFreezes;
      if (user.lastStudyDate === todayKey) {
        // Already studied today
      } else if (user.lastStudyDate === yesterdayKey || !user.lastStudyDate) {
        nextStreak += 1;
      } else if (user.streakFreezes > 0) {
        nextFreezes -= 1;
        nextStreak += 1;
      } else {
        nextStreak = 1;
      }

      const nextDailyXp =
        user.lastStudyDate === todayKey ? user.dailyXp + earnedXp : earnedXp;

      await db.userProfile.update({
        where: { id: user.id },
        data: {
          totalXp: { increment: earnedXp },
          dailyXp: nextDailyXp,
          streakDays: nextStreak,
          longestStreak: Math.max(user.longestStreak, nextStreak),
          streakFreezes: nextFreezes,
          totalMinutesStudied: { increment: minutesToAdd },
          lastStudyDate: todayKey,
        },
      });

      await db.dailyActivity.upsert({
        where: {
          userId_dateKey: {
            userId: user.id,
            dateKey: todayKey,
          },
        },
        update: {
          xpEarned: { increment: earnedXp },
          minutesStudied: { increment: minutesToAdd },
          lessonsCount: { increment: 1 },
        },
        create: {
          userId: user.id,
          dateKey: todayKey,
          xpEarned: earnedXp,
          minutesStudied: minutesToAdd,
          lessonsCount: 1,
          reviewsCount: 0,
        },
      });

      const stats = await buildUserStats(db, user.id, bucket);
      res.json({
        scorePercent,
        earnedXp,
        newlyUnlockedVocab,
        stats,
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/srs/queue', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const db = req.db!;
      const user = req.authUser!;
      const courseId =
        typeof req.query.courseId === 'string' && req.query.courseId
          ? req.query.courseId
          : user.activeCourseId;

      const items = await db.vocabularyItem.findMany({
        where: { courseId },
        include: {
          srsStates: {
            where: { userId: user.id },
          },
        },
        orderBy: { id: 'asc' },
      });

      const now = new Date();
      const mapped: VocabularyItemDTO[] = items.map((v) => ({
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
        srsState: v.srsStates[0] ? mapSrsState(v.srsStates[0]) : null,
      }));

      const dueItems = mapped.filter(
        (v) => v.srsState && new Date(v.srsState.nextReviewAt) <= now
      );
      const upcomingItems = [
        ...mapped
          .filter((v) => v.srsState && new Date(v.srsState.nextReviewAt) > now)
          .sort(
            (a, b) =>
              new Date(a.srsState!.nextReviewAt).getTime() -
              new Date(b.srsState!.nextReviewAt).getTime()
          ),
        ...mapped.filter((v) => !v.srsState),
      ];

      res.json({
        courseId,
        dueCount: dueItems.length,
        totalCount: mapped.length,
        dueItems,
        upcomingItems,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/srs/review', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const parsed = SubmitSrsReviewSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
        return;
      }

      const db = req.db!;
      const user = req.authUser!;
      const bucket = req.authBucket!;
      const { vocabularyId, quality } = parsed.data;

      const vocab = await db.vocabularyItem.findUnique({
        where: { id: vocabularyId },
      });
      if (!vocab) {
        res.status(404).json({ error: 'Vocabulary item not found' });
        return;
      }

      const existing = await db.srsState.findUnique({
        where: {
          userId_vocabularyId: {
            userId: user.id,
            vocabularyId,
          },
        },
      });

      const now = new Date();
      const sm2 = calculateSm2({
        easeFactor: existing?.easeFactor ?? 2.5,
        intervalDays: existing?.intervalDays ?? 1,
        repetitions: existing?.repetitions ?? 0,
        quality,
        now,
      });

      const isCorrect = quality >= 3;
      const updatedSrs = await db.srsState.upsert({
        where: {
          userId_vocabularyId: {
            userId: user.id,
            vocabularyId,
          },
        },
        update: {
          easeFactor: sm2.easeFactor,
          intervalDays: sm2.intervalDays,
          repetitions: sm2.repetitions,
          retentionStrength: sm2.retentionStrength,
          nextReviewAt: sm2.nextReviewAt,
          lastReviewedAt: now,
          totalReviews: { increment: 1 },
          correctReviews: { increment: isCorrect ? 1 : 0 },
        },
        create: {
          userId: user.id,
          vocabularyId,
          easeFactor: sm2.easeFactor,
          intervalDays: sm2.intervalDays,
          repetitions: sm2.repetitions,
          retentionStrength: sm2.retentionStrength,
          nextReviewAt: sm2.nextReviewAt,
          lastReviewedAt: now,
          totalReviews: 1,
          correctReviews: isCorrect ? 1 : 0,
        },
      });

      const xpEarned = isCorrect ? 5 : 2;
      const todayKey = formatDateKey(now);
      const nextDailyXp =
        user.lastStudyDate === todayKey ? user.dailyXp + xpEarned : xpEarned;

      await db.userProfile.update({
        where: { id: user.id },
        data: {
          totalXp: { increment: xpEarned },
          dailyXp: nextDailyXp,
          totalMinutesStudied: { increment: 1 },
          lastStudyDate: todayKey,
        },
      });

      await db.dailyActivity.upsert({
        where: {
          userId_dateKey: {
            userId: user.id,
            dateKey: todayKey,
          },
        },
        update: {
          xpEarned: { increment: xpEarned },
          reviewsCount: { increment: 1 },
        },
        create: {
          userId: user.id,
          dateKey: todayKey,
          xpEarned,
          minutesStudied: 1,
          lessonsCount: 0,
          reviewsCount: 1,
        },
      });

      const stats = await buildUserStats(db, user.id, bucket);
      res.json({
        srsState: mapSrsState(updatedSrs),
        xpEarned,
        stats,
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/stats', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const stats = await buildUserStats(
        req.db!,
        req.authUser!.id,
        req.authBucket!
      );
      res.json({ stats });
    } catch (err) {
      next(err);
    }
  });

  app.patch('/api/stats/settings', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const parsed = UpdateUserSettingsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
        return;
      }

      const db = req.db!;
      const user = req.authUser!;
      const bucket = req.authBucket!;
      const data: Record<string, unknown> = {};

      if (parsed.data.displayName !== undefined) {
        data.displayName = parsed.data.displayName;
      }
      if (parsed.data.activeCourseId !== undefined) {
        const course = await db.course.findUnique({
          where: { id: parsed.data.activeCourseId },
        });
        if (!course) {
          res.status(404).json({ error: 'Course not found' });
          return;
        }
        data.activeCourseId = parsed.data.activeCourseId;
      }
      if (parsed.data.dailyXpGoal !== undefined) {
        data.dailyXpGoal = parsed.data.dailyXpGoal;
      }
      if (parsed.data.buyStreakFreeze) {
        if (user.totalXp < 50) {
          res.status(400).json({ error: 'Need at least 50 XP to buy a Streak Freeze' });
          return;
        }
        data.totalXp = user.totalXp - 50;
        data.streakFreezes = user.streakFreezes + 1;
      }

      await db.userProfile.update({
        where: { id: user.id },
        data,
      });

      const stats = await buildUserStats(db, user.id, bucket);
      res.json({ stats });
    } catch (err) {
      next(err);
    }
  });

  // Chingo Live Speaking Call Routes
  app.post('/api/call/start', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const parsed = StartCallSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
        return;
      }

      const db = req.db!;
      const user = req.authUser!;
      const { courseId, scenario, cefrLevel } = parsed.data;

      const course = await db.course.findUnique({ where: { id: courseId } });
      if (!course) {
        res.status(404).json({ error: 'Course not found' });
        return;
      }

      const chingoConfig = parseChingoConfig(user.chingoConfigJson);
      const opening = await generateChingoOpening({
        courseName: course.name,
        languageCode: course.code,
        scenario,
        cefrLevel,
        personality: chingoConfig.personality,
        nickname: chingoConfig.nickname,
      });
      const session = await db.callSession.create({
        data: {
          userId: user.id,
          courseId: course.id,
          languageCode: course.code,
          scenario,
          cefrLevel,
          status: 'active',
          turns: {
            create: {
              order: 1,
              role: 'chingo',
              text: opening.text,
              translation: opening.translation,
              interrupted: false,
            },
          },
        },
        include: {
          turns: { orderBy: { order: 'asc' } },
        },
      });

      res.status(201).json({
        session: {
          ...session,
          startedAt: session.startedAt.toISOString(),
          endedAt: session.endedAt ? session.endedAt.toISOString() : null,
          turns: session.turns.map((t) => ({
            ...t,
            role: t.role as 'user' | 'chingo',
            translation: t.translation ?? undefined,
            correction: t.correction ?? undefined,
            createdAt: t.createdAt.toISOString(),
          })),
        },
        suggestedReplies: opening.suggestedReplies,
        engine: opening.engine,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/call/turn', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const parsed = SendCallTurnSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
        return;
      }

      const db = req.db!;
      const user = req.authUser!;
      const { sessionId, transcript, interruptedPrevious, interruptedChingoText } =
        parsed.data;

      const session = await db.callSession.findUnique({
        where: { id: sessionId },
        include: { turns: { orderBy: { order: 'asc' } } },
      });

      if (!session || session.userId !== user.id) {
        res.status(404).json({ error: 'Call session not found' });
        return;
      }
      if (session.status !== 'active') {
        res.status(400).json({ error: 'Call session has already ended' });
        return;
      }

      // If the user interrupted Chingo mid-sentence, mark Chingo's last turn as interrupted
      if (interruptedPrevious) {
        const lastChingoTurn = [...session.turns]
          .reverse()
          .find((t) => t.role === 'chingo');
        if (lastChingoTurn) {
          await db.callTurn.update({
            where: { id: lastChingoTurn.id },
            data: {
              interrupted: true,
              ...(interruptedChingoText ? { text: interruptedChingoText } : {}),
            },
          });
        }
      }

      const nextOrder =
        session.turns.length > 0
          ? session.turns[session.turns.length - 1].order + 1
          : 1;

      const userTurn = await db.callTurn.create({
        data: {
          sessionId: session.id,
          order: nextOrder,
          role: 'user',
          text: transcript,
        },
      });

      const course = await db.course.findUnique({
        where: { id: session.courseId },
        select: { name: true },
      });
      const chingoConfig = parseChingoConfig(user.chingoConfigJson);
      const userTurnsCount = session.turns.filter((t) => t.role === 'user').length + 1;
      const reply = await generateChingoReply({
        courseName: course?.name ?? session.languageCode,
        languageCode: session.languageCode,
        scenario: session.scenario as CallScenario,
        cefrLevel: session.cefrLevel as CefrLevel,
        personality: chingoConfig.personality,
        nickname: chingoConfig.nickname,
        transcript,
        interruptedPrevious,
        interruptedChingoText,
        turnCount: userTurnsCount,
        history: session.turns.map((t) => ({ role: t.role, text: t.text })),
      });

      const chingoTurn = await db.callTurn.create({
        data: {
          sessionId: session.id,
          order: nextOrder + 1,
          role: 'chingo',
          text: reply.text,
          translation: reply.translation,
          correction: reply.correction ?? null,
          interrupted: false,
        },
      });

      res.json({
        sessionId: session.id,
        userTurn: {
          ...userTurn,
          role: 'user' as const,
          translation: undefined,
          correction: undefined,
          createdAt: userTurn.createdAt.toISOString(),
        },
        chingoTurn: {
          ...chingoTurn,
          role: 'chingo' as const,
          translation: chingoTurn.translation ?? undefined,
          correction: chingoTurn.correction ?? undefined,
          createdAt: chingoTurn.createdAt.toISOString(),
        },
        suggestedReplies: reply.suggestedReplies,
        detectedTopic: reply.detectedTopic,
        engine: reply.engine,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/call/end', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const parsed = EndCallSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
        return;
      }

      const db = req.db!;
      const user = req.authUser!;
      const bucket = req.authBucket!;
      const { sessionId, durationSeconds } = parsed.data;

      const session = await db.callSession.findUnique({
        where: { id: sessionId },
        include: { turns: { orderBy: { order: 'asc' } } },
      });

      if (!session || session.userId !== user.id) {
        res.status(404).json({ error: 'Call session not found' });
        return;
      }

      if (session.status === 'ended') {
        const stats = await buildUserStats(db, user.id, bucket);
        res.json({ session, xpEarned: session.xpEarned, stats });
        return;
      }

      const userTurns = session.turns.filter((t) => t.role === 'user').length;
      const xpEarned = userTurns > 0 ? Math.min(60, 10 + userTurns * 8) : 5;
      const minutesToAdd = Math.max(1, Math.round(durationSeconds / 60));

      const endedSession = await db.callSession.update({
        where: { id: session.id },
        data: {
          status: 'ended',
          durationSeconds,
          xpEarned,
          endedAt: new Date(),
        },
        include: { turns: { orderBy: { order: 'asc' } } },
      });

      const now = new Date();
      const todayKey = formatDateKey(now);
      const yesterdayKey = formatDateKey(new Date(now.getTime() - 24 * 60 * 60 * 1000));

      let nextStreak = user.streakDays;
      if (user.lastStudyDate === todayKey) {
        // already counted today
      } else if (user.lastStudyDate === yesterdayKey || !user.lastStudyDate) {
        nextStreak += 1;
      } else {
        nextStreak = Math.max(1, user.streakDays);
      }

      const nextDailyXp =
        user.lastStudyDate === todayKey ? user.dailyXp + xpEarned : xpEarned;

      await db.userProfile.update({
        where: { id: user.id },
        data: {
          totalXp: { increment: xpEarned },
          dailyXp: nextDailyXp,
          streakDays: nextStreak,
          longestStreak: Math.max(user.longestStreak, nextStreak),
          totalMinutesStudied: { increment: minutesToAdd },
          lastStudyDate: todayKey,
        },
      });

      await db.dailyActivity.upsert({
        where: {
          userId_dateKey: {
            userId: user.id,
            dateKey: todayKey,
          },
        },
        update: {
          xpEarned: { increment: xpEarned },
          minutesStudied: { increment: minutesToAdd },
        },
        create: {
          userId: user.id,
          dateKey: todayKey,
          xpEarned,
          minutesStudied: minutesToAdd,
          lessonsCount: 0,
          reviewsCount: 0,
        },
      });

      const stats = await buildUserStats(db, user.id, bucket);
      res.json({
        session: {
          ...endedSession,
          startedAt: endedSession.startedAt.toISOString(),
          endedAt: endedSession.endedAt ? endedSession.endedAt.toISOString() : null,
          turns: endedSession.turns.map((t) => ({
            ...t,
            role: t.role as 'user' | 'chingo',
            translation: t.translation ?? undefined,
            correction: t.correction ?? undefined,
            createdAt: t.createdAt.toISOString(),
          })),
        },
        xpEarned,
        stats,
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/call/history', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const sessions = await req.db!.callSession.findMany({
        where: { userId: req.authUser!.id },
        include: { turns: { orderBy: { order: 'asc' } } },
        orderBy: { startedAt: 'desc' },
        take: 10,
      });

      res.json({
        sessions: sessions.map((s) => ({
          ...s,
          startedAt: s.startedAt.toISOString(),
          endedAt: s.endedAt ? s.endedAt.toISOString() : null,
          turns: s.turns.map((t) => ({
            ...t,
            role: t.role as 'user' | 'chingo',
            translation: t.translation ?? undefined,
            correction: t.correction ?? undefined,
            createdAt: t.createdAt.toISOString(),
          })),
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  // Chingo Customization Persistence
  app.patch('/api/call/chingo-config', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const parsed = ChingoConfigSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
        return;
      }
      const db = req.db!;
      const user = req.authUser!;
      const bucket = req.authBucket!;

      const updated = await db.userProfile.update({
        where: { id: user.id },
        data: {
          chingoConfigJson: JSON.stringify(parsed.data),
        },
      });

      res.json({
        chingoConfig: parsed.data,
        user: mapUserProfile(updated, bucket),
      });
    } catch (err) {
      next(err);
    }
  });

  // Krillion Arcade Game Routes
  app.get('/api/game/scores', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const scores = await req.db!.gameScore.findMany({
        where: { userId: req.authUser!.id },
        orderBy: { playedAt: 'desc' },
        take: 10,
      });

      const best = await req.db!.gameScore.aggregate({
        where: { userId: req.authUser!.id },
        _max: { score: true },
      });

      res.json({
        highScore: best._max.score ?? 0,
        recentScores: scores.map((s) => ({
          ...s,
          playedAt: s.playedAt.toISOString(),
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/game/submit', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const parsed = SubmitGameScoreSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
        return;
      }

      const db = req.db!;
      const user = req.authUser!;
      const bucket = req.authBucket!;
      const { courseId, score, maxCombo, wordsCleared } = parsed.data;

      const xpEarned =
        wordsCleared > 0 ? Math.min(50, 5 + wordsCleared * 3 + maxCombo) : 5;

      const gameScore = await db.gameScore.create({
        data: {
          userId: user.id,
          gameType: 'krillion',
          courseId,
          score,
          maxCombo,
          wordsCleared,
          xpEarned,
        },
      });

      const now = new Date();
      const todayKey = formatDateKey(now);
      const nextDailyXp =
        user.lastStudyDate === todayKey ? user.dailyXp + xpEarned : xpEarned;

      await db.userProfile.update({
        where: { id: user.id },
        data: {
          totalXp: { increment: xpEarned },
          dailyXp: nextDailyXp,
          totalMinutesStudied: { increment: 1 },
          lastStudyDate: todayKey,
        },
      });

      await db.dailyActivity.upsert({
        where: {
          userId_dateKey: {
            userId: user.id,
            dateKey: todayKey,
          },
        },
        update: {
          xpEarned: { increment: xpEarned },
          minutesStudied: { increment: 1 },
        },
        create: {
          userId: user.id,
          dateKey: todayKey,
          xpEarned,
          minutesStudied: 1,
          lessonsCount: 0,
          reviewsCount: 0,
        },
      });

      const stats = await buildUserStats(db, user.id, bucket);
      res.status(201).json({
        gameScore: {
          ...gameScore,
          playedAt: gameScore.playedAt.toISOString(),
        },
        xpEarned,
        stats,
      });
    } catch (err) {
      next(err);
    }
  });

  // Helper to award XP & update daily activity/streak cleanly
  async function awardXpAndActivity(
    db: PrismaClient,
    user: UserProfile,
    xpEarned: number,
    minutes = 3
  ) {
    if (xpEarned <= 0) return;
    const now = new Date();
    const todayKey = formatDateKey(now);
    const yesterdayKey = formatDateKey(new Date(now.getTime() - 24 * 60 * 60 * 1000));

    let nextStreak = user.streakDays;
    if (user.lastStudyDate === todayKey) {
      // already studied today
    } else if (user.lastStudyDate === yesterdayKey || !user.lastStudyDate) {
      nextStreak += 1;
    } else {
      nextStreak = Math.max(1, user.streakDays);
    }

    const nextDailyXp =
      user.lastStudyDate === todayKey ? user.dailyXp + xpEarned : xpEarned;

    await db.userProfile.update({
      where: { id: user.id },
      data: {
        totalXp: { increment: xpEarned },
        dailyXp: nextDailyXp,
        streakDays: nextStreak,
        longestStreak: Math.max(user.longestStreak, nextStreak),
        totalMinutesStudied: { increment: minutes },
        lastStudyDate: todayKey,
      },
    });

    await db.dailyActivity.upsert({
      where: {
        userId_dateKey: {
          userId: user.id,
          dateKey: todayKey,
        },
      },
      update: {
        xpEarned: { increment: xpEarned },
        minutesStudied: { increment: minutes },
      },
      create: {
        userId: user.id,
        dateKey: todayKey,
        xpEarned,
        minutesStudied: minutes,
        lessonsCount: 0,
        reviewsCount: 0,
      },
    });
  }

  // Known Words Library toggle
  app.post(
    '/api/vocabulary/:vocabularyId/mark-known',
    requireAuth,
    async (req: AuthedRequest, res, next) => {
      try {
        const parsed = MarkWordKnownSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({ error: 'Invalid payload' });
          return;
        }
        const db = req.db!;
        const user = req.authUser!;
        const vocabularyId = String(req.params.vocabularyId);
        const vocab = await db.vocabularyItem.findUnique({ where: { id: vocabularyId } });
        if (!vocab) {
          res.status(404).json({ error: 'Vocabulary item not found' });
          return;
        }

        if (parsed.data.known) {
          const nextReviewAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
          await db.srsState.upsert({
            where: {
              userId_vocabularyId: { userId: user.id, vocabularyId },
            },
            update: {
              repetitions: 2,
              retentionStrength: 90,
              intervalDays: 7,
              nextReviewAt,
            },
            create: {
              userId: user.id,
              vocabularyId,
              easeFactor: 2.6,
              intervalDays: 7,
              repetitions: 2,
              retentionStrength: 90,
              nextReviewAt,
              lastReviewedAt: new Date(),
              totalReviews: 1,
              correctReviews: 1,
            },
          });
        } else {
          await db.srsState.deleteMany({
            where: { userId: user.id, vocabularyId },
          });
        }

        const stats = await buildUserStats(db, user.id, req.authBucket!);
        res.json({
          vocabularyId,
          knownStatus: parsed.data.known ? 'known' : 'unseen',
          stats,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // End-of-Unit Tests (required >=70% to unlock next unit)
  app.get('/api/units/:unitId/test', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const unitId = String(req.params.unitId);
      const unitTest = await buildUnitTest(req.db!, unitId);
      if (!unitTest) {
        res.status(404).json({ error: 'Unit not found' });
        return;
      }
      res.json({ unitTest });
    } catch (err) {
      next(err);
    }
  });

  app.post(
    '/api/units/:unitId/test/submit',
    requireAuth,
    async (req: AuthedRequest, res, next) => {
      try {
        const parsed = SubmitUnitTestSchema.safeParse({
          ...req.body,
          unitId: String(req.params.unitId),
        });
        if (!parsed.success) {
          res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
          return;
        }

        const db = req.db!;
        const user = req.authUser!;
        const bucket = req.authBucket!;
        const { unitId, objectiveCorrect, objectiveTotal, writingText, devOverrideScore } =
          parsed.data;

        const unitTest = await buildUnitTest(db, unitId);
        if (!unitTest) {
          res.status(404).json({ error: 'Unit not found' });
          return;
        }

        const objectiveScore = Math.min(
          100,
          Math.round((Math.min(objectiveCorrect, objectiveTotal) / objectiveTotal) * 100)
        );
        const writingEval = evaluateWritingHeuristic({
          text: writingText,
          minWords: unitTest.writingTask.minWords,
          requiredKeywords: unitTest.writingTask.requiredKeywords,
          languageName: unitTest.languageName,
        });

        let finalScore = Math.round(objectiveScore * 0.65 + writingEval.writingScore * 0.35);
        let finalFeedback = writingEval.feedback;

        if (devOverrideScore !== undefined && user.role === 'developer') {
          finalScore = devOverrideScore;
          finalFeedback = `[Dev QA Override: ${devOverrideScore}%] ${writingEval.feedback}`;
        }

        const passed = finalScore >= UNIT_TEST_PASS_THRESHOLD;
        const xpEarned = passed ? 45 : 12;

        await db.unitTestAttempt.create({
          data: {
            userId: user.id,
            unitId,
            score: finalScore,
            passed,
            writingText,
            writingScore: writingEval.writingScore,
            feedback: finalFeedback,
          },
        });

        await awardXpAndActivity(db, user, xpEarned, 4);
        const stats = await buildUserStats(db, user.id, bucket);

        res.json({
          score: finalScore,
          passed,
          objectiveScore,
          writingScore: writingEval.writingScore,
          writingFeedback: finalFeedback,
          matchedKeywords: writingEval.matchedKeywords,
          xpEarned,
          unlockedNextUnit: passed,
          stats,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // End-of-Course Final Exams
  app.get('/api/courses/:courseId/exam', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const courseId = String(req.params.courseId);
      const exam = await buildCourseExam(req.db!, courseId);
      if (!exam) {
        res.status(404).json({ error: 'Course not found' });
        return;
      }
      res.json({ exam });
    } catch (err) {
      next(err);
    }
  });

  app.post(
    '/api/courses/:courseId/exam/submit',
    requireAuth,
    async (req: AuthedRequest, res, next) => {
      try {
        const parsed = SubmitCourseExamSchema.safeParse({
          ...req.body,
          courseId: String(req.params.courseId),
        });
        if (!parsed.success) {
          res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
          return;
        }

        const db = req.db!;
        const user = req.authUser!;
        const bucket = req.authBucket!;
        const {
          courseId,
          readingCorrect,
          readingTotal,
          errorCorrect,
          errorTotal,
          clozeCorrect,
          clozeTotal,
          writingText,
          devOverrideScore,
        } = parsed.data;

        const exam = await buildCourseExam(db, courseId);
        if (!exam) {
          res.status(404).json({ error: 'Course not found' });
          return;
        }

        const readingScore = Math.round((Math.min(readingCorrect, readingTotal) / readingTotal) * 100);
        const errorScore = Math.round((Math.min(errorCorrect, errorTotal) / errorTotal) * 100);
        const clozeScore = Math.round((Math.min(clozeCorrect, clozeTotal) / clozeTotal) * 100);
        const writingEval = evaluateWritingHeuristic({
          text: writingText,
          minWords: exam.writingTask.minWords,
          requiredKeywords: exam.writingTask.requiredKeywords,
          languageName: exam.languageName,
        });

        let finalScore = Math.round(
          readingScore * 0.25 +
            errorScore * 0.25 +
            clozeScore * 0.25 +
            writingEval.writingScore * 0.25
        );
        let writingFeedback = writingEval.feedback;

        if (devOverrideScore !== undefined && user.role === 'developer') {
          finalScore = devOverrideScore;
          writingFeedback = `[Dev QA Override: ${devOverrideScore}%] ${writingEval.feedback}`;
        }

        const passed = finalScore >= COURSE_EXAM_PASS_THRESHOLD;
        const xpEarned = passed ? 80 : 20;

        await db.courseExamAttempt.create({
          data: {
            userId: user.id,
            courseId,
            score: finalScore,
            passed,
            writingText,
            breakdownJson: JSON.stringify({
              readingScore,
              errorScore,
              clozeScore,
              writingScore: writingEval.writingScore,
            }),
          },
        });

        await awardXpAndActivity(db, user, xpEarned, 8);
        const stats = await buildUserStats(db, user.id, bucket);

        res.json({
          score: finalScore,
          passed,
          breakdown: {
            readingScore,
            errorScore,
            clozeScore,
            writingScore: writingEval.writingScore,
          },
          writingFeedback,
          xpEarned,
          stats,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // Boss Fights (Negotiation Arena)
  app.get('/api/challenges/bosses', requireAuth, (req: AuthedRequest, res) => {
    const courseId =
      typeof req.query.courseId === 'string' && req.query.courseId
        ? req.query.courseId
        : undefined;
    res.json({ bosses: getBossScenarios(courseId) });
  });

  app.post(
    '/api/challenges/bosses/turn',
    requireAuth,
    async (req: AuthedRequest, res, next) => {
      try {
        const parsed = BossTurnSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
          return;
        }

        const boss = getBossById(parsed.data.bossId);
        if (!boss) {
          res.status(404).json({ error: 'Boss scenario not found' });
          return;
        }

        const db = req.db!;
        const user = req.authUser!;
        const bucket = req.authBucket!;

        const result = await evaluateBossTurn(boss, parsed.data);

        if (result.status !== 'active') {
          await db.challengeAttempt.create({
            data: {
              userId: user.id,
              challengeType: 'boss_fight',
              challengeId: boss.id,
              courseId: boss.courseId,
              score: result.goalProgress,
              won: result.status === 'won',
              xpEarned: result.xpEarned,
            },
          });
          await awardXpAndActivity(db, user, result.xpEarned, 3);
          result.stats = await buildUserStats(db, user.id, bucket);
        }

        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  // Error-Detection Challenges ("Student Paper")
  app.get('/api/challenges/errors', requireAuth, (req: AuthedRequest, res) => {
    const courseId =
      typeof req.query.courseId === 'string' && req.query.courseId
        ? req.query.courseId
        : undefined;
    res.json({ challenges: getErrorChallenges(courseId) });
  });

  app.post(
    '/api/challenges/errors/submit',
    requireAuth,
    async (req: AuthedRequest, res, next) => {
      try {
        const parsed = SubmitErrorChallengeSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
          return;
        }

        const challenge = getErrorChallengeById(parsed.data.challengeId);
        if (!challenge) {
          res.status(404).json({ error: 'Error-detection challenge not found' });
          return;
        }

        const db = req.db!;
        const user = req.authUser!;
        const bucket = req.authBucket!;

        const evalResult = evaluateErrorChallenge(challenge, parsed.data.selections);

        await db.challengeAttempt.create({
          data: {
            userId: user.id,
            challengeType: 'error_detection',
            challengeId: challenge.id,
            courseId: challenge.courseId,
            score: evalResult.score,
            won: evalResult.score >= 70,
            xpEarned: evalResult.xpEarned,
          },
        });

        await awardXpAndActivity(db, user, evalResult.xpEarned, 2);
        const stats = await buildUserStats(db, user.id, bucket);

        res.json({
          ...evalResult,
          stats,
        });
      } catch (err) {
        next(err);
      }
    }
  );

  app.use(
    (
      err: Error,
      _req: Request,
      res: Response,
      _next: NextFunction
    ) => {
      console.error('[API Error]', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  );

  return app;
}
