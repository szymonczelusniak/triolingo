import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import {
  ImportCourseSchema,
  KOREAN_COURSE_ID,
  KOREAN_LANGUAGE_CODE,
  KOREAN_SPEECH_LOCALE,
  detectHangulRatio,
} from '@triolingo/shared';
import { createApp } from '../server/src/app.js';
import { disconnectAllBuckets } from '../server/src/buckets.js';
import { seedBucket } from '../prisma/seed.js';
import { koreanCourse } from '../prisma/seed-data/korean.js';

let server: Server;
let baseUrl: string;
let devToken: string;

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
  delete process.env.GEMINI_API_KEY;
});

afterAll(async () => {
  server.closeAllConnections?.();
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
  await disconnectAllBuckets();
});

function authHeaders() {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${devToken}`,
    'X-Triolingo-Bucket': 'dev',
  };
}

describe('BE-01 — Korean Course Seed & NFC-Safe Answer Checking', () => {
  it('validates koreanCourse seed data against ImportCourseSchema', () => {
    const parsed = ImportCourseSchema.safeParse(koreanCourse);
    expect(parsed.success).toBe(true);
    expect(koreanCourse.id).toBe(KOREAN_COURSE_ID);
    expect(koreanCourse.code).toBe(KOREAN_LANGUAGE_CODE);
    expect(koreanCourse.speechLocale).toBe(KOREAN_SPEECH_LOCALE);
    expect(koreanCourse.flagEmoji).toBe('🇰🇷');
    expect(koreanCourse.units.length).toBeGreaterThanOrEqual(2);
    for (const unit of koreanCourse.units) {
      expect(unit.lessons.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('returns course-ko in GET /api/courses with ko-KR locale', async () => {
    const res = await fetch(`${baseUrl}/api/courses`, { headers: authHeaders() });
    expect(res.status).toBe(200);
    const data = await res.json();
    const ko = data.courses.find((c: { id: string }) => c.id === KOREAN_COURSE_ID);
    expect(ko).toBeDefined();
    expect(ko.code).toBe('ko');
    expect(ko.speechLocale).toBe('ko-KR');
    expect(ko.flagEmoji).toBe('🇰🇷');
    expect(ko.units.length).toBeGreaterThanOrEqual(2);
    expect(ko.totalLessons).toBeGreaterThanOrEqual(8);
  });

  it('returns Korean vocabulary with Hangul terms and Romanization', async () => {
    const res = await fetch(`${baseUrl}/api/courses/${KOREAN_COURSE_ID}/vocabulary`, {
      headers: authHeaders(),
    });
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(Array.isArray(data.vocabulary)).toBe(true);
    expect(data.vocabulary.length).toBeGreaterThanOrEqual(30);
    for (const item of data.vocabulary) {
      expect(detectHangulRatio(item.term)).toBeGreaterThan(0);
      expect(typeof item.phonetic).toBe('string');
      expect(item.phonetic.trim().length).toBeGreaterThan(0);
      expect(item.audioLang).toBe('ko-KR');
    }
  });

  it('handles NFC Hangul, spacing hints, Jamo typo hints, and Latin answers in /api/exercises/check', async () => {
    // 1. Exact NFC vs NFD Hangul input
    const nfdInput = '안녕하세요'.normalize('NFD');
    const exactRes = await fetch(`${baseUrl}/api/exercises/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: nfdInput, expected: '안녕하세요' }),
    });
    expect(exactRes.status).toBe(200);
    const exactData = await exactRes.json();
    expect(exactData.isCorrect).toBe(true);
    expect(exactData.isExact).toBe(true);
    expect(exactData.isSpacingHint).toBe(false);
    expect(exactData.isJamoTypoHint).toBe(false);

    // 2. Spacing tolerance
    const spaceRes = await fetch(`${baseUrl}/api/exercises/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: '저는학생이에요', expected: '저는 학생이에요' }),
    });
    const spaceData = await spaceRes.json();
    expect(spaceData.isCorrect).toBe(true);
    expect(spaceData.isExact).toBe(false);
    expect(spaceData.isSpacingHint).toBe(true);
    expect(spaceData.hasTypoOrDiacriticHint).toBe(true);

    // 3. Jamo typo hint (감사함니다 vs 감사합니다)
    const jamoRes = await fetch(`${baseUrl}/api/exercises/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: '감사함니다', expected: '감사합니다' }),
    });
    const jamoData = await jamoRes.json();
    expect(jamoData.isCorrect).toBe(true);
    expect(jamoData.isExact).toBe(false);
    expect(jamoData.isJamoTypoHint).toBe(true);
    expect(jamoData.hasTypoOrDiacriticHint).toBe(true);

    // 4. Latin-script compatibility
    const latinRes = await fetch(`${baseUrl}/api/exercises/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ input: 'cafe con leche', expected: 'Café con leche' }),
    });
    const latinData = await latinRes.json();
    expect(latinData.isCorrect).toBe(true);
    expect(latinData.hasTypoOrDiacriticHint).toBe(true);
  });
});
