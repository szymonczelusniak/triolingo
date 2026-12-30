import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Eraser, Play, RotateCcw } from 'lucide-react';
import type { HangulJamoEntry } from '@triolingo/shared';

interface HangulStrokeCanvasProps {
  jamo: HangulJamoEntry;
  bestAccuracy?: number;
  mastered?: boolean;
  onScored: (accuracy: number) => void;
}

const SIZE = 260;

export const HangulStrokeCanvas: React.FC<HangulStrokeCanvasProps> = ({
  jamo,
  bestAccuracy = 0,
  mastered = false,
  onScored,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const userPointsRef = useRef<Array<{ x: number; y: number }>>([]);
  const [animStep, setAnimStep] = useState<number>(jamo.strokes.length);
  const [animating, setAnimating] = useState(false);
  const [hasInk, setHasInk] = useState(false);
  const [lastScore, setLastScore] = useState<number | null>(null);

  const renderGuide = useCallback(
    (activeStep: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const isDark = document.documentElement.classList.contains('dark');
      const bg = isDark ? '#1A1A18' : '#FFFFFF';
      const gridColor = isDark ? '#2A2A27' : '#E5E3DC';
      const ghostGlyphColor = isDark ? 'rgba(242,241,236,0.10)' : 'rgba(20,20,19,0.08)';
      const guideStrokeColor = isDark ? '#98A8FF' : '#3B4CCA';
      const startDotColor = isDark ? '#F28B76' : '#E05A47';
      const inkColor = isDark ? '#F2F1EC' : '#141413';

      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, SIZE, SIZE);

      // Subtle quadrant crosshairs for Hangul proportioning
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

      // Ghost reference glyph
      ctx.save();
      ctx.fillStyle = ghostGlyphColor;
      ctx.font = '700 185px "Pretendard Variable", "Noto Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(jamo.glyph, SIZE / 2, SIZE / 2 + 8);
      ctx.restore();

      // Animated stroke-order guide paths with directional arrowheads
      const visibleStrokes = jamo.strokes.slice(0, activeStep);
      for (const stroke of visibleStrokes) {
        if (stroke.points.length < 2) continue;
        ctx.save();
        ctx.strokeStyle = guideStrokeColor;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        stroke.points.forEach((p, idx) => {
          const x = (p.x / 100) * SIZE;
          const y = (p.y / 100) * SIZE;
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();

        // Directional arrowhead on final segment
        const prev = stroke.points[stroke.points.length - 2];
        const end = stroke.points[stroke.points.length - 1];
        const angle = Math.atan2(end.y - prev.y, end.x - prev.x);
        const ex = (end.x / 100) * SIZE;
        const ey = (end.y / 100) * SIZE;
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - 9 * Math.cos(angle - Math.PI / 6), ey - 9 * Math.sin(angle - Math.PI / 6));
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - 9 * Math.cos(angle + Math.PI / 6), ey - 9 * Math.sin(angle + Math.PI / 6));
        ctx.stroke();

        // Numbered start point marker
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

      // Redraw user ink if present
      if (userPointsRef.current.length > 1) {
        ctx.save();
        ctx.strokeStyle = inkColor;
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        let started = false;
        for (const p of userPointsRef.current) {
          if (p.x < 0) {
            started = false;
            continue;
          }
          if (!started) {
            ctx.moveTo(p.x, p.y);
            started = true;
          } else {
            ctx.lineTo(p.x, p.y);
          }
        }
        ctx.stroke();
        ctx.restore();
      }
    },
    [jamo]
  );

  useEffect(() => {
    userPointsRef.current = [];
    setHasInk(false);
    setLastScore(null);
    setAnimStep(jamo.strokes.length);
    setAnimating(false);
  }, [jamo]);

  useEffect(() => {
    renderGuide(animStep);
  }, [animStep, renderGuide]);

  const replayAnimation = () => {
    if (animating) return;
    setAnimating(true);
    setAnimStep(0);
    let step = 0;
    const timer = window.setInterval(() => {
      step += 1;
      setAnimStep(step);
      if (step >= jamo.strokes.length) {
        window.clearInterval(timer);
        setAnimating(false);
      }
    }, 520);
  };

  const clearCanvas = () => {
    userPointsRef.current = [];
    setHasInk(false);
    setLastScore(null);
    renderGuide(jamo.strokes.length);
  };

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = SIZE / rect.width;
    const scaleY = SIZE / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const p = getCoords(e);
    userPointsRef.current.push({ x: -1, y: -1 }, p);
    setHasInk(true);
    renderGuide(jamo.strokes.length);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const p = getCoords(e);
    userPointsRef.current.push(p);
    renderGuide(jamo.strokes.length);
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const checkTrace = () => {
    const inkPts = userPointsRef.current.filter((p) => p.x >= 0);
    if (inkPts.length < 5) {
      setLastScore(0);
      return;
    }

    // Measure how many guide sample points are covered within a generous tolerance
    const samples: Array<{ x: number; y: number }> = [];
    for (const stroke of jamo.strokes) {
      for (let i = 0; i < stroke.points.length - 1; i++) {
        const a = stroke.points[i];
        const b = stroke.points[i + 1];
        for (let t = 0; t <= 4; t++) {
          const frac = t / 4;
          samples.push({
            x: ((a.x + (b.x - a.x) * frac) / 100) * SIZE,
            y: ((a.y + (b.y - a.y) * frac) / 100) * SIZE,
          });
        }
      }
    }

    let covered = 0;
    for (const s of samples) {
      const hit = inkPts.some((p) => Math.hypot(p.x - s.x, p.y - s.y) <= 28);
      if (hit) covered += 1;
    }

    const coverage = samples.length > 0 ? covered / samples.length : 0;
    const score = Math.min(100, Math.max(15, Math.round(coverage * 105)));
    setLastScore(score);
    onScored(score);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
        <span className="font-mono-num">
          {jamo.strokes.length} {jamo.strokes.length === 1 ? 'stroke' : 'strokes'}
        </span>
        <span className="inline-flex items-center gap-1 font-mono-num">
          {mastered && (
            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent-jade)]" aria-hidden="true" />
          )}
          Best: {bestAccuracy}%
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

      {lastScore !== null && (
        <div
          className={`px-3 py-2 rounded-lg border text-xs font-medium text-center ${
            lastScore >= 70
              ? 'bg-[var(--accent-jade-soft)] border-[var(--accent-jade)] text-[var(--accent-jade)]'
              : 'bg-[var(--accent-ochre-soft)] border-[var(--accent-ochre)] text-[var(--accent-ochre)]'
          }`}
        >
          Trace accuracy: <span className="font-mono-num font-bold">{lastScore}%</span>{' '}
          {lastScore >= 70 ? '(Mastered)' : '(Trace closer to the numbered guides)'}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={replayAnimation}
          disabled={animating}
          className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-50"
        >
          <Play className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Animate</span>
        </button>
        <button
          type="button"
          onClick={clearCanvas}
          className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
        >
          <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Clear</span>
        </button>
        <button
          type="button"
          onClick={checkTrace}
          disabled={!hasInk}
          className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent-indigo-fill)] text-white text-xs font-semibold hover:opacity-95 disabled:opacity-40"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Check Trace</span>
        </button>
      </div>
    </div>
  );
};
