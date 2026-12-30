import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Eraser, Play, RotateCcw, StepForward } from 'lucide-react';
import {
  STRICT_STROKE_PASS_THRESHOLD,
  gradeHangulTrace,
  type HangulJamoEntry,
  type HangulTraceGradeResult,
  type StrokePoint,
} from '@triolingo/shared';

interface HangulStrokeCanvasProps {
  jamo: HangulJamoEntry;
  bestAccuracy?: number;
  mastered?: boolean;
  brushStyle?: string; // 'brush-classic-ink' | 'brush-calligraphy' | 'brush-red-stamp'
  onScored: (accuracy: number) => void;
}

const SIZE = 260;

function drawPartialPolyline(
  ctx: CanvasRenderingContext2D,
  points: StrokePoint[],
  progress: number // 0..1
) {
  if (points.length < 2 || progress <= 0) return;
  const segLens: number[] = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const l = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    segLens.push(l);
    total += l;
  }
  if (total <= 0) return;

  let remaining = total * Math.min(1, progress);
  ctx.beginPath();
  ctx.moveTo((points[0].x / 100) * SIZE, (points[0].y / 100) * SIZE);
  let tipX = (points[0].x / 100) * SIZE;
  let tipY = (points[0].y / 100) * SIZE;

  for (let i = 0; i < segLens.length; i++) {
    const segLen = segLens[i];
    const a = points[i];
    const b = points[i + 1];
    if (remaining >= segLen) {
      tipX = (b.x / 100) * SIZE;
      tipY = (b.y / 100) * SIZE;
      ctx.lineTo(tipX, tipY);
      remaining -= segLen;
    } else {
      const t = segLen > 0 ? remaining / segLen : 0;
      tipX = ((a.x + (b.x - a.x) * t) / 100) * SIZE;
      tipY = ((a.y + (b.y - a.y) * t) / 100) * SIZE;
      ctx.lineTo(tipX, tipY);
      break;
    }
  }
  ctx.stroke();
  return { tipX, tipY };
}

export const HangulStrokeCanvas: React.FC<HangulStrokeCanvasProps> = ({
  jamo,
  bestAccuracy = 0,
  mastered = false,
  brushStyle = 'brush-classic-ink',
  onScored,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const strokesRef = useRef<StrokePoint[][]>([]);
  const activeStrokeRef = useRef<StrokePoint[]>([]);
  const rafRef = useRef<number | null>(null);

  const [drawnCount, setDrawnCount] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [stepLimit, setStepLimit] = useState<number>(jamo.strokes.length);
  const [grade, setGrade] = useState<HangulTraceGradeResult | null>(null);

  const getBrushConfig = useCallback(
    (isDark: boolean) => {
      if (brushStyle === 'brush-red-stamp') return { color: '#B63D2D', width: 9 };
      if (brushStyle === 'brush-calligraphy') return { color: isDark ? '#98A8FF' : '#3B4CCA', width: 10 };
      return { color: isDark ? '#F2F1EC' : '#141413', width: 8 };
    },
    [brushStyle]
  );

  const renderFrame = useCallback(
    (visibleCount: number, partialProgress = 1) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const isDark = document.documentElement.classList.contains('dark');
      const bg = isDark ? '#1A1A18' : '#FFFFFF';
      const gridColor = isDark ? '#2A2A27' : '#E5E3DC';
      const ghostGlyphColor = isDark ? 'rgba(242,241,236,0.09)' : 'rgba(20,20,19,0.08)';
      const guideStrokeColor = isDark ? '#98A8FF' : '#3B4CCA';
      const startDotColor = isDark ? '#F28B76' : '#E05A47';
      const brush = getBrushConfig(isDark);

      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, SIZE, SIZE);

      ctx.save();
      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(SIZE / 2, 12);
      ctx.lineTo(SIZE / 2, SIZE - 12);
      ctx.moveTo(12, SIZE / 2);
      ctx.lineTo(SIZE - 12, SIZE / 2);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = ghostGlyphColor;
      ctx.font = '700 185px "Pretendard Variable", "Noto Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(jamo.glyph, SIZE / 2, SIZE / 2 + 8);
      ctx.restore();

      // Progressive animated reference strokes with arrowheads & numbered dots
      for (let idx = 0; idx < Math.min(visibleCount, jamo.strokes.length); idx++) {
        const stroke = jamo.strokes[idx];
        const isCurrent = idx === visibleCount - 1;
        const prog = isCurrent ? partialProgress : 1;

        ctx.save();
        ctx.strokeStyle = guideStrokeColor;
        ctx.globalAlpha = isCurrent && partialProgress < 1 ? 0.9 : 0.45;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const tip = drawPartialPolyline(ctx, stroke.points, prog);

        if (tip && isCurrent && partialProgress < 1) {
          ctx.globalAlpha = 1;
          ctx.fillStyle = startDotColor;
          ctx.beginPath();
          ctx.arc(tip.tipX, tip.tipY, 6, 0, Math.PI * 2);
          ctx.fill();
        }

        if (prog >= 0.98 && stroke.points.length >= 2) {
          const prev = stroke.points[stroke.points.length - 2];
          const end = stroke.points[stroke.points.length - 1];
          const angle = Math.atan2(end.y - prev.y, end.x - prev.x);
          const ex = (end.x / 100) * SIZE;
          const ey = (end.y / 100) * SIZE;
          ctx.globalAlpha = 0.7;
          ctx.beginPath();
          ctx.moveTo(ex, ey);
          ctx.lineTo(ex - 9 * Math.cos(angle - Math.PI / 6), ey - 9 * Math.sin(angle - Math.PI / 6));
          ctx.moveTo(ex, ey);
          ctx.lineTo(ex - 9 * Math.cos(angle + Math.PI / 6), ey - 9 * Math.sin(angle + Math.PI / 6));
          ctx.stroke();
        }

        const sx = (stroke.points[0].x / 100) * SIZE;
        const sy = (stroke.points[0].y / 100) * SIZE;
        ctx.globalAlpha = 1;
        ctx.fillStyle = startDotColor;
        ctx.beginPath();
        ctx.arc(sx, sy, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(stroke.order), sx, sy + 0.5);
        ctx.restore();
      }

      // Draw user strokes
      const allUser = [...strokesRef.current, activeStrokeRef.current].filter((s) => s.length >= 2);
      for (const stroke of allUser) {
        ctx.save();
        ctx.strokeStyle = brush.color;
        ctx.lineWidth = brush.width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        stroke.forEach((p, idx) => {
          const x = (p.x / 100) * SIZE;
          const y = (p.y / 100) * SIZE;
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
        ctx.restore();
      }
    },
    [jamo, getBrushConfig]
  );

  const stopAnim = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setAnimating(false);
  }, []);

  useEffect(() => {
    stopAnim();
    strokesRef.current = [];
    activeStrokeRef.current = [];
    setDrawnCount(0);
    setGrade(null);
    setStepLimit(jamo.strokes.length);
    renderFrame(jamo.strokes.length, 1);
    return stopAnim;
  }, [jamo, stopAnim, renderFrame]);

  useEffect(() => {
    if (!animating) renderFrame(stepLimit, 1);
  }, [stepLimit, animating, renderFrame]);

  const playAnimatedGuide = (fromStroke = 0, singleStep = false) => {
    stopAnim();
    setAnimating(true);
    let idx = fromStroke;
    const endIdx = singleStep ? Math.min(jamo.strokes.length - 1, fromStroke) : jamo.strokes.length - 1;
    let startedAt = performance.now();
    const durationMs = 680;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startedAt) / durationMs);
      setStepLimit(idx + 1);
      renderFrame(idx + 1, t);

      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else if (idx < endIdx) {
        idx += 1;
        startedAt = now + 180;
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        setAnimating(false);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  const handleStep = () => {
    const nextIdx = stepLimit >= jamo.strokes.length ? 0 : stepLimit;
    playAnimatedGuide(nextIdx, true);
  };

  const clearCanvas = () => {
    stopAnim();
    strokesRef.current = [];
    activeStrokeRef.current = [];
    setDrawnCount(0);
    setGrade(null);
    setStepLimit(jamo.strokes.length);
    renderFrame(jamo.strokes.length, 1);
  };

  const getNormCoords = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    stopAnim();
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    activeStrokeRef.current = [getNormCoords(e)];
    renderFrame(jamo.strokes.length, 1);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    activeStrokeRef.current.push(getNormCoords(e));
    renderFrame(jamo.strokes.length, 1);
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (activeStrokeRef.current.length >= 2) {
      strokesRef.current = [...strokesRef.current, activeStrokeRef.current];
      setDrawnCount(strokesRef.current.length);
    }
    activeStrokeRef.current = [];
    renderFrame(jamo.strokes.length, 1);
  };

  const checkTrace = () => {
    const result = gradeHangulTrace(strokesRef.current, jamo.strokes);
    setGrade(result);
    onScored(result.score);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
        <span className="font-mono-num">
          Strokes: {drawnCount}/{jamo.strokes.length}
        </span>
        <span className="inline-flex items-center gap-1 font-mono-num">
          {mastered && (
            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent-jade)]" aria-hidden="true" />
          )}
          Pass: {STRICT_STROKE_PASS_THRESHOLD}% | Best: {bestAccuracy}%
        </span>
      </div>

      <canvas
        ref={canvasRef}
        width={SIZE}
        height={SIZE}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        aria-label={`Trace Hangul character ${jamo.glyph}`}
        className="w-full max-w-[260px] aspect-square mx-auto block rounded-lg border border-[var(--border-strong)] touch-none cursor-crosshair"
      />

      {grade && (
        <div
          className={`px-3 py-2.5 rounded-lg border text-xs space-y-1.5 ${
            grade.passed
              ? 'bg-[var(--accent-jade-soft)] border-[var(--accent-jade)] text-[var(--accent-jade)]'
              : 'bg-[var(--accent-coral-soft)] border-[var(--accent-coral)] text-[var(--accent-coral)]'
          }`}
        >
          <p className="font-semibold">
            Score: <span className="font-mono-num">{grade.score}%</span> ({grade.passed ? 'Passed' : `Need ${grade.threshold}%`})
          </p>
          <p className="text-[11px] opacity-90">{grade.summary}</p>
          {grade.strokeFeedback.some((s) => !s.passed) && (
            <ul className="list-disc list-inside text-[11px] space-y-0.5 pt-0.5">
              {grade.strokeFeedback
                .filter((s) => !s.passed)
                .map((s, i) => (
                  <li key={`${s.strokeOrder}-${i}`}>{s.reason}</li>
                ))}
            </ul>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => playAnimatedGuide(0, false)}
          disabled={animating}
          className="min-h-[42px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-50"
        >
          <Play className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Play</span>
        </button>
        <button
          type="button"
          onClick={handleStep}
          disabled={animating}
          className="min-h-[42px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-50"
        >
          <StepForward className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Step</span>
        </button>
        <button
          type="button"
          onClick={clearCanvas}
          className="min-h-[42px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
        >
          <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Clear</span>
        </button>
        <button
          type="button"
          onClick={checkTrace}
          disabled={drawnCount === 0}
          className="min-h-[42px] inline-flex items-center gap-1.5 px-4 rounded-lg bg-[var(--accent-indigo-fill)] text-white text-xs font-semibold hover:opacity-95 disabled:opacity-40"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Check ({STRICT_STROKE_PASS_THRESHOLD}%+)</span>
        </button>
      </div>
    </div>
  );
};
