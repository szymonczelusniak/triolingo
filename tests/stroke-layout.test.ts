import { describe, expect, it } from 'vitest';
import { HANGUL_JAMO_CHART } from '@triolingo/shared';
import {
  DEFAULT_BADGE_RADIUS,
  DEFAULT_MIN_BADGE_DIST,
  computeStrokeLayout,
} from '../apps/web/src/lib/stroke-layout';

describe('Hangul stroke badge layout (no stacking)', () => {
  const SIZE = 300;

  it('produces non-overlapping, in-bounds badges for all 40 Hangul jamo', () => {
    for (const jamo of HANGUL_JAMO_CHART) {
      const layout = computeStrokeLayout(jamo.strokes, SIZE);
      expect(layout.length).toBe(jamo.strokes.length);

      for (const item of layout) {
        expect(item.badge.x).toBeGreaterThanOrEqual(DEFAULT_BADGE_RADIUS);
        expect(item.badge.x).toBeLessThanOrEqual(SIZE - DEFAULT_BADGE_RADIUS);
        expect(item.badge.y).toBeGreaterThanOrEqual(DEFAULT_BADGE_RADIUS);
        expect(item.badge.y).toBeLessThanOrEqual(SIZE - DEFAULT_BADGE_RADIUS);
      }

      for (let i = 0; i < layout.length; i++) {
        for (let j = i + 1; j < layout.length; j++) {
          const dx = layout[j].badge.x - layout[i].badge.x;
          const dy = layout[j].badge.y - layout[i].badge.y;
          const d = Math.hypot(dx, dy);
          expect(
            d,
            `${jamo.glyph} strokes ${layout[i].order} & ${layout[j].order} badges too close (${d.toFixed(1)}px)`
          ).toBeGreaterThanOrEqual(DEFAULT_MIN_BADGE_DIST - 0.5);
        }
      }
    }
  });

  it('separates shared-start strokes on ㄷ, ㄹ, ㅁ, and ㄸ along their own directions', () => {
    for (const glyph of ['ㄷ', 'ㄹ', 'ㅁ', 'ㄸ']) {
      const jamo = HANGUL_JAMO_CHART.find((j) => j.glyph === glyph)!;
      const layout = computeStrokeLayout(jamo.strokes, SIZE);
      // Every pair of strokes sharing the exact same start must have well-separated badges.
      for (let i = 0; i < layout.length; i++) {
        for (let j = i + 1; j < layout.length; j++) {
          const sd = Math.hypot(
            layout[j].start.x - layout[i].start.x,
            layout[j].start.y - layout[i].start.y
          );
          if (sd < 5) {
            const bd = Math.hypot(
              layout[j].badge.x - layout[i].badge.x,
              layout[j].badge.y - layout[i].badge.y
            );
            expect(bd, `${glyph} shared-start ${i + 1}&${j + 1}`).toBeGreaterThanOrEqual(30);
          }
        }
      }
    }
  });

  it('assigns crisp directional labels for basic, corner, and loop strokes', () => {
    const labelOf = (glyph: string) =>
      computeStrokeLayout(HANGUL_JAMO_CHART.find((j) => j.glyph === glyph)!.strokes, SIZE).map(
        (s) => s.directionLabel
      );

    expect(labelOf('ㄷ')).toEqual(['→', '↓→']);
    expect(labelOf('ㄱ')).toEqual(['→↓']);
    expect(labelOf('ㄴ')).toEqual(['↓→']);
    expect(labelOf('ㅇ')).toEqual(['↺']);
  });
});
