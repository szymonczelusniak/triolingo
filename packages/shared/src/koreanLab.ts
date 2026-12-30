import { z } from 'zod';
import {
  HANGUL_FINAL_JAMO,
  composeHangulSyllable,
  decomposeHangulSyllable,
  isHangulSyllable,
} from './korean.js';

// ============================================================================
// 1. Hangul Lab: All 40 Jamo, Stroke Paths & Batchim Rules
// ============================================================================

export type JamoCategory =
  | 'basic_consonant'
  | 'aspirated_consonant'
  | 'tense_consonant'
  | 'basic_vowel'
  | 'compound_vowel';

export interface StrokePoint {
  x: number; // 0..100 normalized canvas space
  y: number;
}

export interface StrokePath {
  order: number;
  points: StrokePoint[];
}

export interface HangulJamoEntry {
  glyph: string;
  name: string;
  romanization: string;
  ipa: string;
  category: JamoCategory;
  exampleWord: string;
  exampleMeaning: string;
  strokes: StrokePath[];
}

const pt = (x: number, y: number): StrokePoint => ({ x, y });

export const HANGUL_JAMO_CHART: HangulJamoEntry[] = [
  // Basic Consonants (10 core + 4 aspirated listed clearly so all 14 + 5 tense = 19 consonants)
  {
    glyph: 'ㄱ', name: '기역 (giyeok)', romanization: 'g / k', ipa: '[k / g]', category: 'basic_consonant',
    exampleWord: '가방', exampleMeaning: 'bag',
    strokes: [{ order: 1, points: [pt(24, 26), pt(74, 26), pt(74, 78)] }],
  },
  {
    glyph: 'ㄴ', name: '니은 (nieun)', romanization: 'n', ipa: '[n]', category: 'basic_consonant',
    exampleWord: '나무', exampleMeaning: 'tree',
    strokes: [{ order: 1, points: [pt(26, 24), pt(26, 74), pt(76, 74)] }],
  },
  {
    glyph: 'ㄷ', name: '디귿 (digeut)', romanization: 'd / t', ipa: '[t / d]', category: 'basic_consonant',
    exampleWord: '다리', exampleMeaning: 'bridge / leg',
    strokes: [
      { order: 1, points: [pt(26, 24), pt(74, 24)] },
      { order: 2, points: [pt(26, 24), pt(26, 74), pt(76, 74)] },
    ],
  },
  {
    glyph: 'ㄹ', name: '리을 (rieul)', romanization: 'r / l', ipa: '[ɾ / l]', category: 'basic_consonant',
    exampleWord: '라떼', exampleMeaning: 'latte',
    strokes: [
      { order: 1, points: [pt(26, 22), pt(74, 22), pt(74, 48)] },
      { order: 2, points: [pt(26, 48), pt(74, 48)] },
      { order: 3, points: [pt(26, 48), pt(26, 76), pt(76, 76)] },
    ],
  },
  {
    glyph: 'ㅁ', name: '미음 (mieum)', romanization: 'm', ipa: '[m]', category: 'basic_consonant',
    exampleWord: '물', exampleMeaning: 'water',
    strokes: [
      { order: 1, points: [pt(26, 24), pt(26, 76)] },
      { order: 2, points: [pt(26, 24), pt(74, 24), pt(74, 76)] },
      { order: 3, points: [pt(26, 76), pt(74, 76)] },
    ],
  },
  {
    glyph: 'ㅂ', name: '비읍 (bieup)', romanization: 'b / p', ipa: '[p / b]', category: 'basic_consonant',
    exampleWord: '밥', exampleMeaning: 'rice / meal',
    strokes: [
      { order: 1, points: [pt(28, 22), pt(28, 76)] },
      { order: 2, points: [pt(72, 22), pt(72, 76)] },
      { order: 3, points: [pt(28, 50), pt(72, 50)] },
      { order: 4, points: [pt(28, 76), pt(72, 76)] },
    ],
  },
  {
    glyph: 'ㅅ', name: '시옷 (siot)', romanization: 's / t', ipa: '[s / ɕ]', category: 'basic_consonant',
    exampleWord: '서울', exampleMeaning: 'Seoul',
    strokes: [
      { order: 1, points: [pt(50, 22), pt(22, 78)] },
      { order: 2, points: [pt(46, 42), pt(78, 78)] },
    ],
  },
  {
    glyph: 'ㅇ', name: '이응 (ieung)', romanization: 'silent / ng', ipa: '[∅ / ŋ]', category: 'basic_consonant',
    exampleWord: '아이', exampleMeaning: 'child',
    strokes: [{ order: 1, points: [pt(50, 20), pt(26, 36), pt(26, 64), pt(50, 80), pt(74, 64), pt(74, 36), pt(50, 20)] }],
  },
  {
    glyph: 'ㅈ', name: '지읒 (jieut)', romanization: 'j / t', ipa: '[tɕ / dʑ]', category: 'basic_consonant',
    exampleWord: '지하철', exampleMeaning: 'subway',
    strokes: [
      { order: 1, points: [pt(24, 24), pt(76, 24), pt(24, 78)] },
      { order: 2, points: [pt(48, 46), pt(78, 78)] },
    ],
  },
  {
    glyph: 'ㅎ', name: '히읗 (hieut)', romanization: 'h', ipa: '[h]', category: 'basic_consonant',
    exampleWord: '한글', exampleMeaning: 'Hangul',
    strokes: [
      { order: 1, points: [pt(42, 16), pt(58, 16)] },
      { order: 2, points: [pt(22, 30), pt(78, 30)] },
      { order: 3, points: [pt(50, 42), pt(30, 56), pt(30, 72), pt(50, 84), pt(70, 72), pt(70, 56), pt(50, 42)] },
    ],
  },
  // Aspirated Consonants (4)
  {
    glyph: 'ㅊ', name: '치읓 (chieut)', romanization: 'ch', ipa: '[tɕʰ]', category: 'aspirated_consonant',
    exampleWord: '친구', exampleMeaning: 'friend',
    strokes: [
      { order: 1, points: [pt(42, 16), pt(58, 16)] },
      { order: 2, points: [pt(24, 32), pt(76, 32), pt(24, 80)] },
      { order: 3, points: [pt(48, 52), pt(78, 80)] },
    ],
  },
  {
    glyph: 'ㅋ', name: '키읔 (kieuk)', romanization: 'k', ipa: '[kʰ]', category: 'aspirated_consonant',
    exampleWord: '커피', exampleMeaning: 'coffee',
    strokes: [
      { order: 1, points: [pt(24, 24), pt(74, 24), pt(74, 78)] },
      { order: 2, points: [pt(26, 50), pt(74, 50)] },
    ],
  },
  {
    glyph: 'ㅌ', name: '티읕 (tieut)', romanization: 't', ipa: '[tʰ]', category: 'aspirated_consonant',
    exampleWord: '토요일', exampleMeaning: 'Saturday',
    strokes: [
      { order: 1, points: [pt(26, 22), pt(76, 22)] },
      { order: 2, points: [pt(26, 48), pt(72, 48)] },
      { order: 3, points: [pt(26, 22), pt(26, 76), pt(76, 76)] },
    ],
  },
  {
    glyph: 'ㅍ', name: '피읖 (pieup)', romanization: 'p', ipa: '[pʰ]', category: 'aspirated_consonant',
    exampleWord: '포도', exampleMeaning: 'grape',
    strokes: [
      { order: 1, points: [pt(22, 24), pt(78, 24)] },
      { order: 2, points: [pt(36, 24), pt(36, 74)] },
      { order: 3, points: [pt(64, 24), pt(64, 74)] },
      { order: 4, points: [pt(22, 74), pt(78, 74)] },
    ],
  },
  // Tense / Double Consonants (5)
  {
    glyph: 'ㄲ', name: '쌍기역 (ssang-giyeok)', romanization: 'kk', ipa: '[k͈]', category: 'tense_consonant',
    exampleWord: '까페', exampleMeaning: 'cafe (tense sound)',
    strokes: [
      { order: 1, points: [pt(16, 26), pt(44, 26), pt(44, 78)] },
      { order: 2, points: [pt(56, 26), pt(84, 26), pt(84, 78)] },
    ],
  },
  {
    glyph: 'ㄸ', name: '쌍디귿 (ssang-digeut)', romanization: 'tt', ipa: '[t͈]', category: 'tense_consonant',
    exampleWord: '딸기', exampleMeaning: 'strawberry',
    strokes: [
      { order: 1, points: [pt(16, 26), pt(44, 26)] },
      { order: 2, points: [pt(16, 26), pt(16, 74), pt(44, 74)] },
      { order: 3, points: [pt(56, 26), pt(84, 26)] },
      { order: 4, points: [pt(56, 26), pt(56, 74), pt(84, 74)] },
    ],
  },
  {
    glyph: 'ㅃ', name: '쌍비읍 (ssang-bieup)', romanization: 'pp', ipa: '[p͈]', category: 'tense_consonant',
    exampleWord: '빵', exampleMeaning: 'bread',
    strokes: [
      { order: 1, points: [pt(16, 24), pt(16, 76)] },
      { order: 2, points: [pt(42, 24), pt(42, 76)] },
      { order: 3, points: [pt(16, 50), pt(42, 50)] },
      { order: 4, points: [pt(16, 76), pt(42, 76)] },
      { order: 5, points: [pt(58, 24), pt(58, 76)] },
      { order: 6, points: [pt(84, 24), pt(84, 76)] },
      { order: 7, points: [pt(58, 50), pt(84, 50)] },
      { order: 8, points: [pt(58, 76), pt(84, 76)] },
    ],
  },
  {
    glyph: 'ㅆ', name: '쌍시옷 (ssang-siot)', romanization: 'ss', ipa: '[s͈]', category: 'tense_consonant',
    exampleWord: '쓰다', exampleMeaning: 'to write',
    strokes: [
      { order: 1, points: [pt(32, 24), pt(14, 76)] },
      { order: 2, points: [pt(30, 44), pt(46, 76)] },
      { order: 3, points: [pt(68, 24), pt(52, 76)] },
      { order: 4, points: [pt(66, 44), pt(86, 76)] },
    ],
  },
  {
    glyph: 'ㅉ', name: '쌍지읒 (ssang-jieut)', romanization: 'jj', ipa: '[t͈ɕ]', category: 'tense_consonant',
    exampleWord: '찌개', exampleMeaning: 'stew',
    strokes: [
      { order: 1, points: [pt(14, 26), pt(44, 26), pt(14, 76)] },
      { order: 2, points: [pt(28, 48), pt(46, 76)] },
      { order: 3, points: [pt(56, 26), pt(86, 26), pt(56, 76)] },
      { order: 4, points: [pt(70, 48), pt(86, 76)] },
    ],
  },
  // Basic Vowels (10)
  {
    glyph: 'ㅏ', name: '아 (a)', romanization: 'a', ipa: '[a]', category: 'basic_vowel',
    exampleWord: '아버지', exampleMeaning: 'father',
    strokes: [
      { order: 1, points: [pt(44, 16), pt(44, 84)] },
      { order: 2, points: [pt(44, 50), pt(74, 50)] },
    ],
  },
  {
    glyph: 'ㅑ', name: '야 (ya)', romanization: 'ya', ipa: '[ja]', category: 'basic_vowel',
    exampleWord: '야채', exampleMeaning: 'vegetables',
    strokes: [
      { order: 1, points: [pt(44, 16), pt(44, 84)] },
      { order: 2, points: [pt(44, 38), pt(74, 38)] },
      { order: 3, points: [pt(44, 62), pt(74, 62)] },
    ],
  },
  {
    glyph: 'ㅓ', name: '어 (eo)', romanization: 'eo', ipa: '[ʌ]', category: 'basic_vowel',
    exampleWord: '어머니', exampleMeaning: 'mother',
    strokes: [
      { order: 1, points: [pt(26, 50), pt(56, 50)] },
      { order: 2, points: [pt(56, 16), pt(56, 84)] },
    ],
  },
  {
    glyph: 'ㅕ', name: '여 (yeo)', romanization: 'yeo', ipa: '[jʌ]', category: 'basic_vowel',
    exampleWord: '여기', exampleMeaning: 'here',
    strokes: [
      { order: 1, points: [pt(26, 38), pt(56, 38)] },
      { order: 2, points: [pt(26, 62), pt(56, 62)] },
      { order: 3, points: [pt(56, 16), pt(56, 84)] },
    ],
  },
  {
    glyph: 'ㅗ', name: '오 (o)', romanization: 'o', ipa: '[o]', category: 'basic_vowel',
    exampleWord: '오후', exampleMeaning: 'afternoon',
    strokes: [
      { order: 1, points: [pt(50, 30), pt(50, 62)] },
      { order: 2, points: [pt(18, 62), pt(82, 62)] },
    ],
  },
  {
    glyph: 'ㅛ', name: '요 (yo)', romanization: 'yo', ipa: '[jo]', category: 'basic_vowel',
    exampleWord: '요리', exampleMeaning: 'cooking',
    strokes: [
      { order: 1, points: [pt(38, 30), pt(38, 62)] },
      { order: 2, points: [pt(62, 30), pt(62, 62)] },
      { order: 3, points: [pt(18, 62), pt(82, 62)] },
    ],
  },
  {
    glyph: '우'.slice(0, 0) + 'ㅜ', name: '우 (u)', romanization: 'u', ipa: '[u]', category: 'basic_vowel',
    exampleWord: '우유', exampleMeaning: 'milk',
    strokes: [
      { order: 1, points: [pt(18, 38), pt(82, 38)] },
      { order: 2, points: [pt(50, 38), pt(50, 72)] },
    ],
  },
  {
    glyph: 'ㅠ', name: '유 (yu)', romanization: 'yu', ipa: '[ju]', category: 'basic_vowel',
    exampleWord: '유리', exampleMeaning: 'glass',
    strokes: [
      { order: 1, points: [pt(18, 38), pt(82, 38)] },
      { order: 2, points: [pt(38, 38), pt(38, 72)] },
      { order: 3, points: [pt(62, 38), pt(62, 72)] },
    ],
  },
  {
    glyph: 'ㅡ', name: '으 (eu)', romanization: 'eu', ipa: '[ɯ]', category: 'basic_vowel',
    exampleWord: '음악', exampleMeaning: 'music',
    strokes: [{ order: 1, points: [pt(16, 50), pt(84, 50)] }],
  },
  {
    glyph: 'ㅣ', name: '이 (i)', romanization: 'i', ipa: '[i]', category: 'basic_vowel',
    exampleWord: '이름', exampleMeaning: 'name',
    strokes: [{ order: 1, points: [pt(50, 16), pt(50, 84)] }],
  },
  // Compound Vowels / Diphthongs (11)
  {
    glyph: 'ㅐ', name: '애 (ae)', romanization: 'ae', ipa: '[ɛ]', category: 'compound_vowel',
    exampleWord: '개', exampleMeaning: 'dog',
    strokes: [
      { order: 1, points: [pt(34, 18), pt(34, 82)] },
      { order: 2, points: [pt(34, 50), pt(62, 50)] },
      { order: 3, points: [pt(62, 18), pt(62, 82)] },
    ],
  },
  {
    glyph: 'ㅒ', name: '얘 (yae)', romanization: 'yae', ipa: '[jɛ]', category: 'compound_vowel',
    exampleWord: '얘기', exampleMeaning: 'story / talk',
    strokes: [
      { order: 1, points: [pt(34, 18), pt(34, 82)] },
      { order: 2, points: [pt(34, 38), pt(62, 38)] },
      { order: 3, points: [pt(34, 62), pt(62, 62)] },
      { order: 4, points: [pt(62, 18), pt(62, 82)] },
    ],
  },
  {
    glyph: 'ㅔ', name: '에 (e)', romanization: 'e', ipa: '[e]', category: 'compound_vowel',
    exampleWord: '메뉴', exampleMeaning: 'menu',
    strokes: [
      { order: 1, points: [pt(24, 50), pt(48, 50)] },
      { order: 2, points: [pt(48, 18), pt(48, 82)] },
      { order: 3, points: [pt(70, 18), pt(70, 82)] },
    ],
  },
  {
    glyph: 'ㅖ', name: '예 (ye)', romanization: 'ye', ipa: '[je]', category: 'compound_vowel',
    exampleWord: '예약', exampleMeaning: 'reservation',
    strokes: [
      { order: 1, points: [pt(22, 38), pt(48, 38)] },
      { order: 2, points: [pt(22, 62), pt(48, 62)] },
      { order: 3, points: [pt(48, 18), pt(48, 82)] },
      { order: 4, points: [pt(70, 18), pt(70, 82)] },
    ],
  },
  {
    glyph: 'ㅘ', name: '와 (wa)', romanization: 'wa', ipa: '[wa]', category: 'compound_vowel',
    exampleWord: '과일', exampleMeaning: 'fruit',
    strokes: [
      { order: 1, points: [pt(38, 28), pt(38, 60)] },
      { order: 2, points: [pt(16, 60), pt(58, 60)] },
      { order: 3, points: [pt(64, 18), pt(64, 82)] },
      { order: 4, points: [pt(64, 50), pt(84, 50)] },
    ],
  },
  {
    glyph: 'ㅙ', name: '왜 (wae)', romanization: 'wae', ipa: '[wɛ]', category: 'compound_vowel',
    exampleWord: '왜', exampleMeaning: 'why',
    strokes: [
      { order: 1, points: [pt(32, 28), pt(32, 58)] },
      { order: 2, points: [pt(14, 58), pt(52, 58)] },
      { order: 3, points: [pt(58, 18), pt(58, 82)] },
      { order: 4, points: [pt(58, 50), pt(78, 50)] },
      { order: 5, points: [pt(78, 18), pt(78, 82)] },
    ],
  },
  {
    glyph: 'ㅚ', name: '외 (oe)', romanization: 'oe', ipa: '[we / ø]', category: 'compound_vowel',
    exampleWord: '외국인', exampleMeaning: 'foreigner',
    strokes: [
      { order: 1, points: [pt(38, 28), pt(38, 62)] },
      { order: 2, points: [pt(16, 62), pt(58, 62)] },
      { order: 3, points: [pt(70, 18), pt(70, 82)] },
    ],
  },
  {
    glyph: 'ㅝ', name: '워 (wo)', romanization: 'wo', ipa: '[wʌ]', category: 'compound_vowel',
    exampleWord: '병원', exampleMeaning: 'hospital',
    strokes: [
      { order: 1, points: [pt(16, 36), pt(56, 36)] },
      { order: 2, points: [pt(36, 36), pt(36, 72)] },
      { order: 3, points: [pt(50, 52), pt(70, 52)] },
      { order: 4, points: [pt(70, 18), pt(70, 82)] },
    ],
  },
  {
    glyph: 'ㅞ', name: '웨 (we)', romanization: 'we', ipa: '[we]', category: 'compound_vowel',
    exampleWord: '웨이터', exampleMeaning: 'waiter',
    strokes: [
      { order: 1, points: [pt(14, 36), pt(50, 36)] },
      { order: 2, points: [pt(32, 36), pt(32, 72)] },
      { order: 3, points: [pt(46, 52), pt(64, 52)] },
      { order: 4, points: [pt(64, 18), pt(64, 82)] },
      { order: 5, points: [pt(80, 18), pt(80, 82)] },
    ],
  },
  {
    glyph: 'ㅟ', name: '위 (wi)', romanization: 'wi', ipa: '[wi]', category: 'compound_vowel',
    exampleWord: '위', exampleMeaning: 'above / top',
    strokes: [
      { order: 1, points: [pt(16, 38), pt(56, 38)] },
      { order: 2, points: [pt(36, 38), pt(36, 74)] },
      { order: 3, points: [pt(70, 18), pt(70, 82)] },
    ],
  },
  {
    glyph: 'ㅢ', name: '의 (ui)', romanization: 'ui', ipa: '[ɯi]', category: 'compound_vowel',
    exampleWord: '의사', exampleMeaning: 'doctor',
    strokes: [
      { order: 1, points: [pt(16, 56), pt(58, 56)] },
      { order: 2, points: [pt(70, 18), pt(70, 82)] },
    ],
  },
];

export interface BatchimRule {
  representative: string;
  soundLabel: string;
  letters: string[];
  example: string;
  spoken: string;
  meaning: string;
  rule: string;
}

export const BATCHIM_RULES: BatchimRule[] = [
  {
    representative: 'ㄱ',
    soundLabel: '[k] unreleased',
    letters: ['ㄱ', 'ㄲ', 'ㅋ'],
    example: '책 / 부엌',
    spoken: '책 / 부억',
    meaning: 'book / kitchen',
    rule: 'Stops abruptly at the back of the throat unless followed by a vowel.',
  },
  {
    representative: 'ㄴ',
    soundLabel: '[n]',
    letters: ['ㄴ'],
    example: '산 / 문',
    spoken: '산 / 문',
    meaning: 'mountain / door',
    rule: 'Tip of the tongue taps the upper ridge cleanly.',
  },
  {
    representative: 'ㄷ',
    soundLabel: '[t] unreleased',
    letters: ['ㄷ', 'ㅅ', 'ㅆ', 'ㅈ', 'ㅊ', 'ㅌ', 'ㅎ'],
    example: '옷 / 꽃 / 낮',
    spoken: '옫 / 꼳 / 낟',
    meaning: 'clothes / flower / daytime',
    rule: 'All seven coda consonants neutralize to an unreleased [t] before consonants or pause.',
  },
  {
    representative: 'ㄹ',
    soundLabel: '[l]',
    letters: ['ㄹ'],
    example: '물 / 서울',
    spoken: '물 / 서울',
    meaning: 'water / Seoul',
    rule: 'Clear light [l] sound at the end of a syllable.',
  },
  {
    representative: 'ㅁ',
    soundLabel: '[m]',
    letters: ['ㅁ'],
    example: '밤 / 이름',
    spoken: '밤 / 이름',
    meaning: 'night / name',
    rule: 'Lips close softly with nasal resonance.',
  },
  {
    representative: 'ㅂ',
    soundLabel: '[p] unreleased',
    letters: ['ㅂ', 'ㅍ'],
    example: '밥 / 앞',
    spoken: '밥 / 압',
    meaning: 'rice / front',
    rule: 'Lips close without popping before consonants or end of phrase.',
  },
  {
    representative: 'ㅇ',
    soundLabel: '[ŋ] ng',
    letters: ['ㅇ'],
    example: '방 / 사랑',
    spoken: '방 / 사랑',
    meaning: 'room / love',
    rule: 'Back of the tongue meets the soft palate for a ringing ng sound.',
  },
];

// ============================================================================
// 2. Korean Sound Rules Engine (Written -> Spoken Hangul)
// ============================================================================

export type SoundRuleType =
  | 'liaison'
  | 'nasalization'
  | 'aspiration'
  | 'tensification'
  | 'palatalization'
  | 'h_weakening';

export interface SoundRuleHit {
  type: SoundRuleType;
  label: string;
  koreanLabel: string;
  detail: string;
}

export interface PronunciationAnalysis {
  written: string;
  spoken: string;
  changed: boolean;
  rules: SoundRuleHit[];
  intonationHint: string;
}

const CURATED_PRONUNCIATION: Record<
  string,
  { spoken: string; rules: SoundRuleHit[]; intonationHint: string }
> = {
  한국어: {
    spoken: '한구거',
    rules: [{ type: 'liaison', label: 'Liaison', koreanLabel: '연음', detail: 'Batchim ㄱ moves to the empty ㅇ slot of 어.' }],
    intonationHint: '한-구-거 (level, gentle lift on -거)',
  },
  감사합니다: {
    spoken: '감사함니다',
    rules: [{ type: 'nasalization', label: 'Nasalization', koreanLabel: '비음화', detail: 'ㅂ before ㄴ turns into ㅁ.' }],
    intonationHint: '감-사-함-니-다 (step down on -다)',
  },
  죄송합니다: {
    spoken: '죄송함니다',
    rules: [{ type: 'nasalization', label: 'Nasalization', koreanLabel: '비음화', detail: 'ㅂ before ㄴ turns into ㅁ.' }],
    intonationHint: '죄-송-함-니-다 (warm downward cadence)',
  },
  학교: {
    spoken: '학꾜',
    rules: [{ type: 'tensification', label: 'Tensification', koreanLabel: '경음화', detail: 'ㄱ after batchim ㄱ tenses to ㄲ.' }],
    intonationHint: '학-꾜 (crisp double stop)',
  },
  학생: {
    spoken: '학쌩',
    rules: [{ type: 'tensification', label: 'Tensification', koreanLabel: '경음화', detail: 'ㅅ after batchim ㄱ tenses to ㅆ.' }],
    intonationHint: '학-쌩',
  },
  같이: {
    spoken: '가치',
    rules: [{ type: 'palatalization', label: 'Palatalization', koreanLabel: '구개음화', detail: 'ㅌ before 이 shifts to ㅊ.' }],
    intonationHint: '가-치',
  },
  국물: {
    spoken: '궁물',
    rules: [{ type: 'nasalization', label: 'Nasalization', koreanLabel: '비음화', detail: 'ㄱ before ㅁ turns into ㅇ.' }],
    intonationHint: '궁-물',
  },
  좋아요: {
    spoken: '조아요',
    rules: [{ type: 'h_weakening', label: 'H-Weakening', koreanLabel: 'ㅎ 탈락', detail: 'ㅎ batchim drops silently before a vowel.' }],
    intonationHint: '조-아-요 (rising slightly for agreement)',
  },
  좋다: {
    spoken: '조타',
    rules: [{ type: 'aspiration', label: 'Aspiration', koreanLabel: '격음화', detail: 'ㅎ + ㄷ merges into aspirated ㅌ.' }],
    intonationHint: '조-타',
  },
  먹어요: {
    spoken: '머거요',
    rules: [{ type: 'liaison', label: 'Liaison', koreanLabel: '연음', detail: 'Batchim ㄱ flows into 어.' }],
    intonationHint: '머-거-요 (rising at end if question)',
  },
  입학: {
    spoken: '이팍',
    rules: [{ type: 'aspiration', label: 'Aspiration', koreanLabel: '격음화', detail: 'ㅂ + ㅎ merges into aspirated ㅍ.' }],
    intonationHint: '이-팍',
  },
  음악: {
    spoken: '으막',
    rules: [{ type: 'liaison', label: 'Liaison', koreanLabel: '연음', detail: 'Batchim ㅁ moves to the empty ㅇ slot of 악.' }],
    intonationHint: '으-막',
  },
  학년: {
    spoken: '항년',
    rules: [{ type: 'nasalization', label: 'Nasalization', koreanLabel: '비음화', detail: 'ㄱ before ㄴ turns into ㅇ.' }],
    intonationHint: '항-년',
  },
};

const NASAL_MAP: Record<string, string> = { ㄱ: 'ㅇ', ㄲ: 'ㅇ', ㅋ: 'ㅇ', ㄷ: 'ㄴ', ㅅ: 'ㄴ', ㅆ: 'ㄴ', ㅈ: 'ㄴ', ㅊ: 'ㄴ', ㅌ: 'ㄴ', ㅂ: 'ㅁ', ㅍ: 'ㅁ' };
const TENSE_MAP: Record<string, string> = { ㄱ: 'ㄲ', ㄷ: 'ㄸ', ㅂ: 'ㅃ', ㅅ: 'ㅆ', ㅈ: 'ㅉ' };
const ASPIRATE_H_AFTER: Record<string, string> = { ㄱ: 'ㅋ', ㄷ: 'ㅌ', ㅂ: 'ㅍ', ㅈ: 'ㅊ' };
const ASPIRATE_H_BEFORE: Record<string, string> = { ㄱ: 'ㅋ', ㄷ: 'ㅌ', ㅂ: 'ㅍ', ㅈ: 'ㅊ' };
const OBSTRUENT_FINALS = new Set(['ㄱ', 'ㄲ', 'ㅋ', 'ㄷ', 'ㅅ', 'ㅆ', 'ㅈ', 'ㅊ', 'ㅌ', 'ㅂ', 'ㅍ']);
const NASAL_INITIALS = new Set(['ㄴ', 'ㅁ']);

/**
 * Deterministic Korean phonological rule analyzer converting written Hangul
 * to approximate spoken pronunciation with rule explanations.
 */
export function analyzeKoreanPronunciation(input: string): PronunciationAnalysis {
  const written = input.normalize('NFC').trim();
  if (!written) {
    return { written: '', spoken: '', changed: false, rules: [], intonationHint: '' };
  }

  const curated = CURATED_PRONUNCIATION[written];
  if (curated) {
    return {
      written,
      spoken: curated.spoken,
      changed: curated.spoken !== written,
      rules: curated.rules,
      intonationHint: curated.intonationHint,
    };
  }

  const chars = Array.from(written);
  const rules: SoundRuleHit[] = [];
  const seen = new Set<string>();
  const addRule = (hit: SoundRuleHit) => {
    const key = `${hit.type}:${hit.detail}`;
    if (!seen.has(key)) {
      seen.add(key);
      rules.push(hit);
    }
  };

  for (let i = 0; i < chars.length - 1; i++) {
    const cur = chars[i];
    const next = chars[i + 1];
    if (!isHangulSyllable(cur) || !isHangulSyllable(next)) continue;

    const a = decomposeHangulSyllable(cur);
    const b = decomposeHangulSyllable(next);
    if (!a || !b || !a.final) continue;

    // Palatalization: ㄷ/ㅌ + 이 -> 지/치
    if ((a.final === 'ㄷ' || a.final === 'ㅌ') && b.initial === 'ㅇ' && b.medial === 'ㅣ') {
      const nextInit = a.final === 'ㅌ' ? 'ㅊ' : 'ㅈ';
      const newA = composeHangulSyllable(a.initial, a.medial, '');
      const newB = composeHangulSyllable(nextInit, b.medial, b.final);
      if (newA && newB) {
        chars[i] = newA;
        chars[i + 1] = newB;
        addRule({ type: 'palatalization', label: 'Palatalization', koreanLabel: '구개음화', detail: `${a.final} before 이 shifts to ${nextInit}.` });
        continue;
      }
    }

    // H-weakening before vowel
    if (a.final === 'ㅎ' && b.initial === 'ㅇ') {
      const newA = composeHangulSyllable(a.initial, a.medial, '');
      if (newA) {
        chars[i] = newA;
        addRule({ type: 'h_weakening', label: 'H-Weakening', koreanLabel: 'ㅎ 탈락', detail: 'Final ㅎ drops before an open vowel.' });
        continue;
      }
    }

    // Aspiration: ㅎ + ㄱ/ㄷ/ㅂ/ㅈ or vice versa
    if (a.final === 'ㅎ' && ASPIRATE_H_BEFORE[b.initial]) {
      const newA = composeHangulSyllable(a.initial, a.medial, '');
      const newB = composeHangulSyllable(ASPIRATE_H_BEFORE[b.initial], b.medial, b.final);
      if (newA && newB) {
        chars[i] = newA;
        chars[i + 1] = newB;
        addRule({ type: 'aspiration', label: 'Aspiration', koreanLabel: '격음화', detail: `ㅎ + ${b.initial} merges into ${ASPIRATE_H_BEFORE[b.initial]}.` });
        continue;
      }
    }
    if (ASPIRATE_H_AFTER[a.final] && b.initial === 'ㅎ') {
      const newA = composeHangulSyllable(a.initial, a.medial, '');
      const newB = composeHangulSyllable(ASPIRATE_H_AFTER[a.final], b.medial, b.final);
      if (newA && newB) {
        chars[i] = newA;
        chars[i + 1] = newB;
        addRule({ type: 'aspiration', label: 'Aspiration', koreanLabel: '격음화', detail: `${a.final} + ㅎ merges into ${ASPIRATE_H_AFTER[a.final]}.` });
        continue;
      }
    }

    // Liaison: non-ㅇ final moves into empty ㅇ initial
    if (a.final !== 'ㅇ' && b.initial === 'ㅇ' && HANGUL_FINAL_JAMO.includes(a.final as never)) {
      const newA = composeHangulSyllable(a.initial, a.medial, '');
      const newB = composeHangulSyllable(a.final, b.medial, b.final);
      if (newA && newB) {
        chars[i] = newA;
        chars[i + 1] = newB;
        addRule({ type: 'liaison', label: 'Liaison', koreanLabel: '연음', detail: `Batchim ${a.final} carries over into ${b.medial}.` });
        continue;
      }
    }

    // Nasalization: obstruent final + ㄴ/ㅁ
    if (NASAL_MAP[a.final] && NASAL_INITIALS.has(b.initial)) {
      const newA = composeHangulSyllable(a.initial, a.medial, NASAL_MAP[a.final]);
      if (newA) {
        chars[i] = newA;
        addRule({ type: 'nasalization', label: 'Nasalization', koreanLabel: '비음화', detail: `${a.final} before ${b.initial} softens to ${NASAL_MAP[a.final]}.` });
        continue;
      }
    }

    // Tensification: obstruent final + plain obstruent initial
    if (OBSTRUENT_FINALS.has(a.final) && TENSE_MAP[b.initial]) {
      const newB = composeHangulSyllable(TENSE_MAP[b.initial], b.medial, b.final);
      if (newB) {
        chars[i + 1] = newB;
        addRule({ type: 'tensification', label: 'Tensification', koreanLabel: '경음화', detail: `${b.initial} after ${a.final} tenses to ${TENSE_MAP[b.initial]}.` });
      }
    }
  }

  const spoken = chars.join('');
  const isQuestion = written.endsWith('?');
  return {
    written,
    spoken,
    changed: spoken !== written,
    rules,
    intonationHint: isQuestion
      ? 'Gentle upward pitch on the final syllable for questions.'
      : 'Even syllable timing with a calm fall on the final syllable.',
  };
}

// ============================================================================
// 3. Speech-Level & Politeness Switcher Dataset
// ============================================================================

export interface SpeechLevelEntry {
  id: string;
  meaning: string;
  verbRoot: string;
  formal: { ko: string; romanization: string; highlight: string; context: string };
  polite: { ko: string; romanization: string; highlight: string; context: string };
  casual: { ko: string; romanization: string; highlight: string; context: string };
}

export const SPEECH_LEVEL_PACKS: SpeechLevelEntry[] = [
  {
    id: 'sl-hello',
    meaning: 'Hello',
    verbRoot: '안녕하다',
    formal: { ko: '안녕하십니까?', romanization: 'annyeonghasimnikka?', highlight: '십니까', context: 'News, interviews, elders' },
    polite: { ko: '안녕하세요', romanization: 'annyeonghaseyo', highlight: '세요', context: 'Strangers, staff, daily life' },
    casual: { ko: '안녕', romanization: 'annyeong', highlight: '안녕', context: 'Close friends, kids' },
  },
  {
    id: 'sl-thanks',
    meaning: 'Thank you',
    verbRoot: '감사하다 / 고맙다',
    formal: { ko: '감사합니다', romanization: 'gamsahamnida', highlight: '합니다', context: 'Boss, clients, formal thanks' },
    polite: { ko: '고마워요', romanization: 'gomawoyo', highlight: '워요', context: 'Warm everyday thanks' },
    casual: { ko: '고마워', romanization: 'gomawo', highlight: '워', context: 'Close friends' },
  },
  {
    id: 'sl-eat',
    meaning: 'I eat / I am eating',
    verbRoot: '먹다',
    formal: { ko: '먹습니다', romanization: 'meokseumnida', highlight: '습니다', context: 'Presentations, formal reports' },
    polite: { ko: '먹어요', romanization: 'meogeoyo', highlight: '어요', context: 'Everyday conversation' },
    casual: { ko: '먹어', romanization: 'meogeo', highlight: '어', context: 'Friends, siblings' },
  },
  {
    id: 'sl-go',
    meaning: 'Where are you going?',
    verbRoot: '가다',
    formal: { ko: '어디에 가십니까?', romanization: 'eodie gasimnikka?', highlight: '십니까', context: 'Formal honorific question' },
    polite: { ko: '어디에 가요?', romanization: 'eodie gayo?', highlight: '가요', context: 'Polite everyday chat' },
    casual: { ko: '어디 가?', romanization: 'eodi ga?', highlight: '가', context: 'Close friends' },
  },
  {
    id: 'sl-good',
    meaning: 'It is good / I like it',
    verbRoot: '좋다',
    formal: { ko: '좋습니다', romanization: 'joseumnida', highlight: '습니다', context: 'Meetings, official approval' },
    polite: { ko: '좋아요', romanization: 'joayo', highlight: '아요', context: 'Daily agreement' },
    casual: { ko: '좋아', romanization: 'joa', highlight: '아', context: 'Close friends' },
  },
  {
    id: 'sl-sorry',
    meaning: 'I am sorry',
    verbRoot: '죄송하다 / 미안하다',
    formal: { ko: '죄송합니다', romanization: 'joesonghamnida', highlight: '합니다', context: 'Workplace, strangers, elders' },
    polite: { ko: '미안해요', romanization: 'mianhaeyo', highlight: '해요', context: 'Acquaintances, lighter apology' },
    casual: { ko: '미안해', romanization: 'mianhae', highlight: '해', context: 'Close friends' },
  },
];

// ============================================================================
// 4. Hanja Root Explorer Dataset (Contextual Etymology)
// ============================================================================

export interface HanjaCharInfo {
  hanja: string;
  hangul: string;
  meaning: string;
}

export interface HanjaRootEntry {
  word: string;
  hanja: string;
  meaning: string;
  romanization: string;
  roots: HanjaCharInfo[];
  familyWords: Array<{ word: string; hanja: string; meaning: string }>;
}

export const HANJA_ROOTS: HanjaRootEntry[] = [
  {
    word: '학교', hanja: '學校', meaning: 'school', romanization: 'hakgyo',
    roots: [{ hanja: '學', hangul: '학', meaning: 'learn / study' }, { hanja: '校', hangul: '교', meaning: 'school / campus' }],
    familyWords: [
      { word: '학생', hanja: '學生', meaning: 'student (learn + life)' },
      { word: '학원', hanja: '學院', meaning: 'academy / cram school' },
      { word: '대학', hanja: '大學', meaning: 'university (big + learn)' },
    ],
  },
  {
    word: '한국', hanja: '韓國', meaning: 'Korea', romanization: 'hanguk',
    roots: [{ hanja: '韓', hangul: '한', meaning: 'Korea / Han' }, { hanja: '國', hangul: '국', meaning: 'country / nation' }],
    familyWords: [
      { word: '한국어', hanja: '韓國語', meaning: 'Korean language' },
      { word: '외국인', hanja: '外國人', meaning: 'foreigner (outside + nation + person)' },
      { word: '미국', hanja: '美國', meaning: 'United States' },
    ],
  },
  {
    word: '지하철', hanja: '地下鐵', meaning: 'subway', romanization: 'jihacheol',
    roots: [
      { hanja: '地', hangul: '지', meaning: 'ground / earth' },
      { hanja: '下', hangul: '하', meaning: 'below / under' },
      { hanja: '鐵', hangul: '철', meaning: 'iron / rail' },
    ],
    familyWords: [
      { word: '지하', hanja: '地下', meaning: 'underground / basement' },
      { word: '지도', hanja: '地圖', meaning: 'map (ground + drawing)' },
      { word: '기차', hanja: '汽車', meaning: 'train' },
    ],
  },
  {
    word: '도서관', hanja: '圖書館', meaning: 'library', romanization: 'doseogwan',
    roots: [
      { hanja: '圖', hangul: '도', meaning: 'chart / map' },
      { hanja: '書', hangul: '서', meaning: 'book / writing' },
      { hanja: '館', hangul: '관', meaning: 'hall / building' },
    ],
    familyWords: [
      { word: '서점', hanja: '書店', meaning: 'bookstore' },
      { word: '박물관', hanja: '博物館', meaning: 'museum' },
      { word: '미술관', hanja: '美術館', meaning: 'art gallery' },
    ],
  },
  {
    word: '전화', hanja: '電話', meaning: 'telephone', romanization: 'jeonhwa',
    roots: [{ hanja: '電', hangul: '전', meaning: 'electricity' }, { hanja: '話', hangul: '화', meaning: 'speech / talk' }],
    familyWords: [
      { word: '전기', hanja: '電氣', meaning: 'electricity' },
      { word: '대화', hanja: '對話', meaning: 'conversation' },
      { word: '회화', hanja: '會話', meaning: 'spoken dialogue' },
    ],
  },
  {
    word: '회사', hanja: '會社', meaning: 'company', romanization: 'hoesa',
    roots: [{ hanja: '會', hangul: '회', meaning: 'meet / gather' }, { hanja: '社', hangul: '사', meaning: 'society / firm' }],
    familyWords: [
      { word: '회사원', hanja: '會社員', meaning: 'office worker' },
      { word: '회의', hanja: '會議', meaning: 'meeting' },
      { word: '사회', hanja: '社會', meaning: 'society' },
    ],
  },
  {
    word: '시간', hanja: '時間', meaning: 'time / hour', romanization: 'sigan',
    roots: [{ hanja: '時', hangul: '시', meaning: 'time / hour' }, { hanja: '間', hangul: '간', meaning: 'interval / space' }],
    familyWords: [
      { word: '시계', hanja: '時計', meaning: 'clock / watch' },
      { word: '공간', hanja: '空間', meaning: 'space / room' },
      { word: '인간', hanja: '人間', meaning: 'human being' },
    ],
  },
  {
    word: '병원', hanja: '病院', meaning: 'hospital', romanization: 'byeongwon',
    roots: [{ hanja: '病', hangul: '병', meaning: 'illness' }, { hanja: '院', hangul: '원', meaning: 'institution' }],
    familyWords: [
      { word: '환자', hanja: '患者', meaning: 'patient' },
      { word: '의원', hanja: '醫院', meaning: 'clinic' },
      { word: '약국', hanja: '藥局', meaning: 'pharmacy' },
    ],
  },
];

// ============================================================================
// 5. Grammar Morphology Deconstructor
// ============================================================================

export type MorphologyRole =
  | 'topic_subject'
  | 'object'
  | 'verb_stem'
  | 'honorific'
  | 'ending_tense'
  | 'connector'
  | 'noun';

export interface MorphologyToken {
  text: string;
  role: MorphologyRole;
  label: string;
}

export interface DeconstructedSentence {
  sentence: string;
  translation: string;
  tokens: MorphologyToken[];
}

export const CURATED_DECONSTRUCTIONS: DeconstructedSentence[] = [
  {
    sentence: '저는 매일 아침에 커피를 마셔요.',
    translation: 'I drink coffee every morning.',
    tokens: [
      { text: '저', role: 'noun', label: 'I (humble)' },
      { text: '는', role: 'topic_subject', label: 'Topic particle' },
      { text: '매일 아침', role: 'noun', label: 'every morning' },
      { text: '에', role: 'connector', label: 'Time marker' },
      { text: '커피', role: 'noun', label: 'coffee' },
      { text: '를', role: 'object', label: 'Object particle' },
      { text: '마시', role: 'verb_stem', label: 'Verb stem (drink)' },
      { text: '어요', role: 'ending_tense', label: 'Polite present' },
    ],
  },
  {
    sentence: '선생님이 한국어를 가르치세요.',
    translation: 'The teacher teaches Korean (honorific).',
    tokens: [
      { text: '선생님', role: 'noun', label: 'teacher' },
      { text: '이', role: 'topic_subject', label: 'Subject particle' },
      { text: '한국어', role: 'noun', label: 'Korean' },
      { text: '를', role: 'object', label: 'Object particle' },
      { text: '가르치', role: 'verb_stem', label: 'Verb stem (teach)' },
      { text: '시', role: 'honorific', label: 'Honorific -(으)시-' },
      { text: '어요', role: 'ending_tense', label: 'Polite present' },
    ],
  },
  {
    sentence: '친구하고 영화를 보고 밥을 먹었어요.',
    translation: 'I watched a movie with a friend and ate a meal.',
    tokens: [
      { text: '친구', role: 'noun', label: 'friend' },
      { text: '하고', role: 'connector', label: 'with / and' },
      { text: '영화', role: 'noun', label: 'movie' },
      { text: '를', role: 'object', label: 'Object particle' },
      { text: '보', role: 'verb_stem', label: 'Verb stem (watch)' },
      { text: '고', role: 'connector', label: 'and then' },
      { text: '밥', role: 'noun', label: 'meal / rice' },
      { text: '을', role: 'object', label: 'Object particle' },
      { text: '먹', role: 'verb_stem', label: 'Verb stem (eat)' },
      { text: '었어요', role: 'ending_tense', label: 'Polite past' },
    ],
  },
];

export function deconstructKoreanSentence(sentence: string): MorphologyToken[] {
  const clean = sentence.normalize('NFC').trim();
  const preset = CURATED_DECONSTRUCTIONS.find((d) => d.sentence === clean);
  if (preset) return preset.tokens;

  const words = clean.replace(/[.,!?]/g, '').split(/\s+/).filter(Boolean);
  const tokens: MorphologyToken[] = [];

  for (const w of words) {
    if (/(은|는|이|가)$/.test(w) && w.length > 1) {
      tokens.push({ text: w.slice(0, -1), role: 'noun', label: 'Noun' });
      tokens.push({ text: w.slice(-1), role: 'topic_subject', label: 'Topic/Subject' });
    } else if (/(을|를)$/.test(w) && w.length > 1) {
      tokens.push({ text: w.slice(0, -1), role: 'noun', label: 'Noun' });
      tokens.push({ text: w.slice(-1), role: 'object', label: 'Object' });
    } else if (/(하세요|세요|셔요|십니다)$/.test(w) && w.length > 2) {
      const stem = w.replace(/(하세요|세요|셔요|십니다)$/, '');
      if (stem) tokens.push({ text: stem, role: 'verb_stem', label: 'Stem' });
      tokens.push({ text: '시', role: 'honorific', label: 'Honorific' });
      tokens.push({ text: w.endsWith('니다') ? 'ㅂ니다' : '어요', role: 'ending_tense', label: 'Ending' });
    } else if (/(었어요|았어요|했어요|어요|아요|해요|습니다|ㅂ니다)$/.test(w) && w.length > 2) {
      const match = w.match(/(었어요|았어요|했어요|어요|아요|해요|습니다|ㅂ니다)$/);
      const ending = match?.[1] ?? '';
      tokens.push({ text: w.slice(0, -ending.length), role: 'verb_stem', label: 'Verb stem' });
      tokens.push({ text: ending, role: 'ending_tense', label: ending.includes('었') || ending.includes('았') || ending.includes('했') ? 'Past polite' : 'Present polite' });
    } else if (/(에서|하고|그리고|하지만|고|에|도)$/.test(w) && w.length > 1) {
      const match = w.match(/(에서|하고|그리고|하지만|고|에|도)$/);
      const conn = match?.[1] ?? '';
      const base = w.slice(0, -conn.length);
      if (base) tokens.push({ text: base, role: 'noun', label: 'Base' });
      tokens.push({ text: conn, role: 'connector', label: 'Connector' });
    } else {
      tokens.push({ text: w, role: 'noun', label: 'Word' });
    }
  }
  return tokens;
}

// ============================================================================
// 6. Irregular Verb & Conjugation Rapid-Fire Trainer
// ============================================================================

export interface ConjugationDrillItem {
  id: string;
  ruleGroup: 'ㄷ irregular' | 'ㅂ irregular' | 'ㅅ irregular' | 'ㅡ irregular' | '르 irregular' | 'tense';
  dictionaryForm: string;
  meaning: string;
  targetPrompt: string;
  correctAnswer: string;
  options: string[];
  explanation: string;
}

export const CONJUGATION_DRILLS: ConjugationDrillItem[] = [
  {
    id: 'cj-1', ruleGroup: 'ㄷ irregular', dictionaryForm: '듣다', meaning: 'to listen',
    targetPrompt: 'Present polite (해요체)', correctAnswer: '들어요',
    options: ['들어요', '듣어요', '들아요', '듣아요'],
    explanation: 'ㄷ changes to ㄹ before a vowel ending: 듣 + 어요 -> 들어요.',
  },
  {
    id: 'cj-2', ruleGroup: 'ㄷ irregular', dictionaryForm: '걷다', meaning: 'to walk',
    targetPrompt: 'Past polite', correctAnswer: '걸었어요',
    options: ['걸었어요', '걷었어요', '걸았어요', '걷았어요'],
    explanation: 'ㄷ turns to ㄹ before -었어요 -> 걸었어요.',
  },
  {
    id: 'cj-3', ruleGroup: 'ㅂ irregular', dictionaryForm: '춥다', meaning: 'to be cold',
    targetPrompt: 'Present polite (해요체)', correctAnswer: '추워요',
    options: ['추워요', '춥어요', '추와요', '추바요'],
    explanation: 'ㅂ becomes 우 before vowels: 추우 + 어요 -> 추워요.',
  },
  {
    id: 'cj-4', ruleGroup: 'ㅂ irregular', dictionaryForm: '돕다', meaning: 'to help',
    targetPrompt: 'Present polite (해요체)', correctAnswer: '도와요',
    options: ['도와요', '도워요', '돕아요', '돕어요'],
    explanation: 'Exception within ㅂ irregular: 돕다 turns ㅂ to 오 -> 도와요.',
  },
  {
    id: 'cj-5', ruleGroup: 'ㅅ irregular', dictionaryForm: '낫다', meaning: 'to get better / heal',
    targetPrompt: 'Present polite (해요체)', correctAnswer: '나아요',
    options: ['나아요', '낫아요', '나어요', '낫어요'],
    explanation: 'ㅅ drops before vowel endings without merging the vowels -> 나아요.',
  },
  {
    id: 'cj-6', ruleGroup: 'ㅡ irregular', dictionaryForm: '쓰다', meaning: 'to write / use',
    targetPrompt: 'Present polite (해요체)', correctAnswer: '써요',
    options: ['써요', '쓰어요', '싸요', '쓰아요'],
    explanation: 'ㅡ drops and takes -어요 when no prior vowel exists -> 써요.',
  },
  {
    id: 'cj-7', ruleGroup: 'ㅡ irregular', dictionaryForm: '바쁘다', meaning: 'to be busy',
    targetPrompt: 'Past polite', correctAnswer: '바빴어요',
    options: ['바빴어요', '바뻤어요', '바쁘었어요', '바빴아요'],
    explanation: 'ㅡ drops; the preceding vowel ㅏ selects -았어요 -> 바빴어요.',
  },
  {
    id: 'cj-8', ruleGroup: '르 irregular', dictionaryForm: '모르다', meaning: 'to not know',
    targetPrompt: 'Present polite (해요체)', correctAnswer: '몰라요',
    options: ['몰라요', '모르아요', '몰러요', '모라요'],
    explanation: '르 splits into ㄹㄹ; preceding ㅗ selects -아요 -> 몰라요.',
  },
  {
    id: 'cj-9', ruleGroup: '르 irregular', dictionaryForm: '부르다', meaning: 'to call / sing',
    targetPrompt: 'Past polite', correctAnswer: '불렀어요',
    options: ['불렀어요', '불랐어요', '부르었어요', '부렀어요'],
    explanation: '르 splits into ㄹㄹ; preceding ㅜ selects -었어요 -> 불렀어요.',
  },
  {
    id: 'cj-10', ruleGroup: 'tense', dictionaryForm: '가다', meaning: 'to go',
    targetPrompt: 'Future polite (-(으)ㄹ 거예요)', correctAnswer: '갈 거예요',
    options: ['갈 거예요', '가을 거예요', '갔 거예요', '가는 거예요'],
    explanation: 'Vowel stem 가 takes ㄹ + 거예요 -> 갈 거예요.',
  },
];

// ============================================================================
// 7. Bookmarks / Note Pins & Hangul Mastery Schemas
// ============================================================================

export interface BookmarkPinDTO {
  id: string;
  itemType: 'vocab' | 'grammar' | 'phrase';
  itemKey: string;
  term: string;
  translation: string;
  romanization: string;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export const CreateBookmarkSchema = z.object({
  itemType: z.enum(['vocab', 'grammar', 'phrase']).default('vocab'),
  itemKey: z.string().trim().min(1).max(120),
  term: z.string().trim().min(1).max(120),
  translation: z.string().trim().min(1).max(240),
  romanization: z.string().trim().max(180).optional().default(''),
  note: z.string().trim().max(600).optional().default(''),
});

export const UpdateBookmarkSchema = z.object({
  note: z.string().trim().max(600),
});

export interface HangulMasteryDTO {
  jamo: string;
  category: JamoCategory;
  practiceCount: number;
  bestAccuracy: number; // 0..100
  mastered: boolean;
  lastPracticedAt: string;
}

export const UpsertHangulMasterySchema = z.object({
  jamo: z.string().trim().min(1).max(4),
  category: z.enum([
    'basic_consonant',
    'aspirated_consonant',
    'tense_consonant',
    'basic_vowel',
    'compound_vowel',
  ]),
  accuracy: z.number().int().min(0).max(100),
});

export type CreateBookmarkInput = z.infer<typeof CreateBookmarkSchema>;
export type UpdateBookmarkInput = z.infer<typeof UpdateBookmarkSchema>;
export type UpsertHangulMasteryInput = z.infer<typeof UpsertHangulMasterySchema>;
