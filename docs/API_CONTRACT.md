# Triolingo — Korean Edition API Contract

> **Single Source of Truth:** All TypeScript DTOs, constants, and Zod validation schemas referenced here are defined in [`packages/shared/src/korean.ts`](../packages/shared/src/korean.ts) (exported via `@triolingo/shared`).
> Existing legacy contracts in [`packages/shared/src/types.ts`](../packages/shared/src/types.ts) and [`packages/shared/src/schemas.ts`](../packages/shared/src/schemas.ts) remain backward-compatible and must not be broken during migration.

## Global Conventions

- **Base URL:** `/api` (Vite dev proxy forwards `/api` → `http://localhost:3001`)
- **Authentication:** `Authorization: Bearer <token>` on all protected routes.
- **Data Bucket Header:** `X-Triolingo-Bucket: live | dev` (defaults to `live`). All reads/writes are strictly scoped to the authenticated user and bucket. Automated tests MUST use `dev` only and never touch `live.db`.
- **Standard Error Shape:**
  - `400 Bad Request`: `{ "error": "Validation failed", "details": ZodFlattenedError }`
  - `401 Unauthorized`: `{ "error": "Authentication required" | "Session expired or invalid for this data bucket" }`
  - `403 Forbidden`: `{ "error": string }`
  - `404 Not Found`: `{ "error": string }`
  - `409 Conflict`: `{ "error": string }`
- **Korean Course Constants:**
  - `KOREAN_COURSE_ID = "course-ko"`
  - `KOREAN_LANGUAGE_CODE = "ko"`
  - `KOREAN_SPEECH_LOCALE = "ko-KR"`
- **Korean Edition Frontend Routes (`EDITION_ROUTES`):**
  - `/` (redirects or defaults to `/learn`), `/learn`, `/kokoa`, `/stats`, `/hangame`, `/review`, `/library`, `/arena`, `/profile`.

---

## 1. Korean Course Foundation (Prerequisite for Kokoa, `/stats`, `/hangame`)

Existing course endpoints serve `course-ko` once seeded into `prisma/buckets/dev.db` and `prisma/buckets/live.db`:

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/courses` | Yes | Must return `course-ko` (`code: "ko"`, `speechLocale: "ko-KR"`, `flagEmoji: "🇰🇷"`). |
| `GET` | `/api/courses/course-ko/vocabulary` | Yes | Returns Korean `VocabularyItemDTO[]` with Hangul `term`, Revised Romanization in `phonetic`, and `knownStatus`. |
| `GET` | `/api/lessons/:lessonId` | Yes | Same `LessonDetailDTO` contract. |
| `POST` | `/api/exercises/check` | No | For Korean exercises, backend should evaluate via `evaluateKoreanAnswer` (NFC-safe, Jamo/spacing hints) instead of NFD diacritic stripping. |

---

## 2. Kokoa Speaking Studio Endpoints (`/api/kokoa/*`)

Korean-specialized evolution of the legacy `/api/call/*` Chingo studio. Legacy `/api/call/*` endpoints stay online until cutover is approved.

### `PATCH /api/kokoa/config`
Updates the authenticated user's persisted Kokoa companion & speech-level preferences.

- **Auth:** Required
- **Request Schema:** `UpdateKokoaConfigSchema` (partial of `KokoaConfigSchema`)
  ```json
  {
    "nickname": "Kokoa",
    "personality": "chill",
    "voicePreset": "warm",
    "voiceName": "auto",
    "pitch": 1.0,
    "rate": 0.95,
    "defaultSpeechLevel": "haeyoche",
    "showRomanization": true,
    "showHangulBreakdown": true,
    "hoodieColor": "#4F46E5",
    "headphonesColor": "#FF6B4A",
    "hairColor": "#1E1B4B",
    "skinColor": "#F6D0B1"
  }
  ```
- **Response (`200 OK`):** `KokoaConfigResponseDTO`
  ```json
  {
    "kokoaConfig": { "...full KokoaConfigDTO..." },
    "user": { "...UserProfileDTO..." }
  }
  ```
- **Behavior:** Merge partial payload with existing config (defaulting to `DEFAULT_KOKOA_CONFIG`) and persist in SQLite. Return the full merged `KokoaConfigDTO`.

### `GET /api/kokoa/config`
Returns the authenticated user's current Kokoa config (merged with `DEFAULT_KOKOA_CONFIG`).

- **Auth:** Required
- **Response (`200 OK`):** `{ "kokoaConfig": KokoaConfigDTO }`

### `POST /api/kokoa/start`
Starts a new Korean-only Kokoa voice conversation session.

- **Auth:** Required
- **Request Schema:** `StartKokoaCallSchema`
  ```json
  {
    "courseId": "course-ko",
    "scenario": "casual | cafe | travel | convenience_store | free",
    "cefrLevel": "A1 | A2 | B1 | B2",
    "speechLevel": "banmal | haeyoche | hasipsioche"
  }
  ```
- **Response (`201 Created`):** `KokoaStartResponseDTO`
  ```json
  {
    "session": "KokoaSessionDTO (with opening kokoa turn, order 1)",
    "suggestedReplies": [
      { "text": "안녕하세요!", "romanization": "annyeonghaseyo!", "translation": "Hello!" }
    ],
    "engine": "gemini-3.5-flash-lite | local-fallback"
  }
  ```
- **Errors:** `400` if `courseId !== "course-ko"` or invalid enum; `404` if `course-ko` is not seeded.

### `POST /api/kokoa/turn`
Sends a learner utterance (typed or STT transcript) and returns Kokoa's Korean reply, romanization, grammar tips, and speech-level coaching.

- **Auth:** Required
- **Request Schema:** `SendKokoaTurnSchema`
  ```json
  {
    "sessionId": "cuid",
    "transcript": "저는 아메리카노 한 잔 주세요",
    "speechLevel": "haeyoche",
    "interruptedPrevious": false,
    "interruptedKokoaText": "optional truncated reply when barged in"
  }
  ```
- **Response (`200 OK`):** `KokoaTurnResponseDTO`
  ```json
  {
    "sessionId": "cuid",
    "userTurn": "KokoaTurnDTO (role: 'user', hangulRatio computed via detectHangulRatio)",
    "kokoaTurn": "KokoaTurnDTO (role: 'kokoa', includes romanization, translation, grammarTips?, correction?)",
    "suggestedReplies": [
      { "text": "...", "romanization": "...", "translation": "..." }
    ],
    "detectedTopic": "cafe_order",
    "speechLevelFeedback": "optional English note if user mixed banmal/hasipsioche when session target is haeyoche",
    "engine": "gemini-3.5-flash-lite | local-fallback"
  }
  ```
- **Behavior:**
  - Must compute `hangulRatio` using `detectHangulRatio()` from `@triolingo/shared`.
  - If `interruptedPrevious` is `true`, mark the last `kokoa` turn in the session as `interrupted: true` (updating `text` if `interruptedKokoaText` is provided).
  - Must work deterministically offline (local Korean fallback) when `GEMINI_API_KEY` is absent or `VITEST=true`.
- **Errors:** `400` if session already ended or validation fails; `404` if session missing or owned by another user.

### `POST /api/kokoa/end`
Ends an active Kokoa session, awards XP, updates `DailyActivity` & streak, and returns summary metrics.

- **Auth:** Required
- **Request Schema:** `EndKokoaCallSchema`
  ```json
  {
    "sessionId": "cuid",
    "durationSeconds": 180
  }
  ```
- **Response (`200 OK`):** `KokoaEndResponseDTO`
  - Idempotent if the session is already `ended` (do not double-award XP).
  - `xpEarned`: `userTurns > 0 ? Math.min(60, 10 + userTurns * 8) : 5`.
  - `summary`: `{ userTurns, avgHangulRatio, grammarTipsCount, speechLevelUsed }`.

### `GET /api/kokoa/history`
Returns the user's 15 most recent Kokoa sessions (`startedAt DESC`) with ordered turns.

- **Auth:** Required
- **Response (`200 OK`):** `KokoaHistoryResponseDTO` (`{ sessions: KokoaSessionDTO[] }`)

---

## 3. Stats Overview Endpoints (`/api/stats*`)

Reused legacy routes: `GET /api/stats` (`{ stats: UserStatsDTO }`) and `PATCH /api/stats/settings` (`{ stats: UserStatsDTO }`).

### `GET /api/stats/overview`
Powers the dedicated **`/stats`** page in Korean Edition with mastery, skill breakdown, activity timeline, Kokoa metrics, Hangame metrics, and milestones.

- **Auth:** Required
- **Query Params (`GetStatsOverviewQuerySchema`):**
  - `range`: `'7d' | '30d' | 'all'` (default `'7d'`)
- **Response (`200 OK`):** `KoreanStatsOverviewDTO`
  - `koreanOnly`: `true`
  - `range`: echoed validated range
  - `generatedAt`: ISO timestamp
  - `stats`: existing `UserStatsDTO`
  - `course`: `KoreanMasteryStatsDTO` (`course-ko` unit/lesson completion, `knownWords`/`learningWords`/`unseenWords`, `hangulAccuracy`, `speechLevelDistribution`)
  - `skills`: `KoreanStatsSkillBreakdownDTO` (`lessons`, `srs`, `kokoa`, `hangame`, `arena` — each `{ xp, minutes, sessions }`)
  - `activity`: `KoreanActivityPointDTO[]` (7 points for `7d`, 30 points for `30d`, or all recorded days up to 90 for `all`)
  - `kokoa`: `KokoaStatsSummaryDTO`
  - `hangame`: `HangameStatsSummaryDTO`
  - `milestones`: `KoreanMilestoneDTO[]`
- **Behavior:** Must return clean zeroed metrics (`0`, empty arrays, `favoriteScenario: null`) for brand-new accounts with zero activity — never `null`/`NaN` crashes.

---

## 4. Hangame (Hangul Arcade & Jamo Trainer) Endpoints (`/api/hangame/*`)

Dedicated Korean Hangul mini-game endpoints powering the **`/hangame`** page. Legacy `/api/game/*` remains available and unchanged.

### `GET /api/hangame/session`
Generates a deterministic or randomized Hangul game round prompt pack from `course-ko` vocabulary and built-in Jamo/particle banks.

- **Auth:** Required
- **Query Params (`GetHangameSessionQuerySchema`):**
  - `mode`: `'jamo_rush' | 'hangul_blaster' | 'particle_quiz'` (default `'jamo_rush'`)
  - `difficulty`: `'beginner' | 'intermediate' | 'advanced'` (default `'beginner'`)
  - `limit`: integer `3..25` (default `10`)
- **Response (`200 OK`):** `HangameSessionResponseDTO`
  - `sessionId`: server-generated ID (`cuid`/UUID)
  - `courseId`: `"course-ko"`
  - `mode`, `difficulty`, `timeLimitSeconds`, `baseXpPerCorrect`
  - `prompts`: `HangamePromptDTO[]`
    - For `jamo_rush`: `jamoPieces` MUST contain all required decomposed Jamo (using `decomposeHangulSyllable`) plus 2–4 plausible distractors, shuffled.
    - For `hangul_blaster`: `targetHangul`, `romanization`, `translation`, and 4 `options` (for optional blitz mode).
    - For `particle_quiz`: `prompt` containing a `___` blank and `options` such as `["은", "는"]`, `["이", "가"]`, or `["을", "를"]`.

### `POST /api/hangame/submit`
Persists a completed Hangame run, computes authoritative XP, updates `DailyActivity` & streak, and returns updated stats + personal-best flag.

- **Auth:** Required
- **Request Schema:** `SubmitHangameScoreSchema`
  ```json
  {
    "sessionId": "optional",
    "courseId": "course-ko",
    "mode": "jamo_rush | hangul_blaster | particle_quiz",
    "difficulty": "beginner | intermediate | advanced",
    "score": 1240,
    "maxCombo": 6,
    "itemsCleared": 9,
    "accuracyPercent": 90,
    "durationSeconds": 65,
    "results": [
      { "promptId": "p1", "userAnswer": "안녕하세요", "isCorrect": true, "responseTimeMs": 2100 }
    ]
  }
  ```
- **Response (`201 Created`):** `HangameSubmitResponseDTO`
  - `gameScore`: `HangameScoreDTO`
  - `xpEarned`: server-computed XP (bounded `5..60`, factoring `itemsCleared`, `maxCombo`, `difficulty`, and `accuracyPercent`)
  - `isPersonalBest`: `boolean` (whether `score` strictly exceeds prior best for this user)
  - `stats`: updated `UserStatsDTO`
- **Behavior:** Store `gameType = "hangame"` in `GameScore` (and mode/difficulty/accuracy/duration metadata) so Hangame scores stay cleanly distinguishable from legacy `krillion` scores.

### `GET /api/hangame/scores`
Returns high scores overall and per mode, recent runs, and bucket-scoped leaderboard for Hangame.

- **Auth:** Required
- **Response (`200 OK`):** `HangameScoresResponseDTO`
  - `courseId`: `"course-ko"`
  - `highScore`: user's overall Hangame high score
  - `modeHighScores`: `{ jamo_rush: number, hangul_blaster: number, particle_quiz: number }`
  - `recentScores`: last 10 `HangameScoreDTO` runs (`playedAt DESC`)
  - `leaderboard`: top 10 bucket-scoped users by highest single-run Hangame score (`rank` 1..10)

### Additional Korean Edition Endpoints

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/hangame/pool` | Yes | Full Korean Words (`단어`) & Sentences (`문장`) pool with `mediaStorage` URLs and user `missCount`. |
| `POST` | `/api/hangame/session` | Yes | Persists infinite sandbox session logs (`mode`, `contentType`, `completedCount`, `correctCount`, `missedItems`) into `HangameSandboxLog`, updates `DailyActivity` & XP. |
| `GET` / `POST` | `/api/hangul/mastery` | Yes | Lists / upserts per-jamo stroke accuracy and mastery status. |
| `GET` / `POST` | `/api/bookmarks` | Yes | Lists / creates custom vocabulary & grammar pins with mnemonics. |
| `PATCH` / `DELETE` | `/api/bookmarks/:id` | Yes | Edits note mnemonic / deletes a saved pin. |
| `GET` | `/api/media/status` | No | Exposes active media storage provider (`local` vs `r2`), key pattern, and fallback mode. |

