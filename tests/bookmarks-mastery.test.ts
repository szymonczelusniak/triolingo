import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createApp } from '../server/src/app.js';
import { disconnectAllBuckets, getPrismaForBucket } from '../server/src/buckets.js';
import { seedBucket } from '../prisma/seed.js';

let server: Server;
let baseUrl: string;
let tokenDev: string;
let tokenQa: string;

beforeAll(async () => {
  await seedBucket('dev');
  const db = getPrismaForBucket('dev');
  await db.bookmarkPin.deleteMany({
    where: {
      userId: { in: ['dev-user-1', 'dev-user-2'] },
      itemKey: { startsWith: 'test-be06-' },
    },
  });
  await db.hangulMastery.deleteMany({
    where: {
      userId: { in: ['dev-user-1', 'dev-user-2'] },
      jamo: { in: ['ㄱ', 'ㅏ'] },
    },
  });

  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });

  const [loginDev, loginQa] = await Promise.all([
    fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'dev@triolingo.test',
        password: 'devpass123',
        bucket: 'dev',
      }),
    }).then((r) => r.json()),
    fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'qa.polish@triolingo.test',
        password: 'qapass123',
        bucket: 'dev',
      }),
    }).then((r) => r.json()),
  ]);
  tokenDev = loginDev.token;
  tokenQa = loginQa.token;
});

afterAll(async () => {
  const db = getPrismaForBucket('dev');
  await db.bookmarkPin.deleteMany({
    where: {
      userId: { in: ['dev-user-1', 'dev-user-2'] },
      itemKey: { startsWith: 'test-be06-' },
    },
  });
  await db.hangulMastery.deleteMany({
    where: {
      userId: { in: ['dev-user-1', 'dev-user-2'] },
      jamo: { in: ['ㄱ', 'ㅏ'] },
    },
  });
  server.closeAllConnections?.();
  await new Promise<void>((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
  await disconnectAllBuckets();
});

function authHeaders(token: string, bucket: 'dev' | 'live' = 'dev') {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    'X-Triolingo-Bucket': bucket,
  };
}

describe('BE-06 — Hangul Mastery & Bookmark Pins Contract Hardening', () => {
  it('supports bookmark CRUD lifecycle, enforces owner 404 guard, and blocks cross-bucket access', async () => {
    // Reject invalid payload with 400
    const badRes = await fetch(`${baseUrl}/api/bookmarks`, {
      method: 'POST',
      headers: authHeaders(tokenDev),
      body: JSON.stringify({ itemKey: '', term: '', translation: '' }),
    });
    expect(badRes.status).toBe(400);

    // Create bookmark for dev-user-1
    const createRes = await fetch(`${baseUrl}/api/bookmarks`, {
      method: 'POST',
      headers: authHeaders(tokenDev),
      body: JSON.stringify({
        itemType: 'vocab',
        itemKey: 'test-be06-ko-v1',
        term: '안녕하세요',
        translation: 'Hello',
        romanization: 'annyeonghaseyo',
        note: 'Polite greeting',
      }),
    });
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    const id = created.bookmark.id;
    expect(created.bookmark.note).toBe('Polite greeting');

    // Cross-user PATCH and DELETE must return 404
    const hijackPatch = await fetch(`${baseUrl}/api/bookmarks/${id}`, {
      method: 'PATCH',
      headers: authHeaders(tokenQa),
      body: JSON.stringify({ note: 'Hijacked!' }),
    });
    expect(hijackPatch.status).toBe(404);

    const hijackDelete = await fetch(`${baseUrl}/api/bookmarks/${id}`, {
      method: 'DELETE',
      headers: authHeaders(tokenQa),
    });
    expect(hijackDelete.status).toBe(404);

    // Owner PATCH updates note
    const patchRes = await fetch(`${baseUrl}/api/bookmarks/${id}`, {
      method: 'PATCH',
      headers: authHeaders(tokenDev),
      body: JSON.stringify({ note: 'Updated mnemonic' }),
    });
    expect(patchRes.status).toBe(200);
    const patched = await patchRes.json();
    expect(patched.bookmark.note).toBe('Updated mnemonic');

    // Cross-bucket rejected with 401
    const crossBucket = await fetch(`${baseUrl}/api/bookmarks`, {
      headers: authHeaders(tokenDev, 'live'),
    });
    expect(crossBucket.status).toBe(401);

    // Owner DELETE returns { ok: true }
    const delRes = await fetch(`${baseUrl}/api/bookmarks/${id}`, {
      method: 'DELETE',
      headers: authHeaders(tokenDev),
    });
    expect(delRes.status).toBe(200);
    expect(await delRes.json()).toEqual({ ok: true });

    // Confirm deleted
    const listRes = await fetch(`${baseUrl}/api/bookmarks`, {
      headers: authHeaders(tokenDev),
    });
    const list = await listRes.json();
    expect(list.bookmarks.some((b: { id: string }) => b.id === id)).toBe(false);
  });

  it('rejects invalid jamo/accuracy and preserves monotonic bestAccuracy on Hangul mastery upserts', async () => {
    const invalidJamoRes = await fetch(`${baseUrl}/api/hangul/mastery`, {
      method: 'POST',
      headers: authHeaders(tokenDev),
      body: JSON.stringify({ jamo: 'Z', category: 'basic_consonant', accuracy: 80 }),
    });
    expect(invalidJamoRes.status).toBe(400);

    const invalidAccRes = await fetch(`${baseUrl}/api/hangul/mastery`, {
      method: 'POST',
      headers: authHeaders(tokenDev),
      body: JSON.stringify({ jamo: 'ㄱ', category: 'basic_consonant', accuracy: 120 }),
    });
    expect(invalidAccRes.status).toBe(400);

    // First practice: 85% -> mastered true
    const p1 = await fetch(`${baseUrl}/api/hangul/mastery`, {
      method: 'POST',
      headers: authHeaders(tokenDev),
      body: JSON.stringify({ jamo: 'ㄱ', category: 'basic_consonant', accuracy: 85 }),
    });
    expect(p1.status).toBe(201);
    const j1 = await p1.json();
    expect(j1.entry.bestAccuracy).toBe(85);
    expect(j1.entry.mastered).toBe(true);
    expect(j1.entry.practiceCount).toBe(1);

    // Second practice: lower 40% -> bestAccuracy MUST NOT regress
    const p2 = await fetch(`${baseUrl}/api/hangul/mastery`, {
      method: 'POST',
      headers: authHeaders(tokenDev),
      body: JSON.stringify({ jamo: 'ㄱ', category: 'basic_consonant', accuracy: 40 }),
    });
    expect(p2.status).toBe(201);
    const j2 = await p2.json();
    expect(j2.entry.bestAccuracy).toBe(85);
    expect(j2.entry.mastered).toBe(true);
    expect(j2.entry.practiceCount).toBe(2);

    // List contains entry
    const listRes = await fetch(`${baseUrl}/api/hangul/mastery`, {
      headers: authHeaders(tokenDev),
    });
    expect(listRes.status).toBe(200);
    const list = await listRes.json();
    expect(list.mastery.some((m: { jamo: string; bestAccuracy: number }) => m.jamo === 'ㄱ' && m.bestAccuracy === 85)).toBe(true);
  });
});
