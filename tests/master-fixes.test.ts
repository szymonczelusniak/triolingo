import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import {
  HANGUL_JAMO_CHART,
  SM2_MAX_EASE_FACTOR,
  SM2_MAX_INTERVAL_DAYS,
  SM2_MIN_EASE_FACTOR,
  STRICT_STROKE_PASS_THRESHOLD,
  calculateSm2,
  createJamoBank,
  gradeHangulTrace,
  placeJamoTile,
  popLastJamoTile,
  removeJamoTileById,
} from '@triolingo/shared';
import { createApp } from '../server/src/app.js';
import { disconnectAllBuckets, getPrismaForBucket } from '../server/src/buckets.js';
import { seedBucket } from '../prisma/seed.js';

describe('Jamo Bank unique tile restoration', () => {
  it('handles duplicate Jamo tiles, backspace, middle removal, and reset accurately', () => {
    const bank = createJamoBank(['ㄱ', 'ㅏ', 'ㄱ', 'ㅏ']);
    expect(bank[0].id).not.toBe(bank[2].id);

    let state = placeJamoTile([], bank[0]);
    state = placeJamoTile(state.placed, bank[1]);
    state = placeJamoTile(state.placed, bank[2]);
    state = placeJamoTile(state.placed, bank[3]);
    expect(state.text).toBe('가가');
    expect(state.placed).toHaveLength(4);

    // Pop last tile restores exact duplicate tile (index 3, not index 1)
    const popped = popLastJamoTile(state.placed);
    expect(popped.restored?.id).toBe(bank[3].id);
    expect(popped.placed.some((t) => t.id === bank[3].id)).toBe(false);
    expect(popped.placed.some((t) => t.id === bank[1].id)).toBe(true);

    // Removing a specific placed tile restores only that tile
    const removed = removeJamoTileById(popped.placed, bank[0].id);
    expect(removed.placed.some((t) => t.id === bank[0].id)).toBe(false);
    expect(removed.placed.some((t) => t.id === bank[2].id)).toBe(true);
  });
});

describe('Strict path-based Hangul stroke grading (>= 95% threshold)', () => {
  const ieung = HANGUL_JAMO_CHART.find((j) => j.glyph === 'ㅇ')!;
  const giyeok = HANGUL_JAMO_CHART.find((j) => j.glyph === 'ㄱ')!;
  const digeut = HANGUL_JAMO_CHART.find((j) => j.glyph === 'ㄷ')!;

  it('passes an exact clean trace at >= 95%', () => {
    const res = gradeHangulTrace(
      giyeok.strokes.map((s) => s.points.map((p) => ({ x: p.x + 0.5, y: p.y + 0.3 }))),
      giyeok.strokes
    );
    expect(res.threshold).toBe(STRICT_STROKE_PASS_THRESHOLD);
    expect(res.score).toBeGreaterThanOrEqual(95);
    expect(res.passed).toBe(true);
  });

  it('fails drawing ^ over ㅇ well below 50%', () => {
    const caret = [
      { x: 25, y: 60 },
      { x: 50, y: 20 },
      { x: 75, y: 60 },
    ];
    const res = gradeHangulTrace([caret], ieung.strokes);
    expect(res.score).toBeLessThan(50);
    expect(res.passed).toBe(false);
  });

  it('fails reversed stroke direction and wrong stroke counts', () => {
    const reversed = [giyeok.strokes[0].points.slice().reverse()];
    const revRes = gradeHangulTrace(reversed, giyeok.strokes);
    expect(revRes.passed).toBe(false);
    expect(revRes.score).toBeLessThan(30);
    expect(revRes.summary.toLowerCase()).toContain('direction');

    const missing = gradeHangulTrace([digeut.strokes[0].points], digeut.strokes);
    expect(missing.passed).toBe(false);
    expect(missing.summary.toLowerCase()).toContain('stroke count');
  });
});

describe('SM-2 overflow protection', () => {
  it('stays bounded across 50 consecutive Easy ratings with valid Dates', () => {
    let ef = 2.5;
    let interval = 1;
    let reps = 0;
    const now = new Date('2026-12-30T00:00:00.000Z');

    for (let i = 0; i < 50; i++) {
      const next = calculateSm2({ easeFactor: ef, intervalDays: interval, repetitions: reps, quality: 5, now });
      expect(next.intervalDays).toBeLessThanOrEqual(SM2_MAX_INTERVAL_DAYS);
      expect(next.easeFactor).toBeGreaterThanOrEqual(SM2_MIN_EASE_FACTOR);
      expect(next.easeFactor).toBeLessThanOrEqual(SM2_MAX_EASE_FACTOR);
      expect(Number.isFinite(next.nextReviewAt.getTime())).toBe(true);
      ef = next.easeFactor;
      interval = next.intervalDays;
      reps = next.repetitions;
    }
  });
});

describe('Master Fix API Integration (dev bucket)', () => {
  let server: Server;
  let baseUrl: string;
  let devToken: string;

  beforeAll(async () => {
    await seedBucket('dev');
    delete process.env.GEMINI_API_KEY;
    const db = getPrismaForBucket('dev');
    await db.shopPurchase.deleteMany({ where: { userId: 'dev-user-1' } });
    await db.userProfile.update({
      where: { id: 'dev-user-1' },
      data: { xpSpent: 0, equippedCosmeticsJson: '{}', totalXp: 500 },
    });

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
    devToken = ((await loginRes.json()) as { token: string }).token;
  });

  afterAll(async () => {
    const db = getPrismaForBucket('dev');
    await db.shopPurchase.deleteMany({ where: { userId: 'dev-user-1' } });
    await db.pdfResourceState.deleteMany({ where: { userId: 'dev-user-1', resourceId: 'korean-starter-guide' } });
    await db.srsState.deleteMany({ where: { userId: 'dev-user-1', vocabularyId: 'ko-v1' } });
    await db.userProfile.update({
      where: { id: 'dev-user-1' },
      data: { xpSpent: 0, equippedCosmeticsJson: '{}' },
    });
    server.closeAllConnections?.();
    await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
    await disconnectAllBuckets();
  });

  const headers = () => ({
    'Content-Type': 'application/json',
    'X-Triolingo-Bucket': 'dev',
    Authorization: `Bearer ${devToken}`,
  });

  it('serves Korean-only bosses with zero Hispanic/non-Korean records by default', async () => {
    const res = await fetch(`${baseUrl}/api/challenges/bosses`, { headers: headers() });
    expect(res.status).toBe(200);
    const { bosses } = (await res.json()) as { bosses: Array<{ languageCode: string; bossName: string }> };
    expect(bosses.length).toBeGreaterThanOrEqual(4);
    for (const b of bosses) {
      expect(b.languageCode).toBe('ko');
      expect(b.bossName).not.toMatch(/Carlos|Lucía|Marek|Zofia|Astrid/i);
    }
  });

  it('handles 50 consecutive SRS reviews on one card without 500 ISE', async () => {
    for (let i = 0; i < 50; i++) {
      const res = await fetch(`${baseUrl}/api/srs/review`, {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({ vocabularyId: 'ko-v1', quality: 5, mode: 'flashcard' }),
      });
      expect(res.status).toBe(200);
      const data = (await res.json()) as { remainingDueCount: number; srsState: { intervalDays: number } };
      expect(typeof data.remainingDueCount).toBe('number');
      expect(data.srsState.intervalDays).toBeLessThanOrEqual(SM2_MAX_INTERVAL_DAYS);
    }
  });

  it('supports atomic XP cosmetic shop purchase, double-buy prevention, and equip guards', async () => {
    const shopRes = await fetch(`${baseUrl}/api/shop`, { headers: headers() });
    expect(shopRes.status).toBe(200);
    const initial = (await shopRes.json()) as { totalXp: number; xpBalance: number };

    // Equip unowned item rejected with 403
    const unownedEquip = await fetch(`${baseUrl}/api/shop/equip`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ category: 'brush', itemId: 'brush-calligraphy' }),
    });
    expect(unownedEquip.status).toBe(403);

    // Purchase succeeds and keeps lifetime totalXp untouched
    const buy = await fetch(`${baseUrl}/api/shop/purchase`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ itemId: 'brush-calligraphy' }),
    });
    expect(buy.status).toBe(201);
    const afterBuy = (await buy.json()) as { totalXp: number; xpSpent: number; xpBalance: number };
    expect(afterBuy.totalXp).toBe(initial.totalXp);
    expect(afterBuy.xpSpent).toBe(100);
    expect(afterBuy.xpBalance).toBe(initial.xpBalance - 100);

    // Double purchase rejected with 409
    const doubleBuy = await fetch(`${baseUrl}/api/shop/purchase`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ itemId: 'brush-calligraphy' }),
    });
    expect(doubleBuy.status).toBe(409);

    // Equip now succeeds
    const equip = await fetch(`${baseUrl}/api/shop/equip`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ category: 'brush', itemId: 'brush-calligraphy' }),
    });
    expect(equip.status).toBe(200);
  });

  it('lists local PDFs, streams PDF bytes, saves annotations/progress, and blocks traversal', async () => {
    const listRes = await fetch(`${baseUrl}/api/resources`, { headers: headers() });
    expect(listRes.status).toBe(200);
    const { resources } = (await listRes.json()) as { resources: Array<{ id: string }> };
    expect(resources.some((r) => r.id === 'korean-starter-guide')).toBe(true);

    const fileRes = await fetch(`${baseUrl}/api/resources/korean-starter-guide/file`, { headers: headers() });
    expect(fileRes.status).toBe(200);
    expect(fileRes.headers.get('content-type')).toContain('application/pdf');

    const saveRes = await fetch(`${baseUrl}/api/resources/korean-starter-guide/state`, {
      method: 'PUT',
      headers: headers(),
      body: JSON.stringify({
        currentPage: 2,
        totalPages: 3,
        scrollOffset: 120,
        zoom: 1.25,
        completionPercent: 67,
        annotations: [{ id: 'n1', kind: 'note', page: 2, x: 0.4, y: 0.3, text: 'Review eun/neun' }],
      }),
    });
    expect(saveRes.status).toBe(200);

    const stateRes = await fetch(`${baseUrl}/api/resources/korean-starter-guide/state`, { headers: headers() });
    const state = (await stateRes.json()) as { currentPage: number; annotations: unknown[] };
    expect(state.currentPage).toBe(2);
    expect(state.annotations).toHaveLength(1);

    const travRes = await fetch(`${baseUrl}/api/resources/..%2F..%2F.env/file`, { headers: headers() });
    expect(travRes.status).toBe(404);
  });
});
