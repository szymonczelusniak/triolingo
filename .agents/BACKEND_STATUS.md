# Backend Status — Triolingo (Korean Edition)

**Status:** IDLE (QUEUE COMPLETE) — Batch 1 (`BE-01`..`BE-04`) and Batch 2 (`BE-05`..`BE-08`) complete; awaiting Director sync & Batch 3 queue
**Updated:** 2026-12-30 (verified at `4add0c1`)

## Tasks Completed

### Batch 2 (`BE-05`..`BE-08`)
- **BE-05 — Korean-Only Active Course Guard & Arena Parity** (`DONE`)
  - Added 2 Korean Boss Fight scenarios (`boss-ko-cafe`, `boss-ko-cvs`) and 1 Korean Error-Detection challenge (`err-ko-1`) in [`server/src/challenges.ts`](../server/src/challenges.ts).
  - Updated `evaluateBossTurn`, `evaluateErrorChallenge`, and `evaluateWritingHeuristic` to use `normalizeKoreanText` and `evaluateKoreanAnswer` when Hangul is present, plus Korean polite-marker detection and Korean fallback replies.
  - Updated `POST /api/auth/register` in [`server/src/app.ts`](../server/src/app.ts) to default omitted `activeCourseId` to `KOREAN_COURSE_ID` (`course-ko`), while preserving explicit `activeCourseId` values for legacy tests.
  - Added `GET /api/edition/config` returning `KoreanEditionConfigDTO` (`koreanOnly: true`, `activeCourseId: 'course-ko'`, `speechLocale: 'ko-KR'`, `archivedCourseIds`).
  - Added [`tests/korean-arena.test.ts`](../tests/korean-arena.test.ts).
- **BE-06 — Hangul Mastery & Bookmark Pins Contract Hardening** (`DONE`)
  - Strictly typed `/api/bookmarks*` and `/api/hangul/mastery` responses in [`server/src/app.ts`](../server/src/app.ts) with `BookmarkListResponseDTO`, `BookmarkResponseDTO`, `BookmarkDeleteResponseDTO`, `HangulMasteryListResponseDTO`, and `HangulMasteryResponseDTO`.
  - Validated `jamo` against `HANGUL_JAMO_CHART` (rejects invalid glyphs with `400`) and preserved monotonic `bestAccuracy` on upsert.
  - Verified owner `404` guards and cross-bucket `401` isolation in [`tests/bookmarks-mastery.test.ts`](../tests/bookmarks-mastery.test.ts).
- **BE-07 — Hangame Infinite Sandbox Pool & Session Edge-Case Hardening** (`DONE`)
  - Refactored [`server/src/services/mediaStorage.ts`](../server/src/services/mediaStorage.ts) to import and enforce `MEDIA_IMMUTABLE_CACHE_CONTROL`, `MEDIA_KEY_PATTERN`, `MediaAssetDTO`, `MediaProvider`, and `MediaStorageStatusDTO` directly from `@triolingo/shared` (zero drift).
  - Hardened `GET /api/hangame/pool` (optional validated `?speed=0.6|0.8|1.0` variant, `safeJsonParse` for historical `missedJson`, strict `HangameSandboxPoolResponseDTO`) and `POST /api/hangame/session` (strict `HangameSandboxSessionSubmitResponseDTO`, `correctCount` clamped to `completedCount`, `xpEarned` bounded `5..60`).
  - Added [`tests/hangame-sandbox-api.test.ts`](../tests/hangame-sandbox-api.test.ts).
- **BE-08 — Stats Analytics Math & Zero-State Verification** (`DONE`)
  - Audited [`server/src/stats.ts`](../server/src/stats.ts): fixed local-timezone label drift by forcing `timeZone: 'UTC'` in `shortDateFmt` and `weekdayFmt` to match ISO UTC `dateKey` boundaries, and added deterministic tie-breaking sort on `weakSpots`.
  - Extended [`tests/stats-overview.test.ts`](../tests/stats-overview.test.ts) with assertions for 84-cell zeroed `heatmap`, 7-day zeroed `forecast7d`, `hangulMasterySummary`, `srsBreakdown`, `totalHoursStudied`, descending `weakSpots`, zero `NaN`s, and exact `course-ko` isolation (excluding `course-es` progress).

### Batch 1 (`BE-01`..`BE-04`)
- **BE-01 — Korean Course Seed (`course-ko`) & NFC-Safe Answer Checking** (`DONE`)
- **BE-02 — Kokoa Persistence & REST API (`/api/kokoa/*`)** (`DONE`)
- **BE-03 — Korean Stats Overview Endpoint (`GET /api/stats/overview`)** (`DONE`)
- **BE-04 — Hangame Session, Scoring & Leaderboard API (`/api/hangame/*`)** (`DONE`)

## Endpoints Implemented / Updated (Batch 2)
| Method | Path | Status Codes | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/edition/config` | `200` | Returns `KoreanEditionConfigDTO` (`koreanOnly: true`, `course-ko`, `ko-KR`, `archivedCourseIds`). |
| `POST` | `/api/auth/register` | `201`, `400`, `409` | Defaults omitted `activeCourseId` to `course-ko` while honoring explicit legacy values. |
| `GET` | `/api/challenges/bosses?courseId=course-ko` | `200`, `401` | Returns 2 Korean Boss Fight scenarios (`boss-ko-cafe`, `boss-ko-cvs`). |
| `POST` | `/api/challenges/bosses/turn` | `200`, `400`, `401`, `404` | NFC Hangul keyword matching, Korean politeness detection, and Korean fallback replies. |
| `GET` | `/api/challenges/errors?courseId=course-ko` | `200`, `401` | Returns Korean Error-Detection challenge (`err-ko-1`). |
| `POST` | `/api/challenges/errors/submit` | `200`, `400`, `401`, `404` | Uses `evaluateKoreanAnswer` when Hangul is present (NFC/spacing/Jamo hints). |
| `GET` | `/api/media/status` | `200` | Strictly typed `MediaStorageStatusDTO` from `@triolingo/shared`. |
| `GET` | `/api/bookmarks` | `200`, `401` | Strictly typed `BookmarkListResponseDTO`. |
| `POST` | `/api/bookmarks` | `201`, `400`, `401` | Strictly typed `BookmarkResponseDTO` (upsert by `userId + itemKey`). |
| `PATCH` | `/api/bookmarks/:id` | `200`, `400`, `401`, `404` | Strictly typed `BookmarkResponseDTO`; owner-guarded (`404` for other users). |
| `DELETE` | `/api/bookmarks/:id` | `200`, `401`, `404` | Strictly typed `BookmarkDeleteResponseDTO`; owner-guarded (`404` for other users). |
| `GET` | `/api/hangul/mastery` | `200`, `401` | Strictly typed `HangulMasteryListResponseDTO`. |
| `POST` | `/api/hangul/mastery` | `201`, `400`, `401` | Validates `jamo` against `HANGUL_JAMO_CHART`; monotonic `bestAccuracy`; returns `HangulMasteryResponseDTO`. |
| `GET` | `/api/hangame/pool` | `200`, `401` | Optional `?speed=0.6\|0.8\|1.0`, `audio/ko/{level}/{vocabId}_{speed}.mp3`, `missCount`, `HangameSandboxPoolResponseDTO`. |
| `POST` | `/api/hangame/session` | `201`, `400`, `401` | Clamps `correctCount <= completedCount`, bounds `xpEarned` (`5..60`), returns `HangameSandboxSessionSubmitResponseDTO`. |
| `GET` | `/api/stats/overview` | `200`, `400`, `401` | UTC-safe labels, deterministic `weakSpots` tie-breaking, verified 84-cell heatmap & 7-day forecast zero-states. |

## Test Pass/Fail Summary (Verified at `4add0c1`)
- **`tsc --noEmit -p server/tsconfig.json`:** PASS (0 errors)
- **`vitest run`:** **15/15 test files passed — 77/77 tests passed** (15.80s)
  - `tests/master-fixes.test.ts` (9/9)
  - `tests/korean-arena.test.ts` (3/3)
  - `tests/bookmarks-mastery.test.ts` (2/2)
  - `tests/hangame-sandbox-api.test.ts` (2/2)
  - `tests/stats-overview.test.ts` (4/4)
  - `tests/korean-course.test.ts` (4/4)
  - `tests/kokoa.test.ts` (4/4)
  - `tests/hangame.test.ts` (2/2)
  - `tests/korean-master.test.ts` (9/9)
  - `tests/api.test.ts` (15/15)
  - `tests/challenges.test.ts` (3/3)
  - `tests/chingo.test.ts` (3/3)
  - `tests/srs.test.ts` (8/8)
  - `tests/lexicon.test.ts` (3/3)
  - `tests/frontend-korean.test.ts` (6/6)
- All automated tests ran strictly against the `dev` bucket (`prisma/buckets/dev.db`). `live.db` was never mutated by tests.

## Blockers & Contract Change Requests
- No technical blockers or contract change requests.
- **Queue Note for Director:** `BE-05`..`BE-08` are already implemented and committed, though still labeled `READY` in `.agents/TASKS.md`, and no `BE-09+` tasks exist yet. Please mark `BE-05`..`BE-08` as `DONE` and queue Batch 3 tasks if needed.
