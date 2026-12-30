import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import {
  DEFAULT_KOKOA_CONFIG,
  KOKOA_SCENARIOS,
  KOREAN_COURSE_ID,
} from '@triolingo/shared';
import { createApp } from '../server/src/app.js';
import { disconnectAllBuckets, getPrismaForBucket } from '../server/src/buckets.js';
import { seedBucket } from '../prisma/seed.js';

let server: Server;
let baseUrl: string;
let tokenA: string;
let userAId: string;
let tokenB: string;
let userBId: string;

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
  const regA = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `kokoa.a.${suffix}@triolingo.test`,
      username: `kokoaa${suffix}`,
      password: 'password123',
      displayName: 'Kokoa Tester A',
      nativeLanguage: 'English',
      cefrGoal: 'A1',
      activeCourseId: KOREAN_COURSE_ID,
      bucket: 'dev',
    }),
  });
  const jsonA = await regA.json();
  tokenA = jsonA.token;
  userAId = jsonA.user.id;

  const regB = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `kokoa.b.${suffix}@triolingo.test`,
      username: `kokoab${suffix}`,
      password: 'password123',
      displayName: 'Kokoa Tester B',
      nativeLanguage: 'English',
      cefrGoal: 'A1',
      activeCourseId: KOREAN_COURSE_ID,
      bucket: 'dev',
    }),
  });
  const jsonB = await regB.json();
  tokenB = jsonB.token;
  userBId = jsonB.user.id;
  delete process.env.GEMINI_API_KEY;
});

afterAll(async () => {
  const db = getPrismaForBucket('dev');
  await db.userProfile.deleteMany({ where: { id: { in: [userAId, userBId] } } });
  server.closeAllConnections?.();
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
  await disconnectAllBuckets();
});

function authHeaders(token = tokenA, bucket: 'dev' | 'live' = 'dev') {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    'X-Triolingo-Bucket': bucket,
  };
}

describe('BE-02 — Kokoa Persistence & REST API', () => {
  it('merges partial PATCH /api/kokoa/config with DEFAULT_KOKOA_CONFIG', async () => {
    const initialRes = await fetch(`${baseUrl}/api/kokoa/config`, {
      headers: authHeaders(tokenA),
    });
    expect(initialRes.status).toBe(200);
    const initial = await initialRes.json();
    expect(initial.kokoaConfig).toEqual(DEFAULT_KOKOA_CONFIG);

    const patchRes = await fetch(`${baseUrl}/api/kokoa/config`, {
      method: 'PATCH',
      headers: authHeaders(tokenA),
      body: JSON.stringify({
        nickname: 'Mina',
        defaultSpeechLevel: 'banmal',
        showRomanization: false,
      }),
    });
    expect(patchRes.status).toBe(200);
    const patched = await patchRes.json();
    expect(patched.kokoaConfig.nickname).toBe('Mina');
    expect(patched.kokoaConfig.defaultSpeechLevel).toBe('banmal');
    expect(patched.kokoaConfig.showRomanization).toBe(false);
    expect(patched.kokoaConfig.hoodieColor).toBe(DEFAULT_KOKOA_CONFIG.hoodieColor);
    expect(patched.user.id).toBe(userAId);
  });

  it('rejects non-Korean courseId and cross-bucket access', async () => {
    const badCourseRes = await fetch(`${baseUrl}/api/kokoa/start`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({
        courseId: 'course-es',
        scenario: 'casual',
        cefrLevel: 'A1',
        speechLevel: 'haeyoche',
      }),
    });
    expect(badCourseRes.status).toBe(400);

    const crossBucketRes = await fetch(`${baseUrl}/api/kokoa/history`, {
      headers: authHeaders(tokenA, 'live'),
    });
    expect(crossBucketRes.status).toBe(401);
  });

  it('runs start → turns (with hangulRatio, speech-level tip & interruption) → idempotent end → history', async () => {
    const startRes = await fetch(`${baseUrl}/api/kokoa/start`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({
        courseId: KOREAN_COURSE_ID,
        scenario: 'convenience_store',
        cefrLevel: 'A1',
        speechLevel: 'haeyoche',
      }),
    });
    expect(startRes.status).toBe(201);
    const startJson = await startRes.json();
    expect(startJson.engine).toBe('local-fallback');
    expect(startJson.session.courseId).toBe(KOREAN_COURSE_ID);
    expect(startJson.session.languageCode).toBe('ko');
    expect(startJson.session.turns.length).toBe(1);
    expect(startJson.session.turns[0].romanization).toBeTruthy();
    expect(startJson.session.turns[0].translation).toBeTruthy();
    expect(startJson.suggestedReplies.length).toBeGreaterThanOrEqual(2);
    expect(startJson.suggestedReplies[0]).toHaveProperty('romanization');

    const sessionId = startJson.session.id;

    // Turn 1: Korean polite sentence
    const turn1Res = await fetch(`${baseUrl}/api/kokoa/turn`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({
        sessionId,
        transcript: '봉투 하나 주세요',
        speechLevel: 'haeyoche',
      }),
    });
    expect(turn1Res.status).toBe(200);
    const turn1 = await turn1Res.json();
    expect(turn1.userTurn.hangulRatio).toBe(1);
    expect(turn1.kokoaTurn.hangulRatio).toBeGreaterThan(0.8);
    expect(turn1.kokoaTurn.romanization).toBeTruthy();

    // Turn 2: mixed speech level (banmal while target is haeyoche) + interruption
    const turn2Res = await fetch(`${baseUrl}/api/kokoa/turn`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({
        sessionId,
        transcript: '안녕 고마워 coffee',
        speechLevel: 'haeyoche',
        interruptedPrevious: true,
        interruptedKokoaText: '네, 확인',
      }),
    });
    expect(turn2Res.status).toBe(200);
    const turn2 = await turn2Res.json();
    expect(turn2.userTurn.hangulRatio).toBeGreaterThan(0);
    expect(turn2.userTurn.hangulRatio).toBeLessThan(1);
    expect(turn2.speechLevelFeedback).toBeTruthy();
    expect(turn2.kokoaTurn.grammarTips?.length).toBeGreaterThan(0);

    // Other user cannot access session
    const hijackRes = await fetch(`${baseUrl}/api/kokoa/turn`, {
      method: 'POST',
      headers: authHeaders(tokenB),
      body: JSON.stringify({
        sessionId,
        transcript: '안녕하세요',
      }),
    });
    expect(hijackRes.status).toBe(404);

    // End session
    const end1Res = await fetch(`${baseUrl}/api/kokoa/end`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({ sessionId, durationSeconds: 120 }),
    });
    expect(end1Res.status).toBe(200);
    const end1 = await end1Res.json();
    expect(end1.xpEarned).toBe(26); // 10 + 2 * 8
    expect(end1.summary.userTurns).toBe(2);
    expect(end1.summary.grammarTipsCount).toBeGreaterThanOrEqual(1);
    expect(end1.summary.speechLevelUsed).toBe('haeyoche');
    const xpAfterEnd1 = end1.stats.totalXp;

    // Second end call must be idempotent (no double-awarded XP)
    const end2Res = await fetch(`${baseUrl}/api/kokoa/end`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({ sessionId, durationSeconds: 120 }),
    });
    expect(end2Res.status).toBe(200);
    const end2 = await end2Res.json();
    expect(end2.xpEarned).toBe(26);
    expect(end2.stats.totalXp).toBe(xpAfterEnd1);

    // History returns session with interrupted turn marked
    const historyRes = await fetch(`${baseUrl}/api/kokoa/history`, {
      headers: authHeaders(tokenA),
    });
    expect(historyRes.status).toBe(200);
    const history = await historyRes.json();
    expect(history.sessions.length).toBeGreaterThanOrEqual(1);
    expect(history.sessions[0].id).toBe(sessionId);
    expect(history.sessions[0].turns.some((t: { interrupted: boolean; text: string }) => t.interrupted && t.text === '네, 확인')).toBe(true);

    // Cannot send turn after session ended
    const afterEndTurn = await fetch(`${baseUrl}/api/kokoa/turn`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({ sessionId, transcript: '안녕하세요' }),
    });
    expect(afterEndTurn.status).toBe(400);
  });

  it('supports offline fallback across all 5 scenarios', async () => {
    for (const scenario of KOKOA_SCENARIOS) {
      const res = await fetch(`${baseUrl}/api/kokoa/start`, {
        method: 'POST',
        headers: authHeaders(tokenB),
        body: JSON.stringify({
          courseId: KOREAN_COURSE_ID,
          scenario,
          cefrLevel: 'A1',
          speechLevel: 'hasipsioche',
        }),
      });
      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.session.scenario).toBe(scenario);
      expect(data.engine).toBe('local-fallback');
    }
  });
});
