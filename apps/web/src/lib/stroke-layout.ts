import type { StrokePath, StrokePoint } from '@triolingo/shared';

export interface Point2D {
  x: number;
  y: number;
}

export interface StrokeChevron {
  x: number;
  y: number;
  angle: number;
}

export interface StrokeLayoutItem {
  order: number;
  index: number;
  start: Point2D;
  badge: Point2D;
  badgeDisplaced: boolean;
  chevrons: StrokeChevron[];
  directionLabel: string;
}

export const DEFAULT_BADGE_RADIUS = 10;
export const DEFAULT_MIN_BADGE_DIST = DEFAULT_BADGE_RADIUS * 2 + 4;

function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function pointToSegmentDist(p: Point2D, a: Point2D, b: Point2D): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.0001) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function minDistanceToPolyline(p: Point2D, pts: Point2D[]): number {
  if (pts.length === 0) return Infinity;
  if (pts.length === 1) return dist(p, pts[0]);
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const d = pointToSegmentDist(p, pts[i - 1], pts[i]);
    if (d < best) best = d;
  }
  return best;
}

function isClosedLoop(pts: Point2D[]): boolean {
  if (pts.length < 4) return false;
  return dist(pts[0], pts[pts.length - 1]) < 12;
}

function arrowFromDelta(dx: number, dy: number): string {
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (deg >= -22.5 && deg < 22.5) return '→';
  if (deg >= 22.5 && deg < 67.5) return '↘';
  if (deg >= 67.5 && deg < 112.5) return '↓';
  if (deg >= 112.5 && deg < 157.5) return '↙';
  if (deg >= -67.5 && deg < -22.5) return '↗';
  if (deg >= -112.5 && deg < -67.5) return '↑';
  if (deg >= -157.5 && deg < -112.5) return '↖';
  return '←';
}

export function describeStrokeDirection(points: StrokePoint[]): string {
  if (points.length < 2) return '•';
  const start = points[0];
  const end = points[points.length - 1];
  if (points.length >= 4 && Math.hypot(end.x - start.x, end.y - start.y) < 5) {
    return '↺';
  }
  const arrows: string[] = [];
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    if (Math.hypot(dx, dy) < 8) continue;
    const a = arrowFromDelta(dx, dy);
    if (arrows[arrows.length - 1] !== a) arrows.push(a);
  }
  return arrows.slice(0, 3).join('') || '→';
}

/**
 * Computes non-overlapping, direction-aware badge positions and clean mid-segment
 * directional chevrons for every stroke of a Hangul jamo.
 *
 * When multiple strokes start from the exact same corner (e.g. ㄷ, ㄹ, ㅁ, ㄸ, ㅌ),
 * each badge slides forward along its own first segment so numbers never stack.
 * A pairwise collision-resolution pass guarantees separation on tight glyphs (e.g. ㅃ).
 */
export function computeStrokeLayout(
  strokes: StrokePath[],
  size: number,
  options?: { badgeRadius?: number; minBadgeDist?: number }
): StrokeLayoutItem[] {
  const badgeRadius = options?.badgeRadius ?? DEFAULT_BADGE_RADIUS;
  const minBadgeDist = options?.minBadgeDist ?? badgeRadius * 2 + 4;
  const pad = badgeRadius + 5;

  const polylines: Point2D[][] = strokes.map((s) =>
    s.points.map((p) => ({ x: (p.x / 100) * size, y: (p.y / 100) * size }))
  );

  // Detect shared-start clusters so single-stroke corners stay crisp while
  // multi-stroke shared corners push badges unmistakably onto each stroke's path.
  const starts = polylines.map((pts) => pts[0] ?? { x: size / 2, y: size / 2 });
  const sharedCount = starts.map((s, idx) =>
    starts.reduce((acc, other, j) => (j !== idx && dist(s, other) < 20 ? acc + 1 : acc), 0)
  );

  const badges: Point2D[] = polylines.map((pts, idx) => {
    const start = starts[idx];
    if (pts.length < 2) return { ...start };

    const next = pts[1];
    const segLen = dist(start, next);
    if (segLen < 1) return { ...start };

    const ux = (next.x - start.x) / segLen;
    const uy = (next.y - start.y) / segLen;
    const isShared = sharedCount[idx] > 0;

    // Slide badge along the stroke's initial direction away from the exact anchor dot.
    // Shared starts push farther so both badges separate cleanly into their respective bars.
    const desired = isShared
      ? Math.max(badgeRadius * 2.5, Math.min(segLen * 0.44, size * 0.14))
      : Math.min(segLen * 0.28, badgeRadius * 1.9);
    const offset = Math.min(desired, segLen * 0.6);

    return {
      x: Math.max(pad, Math.min(size - pad, start.x + ux * offset)),
      y: Math.max(pad, Math.min(size - pad, start.y + uy * offset)),
    };
  });

  // Push apart any remaining close/overlapping badges deterministically.
  for (let iter = 0; iter < 50; iter++) {
    let moved = false;
    for (let i = 0; i < badges.length; i++) {
      for (let j = i + 1; j < badges.length; j++) {
        let dx = badges[j].x - badges[i].x;
        let dy = badges[j].y - badges[i].y;
        let d = Math.hypot(dx, dy);
        if (d >= minBadgeDist) continue;

        moved = true;
        if (d < 0.01) {
          // Break exact ties along stroke directions if possible, else diagonal.
          const angle = ((i + 1) * Math.PI) / 3;
          dx = Math.cos(angle);
          dy = Math.sin(angle);
          d = 1;
        }
        const push = (minBadgeDist - d) / 2 + 0.5;
        const nx = dx / d;
        const ny = dy / d;
        badges[i].x = Math.max(pad, Math.min(size - pad, badges[i].x - nx * push));
        badges[i].y = Math.max(pad, Math.min(size - pad, badges[i].y - ny * push));
        badges[j].x = Math.max(pad, Math.min(size - pad, badges[j].x + nx * push));
        badges[j].y = Math.max(pad, Math.min(size - pad, badges[j].y + ny * push));
      }
    }
    if (!moved) break;
  }

  return strokes.map((stroke, idx) => {
    const pts = polylines[idx];
    const start = starts[idx];
    const badge = badges[idx];
    const badgeDisplaced = minDistanceToPolyline(badge, pts) > 6;

    const closed = isClosedLoop(pts);
    const chevrons: StrokeChevron[] = [];

    if (closed) {
      // For loops (ㅇ, ㅎ circle), put chevrons cleanly along opposite sides instead of on badge 1.
      const candidates = [Math.floor(pts.length * 0.35), Math.floor(pts.length * 0.72)];
      for (const segIdx of candidates) {
        if (segIdx < 1 || segIdx >= pts.length) continue;
        const a = pts[segIdx - 1];
        const b = pts[segIdx];
        if (dist(a, b) < 16) continue;
        const cx = (a.x + b.x) / 2;
        const cy = (a.y + b.y) / 2;
        if (dist({ x: cx, y: cy }, badge) > badgeRadius + 10) {
          chevrons.push({ x: cx, y: cy, angle: Math.atan2(b.y - a.y, b.x - a.x) });
        }
      }
    } else {
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const segLen = dist(a, b);
        if (segLen < size * 0.1) continue;

        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        // Try a comfortable position past the middle so chevrons avoid both start badges and corners.
        let t = segLen > size * 0.25 ? 0.68 : 0.72;
        let cx = a.x + (b.x - a.x) * t;
        let cy = a.y + (b.y - a.y) * t;

        if (badges.some((bd) => dist({ x: cx, y: cy }, bd) < badgeRadius + 8)) {
          t = 0.84;
          cx = a.x + (b.x - a.x) * t;
          cy = a.y + (b.y - a.y) * t;
        }
        if (badges.some((bd) => dist({ x: cx, y: cy }, bd) < badgeRadius + 6)) {
          continue;
        }
        chevrons.push({ x: cx, y: cy, angle });
      }
    }

    return {
      order: stroke.order,
      index: idx,
      start,
      badge,
      badgeDisplaced,
      chevrons,
      directionLabel: describeStrokeDirection(stroke.points),
    };
  });
}
