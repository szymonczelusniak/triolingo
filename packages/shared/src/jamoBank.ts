import {
  HANGUL_FINAL_JAMO,
  HANGUL_INITIAL_JAMO,
  HANGUL_MEDIAL_JAMO,
  composeHangulSyllable,
  decomposeHangulSyllable,
} from './korean.js';

export interface JamoBankTile {
  id: string;
  jamo: string;
  bankIndex: number;
}

const INITIAL_SET = new Set<string>(HANGUL_INITIAL_JAMO);
const MEDIAL_SET = new Set<string>(HANGUL_MEDIAL_JAMO);
const FINAL_SET = new Set<string>(HANGUL_FINAL_JAMO.filter(Boolean));

const COMPOUND_VOWELS: Record<string, string> = {
  'ㅗㅏ': 'ㅘ', 'ㅗㅐ': 'ㅙ', 'ㅗㅣ': 'ㅚ',
  'ㅜㅓ': 'ㅝ', 'ㅜㅔ': 'ㅞ', 'ㅜㅣ': 'ㅟ', 'ㅡㅣ': 'ㅢ',
};
const COMPOUND_FINALS: Record<string, string> = {
  'ㄱㅅ': 'ㄳ', 'ㄴㅈ': 'ㄵ', 'ㄴㅎ': 'ㄶ', 'ㄹㄱ': 'ㄺ', 'ㄹㅁ': 'ㄻ',
  'ㄹㅂ': 'ㄼ', 'ㄹㅅ': 'ㄽ', 'ㄹㅌ': 'ㄾ', 'ㄹㅍ': 'ㄿ', 'ㄹㅎ': 'ㅀ', 'ㅂㅅ': 'ㅄ',
};

function composeSequence(jamoList: string[]): string {
  let out = '';
  for (const jamo of jamoList) {
    if (!out) {
      out = jamo;
      continue;
    }
    const prev = out[out.length - 1];
    const prefix = out.slice(0, -1);

    if (INITIAL_SET.has(prev) && MEDIAL_SET.has(jamo)) {
      const syl = composeHangulSyllable(prev, jamo);
      if (syl) {
        out = prefix + syl;
        continue;
      }
    }

    const parts = decomposeHangulSyllable(prev);
    if (parts) {
      if (!parts.final) {
        const cv = COMPOUND_VOWELS[parts.medial + jamo];
        if (cv) {
          const syl = composeHangulSyllable(parts.initial, cv);
          if (syl) {
            out = prefix + syl;
            continue;
          }
        }
        if (FINAL_SET.has(jamo)) {
          const syl = composeHangulSyllable(parts.initial, parts.medial, jamo);
          if (syl) {
            out = prefix + syl;
            continue;
          }
        }
      } else {
        if (MEDIAL_SET.has(jamo)) {
          const syl1 = composeHangulSyllable(parts.initial, parts.medial);
          const syl2 = composeHangulSyllable(parts.final, jamo);
          if (syl1 && syl2) {
            out = prefix + syl1 + syl2;
            continue;
          }
        }
        const cf = COMPOUND_FINALS[parts.final + jamo];
        if (cf) {
          const syl = composeHangulSyllable(parts.initial, parts.medial, cf);
          if (syl) {
            out = prefix + syl;
            continue;
          }
        }
      }
    }
    out += jamo;
  }
  return out;
}

export function createJamoBank(pieces: string[]): JamoBankTile[] {
  return pieces.map((jamo, bankIndex) => ({
    id: `tile-${bankIndex}-${jamo}`,
    jamo,
    bankIndex,
  }));
}

export function rebuildTextFromJamoTiles(placed: JamoBankTile[]): string {
  return composeSequence(placed.map((t) => t.jamo));
}

export function placeJamoTile(
  placed: JamoBankTile[],
  tile: JamoBankTile
): { placed: JamoBankTile[]; text: string } {
  if (placed.some((t) => t.id === tile.id)) {
    return { placed, text: rebuildTextFromJamoTiles(placed) };
  }
  const next = [...placed, tile];
  return { placed: next, text: rebuildTextFromJamoTiles(next) };
}

export function popLastJamoTile(placed: JamoBankTile[]): {
  placed: JamoBankTile[];
  restored: JamoBankTile | null;
  text: string;
} {
  if (placed.length === 0) {
    return { placed, restored: null, text: '' };
  }
  const restored = placed[placed.length - 1];
  const next = placed.slice(0, -1);
  return { placed: next, restored, text: rebuildTextFromJamoTiles(next) };
}

export function removeJamoTileById(
  placed: JamoBankTile[],
  tileId: string
): { placed: JamoBankTile[]; text: string } {
  const next = placed.filter((t) => t.id !== tileId);
  return { placed: next, text: rebuildTextFromJamoTiles(next) };
}
