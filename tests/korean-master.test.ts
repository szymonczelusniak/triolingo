import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import {
  BATCHIM_RULES,
  CONJUGATION_DRILLS,
  HANGUL_JAMO_CHART,
  HANJA_ROOTS,
  SPEECH_LEVEL_PACKS,
  analyzeKoreanPronunciation,
  deconstructKoreanSentence,
  diffKoreanCharacters,
  selectNextSandboxItem,
  splitIntoSandboxBoxes,
  type HangameSandboxItemDTO,
} from '@triolingo/shared';
import { createApp } from '../server/src/app.js';
import { disconnectAllBuckets, getPrismaForBucket } from '../server/src/buckets.js';
import {
  IMMUTABLE_CACHE_CONTROL,
  buildAudioObjectKey,
  resolveMediaAsset,
} from '../server/src/services/mediaStorage.js';
import { seedBucket } from '../prisma/seed.js';

describe('Korean Lab & Kokoa pure engines', () => {
  it('ships complete 40 Hangul Jamo chart with stroke paths and 7 batchim rules', () => {
    expect(HANGUL_JAMO_CHART).toHaveLength(40);
    expect(BATCHIM_RULES).toHaveLength(7);
    for (const entry of HANGUL_JAMO_CHART) {
      expect(entry.strokes.length).toBeGreaterThanOrEqual(1);
      expect(entry.exampleWord.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('applies Korean sound-change rules accurately', () => {
    expect(analyzeKoreanPronunciation('한국어').spoken).toBe('한구거');
    expect(analyzeKoreanPronunciation('감사합니다').spoken).toBe('감사함니다');
    expect(analyzeKoreanPronunciation('학교').spoken).toBe('학꾜');
    expect(analyzeKoreanPronunciation('같이').spoken).toBe('가치');
    expect(analyzeKoreanPronunciation('좋아요').spoken).toBe('조아요');
    expect(analyzeKoreanPronunciation('좋다').spoken).toBe('조타');
    expect(analyzeKoreanPronunciation('국물').spoken).toBe('궁물');
  });

  it('has complete speech-level packs, Hanja roots, morphology tokens, and conjugation drills', () => {
    expect(SPEECH_LEVEL_PACKS.length).toBeGreaterThanOrEqual(6);
    expect(HANJA_ROOTS.length).toBeGreaterThanOrEqual(8);
    expect(CONJUGATION_DRILLS.length).toBeGreaterThanOrEqual(10);

    const tokens = deconstructKoreanSentence('선생님이 한국어를 가르치세요.');
    expect(tokens.some((t) => t.role === 'honorific')).toBe(true);
    expect(tokens.some((t) => t.role === 'topic_subject')).toBe(true);
    expect(tokens.some((t) => t.role === 'object')).toBe(true);
  });
});

describe('Hangame infinite sandbox pure helpers', () => {
  it('weights missed items higher and never repeats the same item back-to-back', () => {
    const pool: HangameSandboxItemDTO[] = [
      { id: 'a', contentType: 'words', target: '안녕', romanization: 'annyeong', translation: 'hi' },
      { id: 'b', contentType: 'words', target: '커피', romanization: 'keopi', translation: 'coffee' },
    ];
    for (let i = 0; i < 20; i++) {
      const next = selectNextSandboxItem(pool, 'a', { a: { seen: 1, missed: 10 }, b: { seen: 5, missed: 0 } });
      expect(next?.id).toBe('b');
    }
  });

  it('computes character-level Hangul diffs with spacing and punctuation options', () => {
    const exact = diffKoreanCharacters('안녕하세요!', '안녕하세요.', { ignorePunctuation: true });
    expect(exact.exact).toBe(true);
    expect(exact.accuracyPercent).toBe(100);

    const spaced = diffKoreanCharacters('커피한잔주세요', '커피 한 잔 주세요', { ignoreSpaces: true });
    expect(spaced.exact).toBe(true);

    const mismatch = diffKoreanCharacters('한글', '한굴');
    expect(mismatch.exact).toBe(false);
    expect(mismatch.cells[1]?.status).toBe('mismatch');
  });

  it('splits Korean sentences into syllable boxes, visual spaces, and punctuation', () => {
    const boxes = splitIntoSandboxBoxes('저는 학생이에요.');
    const syllables = boxes.filter((b) => b.kind === 'syllable');
    const spaces = boxes.filter((b) => b.kind === 'space');
    const punct = boxes.filter((b) => b.kind === 'punctuation');

    expect(syllables.map((s) => s.char).join('')).toBe('저는학생이에요');
    expect(syllables[0]?.index).toBe(0);
    expect(syllables[syllables.length - 1]?.index).toBe(6);
    expect(spaces).toHaveLength(1);
    expect(punct[0]?.char).toBe('.');
  });
});

describe('mediaStorage abstraction', () => {
  it('builds immutable local dev paths and R2 CDN URLs', () => {
    expect(buildAudioObjectKey({ level: 'A1', vocabId: 'ko-v1', speed: '0.8' })).toBe(
      'audio/ko/a1/ko-v1_0.8.mp3'
    );
    const local = resolveMediaAsset({ level: 'a1', vocabId: 'ko-v1', speed: '1.0' }, {});
    expect(local.provider).toBe('local');
    expect(local.url).toBe('/media/audio/ko/a1/ko-v1_1.0.mp3');
    expect(local.cacheControl).toBe(IMMUTABLE_CACHE_CONTROL);

    const r2 = resolveMediaAsset(
      { level: 'a1', vocabId: 'ko-v1', speed: '0.6' },
      { R2_PUBLIC_BASE_URL: 'https://cdn.example.com/' }
    );
    expect(r2.provider).toBe('r2');
    expect(r2.url).toBe('https://cdn.example.com/audio/ko/a1/ko-v1_0.6.mp3');
  });
});

describe('Korean Master API integration (dev bucket)', () => {
  let server: Server;
  let baseUrl: string;
  let devToken: string;

  beforeAll(async () => {
    await seedBucket('dev');
    delete process.env.GEMINI_API_KEY;
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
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
    const json = (await loginRes.json()) as { token: string };
    devToken = json.token;
  });

  afterAll(async () => {
    const db = getPrismaForBucket('dev');
    await db.bookmarkPin.deleteMany({ where: { itemKey: 'test:ko-pin' } });
    server.closeAllConnections?.();
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
    await disconnectAllBuckets();
  });

  const headers = () => ({
    'Content-Type': 'application/json',
    'X-Triolingo-Bucket': 'dev',
    Authorization: `Bearer ${devToken}`,
  });

  it('serves expanded Korean course with 3 units, 12 lessons, and 80+ vocab items', async () => {
    const res = await fetch(`${baseUrl}/api/courses`, { headers: headers() });
    expect(res.status).toBe(200);
    const { courses } = (await res.json()) as { courses: Array<{ id: string; units: unknown[]; totalLessons: number }> };
    const ko = courses.find((c) => c.id === 'course-ko');
    expect(ko).toBeTruthy();
    expect(ko!.units.length).toBeGreaterThanOrEqual(3);
    expect(ko!.totalLessons).toBeGreaterThanOrEqual(12);

    const vocabRes = await fetch(`${baseUrl}/api/courses/course-ko/vocabulary`, { headers: headers() });
    const { vocabulary } = (await vocabRes.json()) as { vocabulary: unknown[] };
    expect(vocabulary.length).toBeGreaterThanOrEqual(80);
  });

  it('persists bookmarks, hangul mastery, hangame sandbox sessions, and enriches /api/stats/overview', async () => {
    const mediaRes = await fetch(`${baseUrl}/api/media/status`);
    expect(mediaRes.status).toBe(200);

    const bmCreate = await fetch(`${baseUrl}/api/bookmarks`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({
        itemType: 'vocab',
        itemKey: 'test:ko-pin',
        term: '편의점',
        translation: 'convenience store',
        romanization: 'pyeonuijeom',
        note: 'Open 24h in Seoul',
      }),
    });
    expect(bmCreate.status).toBe(201);
    const { bookmark } = (await bmCreate.json()) as { bookmark: { id: string } };

    const bmPatch = await fetch(`${baseUrl}/api/bookmarks/${bookmark.id}`, {
      method: 'PATCH',
      headers: headers(),
      body: JSON.stringify({ note: 'Updated mnemonic' }),
    });
    expect(bmPatch.status).toBe(200);

    const bmDel = await fetch(`${baseUrl}/api/bookmarks/${bookmark.id}`, {
      method: 'DELETE',
      headers: headers(),
    });
    expect(bmDel.status).toBe(200);

    const hmRes = await fetch(`${baseUrl}/api/hangul/mastery`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ jamo: 'ㅎ', category: 'basic_consonant', accuracy: 88 }),
    });
    expect(hmRes.status).toBe(201);

    const poolRes = await fetch(`${baseUrl}/api/hangame/pool`, { headers: headers() });
    expect(poolRes.status).toBe(200);
    const pool = (await poolRes.json()) as { words: unknown[]; sentences: unknown[] };
    expect(pool.words.length).toBeGreaterThanOrEqual(80);
    expect(pool.sentences.length).toBeGreaterThanOrEqual(80);

    const sessRes = await fetch(`${baseUrl}/api/hangame/session`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({
        mode: 'listen_write',
        contentType: 'words',
        completedCount: 5,
        correctCount: 4,
        streakBest: 3,
        durationSeconds: 45,
        missedItems: [{ itemId: 'word:ko-v3', target: '죄송합니다', userAnswer: '제송합니다' }],
      }),
    });
    expect(sessRes.status).toBe(201);

    const statsRes = await fetch(`${baseUrl}/api/stats/overview?range=7d`, { headers: headers() });
    expect(statsRes.status).toBe(200);
    const overview = (await statsRes.json()) as {
      heatmap: unknown[];
      forecast7d: unknown[];
      hangulMasterySummary: { masteredJamo: number };
      weakSpots: unknown[];
      skillAccuracy: { reading: number; listening: number };
    };
    expect(overview.heatmap).toHaveLength(84);
    expect(overview.forecast7d).toHaveLength(7);
    expect(overview.hangulMasterySummary.masteredJamo).toBeGreaterThanOrEqual(1);
    expect(overview.weakSpots.length).toBeGreaterThanOrEqual(1);
    expect(typeof overview.skillAccuracy.listening).toBe('number');
  });
});
