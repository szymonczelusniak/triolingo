import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import {
  KOREAN_COURSE_ID,
  MEDIA_IMMUTABLE_CACHE_CONTROL,
  MEDIA_KEY_PATTERN,
} from '@triolingo/shared';
import { createApp } from '../server/src/app.js';
import { disconnectAllBuckets, getPrismaForBucket } from '../server/src/buckets.js';
import { resolveMediaAsset } from '../server/src/services/mediaStorage.js';
import { seedBucket } from '../prisma/seed.js';

let server: Server;
let baseUrl: string;
let token: string;
let userId: string;

beforeAll(async () => {
  await seedBucket('dev');
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });

  const suffix = Date.now();
  const reg = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: `sandbox.${suffix}@triolingo.test`,
      username: `sandbox${suffix}`,
      password: 'password123',
      displayName: 'Sandbox Tester',
      nativeLanguage: 'English',
      cefrGoal: 'A1',
      activeCourseId: KOREAN_COURSE_ID,
      bucket: 'dev',
    }),
  }).then((r) => r.json());
  token = reg.token;
  userId = reg.user.id;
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

describe('BE-07 — Hangame Infinite Sandbox Pool & Media Storage Hardening', () => {
  it('returns MediaStorageStatusDTO from GET /api/media/status and resolves local vs R2 URLs', async () => {
    const statusRes = await fetch(`${baseUrl}/api/media/status`);
    expect(statusRes.status).toBe(200);
    const status = await statusRes.json();
    expect(['local', 'r2']).toContain(status.provider);
    expect(typeof status.bucketConfigured).toBe('boolean');
    expect(typeof status.publicBaseUrlConfigured).toBe('boolean');
    expect(status.keyPattern).toBe(MEDIA_KEY_PATTERN);
    expect(status.cacheControl).toBe(MEDIA_IMMUTABLE_CACHE_CONTROL);

    for (const speed of ['0.6', '0.8', '1.0'] as const) {
      const localAsset = resolveMediaAsset(
        { language: 'ko', level: 'a1', vocabId: 'ko-v1', speed },
        {}
      );
      expect(localAsset.provider).toBe('local');
      expect(localAsset.key).toBe(`audio/ko/a1/ko-v1_${speed}.mp3`);
      expect(localAsset.url).toBe(`/media/audio/ko/a1/ko-v1_${speed}.mp3`);

      const r2Asset = resolveMediaAsset(
        { language: 'ko', level: 'a1', vocabId: 'ko-v1', speed },
        { R2_PUBLIC_BASE_URL: 'https://cdn.example.com/' }
      );
      expect(r2Asset.provider).toBe('r2');
      expect(r2Asset.key).toBe(`audio/ko/a1/ko-v1_${speed}.mp3`);
      expect(r2Asset.url).toBe(`https://cdn.example.com/audio/ko/a1/ko-v1_${speed}.mp3`);
    }
  });

  it('validates POST /api/hangame/session, clamps correctCount & XP (5..60), and tracks missCount in pool', async () => {
    const badMode = await fetch(`${baseUrl}/api/hangame/session`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        mode: 'invalid_mode',
        contentType: 'words',
        completedCount: 5,
        correctCount: 5,
      }),
    });
    expect(badMode.status).toBe(400);

    const badContent = await fetch(`${baseUrl}/api/hangame/session`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        mode: 'listen_write',
        contentType: 'paragraphs',
        completedCount: 5,
        correctCount: 5,
      }),
    });
    expect(badContent.status).toBe(400);

    // Fetch pool with speed variant 0.6
    const pool0 = await fetch(`${baseUrl}/api/hangame/pool?speed=0.6`, {
      headers: authHeaders(),
    }).then((r) => r.json());
    expect(pool0.courseId).toBe(KOREAN_COURSE_ID);
    expect(pool0.words.length).toBeGreaterThan(0);
    expect(pool0.words[0].audioUrl).toMatch(/audio\/ko\/a1\/.+_0\.6\.mp3$/);

    // Clamp correctCount > completedCount and empty missedItems
    const clampedRes = await fetch(`${baseUrl}/api/hangame/session`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        mode: 'listen_write',
        contentType: 'words',
        completedCount: 2,
        correctCount: 50,
        streakBest: 100,
        durationSeconds: 30,
        missedItems: [],
      }),
    });
    expect(clampedRes.status).toBe(201);
    const clamped = await clampedRes.json();
    expect(clamped.saved).toBe(true);
    expect(clamped.xpEarned).toBeGreaterThanOrEqual(5);
    expect(clamped.xpEarned).toBeLessThanOrEqual(60);

    // Log a missed item and confirm pool missCount increments
    const targetWord = pool0.words[0];
    const missRes = await fetch(`${baseUrl}/api/hangame/session`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        mode: 'boxed_fill',
        contentType: 'words',
        completedCount: 3,
        correctCount: 2,
        durationSeconds: 45,
        missedItems: [
          { itemId: targetWord.id, target: targetWord.target, userAnswer: '오답' },
          { itemId: targetWord.id, target: targetWord.target, userAnswer: '틀림' },
        ],
      }),
    });
    expect(missRes.status).toBe(201);
    const missJson = await missRes.json();
    expect(missJson.xpEarned).toBeGreaterThanOrEqual(5);
    expect(missJson.xpEarned).toBeLessThanOrEqual(60);

    const poolAfter = await fetch(`${baseUrl}/api/hangame/pool`, {
      headers: authHeaders(),
    }).then((r) => r.json());
    const updatedWord = poolAfter.words.find((w: { id: string }) => w.id === targetWord.id);
    expect(updatedWord.missCount).toBe(2);
  });
});
