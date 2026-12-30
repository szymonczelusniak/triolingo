import type { StrokePath, StrokePoint } from './koreanLab.js';

export const STRICT_STROKE_PASS_THRESHOLD = 95;

export interface StrokeGradeDetail {
  strokeOrder: number;
  score: number; // 0..100
  passed: boolean;
  reason: string;
}

export interface HangulTraceGradeResult {
  score: number; // 0..100
  passed: boolean;
  threshold: number;
  strokeCountExpected: number;
  strokeCountDrawn: number;
  strokeFeedback: StrokeGradeDetail[];
  summary: string;
}

const SAMPLE_COUNT = 24;

function dist(a: StrokePoint, b: StrokePoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function polylineLength(pts: StrokePoint[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += dist(pts[i - 1], pts[i]);
  }
  return len;
}

export function resampleStroke(pts: StrokePoint[], n = SAMPLE_COUNT): StrokePoint[] {
  if (pts.length === 0) return [];
  if (pts.length === 1) return Array.from({ length: n }, () => ({ ...pts[0] }));

  const total = polylineLength(pts);
  if (total < 1e-3) return Array.from({ length: n }, () => ({ ...pts[0] }));

  const out: StrokePoint[] = [{ ...pts[0] }];
  const step = total / (n - 1);
  let accum = 0;
  let segStart = { ...pts[0] };
  let i = 1;

  while (out.length < n && i < pts.length) {
    const segEnd = pts[i];
    const segLen = dist(segStart, segEnd);
    if (accum + segLen >= step && segLen > 1e-6) {
      const t = (step - accum) / segLen;
      const nx = segStart.x + (segEnd.x - segStart.x) * t;
      const ny = segStart.y + (segEnd.y - segStart.y) * t;
      const p = { x: nx, y: ny };
      out.push(p);
      segStart = p;
      accum = 0;
    } else {
      accum += segLen;
      segStart = segEnd;
      i += 1;
    }
  }

  while (out.length < n) {
    out.push({ ...pts[pts.length - 1] });
  }
  return out;
}

function avgTangentCosine(a: StrokePoint[], b: StrokePoint[]): number {
  let sum = 0;
  let count = 0;
  for (let i = 1; i < Math.min(a.length, b.length); i++) {
    const ax = a[i].x - a[i - 1].x;
    const ay = a[i].y - a[i - 1].y;
    const bx = b[i].x - b[i - 1].x;
    const by = b[i].y - b[i - 1].y;
    const magA = Math.hypot(ax, ay);
    const magB = Math.hypot(bx, by);
    if (magA < 0.05 || magB < 0.05) continue;
    sum += (ax * bx + ay * by) / (magA * magB);
    count += 1;
  }
  return count > 0 ? sum / count : 0;
}

function isClosedLoop(pts: StrokePoint[]): boolean {
  if (pts.length < 4) return false;
  return dist(pts[0], pts[pts.length - 1]) <= 18;
}

function gradeSingleStroke(
  drawnRaw: StrokePoint[],
  refRaw: StrokePoint[],
  strokeOrder: number
): StrokeGradeDetail {
  const ref = resampleStroke(refRaw, SAMPLE_COUNT);
  const drawn = resampleStroke(drawnRaw, SAMPLE_COUNT);

  const drawnLen = polylineLength(drawn);
  const refLen = polylineLength(ref);
  if (drawnLen < Math.max(8, refLen * 0.35)) {
    return { strokeOrder, score: 10, passed: false, reason: `Stroke ${strokeOrder}: too short` };
  }

  const startErr = dist(drawn[0], ref[0]);
  const endErr = dist(drawn[drawn.length - 1], ref[ref.length - 1]);
  const dirCos = avgTangentCosine(drawn, ref);

  // Check closed-loop vs open-angle shape mismatch (e.g. '^' drawn on 'ㅇ')
  const refClosed = isClosedLoop(ref);
  const drawnClosed = isClosedLoop(drawn);
  const closurePenalty = refClosed !== drawnClosed ? 42 : 0;

  // Point-by-point mean and worst deviation along the entire curve
  let sumErr = 0;
  let maxErr = 0;
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const d = dist(drawn[i], ref[i]);
    sumErr += d;
    if (d > maxErr) maxErr = d;
  }
  const meanErr = sumErr / SAMPLE_COUNT;

  // Detect reversed direction clearly
  if (dirCos < 0.15) {
    return {
      strokeOrder,
      score: Math.min(25, Math.max(0, Math.round((dirCos + 1) * 15))),
      passed: false,
      reason: `Stroke ${strokeOrder}: wrong direction`,
    };
  }

  // Score calculation calibrated so clean traces pass >= 95% and sloppy/wrong shapes fail sharply
  const meanPenalty = Math.max(0, meanErr - 3.5) * 3.1;
  const maxPenalty = Math.max(0, maxErr - 8) * 1.4;
  const startPenalty = Math.max(0, startErr - 7) * 1.6;
  const endPenalty = Math.max(0, endErr - 7) * 1.6;
  const dirPenalty = Math.max(0, (0.94 - dirCos) * 45);

  const score = Math.max(
    0,
    Math.min(100, Math.round(100 - meanPenalty - maxPenalty - startPenalty - endPenalty - dirPenalty - closurePenalty))
  );

  if (closurePenalty > 0) {
    return {
      strokeOrder,
      score,
      passed: false,
      reason: refClosed
        ? `Stroke ${strokeOrder}: shape is open instead of closed loop`
        : `Stroke ${strokeOrder}: shape is closed instead of open`,
    };
  }
  if (startErr > 16) {
    return { strokeOrder, score, passed: false, reason: `Stroke ${strokeOrder}: start point too far from guide` };
  }
  if (endErr > 16) {
    return { strokeOrder, score, passed: false, reason: `Stroke ${strokeOrder}: end point too far from guide` };
  }
  if (meanErr > 11 || maxErr > 22) {
    return { strokeOrder, score, passed: false, reason: `Stroke ${strokeOrder}: drifts too far from guide` };
  }

  return {
    strokeOrder,
    score,
    passed: score >= STRICT_STROKE_PASS_THRESHOLD,
    reason: score >= STRICT_STROKE_PASS_THRESHOLD
      ? `Stroke ${strokeOrder}: exact`
      : `Stroke ${strokeOrder}: trace closer to the path (${score}%)`,
  };
}

/**
 * Strictly grades a user's drawn stroke sequence against reference Hangul strokes.
 * Pass threshold is strictly 95%. Coordinates are expected in normalized 0..100 space.
 */
export function gradeHangulTrace(
  userStrokes: StrokePoint[][],
  referenceStrokes: StrokePath[]
): HangulTraceGradeResult {
  const validUser = userStrokes.filter((s) => s.length >= 2);
  const expectedCount = referenceStrokes.length;
  const drawnCount = validUser.length;

  if (drawnCount === 0 || expectedCount === 0) {
    return {
      score: 0,
      passed: false,
      threshold: STRICT_STROKE_PASS_THRESHOLD,
      strokeCountExpected: expectedCount,
      strokeCountDrawn: drawnCount,
      strokeFeedback: [],
      summary: 'Trace each numbered stroke before checking.',
    };
  }

  if (drawnCount !== expectedCount) {
    const countPenaltyRatio = Math.min(drawnCount, expectedCount) / Math.max(drawnCount, expectedCount);
    const baseCap = Math.round(countPenaltyRatio * 55);
    return {
      score: baseCap,
      passed: false,
      threshold: STRICT_STROKE_PASS_THRESHOLD,
      strokeCountExpected: expectedCount,
      strokeCountDrawn: drawnCount,
      strokeFeedback: [
        {
          strokeOrder: Math.min(drawnCount, expectedCount) + 1,
          score: baseCap,
          passed: false,
          reason: `Expected ${expectedCount} ${expectedCount === 1 ? 'stroke' : 'strokes'}, drew ${drawnCount}`,
        },
      ],
      summary: `Stroke count mismatch: expected ${expectedCount}, drew ${drawnCount}.`,
    };
  }

  const strokeFeedback = referenceStrokes.map((ref, idx) =>
    gradeSingleStroke(validUser[idx], ref.points, ref.order)
  );

  const avgScore = Math.round(
    strokeFeedback.reduce((acc, s) => acc + s.score, 0) / strokeFeedback.length
  );
  const minScore = Math.min(...strokeFeedback.map((s) => s.score));
  const finalScore = Math.min(avgScore, minScore + 5);
  const allPassed = strokeFeedback.every((s) => s.passed);
  const passed = allPassed && finalScore >= STRICT_STROKE_PASS_THRESHOLD;

  const firstFailure = strokeFeedback.find((s) => !s.passed);
  return {
    score: finalScore,
    passed,
    threshold: STRICT_STROKE_PASS_THRESHOLD,
    strokeCountExpected: expectedCount,
    strokeCountDrawn: drawnCount,
    strokeFeedback,
    summary: passed
      ? `Mastered at ${finalScore}% (threshold ${STRICT_STROKE_PASS_THRESHOLD}%).`
      : firstFailure?.reason ?? `Score ${finalScore}% is below ${STRICT_STROKE_PASS_THRESHOLD}%.`,
  };
}
