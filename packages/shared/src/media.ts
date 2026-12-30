import { z } from 'zod';
import { KOREAN_COURSE_ID, KOREAN_SPEECH_LOCALE } from './korean.js';
import type { BookmarkPinDTO, HangulMasteryDTO } from './koreanLab.js';

export const MEDIA_PROVIDERS = ['local', 'r2'] as const;
export const MediaProviderSchema = z.enum(MEDIA_PROVIDERS);
export type MediaProvider = z.infer<typeof MediaProviderSchema>;

export const MEDIA_KEY_PATTERN = 'audio/ko/{level}/{vocabId}_{speed}.mp3' as const;
export const MEDIA_IMMUTABLE_CACHE_CONTROL =
  'public, max-age=31536000, immutable' as const;

export interface MediaAssetDTO {
  provider: MediaProvider;
  key: string;
  url: string;
  cacheControl: string;
}

export interface MediaStorageStatusDTO {
  provider: MediaProvider;
  bucketConfigured: boolean;
  publicBaseUrlConfigured: boolean;
  keyPattern: typeof MEDIA_KEY_PATTERN;
  cacheControl: typeof MEDIA_IMMUTABLE_CACHE_CONTROL;
  fallback: string;
}

export interface BookmarkListResponseDTO {
  bookmarks: BookmarkPinDTO[];
}

export interface BookmarkResponseDTO {
  bookmark: BookmarkPinDTO;
}

export interface BookmarkDeleteResponseDTO {
  ok: true;
}

export interface HangulMasteryListResponseDTO {
  mastery: HangulMasteryDTO[];
}

export interface HangulMasteryResponseDTO {
  entry: HangulMasteryDTO;
}

export interface KoreanEditionConfigDTO {
  koreanOnly: true;
  activeCourseId: typeof KOREAN_COURSE_ID;
  speechLocale: typeof KOREAN_SPEECH_LOCALE;
  archivedCourseIds: string[];
}
