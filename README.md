# you know what lingo but better
- pros:
-   free
-   more features
-   opensource
-   you can do basicailly what you want (i suggest importing your own courses)
- cons:
-   vibecoded (mostly) (but i understand code so chill i guess)

Triolingo is a decoupled, full-stack language learning web application built with a strict separation between backend REST API, shared domain/validation/SRS logic, and frontend UI—ready for future mobile deployment via React Native / Expo or Capacitor.

## Architecture

```text
triolingo/
├── apps/
│   └── web/          # React 19 + TypeScript + Vite + Tailwind CSS v4 + Framer Motion
├── packages/
│   └── shared/       # Shared TypeScript DTOs, Zod validation schemas, SM-2 SRS & typo logic
├── server/           # Node.js + Express 5 + TypeScript REST API (Auth + Dual-Bucket + Chingo)
├── prisma/
│   ├── schema.prisma # Prisma ORM schema (Courses, SRS, Users, Sessions, CallSessions)
│   ├── seed.ts       # Dual-bucket curriculum + profile seeder
│   └── buckets/
│       ├── live.db   # Personal / Real Data bucket (clean real learning)
│       └── dev.db    # Testing & Development bucket (QA accounts + resettable)
└── tests/            # Unit & API integration tests (Vitest, runs only against dev bucket)
```

## Two Independent Data Buckets & Auth

- **Personal / Real Data (`live` → `prisma/buckets/live.db`):**
  - Clean Spanish & Polish curriculum with zero mock/test XP clutter.
  - Pre-seeded starter personal account: `szymon@triolingo.app` / `triolingo2026` (0 XP fresh start), or create your own personal profile on the **Create Account** tab.
  - Never touched by `npm test` or `npm run db:reset:dev`.
- **Testing & Development (`dev` → `prisma/buckets/dev.db`):**
  - Isolated sandbox for QA, development, and automated tests.
  - Pre-seeded QA profiles: `dev@triolingo.test` / `devpass123` and `qa.polish@triolingo.test` / `qapass123`.
- **Session Infrastructure:**
  - Passwords hashed with Node `crypto.scryptSync` + per-user random salt and verified with `timingSafeEqual`.
  - Bearer sessions stored as SHA-256 token hashes in SQLite (`Session` table) and scoped strictly to their data bucket (`X-Triolingo-Bucket: live | dev`).

## Speaking Tool, Chingo Customization & Voice Studio

Triolingo includes a dedicated **Call Chingo** tab (`ChingoCallStudio`) designed like a real turn-based phone call with **Chingo**, a customizable 20-year-old male bilingual conversation partner:

- **Open-Ended Gemini 3.5 Flash Lite Conversations (`server/src/chingo.ts`):** Powered by Google's `gemini-3.5-flash-lite` model (`GEMINI_API_KEY` + `GEMINI_MODEL` in `.env`) so you can talk freely about any topic in **any** selected or imported language (Spanish, Polish, Swedish, German, etc.) without hardcoded sentence limits, while remembering multi-turn history and providing gentle inline grammar corrections (with automatic local fallback if offline).
- **Customizable Buddy & Human/Neural Voice Selection:** Customize nickname, personality vibe (`Chill Buddy`, `Street Slang`, `Patient Coach`, `Playful Banter`), SVG avatar colors, 4 voice presets, pitch/rate sliders, and ranked human/neural voices (`PATCH /api/call/chingo-config`).
- **Real-Time Interruption (Barge-In):**
  - **Automatic Mic VAD Barge-In:** Web Audio `AnalyserNode` monitors microphone RMS energy (with echo cancellation) while Chingo is speaking—starting to speak immediately cancels `speechSynthesis`, marks Chingo's turn as `Interrupted`, and switches straight back to `Listening`.
  - **Instant Manual Interrupt:** Clicking **Interrupt & Speak** or pressing `Space` while Chingo is speaking immediately stops TTS playback and drops into listening mode.
  - Chingo naturally acknowledges interruptions on the next turn (e.g., *"¡Ah, perdona, dime!"* / *"Okej, jasne, mów śmiało!"*) and provides gentle inline grammar coaching tips.

## Anki Spaced Repetition, Writer Arcade, Account Levels & Course Library

- **Anki (`SrsReviewHub`):** Calibrated SM-2 spaced repetition with distinct Anki intervals (`10m` Again, `1d`/`3d` Hard, `2d`/`6d` Good, `4d`/`9d` Easy, scaling dynamically with ease factor) across Flashcards, Rapid Recall, and Audio Dictation modes.
- **Writer Word Blaster (`WriterGame`):** Fast-paced falling-word arcade game (`Type Blaster` and `Blitz Choice` modes) with 3 shields, combo multipliers, Time Freeze power-ups, Web Audio SFX, and persisted high scores & XP (`POST /api/game/submit`, `GET /api/game/scores`).
- **Informational Account Leveling (`calculateAccountLevel`):** Computes progressive XP levels (`Lv.1 Novice Explorer`, `Lv.2 Curious Traveler`, etc.) shown in the header, Profile, and Analytics dashboard strictly as an informational milestone without gating any content.
- **Course Library Gallery & Course Template (`LibraryView`, `GET /api/library`, `POST /api/library/import`):** Two-step course gallery where you select a course to inspect its structured units, grammar notes, IPA vocabulary lexicon, exercises, and Raw JSON—plus an interactive **Course Template & Importer** (and [course-template.ts](file:///Users/szymon/Desktop/triolingo/prisma/seed-data/course-template.ts)) to create and import new courses directly into your active bucket.

## Quick Start (Local)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Push Prisma schema and seed both independent buckets (Spanish, Polish & 5-unit/50-lesson Swedish A1):
   ```bash
   npm run db:push && npm run db:seed
   ```
   *(To reset only the dev bucket without touching your real data: `npm run db:reset:dev`)*
3. Run both the Express API (`:3001`) and Vite Web App (`:5173`):
   ```bash
   npm run dev
   ```
4. Run typecheck, production build, and all tests:
   ```bash
   npm run lint && npm run build && npm test
   ```
