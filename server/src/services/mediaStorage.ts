/**
 * Environment-agnostic media storage abstraction.
 * - Development (`NODE_ENV !== 'production'` or no R2 config): serves local `/media/...` paths.
 * - Production (when `R2_PUBLIC_BASE_URL` or `R2_BUCKET` is configured): returns immutable CDN URLs
 *   matching `audio/ko/{level}/{vocabId}_{speed}.mp3`.
 */

import {
  MEDIA_IMMUTABLE_CACHE_CONTROL,
  MEDIA_KEY_PATTERN,
  type MediaAssetDTO,
  type MediaProvider,
  type MediaStorageStatusDTO,
} from '@triolingo/shared';

export type { MediaProvider };

export interface MediaAssetSpec {
  language?: string;
  level: string;
  vocabId: string;
  speed?: '0.6' | '0.8' | '1.0' | string;
  ext?: 'mp3' | 'ogg' | 'json';
}

export const IMMUTABLE_CACHE_CONTROL = MEDIA_IMMUTABLE_CACHE_CONTROL;

export function buildAudioObjectKey(spec: MediaAssetSpec): string {
  const lang = (spec.language ?? 'ko').toLowerCase();
  const level = spec.level.toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const id = spec.vocabId.replace(/[^a-zA-Z0-9_-]/g, '');
  const speed = (spec.speed ?? '1.0').replace(/[^0-9.]/g, '') || '1.0';
  const ext = spec.ext ?? 'mp3';
  return `audio/${lang}/${level}/${id}_${speed}.${ext}`;
}

export function getMediaProvider(env: NodeJS.ProcessEnv = process.env): MediaProvider {
  if (env.MEDIA_PROVIDER === 'r2' || env.R2_PUBLIC_BASE_URL?.trim()) {
    return 'r2';
  }
  return 'local';
}

export function resolveMediaAsset(
  spec: MediaAssetSpec,
  env: NodeJS.ProcessEnv = process.env
): MediaAssetDTO {
  const key = buildAudioObjectKey(spec);
  const provider = getMediaProvider(env);

  if (provider === 'r2') {
    const base = (env.R2_PUBLIC_BASE_URL ?? 'https://media.triolingo.app').replace(/\/+$/, '');
    return {
      provider: 'r2',
      key,
      url: `${base}/${key}`,
      cacheControl: MEDIA_IMMUTABLE_CACHE_CONTROL,
    };
  }

  return {
    provider: 'local',
    key,
    url: `/media/${key}`,
    cacheControl: MEDIA_IMMUTABLE_CACHE_CONTROL,
  };
}

export interface CategoryMediaSpec {
  language?: string;
  category: 'jamo' | 'words' | 'sentences';
  id: string;
  ext?: 'mp3' | 'ogg' | 'json';
}

export function buildCategoryAudioKey(spec: CategoryMediaSpec): string {
  const lang = (spec.language ?? 'ko').toLowerCase();
  const id = spec.id.replace(/[^a-zA-Z0-9_-]/g, '');
  const ext = spec.ext ?? 'mp3';
  return `audio/${lang}/${spec.category}/${id}.${ext}`;
}

export function resolveCategoryMediaAsset(
  spec: CategoryMediaSpec,
  env: NodeJS.ProcessEnv = process.env
): MediaAssetDTO {
  const key = buildCategoryAudioKey(spec);
  const provider = getMediaProvider(env);

  if (provider === 'r2') {
    const base = (env.R2_PUBLIC_BASE_URL ?? 'https://media.triolingo.app').replace(/\/+$/, '');
    return {
      provider: 'r2',
      key,
      url: `${base}/${key}`,
      cacheControl: MEDIA_IMMUTABLE_CACHE_CONTROL,
    };
  }

  return {
    provider: 'local',
    key,
    url: `/media/${key}`,
    cacheControl: MEDIA_IMMUTABLE_CACHE_CONTROL,
  };
}

export function getMediaStorageStatus(
  env: NodeJS.ProcessEnv = process.env
): MediaStorageStatusDTO {
  const provider = getMediaProvider(env);
  return {
    provider,
    bucketConfigured: Boolean(env.R2_BUCKET?.trim()),
    publicBaseUrlConfigured: Boolean(env.R2_PUBLIC_BASE_URL?.trim()),
    keyPattern: MEDIA_KEY_PATTERN,
    cacheControl: MEDIA_IMMUTABLE_CACHE_CONTROL,
    fallback: 'web-speech-api (ko-KR)',
  };
}
