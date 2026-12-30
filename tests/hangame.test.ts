import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import {
  decomposeHangulSyllable,
  HANGAME_DIFFICULTIES,
  HANGAME_GAME_TYPE,
  HANGAME_MODES,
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
  const rA = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `hangame.a.${suffix}@triolingo.test`,
      username: `hangamea${suffix}`,
      password: 'password123',
      displayName: 'Hangame Player A',
      nativeLanguage: 'English',
      cefrGoal: 'A1',
      activeCourseId: KOREAN_COURSE_ID,
      bucket: 'dev',
    }),
  });
  const jA = await rA.json();
  tokenA = jA.token;
  userAId = jA.user.id;

  const rB = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `hangame.b.${suffix}@triolingo.test`,
      username: `hangameb${suffix}`,
      password: 'password123',
      displayName: 'Hangame Player B',
      nativeLanguage: 'English',
      cefrGoal: 'A1',
      activeCourseId: KOREAN_COURSE_ID,
      bucket: 'dev',
    }),
  });
  const jB = await rB.json();
  tokenB = jB.token;
  userBId = jB.user.id;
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

describe('BE-04 — Hangame Session, Scoring & Leaderboard API', () => {
  it('generates valid sessions for all 3 modes and difficulties', async () => {
    for (const mode of HANGAME_MODES) {
      for (const difficulty of HANGAME_DIFFICULTIES) {
        const res = await fetch(
          `${baseUrl}/api/hangame/session?mode=${mode}&difficulty=${difficulty}&limit=5`,
          { headers: authHeaders(tokenA) }
        );
        expect(res.status).toBe(200);
        const session = await res.json();
        expect(session.courseId).toBe(KOREAN_COURSE_ID);
        expect(session.mode).toBe(mode);
        expect(session.difficulty).toBe(difficulty);
        expect(session.prompts).toHaveLength(5);

        if (mode === 'jamo_rush') {
          for (const p of session.prompts) {
            expect(Array.isArray(p.jamoPieces)).toBe(true);
            // Every decomposed Jamo of targetHangul must exist in jamoPieces
            const remaining = [...p.jamoPieces];
            for (const ch of p.targetHangul.normalize('NFC')) {
              const parts = decomposeHangulSyllable(ch);
              if (!parts) continue;
              for (const piece of [parts.initial, parts.medial, parts.final].filter(Boolean)) {
                const idx = remaining.indexOf(piece);
                expect(idx).toBeGreaterThanOrEqual(0);
                remaining.splice(idx, 1);
              }
            }
          }
        }

        if (mode === 'particle_quiz') {
          for (const p of session.prompts) {
            expect(p.prompt).toContain('___');
            expect(p.options.length).toBeGreaterThanOrEqual(2);
            expect(p.options).toContain(p.correctAnswer);
          }
        }

        if (mode === 'hangul_blaster') {
          for (const p of session.prompts) {
            expect(p.options).toHaveLength(4);
            expect(p.options).toContain(p.correctAnswer);
          }
        }
      }
    }
  });

  it('persists hangame scores separately from krillion, computes bounded XP, personal best, and leaderboard', async () => {
    // Seed a huge legacy krillion score for user A — must NOT affect hangame scores!
    await fetch(`${baseUrl}/api/game/submit`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({
        courseId: KOREAN_COURSE_ID,
        score: 99999,
        maxCombo: 99,
        wordsCleared: 50,
      }),
    });

    // Submit first hangame score for A
    const sub1 = await fetch(`${baseUrl}/api/hangame/submit`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({
        courseId: KOREAN_COURSE_ID,
        mode: 'jamo_rush',
        difficulty: 'beginner',
        score: 800,
        maxCombo: 4,
        itemsCleared: 7,
        accuracyPercent: 85,
        durationSeconds: 60,
      }),
    });
    expect(sub1.status).toBe(201);
    const j1 = await sub1.json();
    expect(j1.isPersonalBest).toBe(true);
    expect(j1.gameScore.gameType).toBe(HANGAME_GAME_TYPE);
    expect(j1.xpEarned).toBeGreaterThanOrEqual(5);
    expect(j1.xpEarned).toBeLessThanOrEqual(60);

    // Lower score is NOT a personal best
    const sub2 = await fetch(`${baseUrl}/api/hangame/submit`, {
      method: 'POST',
      headers: authHeaders(tokenA),
      body: JSON.stringify({
        courseId: KOREAN_COURSE_ID,
        mode: 'particle_quiz',
        difficulty: 'intermediate',
        score: 500,
        maxCombo: 2,
        itemsCleared: 5,
        accuracyPercent: 70,
        durationSeconds: 50,
      }),
    });
    const j2 = await sub2.json();
    expect(j2.isPersonalBest).toBe(false);

    // Higher score for B puts B above A on leaderboard
    const subB = await fetch(`${baseUrl}/api/hangame/submit`, {
      method: 'POST',
      headers: authHeaders(tokenB),
      body: JSON.stringify({
        courseId: KOREAN_COURSE_ID,
        mode: 'hangul_blaster',
        difficulty: 'advanced',
        score: 2500,
        maxCombo: 12,
        itemsCleared: 20,
        accuracyPercent: 98,
        durationSeconds: 58,
      }),
    });
    const jB = await subB.json();
    expect(jB.isPersonalBest).toBe(true);
    expect(jB.xpEarned).toBe(60); // capped at 60

    const scoresRes = await fetch(`${baseUrl}/api/hangame/scores`, {
      headers: authHeaders(tokenA),
    });
    expect(scoresRes.status).toBe(200);
    const scores = await scoresRes.json();
    expect(scores.courseId).toBe(KOREAN_COURSE_ID);
    expect(scores.highScore).toBe(800); // NOT 99999 from krillion!
    expect(scores.modeHighScores.jamo_rush).toBe(800);
    expect(scores.modeHighScores.particle_quiz).toBe(500);
    expect(scores.modeHighScores.hangul_blaster).toBe(0);
    expect(scores.recentScores.every((s: { gameType: string }) => s.gameType === 'hangame')).toBe(true);
    expect(scores.leaderboard[0].userId).toBe(userBId);
    expect(scores.leaderboard[0].rank).toBe(1);
    expect(scores.leaderboard[0].score).toBe(2500);

    // Cross-bucket rejected
    const crossRes = await fetch(`${baseUrl}/api/hangame/scores`, {
      headers: authHeaders(tokenA, 'live'),
    });
    expect(crossRes.status).toBe(401);
  });
});
