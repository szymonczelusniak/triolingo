import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { KOREAN_COURSE_ID, KOREAN_SPEECH_LOCALE } from '@triolingo/shared';
import { createApp } from '../server/src/app.js';
import { disconnectAllBuckets, getPrismaForBucket } from '../server/src/buckets.js';
import { seedBucket } from '../prisma/seed.js';

let server: Server;
let baseUrl: string;
let token: string;
let userId: string;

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
  // Omit activeCourseId intentionally to verify default is course-ko
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `arena.ko.${suffix}@triolingo.test`,
      username: `arenako${suffix}`,
      password: 'password123',
      displayName: 'Korean Arena Tester',
      nativeLanguage: 'English',
      cefrGoal: 'A1',
      bucket: 'dev',
    }),
  });
  const regJson = await regRes.json();
  expect(regRes.status).toBe(201);
  expect(regJson.user.activeCourseId).toBe(KOREAN_COURSE_ID);
  token = regJson.token;
  userId = regJson.user.id;
  delete process.env.GEMINI_API_KEY;
});

afterAll(async () => {
  const db = getPrismaForBucket('dev');
  await db.userProfile.deleteMany({ where: { id: userId } });
  server.closeAllConnections?.();
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
  await disconnectAllBuckets();
});

function authHeaders() {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    'X-Triolingo-Bucket': 'dev',
  };
}

describe('BE-05 — Korean-Only Active Course Guard & Arena Parity', () => {
  it('returns Korean edition metadata from GET /api/edition/config', async () => {
    const res = await fetch(`${baseUrl}/api/edition/config`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data).toEqual({
      koreanOnly: true,
      activeCourseId: KOREAN_COURSE_ID,
      speechLocale: KOREAN_SPEECH_LOCALE,
      archivedCourseIds: ['course-es', 'course-pl', 'course-sv'],
    });
  });

  it('serves >= 2 Korean boss fights and evaluates Korean negotiation turns', async () => {
    const listRes = await fetch(
      `${baseUrl}/api/challenges/bosses?courseId=${KOREAN_COURSE_ID}`,
      { headers: authHeaders() }
    );
    expect(listRes.status).toBe(200);
    const list = await listRes.json();
    expect(list.bosses.length).toBeGreaterThanOrEqual(2);
    expect(list.bosses.every((b: { courseId: string }) => b.courseId === KOREAN_COURSE_ID)).toBe(true);

    const cafeBoss = list.bosses.find((b: { id: string }) => b.id === 'boss-ko-cafe');
    expect(cafeBoss).toBeDefined();

    const turnRes = await fetch(`${baseUrl}/api/challenges/bosses/turn`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        bossId: cafeBoss.id,
        message: '안녕하세요! 아이스 아메리카노 얼음 많이 주세요. 감사합니다!',
        turnNumber: 1,
        currentGoalProgress: 0,
        currentPatience: 100,
        matchedKeywordsSoFar: [],
        history: [],
      }),
    });
    expect(turnRes.status).toBe(200);
    const turn = await turnRes.json();
    expect(turn.status).toBe('won');
    expect(turn.matchedKeywords.length).toBe(5);
    expect(turn.breakdown.politenessScore).toBe(88);
    expect(turn.xpEarned).toBe(cafeBoss.xpReward);
    expect(turn.bossReply).toMatch(/[가-힣]/);
    expect(turn.stats).toBeDefined();
  });

  it('serves >= 1 Korean error-detection challenge and grades Hangul fixes with NFC/spacing tolerance', async () => {
    const listRes = await fetch(
      `${baseUrl}/api/challenges/errors?courseId=${KOREAN_COURSE_ID}`,
      { headers: authHeaders() }
    );
    expect(listRes.status).toBe(200);
    const list = await listRes.json();
    expect(list.challenges.length).toBeGreaterThanOrEqual(1);
    const koChallenge = list.challenges.find((c: { id: string }) => c.id === 'err-ko-1');
    expect(koChallenge).toBeDefined();

    const submitRes = await fetch(`${baseUrl}/api/challenges/errors/submit`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        challengeId: koChallenge.id,
        selections: [
          { spanId: 's2', proposedFix: '저는 학생이에요.'.normalize('NFD') },
          { spanId: 's4', proposedFix: '카페에서커피를마셔요' }, // spacing tolerance
          { spanId: 's5', proposedFix: '커피가 정말 맛있어요.' },
        ],
      }),
    });
    expect(submitRes.status).toBe(200);
    const result = await submitRes.json();
    expect(result.foundErrors).toBe(3);
    expect(result.fixedCount).toBe(3);
    expect(result.falsePositives).toBe(0);
    expect(result.score).toBe(100);
  });
});
