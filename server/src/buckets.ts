import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import type { DataBucket } from '@triolingo/shared';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../..');
const BUCKETS_DIR = path.join(ROOT_DIR, 'prisma', 'buckets');

mkdirSync(BUCKETS_DIR, { recursive: true });

export function getBucketDbPath(bucket: DataBucket): string {
  const filename = bucket === 'dev' ? 'dev.db' : 'live.db';
  return path.join(BUCKETS_DIR, filename);
}

export function getBucketDatabaseUrl(bucket: DataBucket): string {
  return `file:${getBucketDbPath(bucket)}`;
}

const clients = new Map<DataBucket, PrismaClient>();

export function getPrismaForBucket(bucket: DataBucket): PrismaClient {
  const existing = clients.get(bucket);
  if (existing) return existing;

  const client = new PrismaClient({
    datasources: {
      db: {
        url: getBucketDatabaseUrl(bucket),
      },
    },
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });
  clients.set(bucket, client);
  return client;
}

export async function disconnectAllBuckets() {
  await Promise.all(
    Array.from(clients.values()).map((client) => client.$disconnect())
  );
  clients.clear();
}
