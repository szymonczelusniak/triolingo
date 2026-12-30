# Triolingo (Korean Edition) — Multi-Agent Task Board

> **Director:** Owns `packages/shared/`, `docs/`, `.agents/`, root `package.json`, and integration/E2E verification.
> **Backend Agent:** Owns `server/` and `prisma/` (and backend/API tests when explicitly assigned).
> **Frontend Agent:** Owns `apps/web/`.
> **Protocol:** Update only your own status file (`.agents/BACKEND_STATUS.md` or `.agents/FRONTEND_STATUS.md`). Do NOT modify files outside your ownership or edit locked contracts in `packages/shared/`—flag contract gaps as `BLOCKED` in your status file for the Director.

---

## LOCKED CONTRACTS

- **Korean Constants, Hangul Helpers & Routes:** [`packages/shared/src/korean.ts`](../packages/shared/src/korean.ts) (exported via `@triolingo/shared`)
  - `KOREAN_COURSE_ID = 'course-ko'`, `KOREAN_LANGUAGE_CODE = 'ko'`, `KOREAN_SPEECH_LOCALE = 'ko-KR'`
  - `EDITION_ROUTES`: `/`, `/learn`, `/hangul`, `/kokoa`, `/stats`, `/hangame`, `/review`, `/library`, `/arena`, `/profile`
  - Hangul helpers: `isHangulSyllable`, `isHangulChar`, `decomposeHangulSyllable`, `composeHangulSyllable`, `normalizeKoreanText`, `detectHangulRatio`, `evaluateKoreanAnswer`
- **Korean Lab & Kokoa Toolkit Contracts:** [`packages/shared/src/koreanLab.ts`](../packages/shared/src/koreanLab.ts)
  - `HANGUL_JAMO_CHART` (40 jamo + stroke paths), `BATCHIM_RULES` (7 coda rules), `analyzeKoreanPronunciation`, `SPEECH_LEVEL_PACKS`, `HANJA_ROOTS`, `CURATED_DECONSTRUCTIONS`, `deconstructKoreanSentence`, `CONJUGATION_DRILLS`
  - `BookmarkPinDTO`, `CreateBookmarkSchema`, `UpdateBookmarkSchema`, `HangulMasteryDTO`, `UpsertHangulMasterySchema`
- **Hangame Infinite Sandbox Contracts:** [`packages/shared/src/hangameSandbox.ts`](../packages/shared/src/hangameSandbox.ts)
  - `HANGAME_SANDBOX_MODES`, `HANGAME_CONTENT_TYPES`, `HangameSandboxItemDTO`, `HangameSandboxPoolResponseDTO`, `SubmitHangameSandboxSessionSchema`, `HangameSandboxSessionSubmitResponseDTO`
  - Helpers: `selectNextSandboxItem`, `diffKoreanCharacters`, `splitIntoSandboxBoxes`
- **Media Storage & Response Envelope Contracts:** [`packages/shared/src/media.ts`](../packages/shared/src/media.ts)
  - `MEDIA_PROVIDERS`, `MEDIA_KEY_PATTERN`, `MEDIA_IMMUTABLE_CACHE_CONTROL`, `MediaAssetDTO`, `MediaStorageStatusDTO`, `BookmarkListResponseDTO`, `BookmarkResponseDTO`, `BookmarkDeleteResponseDTO`, `HangulMasteryListResponseDTO`, `HangulMasteryResponseDTO`, `KoreanEditionConfigDTO`
- **Kokoa Contracts:** `KokoaConfigDTO`, `DEFAULT_KOKOA_CONFIG`, `KokoaConfigSchema`, `UpdateKokoaConfigSchema`, `StartKokoaCallSchema`, `SendKokoaTurnSchema`, `EndKokoaCallSchema`, `KokoaTurnDTO`, `KokoaSessionDTO`, `KokoaStartResponseDTO`, `KokoaTurnResponseDTO`, `KokoaEndResponseDTO`, `KokoaHistoryResponseDTO`, `KokoaConfigResponseDTO`
- **`/stats` Contracts:** `StatsRangeSchema`, `GetStatsOverviewQuerySchema`, `KoreanStatsOverviewDTO` (including `HeatmapCellDTO`, `HangulMasterySummaryDTO`, `SrsBreakdownDTO`, `SrsForecastPointDTO`, `SkillAccuracySplitDTO`, `WeakSpotDTO`), `KoreanMasteryStatsDTO`, `KoreanStatsSkillBreakdownDTO`, `KoreanActivityPointDTO`, `KokoaStatsSummaryDTO`, `HangameStatsSummaryDTO`, `KoreanMilestoneDTO`
- **`/hangame` Arcade Contracts:** `GetHangameSessionQuerySchema`, `SubmitHangameScoreSchema`, `HangameRoundResultItemSchema`, `HangamePromptDTO`, `HangameSessionResponseDTO`, `HangameScoreDTO`, `HangameLeaderboardEntryDTO`, `HangameScoresResponseDTO`, `HangameSubmitResponseDTO`
- **Full Endpoint Spec:** [`docs/API_CONTRACT.md`](../docs/API_CONTRACT.md)
- **Cloud Hosting Concept:** [`docs/DEPLOYMENT_CONCEPT.md`](../docs/DEPLOYMENT_CONCEPT.md)
- **Compatibility Rule:** Keep existing legacy exports (`ChingoConfigDTO`, `/api/call/*`, `/api/game/*`, `UserStatsDTO`) intact until Director approves cleanup.
- **Database Safety Rule:** All automated tests and resets MUST target `dev` bucket (`prisma/buckets/dev.db`) ONLY. Never mutate `live.db` from tests.

### Pre-Flight Environment Note
`node_modules/` and both SQLite buckets (`dev.db`, `live.db`) are installed and seeded. Always use PowerShell `$env:DATABASE_URL="file:./buckets/dev.db"` when pushing/resetting SQLite on Windows. Batch 1 (`BE-01`..`BE-04`, `FE-01`..`FE-04`) is complete and pushed (`a040233`). Batch 2 (`BE-05`..`BE-08`, `FE-05`..`FE-08`) covers Master Prompt hardening, reusable Kokoa lesson integration, legacy view deslop polish, and contract parity verification.

---

## BACKEND QUEUE

### BE-01 — Korean Course Seed (`course-ko`) & NFC-Safe Answer Checking
- **Status:** `DONE`
- **Goal:** Seed a clean Korean A1 starter course (`course-ko`, `code: 'ko'`, `speechLocale: 'ko-KR'`, `flagEmoji: '🇰🇷'`) into `dev` & `live` buckets (minimum 2 units, 4 lessons/unit, rich Hangul vocabulary with Revised Romanization, grammar notes covering `은/는`, `이/가`, `해요체`, and Korean Boss/Error scenarios if appropriate), and switch `/api/exercises/check` to use `evaluateKoreanAnswer` when input/expected contains Hangul.
- **Exact Files to Touch:**
  - `prisma/seed-data/korean.ts` (new)
  - `prisma/seed.ts` (wire `koreanCourse` into both buckets without removing existing courses yet)
  - `server/src/app.ts` (update `/api/exercises/check` to detect Hangul and delegate to `evaluateKoreanAnswer`)
  - `tests/korean-course.test.ts` (new — tests `course-ko` presence in `dev` bucket, vocabulary shape, and Hangul answer check with spacing/Jamo hints)
- **Contract / Schema Reference:** `KOREAN_COURSE_ID`, `KOREAN_LANGUAGE_CODE`, `KOREAN_SPEECH_LOCALE`, `detectHangulRatio`, `evaluateKoreanAnswer` in `packages/shared/src/korean.ts`; `ImportCourseSchema` in `packages/shared/src/schemas.ts`; Section 1 of `docs/API_CONTRACT.md`.
- **Acceptance Criteria:**
  - `GET /api/courses` returns `course-ko` with valid units/lessons and `speechLocale: 'ko-KR'`.
  - `GET /api/courses/course-ko/vocabulary` returns Korean items with Hangul `term` and non-empty `phonetic` (Romanization).
  - `POST /api/exercises/check` handles NFC Hangul answers, spacing tolerance (`isSpacingHint`), and Jamo typo hints (`isJamoTypoHint`) without breaking existing Latin-script tests.
  - `tests/korean-course.test.ts` passes against `dev` bucket only.

### BE-02 — Kokoa Persistence & REST API (`/api/kokoa/*`)
- **Status:** `DONE`
- **Goal:** Implement Kokoa config persistence, speech-level-aware conversation engine (Gemini when `GEMINI_API_KEY` is set + deterministic Korean local fallback offline/in tests), barge-in interruption handling, XP/activity awarding, and history endpoints—keeping legacy `/api/call/*` intact.
- **Exact Files to Touch:**
  - `prisma/schema.prisma` (add minimal fields or JSON column if needed for Kokoa config/speechLevel/romanization/grammarTips/hangulRatio; keep existing columns intact so legacy code doesn't break)
  - `server/src/kokoa.ts` (new — opening/reply generator with `banmal` / `haeyoche` / `hasipsioche` prompts + offline Korean fallback across all 5 `KOKOA_SCENARIOS`)
  - `server/src/services.ts` (add `DEFAULT_KOKOA_CONFIG` parsing helper)
  - `server/src/app.ts` (register `GET /api/kokoa/config`, `PATCH /api/kokoa/config`, `POST /api/kokoa/start`, `POST /api/kokoa/turn`, `POST /api/kokoa/end`, `GET /api/kokoa/history`)
  - `tests/kokoa.test.ts` (new — config merge, start/turn/interruption/end idempotency, history ordering, auth/bucket isolation, offline deterministic fallback)
- **Contract / Schema Reference:** All Kokoa types & schemas in `packages/shared/src/korean.ts`; Section 2 of `docs/API_CONTRACT.md`.
- **Acceptance Criteria:**
  - Rejects `courseId !== 'course-ko'` with `400`.
  - Computes `hangulRatio` via `detectHangulRatio()` on every turn.
  - Returns `romanization`, `translation`, `suggestedReplies` (array of `{ text, romanization, translation }`), and optional `grammarTips`/`speechLevelFeedback`.
  - Ending a session twice is idempotent and does not double-award XP.
  - All requests and responses pass strict Zod/DTO contract checks; `tests/kokoa.test.ts` passes cleanly.

### BE-03 — Korean Stats Overview Endpoint (`GET /api/stats/overview`)
- **Status:** `DONE`
- **Goal:** Implement `GET /api/stats/overview?range=7d|30d|all` returning `KoreanStatsOverviewDTO` scoped to the authenticated user, bucket, and `course-ko`, aggregating lessons, SRS, Kokoa sessions, Hangame scores, arena attempts, and milestones.
- **Exact Files to Touch:**
  - `server/src/stats.ts` (new — `buildKoreanStatsOverview(db, userId, bucket, range)`)
  - `server/src/app.ts` (register `GET /api/stats/overview`)
  - `tests/stats-overview.test.ts` (new — fresh zero-activity user, seeded activity user, `7d`/`30d`/`all` range counts, invalid range `400`)
- **Contract / Schema Reference:** `GetStatsOverviewQuerySchema`, `KoreanStatsOverviewDTO`, `KoreanMasteryStatsDTO`, `KoreanStatsSkillBreakdownDTO`, `KoreanActivityPointDTO`, `KokoaStatsSummaryDTO`, `HangameStatsSummaryDTO`, `KoreanMilestoneDTO` in `packages/shared/src/korean.ts`; Section 3 of `docs/API_CONTRACT.md`.
- **Acceptance Criteria:**
  - Returns `koreanOnly: true` and valid `UserStatsDTO` nested under `stats`.
  - Fresh user returns clean zeroes (`0`, `[]`, `favoriteScenario: null`) with zero `NaN` or `null` crashes.
  - `activity` returns 7 entries for `range=7d` and 30 entries for `range=30d`.
  - `tests/stats-overview.test.ts` passes.

### BE-04 — Hangame Session, Scoring & Leaderboard API (`/api/hangame/*`)
- **Status:** `DONE`
- **Goal:** Implement `/api/hangame/session`, `/api/hangame/submit`, and `/api/hangame/scores` supporting `jamo_rush`, `hangul_blaster`, and `particle_quiz` using `course-ko` vocabulary plus curated Jamo/particle prompt banks.
- **Exact Files to Touch:**
  - `prisma/schema.prisma` (if needed, add optional metadata column e.g. `metadataJson String @default("{}")` on `GameScore` to store `mode`, `difficulty`, `accuracyPercent`, `durationSeconds` cleanly without breaking `krillion`)
  - `server/src/hangame.ts` (new — prompt generator using `decomposeHangulSyllable`, particle quiz bank, authoritative XP calculator, score/leaderboard mapper)
  - `server/src/app.ts` (register `GET /api/hangame/session`, `POST /api/hangame/submit`, `GET /api/hangame/scores`)
  - `tests/hangame.test.ts` (new — all 3 modes & difficulties, Jamo piece completeness check, submit persistence, `isPersonalBest`, leaderboard ranking, bucket isolation)
- **Contract / Schema Reference:** All Hangame types & schemas in `packages/shared/src/korean.ts`; Section 4 of `docs/API_CONTRACT.md`.
- **Acceptance Criteria:**
  - `jamo_rush` prompts include every decomposed Jamo of `targetHangul` plus distractors.
  - `particle_quiz` prompts include `___` placeholder and unambiguous Korean particle `options` (`은/는`, `이/가`, `을/를`, etc.).
  - `POST /api/hangame/submit` persists `gameType: 'hangame'`, computes bounded server XP (`5..60`), updates `DailyActivity`, and sets `isPersonalBest` accurately.
  - `GET /api/hangame/scores` separates `hangame` from legacy `krillion` scores.
  - `tests/hangame.test.ts` passes.

### BE-05 — Korean-Only Active Course Guard & Arena Parity
- **Status:** `READY`
- **Goal:** Ensure `register` defaults `activeCourseId` to `course-ko`, optionally support `?includeArchived=true` on `GET /api/courses` (defaulting to Korean-only metadata while keeping legacy tests passing), and add Korean Boss Fight / Error-Detection Challenge scenarios in `server/src/challenges.ts` so `/arena` is 100% playable in Korean.
- **Exact Files to Touch:**
  - `server/src/challenges.ts` (add Korean Boss Fight scenarios e.g. Seoul Cafe / Convenience Store negotiation + Korean Error-Detection challenge)
  - `server/src/app.ts` (verify `RegisterSchema` / `course-ko` defaults and add `GET /api/edition/config` returning `KoreanEditionConfigDTO` if needed)
  - `tests/korean-arena.test.ts` (new — tests Korean Boss Fight turns & Error-Detection grading in `dev` bucket)
- **Contract / Schema Reference:** `KoreanEditionConfigDTO` in `packages/shared/src/media.ts`; `BossScenarioDTO`, `ErrorChallengeDTO` in `packages/shared/src/types.ts`.
- **Acceptance Criteria:**
  - `GET /api/challenges/bosses?courseId=course-ko` returns >= 2 Korean scenarios.
  - `GET /api/challenges/errors?courseId=course-ko` returns >= 1 Korean proofreading challenge.
  - Existing `tests/api.test.ts` and `tests/challenges.test.ts` remain 100% green.

### BE-06 — Hangul Mastery & Bookmark Pins Contract Hardening
- **Status:** `READY`
- **Goal:** Audit and harden `/api/hangul/mastery` and `/api/bookmarks*` against the locked response envelopes in `packages/shared/src/media.ts`, adding strict user-ownership isolation tests, validation-failure `400` tests, and upsert idempotency tests (plus cross-bucket isolation verification).
- **Exact Files to Touch:**
  - `server/src/app.ts` (type responses with `BookmarkListResponseDTO`, `BookmarkResponseDTO`, `BookmarkDeleteResponseDTO`, `HangulMasteryListResponseDTO`, `HangulMasteryResponseDTO`; reject invalid `jamo`/`itemKey`)
  - `tests/bookmarks-mastery.test.ts` (new — CRUD lifecycle, owner `404` guard between `dev-user-1` and `qa.polish`, `400` invalid payloads, upsert accuracy monotonicity)
- **Contract / Schema Reference:** `BookmarkPinDTO`, `CreateBookmarkSchema`, `UpdateBookmarkSchema`, `HangulMasteryDTO`, `UpsertHangulMasterySchema` in `packages/shared/src/koreanLab.ts`; response envelopes in `packages/shared/src/media.ts`; Sections 5 & 6 of `docs/API_CONTRACT.md`.
- **Acceptance Criteria:**
  - Another user cannot `PATCH` or `DELETE` a bookmark they do not own (`404`).
  - `bestAccuracy` never regresses when a lower-accuracy practice is submitted.
  - `tests/bookmarks-mastery.test.ts` passes against `dev` bucket only.

### BE-07 — Hangame Infinite Sandbox Pool & Session Edge-Case Hardening
- **Status:** `READY`
- **Goal:** Harden `GET /api/hangame/pool` and `POST /api/hangame/session` so `correctCount > completedCount` is clamped/validated, `audioUrl` speed variants (`0.6`, `0.8`, `1.0`) match `mediaStorage.ts` naming (`audio/ko/{level}/{vocabId}_{speed}.mp3`), and `missCount` reflects recent sandbox misses accurately.
- **Exact Files to Touch:**
  - `server/src/app.ts` (audit/refine `/api/hangame/pool` & `POST /api/hangame/session`)
  - `server/src/services/mediaStorage.ts` (verify `MediaStorageStatusDTO` & `MediaAssetDTO` strict return types)
  - `tests/hangame-sandbox-api.test.ts` (new — pool weighting metadata, XP clamping `5..60`, empty `missedItems`, invalid mode `400`, R2 vs local URL resolution)
- **Contract / Schema Reference:** `HangameSandboxPoolResponseDTO`, `SubmitHangameSandboxSessionSchema`, `HangameSandboxSessionSubmitResponseDTO` in `packages/shared/src/hangameSandbox.ts`; `MediaAssetDTO`, `MediaStorageStatusDTO` in `packages/shared/src/media.ts`; Sections 7 & 8 of `docs/API_CONTRACT.md`.
- **Acceptance Criteria:**
  - `GET /api/media/status` strictly satisfies `MediaStorageStatusDTO`.
  - `POST /api/hangame/session` rejects invalid `mode`/`contentType` with `400` and bounds `xpEarned` to `5..60`.
  - `tests/hangame-sandbox-api.test.ts` passes.

### BE-08 — Stats Analytics Math & Zero-State Verification
- **Status:** `READY`
- **Goal:** Audit `server/src/stats.ts` calculations (`heatmap`, `hangulMasterySummary`, `srsBreakdown`, `forecast7d`, `skillAccuracy`, `weakSpots`, `totalHoursStudied`) for zero-activity users, timezone-safe UTC day boundaries, and exact `course-ko` scoping (excluding any archived non-Korean progress).
- **Exact Files to Touch:**
  - `server/src/stats.ts` (fix any edge cases found in zero-activity or multi-day math)
  - `tests/stats-overview.test.ts` (extend with assertions for `heatmap.length === 84`, `forecast7d.length === 7`, zero `NaN`s, `weakSpots` sorted descending, and exact `course-ko` isolation)
- **Contract / Schema Reference:** `KoreanStatsOverviewDTO` and nested DTOs in `packages/shared/src/korean.ts`; Section 8 of `docs/API_CONTRACT.md`.
- **Acceptance Criteria:**
  - Zero-activity user returns valid 84-cell heatmap (`level: 0`) and 7-day forecast (`dueCount: 0`) with zero `NaN` or `null` errors.
  - Extended `tests/stats-overview.test.ts` passes cleanly.

---

## FRONTEND QUEUE

### FE-01 — API Client Methods & URL Routing (`/kokoa`, `/stats`, `/hangame`)
- **Status:** `DONE`
- **Goal:** Add strongly typed API client methods for Kokoa, `/stats/overview`, and `/hangame/*`, and introduce lightweight History API routing synced to `EDITION_ROUTES` so direct navigation, refresh, and back/forward buttons work for `/learn`, `/kokoa`, `/stats`, `/hangame`, `/review`, `/library`, `/arena`, and `/profile`.
- **Exact Files to Touch:**
  - `apps/web/src/lib/api.ts` (add `getKokoaConfig`, `updateKokoaConfig`, `startKokoaCall`, `sendKokoaTurn`, `endKokoaCall`, `getKokoaHistory`, `getStatsOverview`, `getHangameSession`, `submitHangameScore`, `getHangameScores`)
  - `apps/web/src/lib/router.ts` (new — tiny History API hook/helper using `EDITION_ROUTES` from `@triolingo/shared`; no extra npm dependency needed)
  - `apps/web/src/App.tsx` (wire `/kokoa`, `/stats`, `/hangame` nav items & route rendering; default active course preference to `course-ko` when available)
- **Contract / Schema Reference:** `EDITION_ROUTES`, `KOREAN_COURSE_ID`, and all Kokoa/Stats/Hangame DTOs in `packages/shared/src/korean.ts`; `docs/API_CONTRACT.md`.
- **Acceptance Criteria:**
  - Navigating to `/stats`, `/hangame`, or `/kokoa` directly renders the matching view and survives page reload.
  - Browser Back/Forward switches views cleanly without losing auth state.
  - All API calls include `Authorization` and `X-Triolingo-Bucket` via existing `request()` helper.
  - `apps/web` passes `tsc --noEmit -p apps/web/tsconfig.json`.

### FE-02 — Kokoa Studio UI (`/kokoa`)
- **Status:** `DONE`
- **Goal:** Build the Korean-only **Kokoa** speaking & coaching studio with speech-level switcher (`반말` / `해요체` / `하십시오체`), `convenience_store` scenario, Hangul/Romanization toggle, inline grammar-tip cards, Hangul ratio meter per user turn, voice/avatar customization, barge-in interruption support, and session summary modal.
- **Exact Files to Touch:**
  - `apps/web/src/components/KokoaCallStudio.tsx` (new — reuse `ChingoAvatar` & `call-audio.ts` helpers where appropriate, keep `ko-KR` speech locale)
  - `apps/web/src/App.tsx` (mount `<KokoaCallStudio />` at `/kokoa`)
- **Contract / Schema Reference:** `KokoaConfigDTO`, `KokoaScenario`, `KoreanSpeechLevel`, `KokoaStartResponseDTO`, `KokoaTurnResponseDTO`, `KokoaEndResponseDTO`, `KokoaHistoryResponseDTO` in `packages/shared/src/korean.ts`; Section 2 of `docs/API_CONTRACT.md`.
- **Acceptance Criteria:**
  - Supports all 5 scenarios (`casual`, `cafe`, `travel`, `convenience_store`, `free`) and all 3 speech levels.
  - Respects `showRomanization` and `showHangulBreakdown` toggles and persists config via `PATCH /api/kokoa/config`.
  - Renders `grammarTips`, `speechLevelFeedback`, and `hangulRatio` badges cleanly in light and dark mode.
  - Shows a clear empty/fallback state when offline (`engine === 'local-fallback'`) or `course-ko` is not yet seeded.
  - Typechecks cleanly and matches existing tactile Tailwind design language + responsive mobile layout.

### FE-03 — Dedicated Stats Page (`/stats`)
- **Status:** `DONE`
- **Goal:** Build the `/stats` Korean Edition analytics page backed by `GET /api/stats/overview?range=7d|30d|all`, displaying range switcher, Korean course mastery, Known/Learning/Unseen lexicon split, skill breakdown (`lessons`, `srs`, `kokoa`, `hangame`, `arena`), activity chart, Kokoa speech-level distribution, Hangame mode highs, milestones, and daily goal / streak freeze controls.
- **Exact Files to Touch:**
  - `apps/web/src/components/StatsPage.tsx` (new)
  - `apps/web/src/App.tsx` (mount `<StatsPage />` at `/stats`)
- **Contract / Schema Reference:** `StatsRange`, `KoreanStatsOverviewDTO` and nested DTOs in `packages/shared/src/korean.ts`; Section 3 of `docs/API_CONTRACT.md`.
- **Acceptance Criteria:**
  - Range switcher (`7d`, `30d`, `all`) re-fetches `/api/stats/overview?range=...` with loading and error/retry states.
  - Renders cleanly for zero-activity accounts (no broken charts, no `NaN%`).
  - Reuses `api.updateSettings` for daily XP goal and Streak Freeze purchases and propagates updated `stats` via `onStatsUpdated`.
  - Responsive from mobile (`375px`) to desktop (`1280px`) in light and dark mode.

### FE-04 — Hangame Hangul Arcade Page (`/hangame`)
- **Status:** `DONE`
- **Goal:** Build the `/hangame` page featuring mode selector (`Jamo Rush`, `Hangul Blaster`, `Particle Quiz`), difficulty selector (`beginner`, `intermediate`, `advanced`), interactive gameplay loop using `composeHangulSyllable` / `evaluateKoreanAnswer` for instant client feedback, combo/timer HUD, Web Audio SFX toggle, post-round summary with personal-best badge, recent scores, and bucket leaderboard.
- **Exact Files to Touch:**
  - `apps/web/src/components/HangamePage.tsx` (new)
  - `apps/web/src/App.tsx` (mount `<HangamePage />` at `/hangame`)
- **Contract / Schema Reference:** `HangameMode`, `HangameDifficulty`, `HangameSessionResponseDTO`, `SubmitHangameScoreSchema`, `HangameScoresResponseDTO`, `HangameSubmitResponseDTO`, `composeHangulSyllable`, `evaluateKoreanAnswer` in `packages/shared/src/korean.ts`; Section 4 of `docs/API_CONTRACT.md`.
- **Acceptance Criteria:**
  - All 3 modes (`jamo_rush`, `hangul_blaster`, `particle_quiz`) are fully playable with keyboard and tap/click controls.
  - Uses `GET /api/hangame/session` to start rounds, `POST /api/hangame/submit` to persist finished runs, and `GET /api/hangame/scores` to display mode highs, recent scores, and leaderboard.
  - Calls `onStatsUpdated(res.stats)` after submission so header XP/level updates immediately.
  - Clean empty/error states and responsive layout in light and dark mode.

### FE-05 — Deslop Redesign Pass on Legacy Views
- **Status:** `READY`
- **Goal:** Bring the remaining baseline views into strict compliance with the Deslop Korean stationery design system (`@theme` tokens in `apps/web/src/index.css`, hairline borders, sharp-to-medium radii `6px–12px`, zero rainbow gradients, zero em dashes `—`, zero decorative emoji, `44px` mobile tap targets, and keyboard shortcuts `1–4`/`Space`/`Enter`).
- **Exact Files to Touch:**
  - `apps/web/src/components/CoursePathView.tsx` (remove redundant multi-course switcher when Korean-only; swap slate/rounded-3xl classes to CSS tokens)
  - `apps/web/src/components/LessonPlayer.tsx` (apply editorial hairline surfaces, `font-hangul` spacing, `1-4`/`Space`/`Enter` shortcuts)
  - `apps/web/src/components/SrsReviewHub.tsx` (editorial hairline flashcards, speed buttons `0.6x/0.8x/1.0x`)
  - `apps/web/src/components/ArenaView.tsx` (clean Korean-only Arena styling)
  - `apps/web/src/components/LibraryView.tsx` (Korean-only filter & editorial cards)
  - `apps/web/src/components/ProfileView.tsx` (editorial profile & theme tokens)
- **Contract / Schema Reference:** Design tokens in `apps/web/src/index.css`; `KOREAN_COURSE_ID` in `packages/shared/src/korean.ts`.
- **Acceptance Criteria:**
  - Light and Dark modes pass WCAG AA contrast (`4.5:1` normal text) on every updated view.
  - Zero horizontal overflow at `375px` and `390px`.
  - `tsc --noEmit -p apps/web/tsconfig.json` passes with 0 errors.

### FE-06 — Embed Kokoa Tools Inside Lessons, SRS & Kokoa Studio
- **Status:** `READY`
- **Goal:** Extract and embed reusable **Bookmark Pin** buttons, **Hanja Root** tooltips, **Grammar Morphology Color-Coding** toggle, and **Speech-Level Switcher** directly inside `LessonPlayer.tsx`, `SrsReviewHub.tsx`, and `KokoaCallStudio.tsx` so learners can pin notes and inspect etymology/morphology without leaving active study.
- **Exact Files to Touch:**
  - `apps/web/src/components/BookmarkPinButton.tsx` (new — calls `api.saveBookmark` with inline mnemonic popover)
  - `apps/web/src/components/LessonPlayer.tsx` (add Bookmark Pin + toggleable morphology breakdown on Korean example sentences + Hanja chip when term matches `HANJA_ROOTS`)
  - `apps/web/src/components/SrsReviewHub.tsx` (add Bookmark Pin + Sound Rules spoken hint via `analyzeKoreanPronunciation`)
  - `apps/web/src/components/KokoaCallStudio.tsx` (add one-click Bookmark Pin on Kokoa replies)
- **Contract / Schema Reference:** `HANJA_ROOTS`, `analyzeKoreanPronunciation`, `deconstructKoreanSentence`, `CreateBookmarkSchema` in `packages/shared/src/koreanLab.ts`; `BookmarkResponseDTO` in `packages/shared/src/media.ts`.
- **Acceptance Criteria:**
  - Pinning a word/phrase inside Lesson, SRS, or Kokoa immediately persists to `/api/bookmarks` and appears in `/hangul` -> **Saved Deck**.
  - Morphology color-coding toggles cleanly without shifting layout or hiding Hangul text.
  - Zero console errors and full keyboard accessibility (`Escape` closes popovers).

### FE-07 — Hangame Infinite Sandbox UX, IME & Accessibility Polish
- **Status:** `READY`
- **Goal:** Polish `HangameSandboxView.tsx` for effortless keyboard-only and mobile touch study: ensure `Boxed Fill` handles multi-character paste and Korean IME syllable replacement cleanly, add `aria-live="polite"` announcements for correct/incorrect diffs, persist user's preferred mode/speed/contentType in `localStorage`, and prompt/auto-save unsaved session progress before switching away.
- **Exact Files to Touch:**
  - `apps/web/src/components/HangameSandboxView.tsx`
  - `apps/web/src/components/HangamePage.tsx` (ensure clean state sync when leaving/entering `Timed Arcade`)
- **Contract / Schema Reference:** `HangameSandboxMode`, `HangameContentType`, `diffKoreanCharacters`, `splitIntoSandboxBoxes` in `packages/shared/src/hangameSandbox.ts`.
- **Acceptance Criteria:**
  - Pasting a Korean word/sentence into Box 1 distributes syllables accurately across boxes.
  - Mode, content type, speed, and forgiveness toggles survive page refresh.
  - Works seamlessly with both physical Korean IME and built-in 2-Set virtual keyboard at `390px` and `1280px`.

### FE-08 — Stats Diagnostics Polish & Media Status Indicator
- **Status:** `READY`
- **Goal:** Add a clean Media Storage status row inside `ProfileView.tsx` (backed by `GET /api/media/status`, typed with `MediaStorageStatusDTO`), add loading skeletons/empty copy refinements in `StatsPage.tsx`, and verify `Drill Weak Spots` highlights clearly on `/hangame` with a one-click reset.
- **Exact Files to Touch:**
  - `apps/web/src/lib/api.ts` (add `getMediaStatus(): Promise<MediaStorageStatusDTO>`)
  - `apps/web/src/components/ProfileView.tsx` (display active audio storage provider `local` vs `r2`, key pattern, and `ko-KR` Web Speech fallback)
  - `apps/web/src/components/StatsPage.tsx` (add crisp loading state + zero-activity guidance + tooltip keyboard focus support on heatmap cells)
- **Contract / Schema Reference:** `MediaStorageStatusDTO` in `packages/shared/src/media.ts`; `KoreanStatsOverviewDTO` in `packages/shared/src/korean.ts`.
- **Acceptance Criteria:**
  - `ProfileView.tsx` accurately renders `GET /api/media/status` with graceful error fallback.
  - Heatmap cells are readable via keyboard focus (`title`/`aria-label`), and `/stats` has zero horizontal overflow at `375px`/`390px`.
  - `tsc --noEmit -p apps/web/tsconfig.json` and `npm run build` pass.
