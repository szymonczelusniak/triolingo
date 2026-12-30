# Frontend Agent Status

- **Owner Scope:** `apps/web/` (and frontend tests)
- **Last Updated:** 2026-12-30
- **Overall State:** `DONE — Batch 1 (FE-01..FE-04) & Batch 2 (FE-05..FE-08) complete, typechecked, built, and unit-tested`

## Queue Progress
| Task ID | Status | Summary / Notes |
| --- | --- | --- |
| `FE-01` | `DONE` | Typed API client methods, Korean-only shell, History API routing (`/learn`, `/hangul`, `/kokoa`, `/hangame`, `/stats`, etc.) |
| `FE-02` | `DONE` | `KokoaCallStudio.tsx`, `HangulLabPage.tsx`, `HangulStrokeCanvas.tsx`, `HangulKeyboard.tsx` |
| `FE-03` | `DONE` | `StatsPage.tsx` with 12-week heatmap, Hangul mastery, 7-day SRS forecast, 6-skill accuracy & weak-spot drill launcher |
| `FE-04` | `DONE` | `HangamePage.tsx` + `HangameSandboxView.tsx` (Listen & Write, Listen & Trace, Boxed Fill + Words/Sentences + IME-safe boxes) |
| `FE-05` | `DONE` | Deslop hairline redesign pass on `CoursePathView.tsx`, `LessonPlayer.tsx`, `SrsReviewHub.tsx`, `ArenaView.tsx`, `LibraryView.tsx`, and `ProfileView.tsx` (CSS tokens, hidden multi-course switchers when Korean-only, zero `bg-gradient-to-` / em dashes) |
| `FE-06` | `DONE` | Created reusable `BookmarkPinButton.tsx` (IME-safe mnemonic popover, Escape closes) and embedded inside `LessonPlayer.tsx` (plus toggleable `deconstructKoreanSentence` grammar colors & `HANJA_ROOTS` chips), `SrsReviewHub.tsx` (plus `analyzeKoreanPronunciation` spoken hints, `HANJA_ROOTS`, `0.6x/0.8x/1.0x` audio, 2-Set keyboard & `1-4`/`Space`/`Enter` shortcuts), and `KokoaCallStudio.tsx` |
| `FE-07` | `DONE` | Polished `HangameSandboxView.tsx` (multi-character paste across `Boxed Fill` syllable boxes, `aria-live="polite"` diff announcements, `localStorage` persistence for mode/contentType/speed/keyboard/forgiveness toggles, `beforeunload` + unmount auto-save) and `HangamePage.tsx` (auto-switches to `sandbox` when `focusTargets` arrives from `/stats` weak-spot drill) |
| `FE-08` | `DONE` | Added `api.getMediaStatus()` (`MediaStorageStatusDTO`) to `apps/web/src/lib/api.ts`, rendered Audio Media Storage status row (`local` vs `r2`, key pattern, fallback) in `ProfileView.tsx`, added hairline loading skeletons and keyboard-focusable heatmap cells (`tabIndex={0}`, `role="gridcell"`, `aria-label`) in `StatsPage.tsx` |

## Exact API Endpoints Consumed (Added in Batch 2)
- `GET /api/media/status` (`MediaStorageStatusDTO`) via `api.getMediaStatus()`
- `POST /api/bookmarks` (via `BookmarkPinButton.tsx`)
- Existing consumed endpoints unchanged: `/api/kokoa/*`, `/api/stats/overview`, `/api/hangame/*`, `/api/hangul/mastery`, `/api/bookmarks*`, `/api/courses*`, `/api/srs/*`

## Files Modified / Created (Batch 2)
- Created: `apps/web/src/components/BookmarkPinButton.tsx`
- Modified: `apps/web/src/lib/api.ts`, `apps/web/src/components/CoursePathView.tsx`, `apps/web/src/components/LessonPlayer.tsx`, `apps/web/src/components/SrsReviewHub.tsx`, `apps/web/src/components/ArenaView.tsx`, `apps/web/src/components/LibraryView.tsx`, `apps/web/src/components/ProfileView.tsx`, `apps/web/src/components/KokoaCallStudio.tsx`, `apps/web/src/components/HangameSandboxView.tsx`, `apps/web/src/components/HangamePage.tsx`, `apps/web/src/components/StatsPage.tsx`
- No files modified in `server/`, `prisma/`, `packages/shared/`, `docs/`, or `.agents/TASKS.md`.

## Verification Run
- `tsc --noEmit -p apps/web/tsconfig.json`: PASS (0 errors)
- `npm --workspace=apps/web run build`: PASS (`dist/index.html` 1.13 kB, CSS 94.91 kB, JS 865.40 kB in 2.50s; non-blocking Vite >500 kB chunk warning)
- `vitest run tests/frontend-korean.test.ts`: PASS (6/6 tests)
- Slop audit across all 11 touched Batch 2 files (`bg-gradient-to-`, `—`): PASS (0 hits)
- Live browser E2E click-through (`375px`/`390px`/`1280px` light & dark modes) was not run in this session; ready for Director E2E verification.

## Blockers / Contract Change Requests
- None.
