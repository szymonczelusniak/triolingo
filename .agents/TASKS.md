# Triolingo (Korean Edition) — Multi-Agent Task Board

> **Director:** Owns `packages/shared/`, `docs/`, `.agents/`, root `package.json`, and integration/E2E verification.
> **Backend Agent:** Owns `server/` and `prisma/` (and backend/API tests when explicitly assigned).
> **Frontend Agent:** Owns `apps/web/`.
> **Protocol:** Update only your own status file (`.agents/BACKEND_STATUS.md` or `.agents/FRONTEND_STATUS.md`). Do NOT modify files outside your ownership or edit locked contracts in `packages/shared/`—flag contract gaps as `BLOCKED` in your status file for the Director.

---

## LOCKED CONTRACTS

- **Korean Constants, Hangul Helpers & Routes:** [`packages/shared/src/korean.ts`](../packages/shared/src/korean.ts) (exported via `@triolingo/shared`)
  - `KOREAN_COURSE_ID = 'course-ko'`, `KOREAN_LANGUAGE_CODE = 'ko'`, `KOREAN_SPEECH_LOCALE = 'ko-KR'`
  - `EDITION_ROUTES`: `/`, `/learn`, `/kokoa`, `/stats`, `/hangame`, `/review`, `/library`, `/arena`, `/profile`
  - Hangul helpers: `isHangulSyllable`, `isHangulChar`, `decomposeHangulSyllable`, `composeHangulSyllable`, `normalizeKoreanText`, `detectHangulRatio`, `evaluateKoreanAnswer`
- **Kokoa Contracts:** `KokoaConfigDTO`, `DEFAULT_KOKOA_CONFIG`, `KokoaConfigSchema`, `UpdateKokoaConfigSchema`, `StartKokoaCallSchema`, `SendKokoaTurnSchema`, `EndKokoaCallSchema`, `KokoaTurnDTO`, `KokoaSessionDTO`, `KokoaStartResponseDTO`, `KokoaTurnResponseDTO`, `KokoaEndResponseDTO`, `KokoaHistoryResponseDTO`, `KokoaConfigResponseDTO`
- **`/stats` Contracts:** `StatsRangeSchema`, `GetStatsOverviewQuerySchema`, `KoreanStatsOverviewDTO`, `KoreanMasteryStatsDTO`, `KoreanStatsSkillBreakdownDTO`, `KoreanActivityPointDTO`, `KokoaStatsSummaryDTO`, `HangameStatsSummaryDTO`, `KoreanMilestoneDTO`
- **`/hangame` Contracts:** `GetHangameSessionQuerySchema`, `SubmitHangameScoreSchema`, `HangameRoundResultItemSchema`, `HangamePromptDTO`, `HangameSessionResponseDTO`, `HangameScoreDTO`, `HangameLeaderboardEntryDTO`, `HangameScoresResponseDTO`, `HangameSubmitResponseDTO`
- **Full Endpoint Spec:** [`docs/API_CONTRACT.md`](../docs/API_CONTRACT.md)
- **Compatibility Rule:** Keep existing legacy exports (`ChingoConfigDTO`, `/api/call/*`, `/api/game/*`, `UserStatsDTO`) intact until Director approves cleanup.
- **Database Safety Rule:** All automated tests and resets MUST target `dev` bucket (`prisma/buckets/dev.db`) ONLY. Never mutate `live.db` from tests.

### Pre-Flight Environment Note
`node_modules/` and `prisma/buckets/*.db` are not yet installed/seeded in this fresh clone. Before running tests or dev servers, run `npm install` and push/seed the SQLite buckets (use PowerShell `$env:DATABASE_URL="file:./buckets/dev.db"` rather than bash inline env vars on Windows).

---

## BACKEND QUEUE

### BE-01 — Korean Course Seed (`course-ko`) & NFC-Safe Answer Checking
- **Status:** `READY`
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
- **Status:** `READY`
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
- **Status:** `READY`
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
- **Status:** `READY`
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

---

## FRONTEND QUEUE

### FE-01 — API Client Methods & URL Routing (`/kokoa`, `/stats`, `/hangame`)
- **Status:** `READY`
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
- **Status:** `READY` (depends on FE-01 `api.ts` methods; can build component in parallel against locked types)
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
- **Status:** `READY` (depends on FE-01 `api.ts` methods; can build component in parallel against locked types)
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
- **Status:** `READY` (depends on FE-01 `api.ts` methods; can build component in parallel against locked types)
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
