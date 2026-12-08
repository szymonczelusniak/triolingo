import { describe, expect, it } from 'vitest';
import {
  calculateAccountLevel,
  calculateSm2,
  evaluateTypedAnswer,
  levenshteinDistance,
  normalizeAnswer,
  xpThresholdForLevel,
} from '@triolingo/shared';

describe('Anki SM-2 Spaced Repetition Algorithm', () => {
  it('produces distinct Anki intervals for Again (10m), Hard, Good, and Easy', () => {
    const now = new Date('2026-12-08T09:00:00Z');

    // Rep 1 (like newly learned cards): Hard=3d, Good=6d, Easy=9d, Again=10m
    const again = calculateSm2({ easeFactor: 2.5, intervalDays: 1, repetitions: 1, quality: 1, now });
    const hard = calculateSm2({ easeFactor: 2.5, intervalDays: 1, repetitions: 1, quality: 3, now });
    const good = calculateSm2({ easeFactor: 2.5, intervalDays: 1, repetitions: 1, quality: 4, now });
    const easy = calculateSm2({ easeFactor: 2.5, intervalDays: 1, repetitions: 1, quality: 5, now });

    expect(again.intervalLabel).toBe('10m');
    expect(hard.intervalLabel).toBe('3d');
    expect(good.intervalLabel).toBe('6d');
    expect(easy.intervalLabel).toBe('9d');
    expect(new Set([again.intervalLabel, hard.intervalLabel, good.intervalLabel, easy.intervalLabel]).size).toBe(4);
  });

  it('progresses intervals 2d -> 6d -> EF*interval for Good grades', () => {
    const now = new Date('2026-12-08T09:00:00Z');
    const step1 = calculateSm2({
      easeFactor: 2.5,
      intervalDays: 1,
      repetitions: 0,
      quality: 4,
      now,
    });
    expect(step1.repetitions).toBe(1);
    expect(step1.intervalDays).toBe(2);
    expect(step1.intervalLabel).toBe('2d');
    expect(step1.easeFactor).toBe(2.5);

    const step2 = calculateSm2({
      easeFactor: step1.easeFactor,
      intervalDays: step1.intervalDays,
      repetitions: step1.repetitions,
      quality: 4,
      now,
    });
    expect(step2.repetitions).toBe(2);
    expect(step2.intervalDays).toBe(6);
    expect(step2.intervalLabel).toBe('6d');

    const step3 = calculateSm2({
      easeFactor: step2.easeFactor,
      intervalDays: step2.intervalDays,
      repetitions: step2.repetitions,
      quality: 4,
      now,
    });
    expect(step3.repetitions).toBe(3);
    expect(step3.intervalDays).toBe(15);
    expect(step3.retentionStrength).toBeGreaterThan(80);
  });

  it('resets repetitions to 0 and schedules 10m relearn when quality < 3', () => {
    const failed = calculateSm2({
      easeFactor: 2.5,
      intervalDays: 12,
      repetitions: 3,
      quality: 1,
    });
    expect(failed.repetitions).toBe(0);
    expect(failed.intervalDays).toBe(0);
    expect(failed.intervalLabel).toBe('10m');
    expect(failed.easeFactor).toBeGreaterThanOrEqual(1.3);
    expect(failed.retentionStrength).toBeLessThan(40);
  });
});

describe('Typed Answer Evaluation & Diacritic/Typo Tolerance', () => {
  it('accepts exact Spanish and Polish matches without hints', () => {
    const es = evaluateTypedAnswer('Buenos días', 'Buenos días');
    expect(es.isCorrect).toBe(true);
    expect(es.isExact).toBe(true);
    expect(es.hasTypoOrDiacriticHint).toBe(false);

    const pl = evaluateTypedAnswer('Poproszę', 'Poproszę');
    expect(pl.isCorrect).toBe(true);
    expect(pl.isExact).toBe(true);
  });

  it('accepts missing diacritics including Polish ł with a hint flag', () => {
    const res = evaluateTypedAnswer('Milo mi', 'Miło mi');
    expect(res.isCorrect).toBe(true);
    expect(res.isExact).toBe(false);
    expect(res.hasTypoOrDiacriticHint).toBe(true);

    const esAccents = evaluateTypedAnswer('reunion', 'reunión');
    expect(esAccents.isCorrect).toBe(true);
    expect(esAccents.hasTypoOrDiacriticHint).toBe(true);
  });

  it('tolerates a minor single-character typo on longer words', () => {
    expect(levenshteinDistance('poprosze', 'poproze')).toBe(1);
    const res = evaluateTypedAnswer('Poproze', 'Poproszę');
    expect(res.isCorrect).toBe(true);
    expect(res.hasTypoOrDiacriticHint).toBe(true);
  });

  it('rejects completely wrong or empty answers', () => {
    expect(evaluateTypedAnswer('', 'Buenos días').isCorrect).toBe(false);
    expect(evaluateTypedAnswer('Buenas noches', 'Buenos días').isCorrect).toBe(false);
    expect(normalizeAnswer('¡Buen provecho!', true)).toBe('buen provecho');
  });
});

describe('Informational Account Leveling System', () => {
  it('computes progressive XP thresholds and informational level metadata', () => {
    expect(xpThresholdForLevel(1)).toBe(0);
    expect(xpThresholdForLevel(2)).toBe(50);
    expect(xpThresholdForLevel(3)).toBe(125);

    const lvl1 = calculateAccountLevel(0);
    expect(lvl1.level).toBe(1);
    expect(lvl1.title).toBe('Novice Explorer');
    expect(lvl1.xpToNextLevel).toBe(50);

    const lvl2 = calculateAccountLevel(75);
    expect(lvl2.level).toBe(2);
    expect(lvl2.xpIntoLevel).toBe(25);
    expect(lvl2.xpToNextLevel).toBe(50);
    expect(lvl2.progressPercent).toBe(33);

    const lvl4 = calculateAccountLevel(225);
    expect(lvl4.level).toBe(4);
    expect(lvl4.title).toBe('Dialogue Starter');
  });
});
