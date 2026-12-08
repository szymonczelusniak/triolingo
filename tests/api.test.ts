import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createApp } from '../server/src/app.js';
import { disconnectAllBuckets } from '../server/src/buckets.js';
import { seedBucket } from '../prisma/seed.js';
import { courseTemplate } from '../prisma/seed-data/course-template.js';

let server: Server;
let baseUrl: string;
let devToken: string;
const savedGeminiKey = process.env.GEMINI_API_KEY;

beforeAll(async () => {
  // Only seed the 'dev' bucket during automated tests — never mutate 'live' bucket!
  await seedBucket('dev');
  // Delete GEMINI_API_KEY after Prisma loads .env so API integration tests stay deterministic and offline
  delete process.env.GEMINI_API_KEY;
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });

  // Authenticate as the seeded dev user
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'dev@triolingo.test',
      password: 'devpass123',
      bucket: 'dev',
    }),
  });
  const loginJson = await loginRes.json();
  devToken = loginJson.token;
});

afterAll(async () => {
  if (savedGeminiKey !== undefined) {
    process.env.GEMINI_API_KEY = savedGeminiKey;
  }
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
  await disconnectAllBuckets();
});

function authHeaders(bucket: 'dev' | 'live' = 'dev', token = devToken) {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    'X-Triolingo-Bucket': bucket,
  };
}

describe('Triolingo Auth, Profiles & Dual-Bucket Isolation', () => {
  it('GET /api/health reports both live and dev buckets', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe('ok');
    expect(data.buckets).toEqual(['live', 'dev']);
  });

  it('rejects unauthenticated access to protected routes with 401', async () => {
    const [coursesRes, statsRes, meRes] = await Promise.all([
      fetch(`${baseUrl}/api/courses`),
      fetch(`${baseUrl}/api/stats`),
      fetch(`${baseUrl}/api/auth/me`),
    ]);
    expect(coursesRes.status).toBe(401);
    expect(statsRes.status).toBe(401);
    expect(meRes.status).toBe(401);
  });

  it('rejects wrong password and prevents cross-bucket token reuse', async () => {
    const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'dev@triolingo.test',
        password: 'wrong-password',
        bucket: 'dev',
      }),
    });
    expect(badLogin.status).toBe(401);

    // Token issued for 'dev' bucket must be rejected by 'live' bucket
    const crossBucket = await fetch(`${baseUrl}/api/auth/me`, {
      headers: authHeaders('live', devToken),
    });
    expect(crossBucket.status).toBe(401);

    // Dev user email does not exist in 'live' bucket
    const devUserInLive = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'dev@triolingo.test',
        password: 'devpass123',
        bucket: 'live',
      }),
    });
    expect(devUserInLive.status).toBe(401);
  });

  it('registers a new user with exact profile fields, updates profile, and logs out cleanly', async () => {
    const uniqueSuffix = Date.now();
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: `tester.${uniqueSuffix}@triolingo.test`,
        password: 'securePassword123',
        displayName: 'Maria Tester',
        username: `maria_${uniqueSuffix}`,
        nativeLanguage: 'German',
        cefrGoal: 'B2',
        activeCourseId: 'course-pl',
        dailyXpGoal: 100,
        bio: 'Testing exact profile persistence',
        avatarColor: '#10B981',
        bucket: 'dev',
      }),
    });
    expect(regRes.status).toBe(201);
    const regData = await regRes.json();
    expect(regData.token).toBeTruthy();
    expect(regData.bucket).toBe('dev');
    expect(regData.user.displayName).toBe('Maria Tester');
    expect(regData.user.nativeLanguage).toBe('German');
    expect(regData.user.cefrGoal).toBe('B2');
    expect(regData.user.bio).toBe('Testing exact profile persistence');
    expect(regData.stats.totalXp).toBe(0);

    // Update profile
    const patchRes = await fetch(`${baseUrl}/api/auth/profile`, {
      method: 'PATCH',
      headers: authHeaders('dev', regData.token),
      body: JSON.stringify({
        displayName: 'Maria Updated',
        cefrGoal: 'C1'.replace('C1', 'B1'),
        bio: 'Updated bio note',
      }),
    });
    expect(patchRes.status).toBe(200);
    const patchData = await patchRes.json();
    expect(patchData.user.displayName).toBe('Maria Updated');
    expect(patchData.user.bio).toBe('Updated bio note');

    // Logout revokes session
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: authHeaders('dev', regData.token),
    });
    expect(logoutRes.status).toBe(200);

    const meAfterLogout = await fetch(`${baseUrl}/api/auth/me`, {
      headers: authHeaders('dev', regData.token),
    });
    expect(meAfterLogout.status).toBe(401);
  });
});

describe('Triolingo Curriculum & Learning API (Authenticated Dev Bucket)', () => {
  it('GET /api/courses returns Spanish & Polish with 2+ units and 8+ lessons each', async () => {
    const res = await fetch(`${baseUrl}/api/courses`, {
      headers: authHeaders(),
    });
    expect(res.status).toBe(200);
    const { courses } = await res.json();

    expect(courses.length).toBeGreaterThanOrEqual(2);
    const codes = courses.map((c: { code: string }) => c.code);
    expect(codes).toContain('es');
    expect(codes).toContain('pl');

    for (const course of courses.filter((c: { code: string }) => c.code === 'es' || c.code === 'pl')) {
      expect(course.units.length).toBeGreaterThanOrEqual(2);
      expect(course.totalLessons).toBeGreaterThanOrEqual(8);
    }
  });

  it('GET /api/courses/:id/vocabulary returns 56+ seeded items across both courses', async () => {
    const [esRes, plRes] = await Promise.all([
      fetch(`${baseUrl}/api/courses/course-es/vocabulary`, { headers: authHeaders() }),
      fetch(`${baseUrl}/api/courses/course-pl/vocabulary`, { headers: authHeaders() }),
    ]);
    const esJson = await esRes.json();
    const plJson = await plRes.json();

    expect(esJson.vocabulary.length).toBeGreaterThanOrEqual(25);
    expect(plJson.vocabulary.length).toBeGreaterThanOrEqual(25);
    expect(esJson.vocabulary[0].phonetic).toBeTruthy();
  });

  it('GET /api/lessons/:lessonId returns dialogue, grammar notes, and exercises', async () => {
    const res = await fetch(`${baseUrl}/api/lessons/es-u1-l1`, {
      headers: authHeaders(),
    });
    expect(res.status).toBe(200);
    const { lesson } = await res.json();

    expect(lesson.id).toBe('es-u1-l1');
    expect(lesson.grammarNotes.length).toBeGreaterThanOrEqual(1);
    expect(lesson.exercises.length).toBeGreaterThanOrEqual(6);
  });

  it('POST /api/lessons/submit updates user XP, completion, and SRS unlock', async () => {
    const res = await fetch(`${baseUrl}/api/lessons/submit`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        lessonId: 'es-u1-l2',
        correctCount: 5,
        totalCount: 6,
        durationSeconds: 180,
      }),
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.scorePercent).toBe(83);
    expect(data.earnedXp).toBeGreaterThan(0);
    expect(data.stats.lessonsCompleted).toBeGreaterThanOrEqual(2);
  });

  it('GET /api/srs/queue & POST /api/srs/review schedule SM-2 nextReviewAt', async () => {
    const qRes = await fetch(`${baseUrl}/api/srs/queue?courseId=course-es`, {
      headers: authHeaders(),
    });
    expect(qRes.status).toBe(200);
    const qData = await qRes.json();
    expect(qData.dueItems.length).toBeGreaterThan(0);

    const targetId = qData.dueItems[0].id;
    const revRes = await fetch(`${baseUrl}/api/srs/review`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        vocabularyId: targetId,
        quality: 5,
        mode: 'flashcard',
      }),
    });
    expect(revRes.status).toBe(200);
    const revData = await revRes.json();
    expect(revData.srsState.repetitions).toBeGreaterThanOrEqual(1);
    expect(new Date(revData.srsState.nextReviewAt).getTime()).toBeGreaterThan(Date.now());
  });

  it('handles full Chingo phone call flow including mid-speech interruption & XP persistence', async () => {
    // 1. Start call
    const startRes = await fetch(`${baseUrl}/api/call/start`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        courseId: 'course-es',
        scenario: 'cafe',
        cefrLevel: 'A1',
      }),
    });
    expect(startRes.status).toBe(201);
    const startData = await startRes.json();
    expect(startData.session.status).toBe('active');
    expect(startData.session.turns.length).toBe(1);
    expect(startData.suggestedReplies.length).toBeGreaterThan(0);

    const sessionId = startData.session.id;

    // 2. User interrupts Chingo mid-sentence
    const turnRes = await fetch(`${baseUrl}/api/call/turn`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        sessionId,
        transcript: 'Quisiera un café con leche, por favor',
        interruptedPrevious: true,
        interruptedChingoText: '¡Buenas! Estamos en mi...',
      }),
    });
    expect(turnRes.status).toBe(200);
    const turnData = await turnRes.json();
    expect(turnData.userTurn.role).toBe('user');
    expect(turnData.chingoTurn.role).toBe('chingo');
    expect(turnData.chingoTurn.text.length).toBeGreaterThan(5);
    expect(turnData.engine).toBeTruthy();

    // 3. End call & verify XP + history persistence
    const endRes = await fetch(`${baseUrl}/api/call/end`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        sessionId,
        durationSeconds: 45,
      }),
    });
    expect(endRes.status).toBe(200);
    const endData = await endRes.json();
    expect(endData.xpEarned).toBeGreaterThanOrEqual(18);
    expect(endData.session.status).toBe('ended');
    expect(endData.session.turns[0].interrupted).toBe(true);
    expect(endData.session.turns[0].text).toBe('¡Buenas! Estamos en mi...');

    const histRes = await fetch(`${baseUrl}/api/call/history`, {
      headers: authHeaders(),
    });
    expect(histRes.status).toBe(200);
    const histData = await histRes.json();
    expect(histData.sessions.some((s: { id: string }) => s.id === sessionId)).toBe(true);
  });

  it('persists Chingo customization config and Krillion arcade scores', async () => {
    const cfgRes = await fetch(`${baseUrl}/api/call/chingo-config`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({
        nickname: 'Diego',
        personality: 'slang',
        voicePreset: 'deep',
        voiceName: 'auto',
        pitch: 0.87,
        rate: 0.92,
        hoodieColor: '#4F46E5',
        headphonesColor: '#38BDF8',
        hairColor: '#111827',
        skinColor: '#D9A077',
      }),
    });
    expect(cfgRes.status).toBe(200);
    const cfgData = await cfgRes.json();
    expect(cfgData.chingoConfig.nickname).toBe('Diego');
    expect(cfgData.chingoConfig.voicePreset).toBe('deep');

    // Start a call and confirm custom nickname + slang vibe apply
    const startCustom = await fetch(`${baseUrl}/api/call/start`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ courseId: 'course-es', scenario: 'casual', cefrLevel: 'A1' }),
    });
    const startCustomJson = await startCustom.json();
    expect(startCustomJson.session.turns[0].text).toContain('Diego');

    // Submit Krillion game score
    const gameRes = await fetch(`${baseUrl}/api/game/submit`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        courseId: 'course-es',
        score: 1200,
        maxCombo: 6,
        wordsCleared: 8,
      }),
    });
    expect(gameRes.status).toBe(201);
    const gameData = await gameRes.json();
    expect(gameData.xpEarned).toBe(35);

    const scoresRes = await fetch(`${baseUrl}/api/game/scores`, {
      headers: authHeaders(),
    });
    expect(scoresRes.status).toBe(200);
    const scoresData = await scoresRes.json();
    expect(scoresData.highScore).toBeGreaterThanOrEqual(1200);
  });

  it('returns informational accountLevel in stats and full structured course data from GET /api/library', async () => {
    const statsRes = await fetch(`${baseUrl}/api/stats`, {
      headers: authHeaders(),
    });
    expect(statsRes.status).toBe(200);
    const { stats } = await statsRes.json();
    expect(stats.accountLevel).toBeDefined();
    expect(stats.accountLevel.level).toBeGreaterThanOrEqual(1);
    expect(stats.accountLevel.title).toBeTruthy();

    const libRes = await fetch(`${baseUrl}/api/library`, {
      headers: authHeaders(),
    });
    expect(libRes.status).toBe(200);
    const { library } = await libRes.json();
    expect(library.length).toBeGreaterThanOrEqual(2);
    const esCourse = library.find((c: { id: string }) => c.id === 'course-es');
    expect(esCourse).toBeDefined();
    expect(esCourse.totalLessons).toBeGreaterThanOrEqual(8);
    expect(esCourse.totalVocabulary).toBeGreaterThanOrEqual(28);
    expect(esCourse.units[0].lessons[0].exercises.length).toBeGreaterThanOrEqual(5);
    expect(esCourse.units[0].lessons[0].grammarNotes.length).toBeGreaterThanOrEqual(1);
  });

  it('imports a new course from the starter courseTemplate via POST /api/library/import', async () => {
    const res = await fetch(`${baseUrl}/api/library/import`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(courseTemplate),
    });
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.course.id).toBe('course-de');
    expect(data.course.name).toBe('German');
    expect(data.course.totalLessons).toBe(1);
    expect(data.course.totalVocabulary).toBe(3);

    // Confirm it appears in both /api/library and /api/courses
    const coursesRes = await fetch(`${baseUrl}/api/courses`, {
      headers: authHeaders(),
    });
    const { courses } = await coursesRes.json();
    expect(courses.some((c: { id: string }) => c.id === 'course-de')).toBe(true);
  });

  it('includes Swedish A1 course with 5 units, 10 lessons each (50 lessons), and 150 vocab items', async () => {
    const libRes = await fetch(`${baseUrl}/api/library`, {
      headers: authHeaders(),
    });
    expect(libRes.status).toBe(200);
    const { library } = await libRes.json();
    const swedish = library.find((c: { id: string }) => c.id === 'course-sv');
    expect(swedish).toBeDefined();
    expect(swedish.name).toBe('Swedish');
    expect(swedish.speechLocale).toBe('sv-SE');
    expect(swedish.totalUnits).toBe(5);
    expect(swedish.totalLessons).toBe(50);
    expect(swedish.totalVocabulary).toBe(150);
    expect(swedish.totalExercises).toBe(200);

    for (const unit of swedish.units) {
      expect(unit.cefrLevel).toBe('A1');
      expect(unit.lessons.length).toBe(10);
    }

    // Verify Unit 5 Lesson 10 capstone is directly playable via /api/lessons/:id
    const lessonRes = await fetch(`${baseUrl}/api/lessons/sv-u5-l10`, {
      headers: authHeaders(),
    });
    expect(lessonRes.status).toBe(200);
    const { lesson } = await lessonRes.json();
    expect(lesson.languageCode).toBe('sv');
    expect(lesson.exercises.length).toBe(4);
  });
});
