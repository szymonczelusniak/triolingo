import {
  HANGUL_FINAL_JAMO,
  HANGUL_INITIAL_JAMO,
  HANGUL_MEDIAL_JAMO,
  composeHangulSyllable,
  decomposeHangulSyllable,
} from '@triolingo/shared';

export interface VirtualKey {
  jamo: string;
  shiftJamo?: string;
  latin: string;
}

export const DUBEOLSIK_ROWS: VirtualKey[][] = [
  [
    { jamo: 'ㅂ', shiftJamo: 'ㅃ', latin: 'Q' },
    { jamo: 'ㅈ', shiftJamo: 'ㅉ', latin: 'W' },
    { jamo: 'ㄷ', shiftJamo: 'ㄸ', latin: 'E' },
    { jamo: 'ㄱ', shiftJamo: 'ㄲ', latin: 'R' },
    { jamo: 'ㅅ', shiftJamo: 'ㅆ', latin: 'T' },
    { jamo: 'ㅛ', latin: 'Y' },
    { jamo: 'ㅕ', latin: 'U' },
    { jamo: 'ㅑ', latin: 'I' },
    { jamo: 'ㅐ', shiftJamo: 'ㅒ', latin: 'O' },
    { jamo: 'ㅔ', shiftJamo: 'ㅖ', latin: 'P' },
  ],
  [
    { jamo: 'ㅁ', latin: 'A' },
    { jamo: 'ㄴ', latin: 'S' },
    { jamo: 'ㅇ', latin: 'D' },
    { jamo: 'ㄹ', latin: 'F' },
    { jamo: 'ㅎ', latin: 'G' },
    { jamo: 'ㅗ', latin: 'H' },
    { jamo: 'ㅓ', latin: 'J' },
    { jamo: 'ㅏ', latin: 'K' },
    { jamo: 'ㅣ', latin: 'L' },
  ],
  [
    { jamo: 'ㅋ', latin: 'Z' },
    { jamo: 'ㅌ', latin: 'X' },
    { jamo: 'ㅊ', latin: 'C' },
    { jamo: 'ㅍ', latin: 'V' },
    { jamo: 'ㅠ', latin: 'B' },
    { jamo: 'ㅜ', latin: 'N' },
    { jamo: 'ㅡ', latin: 'M' },
  ],
];

const INITIAL_SET = new Set<string>(HANGUL_INITIAL_JAMO);
const MEDIAL_SET = new Set<string>(HANGUL_MEDIAL_JAMO);
const FINAL_SET = new Set<string>(HANGUL_FINAL_JAMO.filter(Boolean));

const COMPOUND_VOWELS: Record<string, string> = {
  'ㅗㅏ': 'ㅘ',
  'ㅗㅐ': 'ㅙ',
  'ㅗㅣ': 'ㅚ',
  'ㅜㅓ': 'ㅝ',
  'ㅜㅔ': 'ㅞ',
  'ㅜㅣ': 'ㅟ',
  'ㅡㅣ': 'ㅢ',
};

const SPLIT_COMPOUND_VOWELS: Record<string, [string, string]> = {
  ㅘ: ['ㅗ', 'ㅏ'],
  ㅙ: ['ㅗ', 'ㅐ'],
  ㅚ: ['ㅗ', 'ㅣ'],
  ㅝ: ['ㅜ', 'ㅓ'],
  ㅞ: ['ㅜ', 'ㅔ'],
  ㅟ: ['ㅜ', 'ㅣ'],
  ㅢ: ['ㅡ', 'ㅣ'],
};

const COMPOUND_FINALS: Record<string, string> = {
  'ㄱㅅ': 'ㄳ',
  'ㄴㅈ': 'ㄵ',
  'ㄴㅎ': 'ㄶ',
  'ㄹㄱ': 'ㄺ',
  'ㄹㅁ': 'ㄻ',
  'ㄹㅂ': 'ㄼ',
  'ㄹㅅ': 'ㄽ',
  'ㄹㅌ': 'ㄾ',
  'ㄹㅍ': 'ㄿ',
  'ㄹㅎ': 'ㅀ',
  'ㅂㅅ': 'ㅄ',
};

const SPLIT_COMPOUND_FINALS: Record<string, [string, string]> = {
  ㄳ: ['ㄱ', 'ㅅ'],
  ㄵ: ['ㄴ', 'ㅈ'],
  ㄶ: ['ㄴ', 'ㅎ'],
  ㄺ: ['ㄹ', 'ㄱ'],
  ㄻ: ['ㄹ', 'ㅁ'],
  ㄼ: ['ㄹ', 'ㅂ'],
  ㄽ: ['ㄹ', 'ㅅ'],
  ㄾ: ['ㄹ', 'ㅌ'],
  ㄿ: ['ㄹ', 'ㅍ'],
  ㅀ: ['ㄹ', 'ㅎ'],
  ㅄ: ['ㅂ', 'ㅅ'],
};

export function appendDubeolsikJamo(current: string, input: string): string {
  const base = current.normalize('NFC');
  if (!input) return base;
  if (!INITIAL_SET.has(input) && !MEDIAL_SET.has(input)) {
    return (base + input).normalize('NFC');
  }
  if (!base) return input;

  const last = base[base.length - 1];
  const prefix = base.slice(0, -1);
  const parts = decomposeHangulSyllable(last);

  if (parts) {
    if (MEDIAL_SET.has(input)) {
      if (!parts.final) {
        const combinedVowel = COMPOUND_VOWELS[parts.medial + input];
        if (combinedVowel) {
          const composed = composeHangulSyllable(parts.initial, combinedVowel);
          if (composed) return prefix + composed;
        }
        return base + input;
      }

      // Split final consonant (including compound batchim) into next syllable initial
      const splitFinal = SPLIT_COMPOUND_FINALS[parts.final];
      if (splitFinal) {
        const left = composeHangulSyllable(parts.initial, parts.medial, splitFinal[0]);
        const right = composeHangulSyllable(splitFinal[1], input);
        if (left && right) return prefix + left + right;
      } else if (INITIAL_SET.has(parts.final)) {
        const left = composeHangulSyllable(parts.initial, parts.medial, '');
        const right = composeHangulSyllable(parts.final, input);
        if (left && right) return prefix + left + right;
      }
      return base + input;
    }

    if (INITIAL_SET.has(input)) {
      if (!parts.final && FINAL_SET.has(input)) {
        const composed = composeHangulSyllable(parts.initial, parts.medial, input);
        if (composed) return prefix + composed;
      } else if (parts.final) {
        const combinedFinal = COMPOUND_FINALS[parts.final + input];
        if (combinedFinal) {
          const composed = composeHangulSyllable(
            parts.initial,
            parts.medial,
            combinedFinal
          );
          if (composed) return prefix + composed;
        }
      }
      return base + input;
    }
  }

  // Last char is a standalone Jamo
  if (INITIAL_SET.has(last) && MEDIAL_SET.has(input)) {
    const composed = composeHangulSyllable(last, input);
    if (composed) return prefix + composed;
  }

  if (MEDIAL_SET.has(last) && MEDIAL_SET.has(input)) {
    const combinedVowel = COMPOUND_VOWELS[last + input];
    if (combinedVowel) return prefix + combinedVowel;
  }

  return base + input;
}

export function backspaceDubeolsik(current: string): string {
  const base = current.normalize('NFC');
  if (!base) return '';

  const last = base[base.length - 1];
  const prefix = base.slice(0, -1);
  const parts = decomposeHangulSyllable(last);

  if (!parts) return prefix;

  if (parts.final) {
    const splitFinal = SPLIT_COMPOUND_FINALS[parts.final];
    if (splitFinal) {
      const reduced = composeHangulSyllable(parts.initial, parts.medial, splitFinal[0]);
      if (reduced) return prefix + reduced;
    }
    const reduced = composeHangulSyllable(parts.initial, parts.medial, '');
    if (reduced) return prefix + reduced;
  }

  const splitVowel = SPLIT_COMPOUND_VOWELS[parts.medial];
  if (splitVowel) {
    const reduced = composeHangulSyllable(parts.initial, splitVowel[0], '');
    if (reduced) return prefix + reduced;
  }

  return prefix + parts.initial;
}
