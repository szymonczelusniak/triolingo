# Triolingo (Korean Edition): Cloud Hosting & Media Storage Concept

This document outlines the production deployment architecture for **Triolingo: Korean Edition** while keeping local development 100% runnable with zero external API keys or paid cloud accounts.

## 1. Architecture Overview

```text
[ Browser / Future Mobile App (Expo) ]
       |                    |
       | HTTPS (Static)     | HTTPS (REST / JSON)
       v                    v
[ Cloudflare Pages /    [ Railway / Fly.io ]
  Vercel CDN ]            Node.js 22 + Express 5 API
                               |            |
                 Private TCP   |            | S3-Compatible API / CDN URL
                               v            v
                    [ Managed PostgreSQL ]  [ Cloudflare R2 ]
                      (Railway/Neon/         Pre-generated KO TTS MP3s,
                       Supabase)             native audio, stroke JSONs
```

## 2. Frontend Hosting (Static SPA)
- **Recommended:** **Cloudflare Pages** (zero egress bandwidth, native synergy with R2) or **Vercel**.
- **Build command:** `npm --workspace=packages/shared run build && npm --workspace=apps/web run build`
- **Output directory:** `apps/web/dist`
- **Environment variable:** `VITE_API_URL=https://api.triolingo.app/api`
- **SPA fallback rule:** Rewrite unknown paths (`/learn`, `/hangul`, `/kokoa`, `/hangame`, `/stats`, `/review`, `/arena`, `/library`, `/profile`) to `/index.html` with HTTP `200`.

## 3. Backend API Hosting (Containerized Node.js)
- **Recommended:** **Railway** (persistent containers, private networking to managed Postgres, straightforward usage billing).
- **Alternative:** **Fly.io** if multi-region edge latency near Seoul (`icn`) and Europe (`fra`/`waw`) becomes important.
- **Health check:** `GET /api/health`
- **Required secrets (prod only):**
  - `DATABASE_URL` (PostgreSQL connection string)
  - `GEMINI_API_KEY` (optional: Kokoa gracefully uses offline Korean fallback if omitted)
  - `MEDIA_PROVIDER=r2`
  - `R2_BUCKET=triolingo-media`
  - `R2_PUBLIC_BASE_URL=https://media.triolingo.app`

## 4. Database Migration: SQLite -> PostgreSQL
Local development uses dual SQLite buckets (`prisma/buckets/dev.db` and `prisma/buckets/live.db`). Moving to managed PostgreSQL (**Railway Postgres**, **Neon**, or **Supabase**):
1. Change `provider = "postgresql"` in `prisma/schema.prisma`.
2. Set `DATABASE_URL` to the managed Postgres connection URI.
3. Run `npx prisma migrate deploy` and `npx tsx prisma/seed.ts`.
4. All domain models (`Course`, `Unit`, `Lesson`, `VocabularyItem`, `SrsState`, `BookmarkPin`, `HangulMastery`, `HangameSandboxLog`, `CallSession`, `GameScore`) stay identical; multi-language schema remains intact for future re-activation.

## 5. Cloud Media Storage (Cloudflare R2)
- **Why R2:** S3-compatible object storage with **zero egress fees**, ideal for repeatedly replayed Korean TTS audio clips and stroke-order JSON assets.
- **Abstraction Layer:** Implemented in `server/src/services/mediaStorage.ts`.
  - **Development:** Serves local `/media/...` paths with instant browser Web Speech API (`ko-KR`) fallback.
  - **Production:** Returns public CDN (or presigned) R2 URLs when `MEDIA_PROVIDER=r2` or `R2_PUBLIC_BASE_URL` is configured.
- **Object Key Convention:**
  - `audio/ko/{level}/{vocabId}_{speed}.mp3`
  - Example: `audio/ko/a1/ko-v1_0.8.mp3`, `audio/ko/a1/ko-v1_1.0.mp3`, `audio/ko/a1/ko-v1_s_0.8.mp3`
- **Cache Header:**
  - `Cache-Control: public, max-age=31536000, immutable`
  - Content-addressed or versioned keys mean browsers and Cloudflare edge cache clips permanently.
- **Status Endpoint:** `GET /api/media/status` exposes active provider (`local` vs `r2`), key pattern, cache header, and fallback mode without leaking credentials.

## 6. Future Mobile Path (Expo / React Native)
The monorepo is already decoupled for mobile:
- **Shared Logic (`@triolingo/shared`):** Reuse exact DTOs, Zod validation, SM-2 SRS scheduler (`calculateSm2`), Hangul composition/decomposition (`packages/shared/src/korean.ts`), Sound Rules Engine (`koreanLab.ts`), and Hangame diff/box logic (`hangameSandbox.ts`).
- **REST API:** Consume the same Bearer-token endpoints (`/api/courses`, `/api/srs/*`, `/api/kokoa/*`, `/api/hangame/*`, `/api/stats/overview`, `/api/bookmarks`, `/api/hangul/mastery`).
- **Audio Assets:** Stream immutable R2 MP3 URLs via `expo-av` with local offline caching.
