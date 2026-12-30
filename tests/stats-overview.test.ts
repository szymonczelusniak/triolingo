import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { KOREAN_COURSE_ID } from '@triolingo/shared';
import { createApp } from '../server/src/app.js';
import { disconnectAllBuckets, getPrismaForBucket } from '../server/src/buckets.js';
import { seedBucket } from '../prisma/seed.js';

let server: Server;
let baseUrl: string;
let freshToken: string;
let freshUserId: string;
let activeToken: string;
let activeUserId: string;

beforeAll(async () => {
  await seedBucket('dev');
  delete process.env.GEMINI_API_KEY;
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });

  const suffix = Date.now();
  const rFresh = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `stats.fresh.${suffix}@triolingo.test`,
      username: `statsf${suffix}`,
      password: 'password123',
      displayName: 'Fresh Korean Learner',
      nativeLanguage: 'English',
      cefrGoal: 'A1',
      activeCourseId: KOREAN_COURSE_ID,
      bucket: 'dev',
    }),
  });
  const jFresh = await rFresh.json();
  freshToken = jFresh.token;
  freshUserId = jFresh.user.id;

  const rActive = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `stats.active.${suffix}@triolingo.test`,
      username: `statsa${suffix}`,
      password: 'password123',
      displayName: 'Active Korean Learner',
      nativeLanguage: 'English',
      cefrGoal: 'A2',
      activeCourseId: KOREAN_COURSE_ID,
      bucket: 'dev',
    }),
  });
  const jActive = await rActive.json();
  activeToken = jActive.token;
  activeUserId = jActive.user.id;
  delete process.env.GEMINI_API_KEY;

  // Populate Korean activity: lesson + kokoa + hangame
  await fetch(`${baseUrl}/api/lessons/submit`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${activeToken}`,
      'X-Triolingo-Bucket': 'dev',
    },
    body: JSON.stringify({
      lessonId: 'ko-u1-l1',
      correctCount: 4,
      totalCount: 4,
      durationSeconds: 300,
    }),
  });

  const kokoaStart = await fetch(`${baseUrl}/api/kokoa/start`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${activeToken}`,
      'X-Triolingo-Bucket': 'dev',
    },
    body: JSON.stringify({
      courseId: KOREAN_COURSE_ID,
      scenario: 'cafe',
      cefrLevel: 'A1',
      speechLevel: 'haeyoche',
    }),
  });
  const kokoaJson = await kokoaStart.json();
  await fetch(`${baseUrl}/api/kokoa/turn`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${activeToken}`,
      'X-Triolingo-Bucket': 'dev',
    },
    body: JSON.stringify({
      sessionId: kokoaJson.session.id,
      transcript: '아메리카노 한 잔 주세요',
    }),
  });
  await fetch(`${baseUrl}/api/kokoa/end`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${activeToken}`,
      'X-Triolingo-Bucket': 'dev',
    },
    body: JSON.stringify({
      sessionId: kokoaJson.session.id,
      durationSeconds: 180,
    }),
  });

  await fetch(`${baseUrl}/api/hangame/submit`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${activeToken}`,
      'X-Triolingo-Bucket': 'dev',
    },
    body: JSON.stringify({
      courseId: KOREAN_COURSE_ID,
      mode: 'jamo_rush',
      difficulty: 'beginner',
      score: 950,
      maxCombo: 5,
      itemsCleared: 8,
      accuracyPercent: 88,
      durationSeconds: 70,
    }),
  });
});

afterAll(async () => {
  const db = getPrismaForBucket('dev');
  await db.userProfile.deleteMany({ where: { id: { in: [freshUserId, activeUserId] } } });
  server.closeAllConnections?.();
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
  await disconnectAllBuckets();
});

function authHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    'X-Triolingo-Bucket': 'dev',
  };
}

describe('BE-03 — GET /api/stats/overview', () => {
  it('returns clean zeroes with no NaN for fresh accounts', async () => {
    const res = await fetch(`${baseUrl}/api/stats/overview?range=7d`, {
      headers: authHeaders(freshToken),
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.koreanOnly).toBe(true);
    expect(data.range).toBe('7d');
    expect(data.stats.totalXp).toBe(0);
    expect(data.course.courseId).toBe(KOREAN_COURSE_ID);
    expect(data.course.completedLessons).toBe(0);
    expect(data.course.hangulAccuracy).toBe(0);
    expect(data.kokoa.totalSessions).toBe(0);
    expect(data.kokoa.favoriteScenario).toBeNull();
    expect(data.hangame.totalRounds).toBe(0);
    expect(data.hangame.highScore).toBe(0);
    expect(data.activity).toHaveLength(7);
    expect(data.heatmap).toHaveLength(84);
    expect(data.heatmap.every((c: { level: number }) => c.level === 0)).toBe(true);
    expect(data.forecast7d).toHaveLength(7);
    expect(data.forecast7d.every((f: { dueCount: number }) => f.dueCount === 0)).toBe(true);
    expect(data.hangulMasterySummary.totalJamo).toBe(40);
    expect(data.hangulMasterySummary.masteredJamo).toBe(0);
    expect(data.srsBreakdown.retentionRate).toBe(0);
    expect(data.srsBreakdown.averageEaseFactor).toBe(2.5);
    expect(data.totalHoursStudied).toBe(0);
    expect(Array.isArray(data.milestones)).toBe(true);
    expect(JSON.stringify(data)).not.toContain('NaN');
  });

  it('aggregates weakSpots sorted descending and excludes non-Korean course-es progress', async () => {
    // Complete a Spanish lesson & review a Spanish word — must NOT affect course-ko mastery or skills
    await fetch(`${baseUrl}/api/lessons/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${activeToken}`,
        'X-Triolingo-Bucket': 'dev',
      },
      body: JSON.stringify({
        lessonId: 'es-u1-l1',
        correctCount: 5,
        totalCount: 5,
        durationSeconds: 180,
      }),
    });

    // Submit sandbox misses with distinct frequencies
    await fetch(`${baseUrl}/api/hangame/session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${activeToken}`,
        'X-Triolingo-Bucket': 'dev',
      },
      body: JSON.stringify({
        mode: 'listen_write',
        contentType: 'words',
        completedCount: 5,
        correctCount: 1,
        durationSeconds: 60,
        missedItems: [
          { itemId: 'word:ko-v1', target: '안녕하세요', userAnswer: '안녕' },
          { itemId: 'word:ko-v2', target: '감사합니다', userAnswer: '감사' },
          { itemId: 'word:ko-v2', target: '감사합니다', userAnswer: '고맙' },
          { itemId: 'word:ko-v2', target: '감사합니다', userAnswer: '감' },
        ],
      }),
    });

    const data = await fetch(`${baseUrl}/api/stats/overview?range=7d`, {
      headers: authHeaders(activeToken),
    }).then((r) => r.json());

    // Still only 1 completed Korean lesson (es-u1-l1 excluded)
    expect(data.course.completedLessons).toBe(1);
    expect(data.skills.lessons.sessions).toBe(1);
    expect(data.heatmap).toHaveLength(84);
    expect(data.forecast7d).toHaveLength(7);
    expect(data.weakSpots.length).toBeGreaterThanOrEqual(2);
    expect(data.weakSpots[0].target).toBe('감사합니다');
    expect(data.weakSpots[0].missCount).toBe(3);
    for (let i = 1; i < data.weakSpots.length; i++) {
      expect(data.weakSpots[i - 1].missCount).toBeGreaterThanOrEqual(data.weakSpots[i].missCount);
    }
    expect(JSON.stringify(data)).not.toContain('NaN');
  });

  it('aggregates seeded Korean activity and respects 7d, 30d, and all ranges', async () => {
    const [r7, r30, rAll] = await Promise.all([
      fetch(`${baseUrl}/api/stats/overview?range=7d`, { headers: authHeaders(activeToken) }),
      fetch(`${baseUrl}/api/stats/overview?range=30d`, { headers: authHeaders(activeToken) }),
      fetch(`${baseUrl}/api/stats/overview?range=all`, { headers: authHeaders(activeToken) }),
    ]);

    expect(r7.status).toBe(200);
    expect(r30.status).toBe(200);
    expect(rAll.status).toBe(200);

    const d7 = await r7.json();
    const d30 = await r30.json();
    const dAll = await rAll.json();

    expect(d7.activity).toHaveLength(7);
    expect(d30.activity).toHaveLength(30);
    expect(dAll.activity.length).toBeGreaterThanOrEqual(1);

    expect(d7.course.completedLessons).toBe(1);
    expect(d7.course.learningWords + d7.course.knownWords).toBeGreaterThan(0);
    expect(d7.kokoa.totalSessions).toBe(1);
    expect(d7.kokoa.favoriteScenario).toBe('cafe');
    expect(d7.hangame.totalRounds).toBe(1);
    expect(d7.hangame.highScore).toBe(950);
    expect(d7.hangame.modeHighScores.jamo_rush).toBe(950);
    expect(d7.milestones.find((m: { id: string }) => m.id === 'first_korean_lesson')?.achieved).toBe(true);
    expect(d7.milestones.find((m: { id: string }) => m.id === 'kokoa_first_chat')?.achieved).toBe(true);
    expect(d7.milestones.find((m: { id: string }) => m.id === 'hangame_first_round')?.achieved).toBe(true);
  });

  it('rejects invalid range query param with 400', async () => {
    const res = await fetch(`${baseUrl}/api/stats/overview?range=999d`, {
      headers: authHeaders(freshToken),
    });
    expect(res.status).toBe(400);
  });
});
