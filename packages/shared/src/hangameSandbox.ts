import { z } from 'zod';
import { KOREAN_COURSE_ID, isHangulSyllable, normalizeKoreanText } from './korean.js';
import type { UserStatsDTO } from './types.js';

export const HANGAME_SANDBOX_MODES = [
  'listen_write',
  'listen_trace',
  'boxed_fill',
] as const;
export type HangameSandboxMode = (typeof HANGAME_SANDBOX_MODES)[number];

export const HANGAME_CONTENT_TYPES = ['words', 'sentences'] as const;
export type HangameContentType = (typeof HANGAME_CONTENT_TYPES)[number];

export interface HangameSandboxItemDTO {
  id: string;
  contentType: HangameContentType;
  target: string; // Hangul word or complete natural sentence
  romanization: string;
  translation: string;
  audioUrl?: string | null;
  missCount?: number;
  seenCount?: number;
}

export interface HangameSandboxPoolResponseDTO {
  courseId: typeof KOREAN_COURSE_ID;
  words: HangameSandboxItemDTO[];
  sentences: HangameSandboxItemDTO[];
}

export const SubmitHangameSandboxSessionSchema = z.object({
  mode: z.enum(HANGAME_SANDBOX_MODES),
  contentType: z.enum(HANGAME_CONTENT_TYPES),
  completedCount: z.number().int().min(1).max(500),
  correctCount: z.number().int().min(0).max(500),
  streakBest: z.number().int().min(0).max(500).default(0),
  durationSeconds: z.number().int().min(1).max(7200).default(30),
  missedItems: z
    .array(
      z.object({
        itemId: z.string().min(1).max(120),
        target: z.string().min(1).max(240),
        userAnswer: z.string().max(240).default(''),
      })
    )
    .max(100)
    .default([]),
});

export type SubmitHangameSandboxSessionInput = z.infer<
  typeof SubmitHangameSandboxSessionSchema
>;

export interface HangameSandboxSessionSubmitResponseDTO {
  saved: true;
  xpEarned: number;
  stats: UserStatsDTO;
}

// ============================================================================
// Infinite Weighted Queue Selector
// ============================================================================

export function selectNextSandboxItem(
  pool: HangameSandboxItemDTO[],
  lastItemId: string | null,
  statsMap: Record<string, { seen: number; missed: number }>,
  rng: () => number = Math.random
): HangameSandboxItemDTO | null {
  if (pool.length === 0) return null;
  if (pool.length === 1) return pool[0];

  const eligible = pool.filter((item) => item.id !== lastItemId);
  const candidates = eligible.length > 0 ? eligible : pool;

  const weights = candidates.map((item) => {
    const stat = statsMap[item.id];
    const missed = (stat?.missed ?? 0) + (item.missCount ?? 0);
    const seen = (stat?.seen ?? 0) + (item.seenCount ?? 0);
    const accuracyPenalty = missed * 2.2;
    const noveltyBonus = seen === 0 ? 1.5 : 1 / (1 + seen * 0.25);
    return Math.max(0.4, 1 + accuracyPenalty + noveltyBonus);
  });

  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  let pick = rng() * totalWeight;
  for (let i = 0; i < candidates.length; i++) {
    pick -= weights[i];
    if (pick <= 0) return candidates[i];
  }
  return candidates[candidates.length - 1];
}

// ============================================================================
// Character-Level Hangul Diff Matcher
// ============================================================================

export type DiffStatus = 'match' | 'mismatch' | 'missing' | 'extra' | 'space';

export interface HangulDiffCell {
  expected: string;
  actual: string;
  status: DiffStatus;
}

export interface HangulDiffResult {
  exact: boolean;
  accuracyPercent: number;
  cells: HangulDiffCell[];
}

export function diffKoreanCharacters(
  userInput: string,
  expectedTarget: string,
  options?: { ignoreSpaces?: boolean; ignorePunctuation?: boolean }
): HangulDiffResult {
  const ignoreSpaces = options?.ignoreSpaces ?? false;
  const ignorePunctuation = options?.ignorePunctuation ?? true;

  const prep = (s: string): string => {
    let out = s.normalize('NFC').trim();
    if (ignorePunctuation) {
      out = out.replace(/[.,!?;:"'()~·\-—]/g, '');
    }
    if (ignoreSpaces) {
      out = out.replace(/\s+/g, '');
    } else {
      out = out.replace(/\s+/g, ' ');
    }
    return out;
  };

  const expChars = Array.from(prep(expectedTarget));
  const usrChars = Array.from(prep(userInput));
  const maxLen = Math.max(expChars.length, usrChars.length);

  if (maxLen === 0) {
    return { exact: false, accuracyPercent: 0, cells: [] };
  }

  const cells: HangulDiffCell[] = [];
  let graded = 0;
  let matched = 0;

  for (let i = 0; i < maxLen; i++) {
    const exp = expChars[i] ?? '';
    const usr = usrChars[i] ?? '';

    if (exp === ' ' && usr === ' ') {
      cells.push({ expected: ' ', actual: ' ', status: 'space' });
      continue;
    }

    graded += 1;
    if (!usr && exp) {
      cells.push({ expected: exp, actual: '', status: 'missing' });
    } else if (usr && !exp) {
      cells.push({ expected: '', actual: usr, status: 'extra' });
    } else if (exp === usr) {
      matched += 1;
      cells.push({ expected: exp, actual: usr, status: 'match' });
    } else {
      cells.push({ expected: exp, actual: usr, status: 'mismatch' });
    }
  }

  const normExp = normalizeKoreanText(expectedTarget);
  const normUsr = normalizeKoreanText(userInput);
  const exact =
    matched === graded &&
    graded > 0 &&
    (ignoreSpaces
      ? normExp.replace(/\s+/g, '') === normUsr.replace(/\s+/g, '')
      : true);

  return {
    exact,
    accuracyPercent: graded > 0 ? Math.round((matched / graded) * 100) : 0,
    cells,
  };
}

// ============================================================================
// Sentence Box Splitter (Boxed Fill Mode)
// ============================================================================

export type SandboxBoxKind = 'syllable' | 'space' | 'punctuation';

export interface SandboxBoxToken {
  index: number; // Sequential index among fillable syllable boxes only, or -1
  kind: SandboxBoxKind;
  char: string;
}

export function splitIntoSandboxBoxes(target: string): SandboxBoxToken[] {
  const chars = Array.from(target.normalize('NFC'));
  const tokens: SandboxBoxToken[] = [];
  let fillableIdx = 0;

  for (const ch of chars) {
    if (/\s/.test(ch)) {
      tokens.push({ index: -1, kind: 'space', char: ' ' });
    } else if (isHangulSyllable(ch) || /[0-9a-zA-Zㄱ-ㅎㅏ-ㅣ]/.test(ch)) {
      tokens.push({ index: fillableIdx, kind: 'syllable', char: ch });
      fillableIdx += 1;
    } else {
      tokens.push({ index: -1, kind: 'punctuation', char: ch });
    }
  }

  return tokens;
}
