import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eraser,
  Eye,
  EyeOff,
  Play,
  RotateCcw,
  StepForward,
  Undo2,
} from 'lucide-react';
import {
  STRICT_STROKE_PASS_THRESHOLD,
  gradeHangulTrace,
  type HangulJamoEntry,
  type HangulTraceGradeResult,
  type StrokePoint,
} from '@triolingo/shared';
import { DEFAULT_BADGE_RADIUS, computeStrokeLayout } from '../lib/stroke-layout';

interface HangulStrokeCanvasProps {
  jamo: HangulJamoEntry;
  bestAccuracy?: number;
  mastered?: boolean;
  brushStyle?: string; // 'brush-classic-ink' | 'brush-calligraphy' | 'brush-red-stamp'
  onScored: (accuracy: number) => void;
}

const SIZE = 300;
const BADGE_RADIUS = DEFAULT_BADGE_RADIUS;

function drawPartialPolyline(
  ctx: CanvasRenderingContext2D,
  points: StrokePoint[],
  progress: number // 0..1
) {
  if (points.length < 2 || progress <= 0) return undefined;
  const segLens: number[] = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const l = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    segLens.push(l);
    total += l;
  }
  if (total <= 0) return undefined;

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

function drawChevron(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  size: number
) {
  ctx.beginPath();
  ctx.moveTo(x - size * Math.cos(angle - Math.PI / 5), y - size * Math.sin(angle - Math.PI / 5));
  ctx.lineTo(x + size * 0.45 * Math.cos(angle), y + size * 0.45 * Math.sin(angle));
  ctx.lineTo(x - size * Math.cos(angle + Math.PI / 5), y - size * Math.sin(angle + Math.PI / 5));
  ctx.stroke();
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
  const [animStrokeIdx, setAnimStrokeIdx] = useState<number | null>(null);
  const [stepLimit, setStepLimit] = useState<number>(jamo.strokes.length);
  const [focusedStroke, setFocusedStroke] = useState<number | null>(null);
  const [showGuides, setShowGuides] = useState(true);
  const [grade, setGrade] = useState<HangulTraceGradeResult | null>(null);
  const [themeTick, setThemeTick] = useState(0);

  const strokeLayout = useMemo(
    () => computeStrokeLayout(jamo.strokes, SIZE, { badgeRadius: BADGE_RADIUS }),
    [jamo.strokes]
  );

  // Re-render canvas when toggling light/dark theme class on <html>.
  useEffect(() => {
    const observer = new MutationObserver(() => setThemeTick((t) => t + 1));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  const getBrushConfig = useCallback(
    (isDark: boolean) => {
      if (brushStyle === 'brush-red-stamp') return { color: '#B63D2D', width: 9 };
      if (brushStyle === 'brush-calligraphy') {
        return { color: isDark ? '#98A8FF' : '#3B4CCA', width: 10 };
      }
      return { color: isDark ? '#F2F1EC' : '#141413', width: 8 };
    },
    [brushStyle]
  );

  const renderFrame = useCallback(
    (
      visibleCount: number,
      partialProgress = 1,
      highlightIdx: number | null = null,
      onlyAnimatingIdx: number | null = null
    ) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetPx = Math.round(SIZE * dpr);
      if (canvas.width !== targetPx || canvas.height !== targetPx) {
        canvas.width = targetPx;
        canvas.height = targetPx;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const isDark = document.documentElement.classList.contains('dark');
      const bg = isDark ? '#1A1A18' : '#FFFFFF';
      const gridColor = isDark ? '#2A2A27' : '#E5E3DC';
      const ghostGlyphColor = isDark ? 'rgba(242,241,236,0.08)' : 'rgba(20,20,19,0.07)';
      const guideActiveColor = isDark ? '#8FA2FF' : '#3B4CCA';
      const guideMutedColor = isDark ? '#6B7299' : '#7C85B8';
      const badgeActiveBg = isDark ? '#D45746' : '#B63D2D';
      const badgeMutedBg = isDark ? '#32322F' : '#57534E';
      const badgeDoneBg = isDark ? '#1F8A70' : '#176B56';
      const brush = getBrushConfig(isDark);

      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, SIZE, SIZE);

      // Subtle guide crosshairs
      ctx.save();
      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(SIZE / 2, 14);
      ctx.lineTo(SIZE / 2, SIZE - 14);
      ctx.moveTo(14, SIZE / 2);
      ctx.lineTo(SIZE - 14, SIZE / 2);
      ctx.stroke();
      ctx.restore();

      // Ghost glyph watermark
      ctx.save();
      ctx.fillStyle = ghostGlyphColor;
      ctx.font = '700 212px "Pretendard Variable", "Noto Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(jamo.glyph, SIZE / 2, SIZE / 2 + 10);
      ctx.restore();

      const maxVisible = Math.min(visibleCount, jamo.strokes.length);
      const effectiveHighlight =
        onlyAnimatingIdx !== null
          ? onlyAnimatingIdx
          : highlightIdx !== null
            ? highlightIdx
            : strokesRef.current.length < jamo.strokes.length
              ? strokesRef.current.length
              : null;

      if (showGuides) {
        // Layer 1: Guide paths & mid-segment directional chevrons (muted first, active on top)
        const orderIndices: number[] = [];
        for (let i = 0; i < maxVisible; i++) {
          if (i !== effectiveHighlight) orderIndices.push(i);
        }
        if (effectiveHighlight !== null && effectiveHighlight < maxVisible) {
          orderIndices.push(effectiveHighlight);
        }

        for (const idx of orderIndices) {
          const stroke = jamo.strokes[idx];
          const layout = strokeLayout[idx];
          const isAnimCurrent = onlyAnimatingIdx !== null && idx === onlyAnimatingIdx;
          const isFocused = idx === effectiveHighlight;
          const prog = isAnimCurrent ? partialProgress : 1;

          ctx.save();
          ctx.strokeStyle = isFocused ? guideActiveColor : guideMutedColor;
          ctx.globalAlpha = isAnimCurrent ? 0.95 : isFocused ? 0.72 : 0.28;
          ctx.lineWidth = isFocused ? 6 : 4;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          const tip = drawPartialPolyline(ctx, stroke.points, prog);

          // Mid-segment chevrons (only once stroke is visible enough)
          if (prog >= 0.9 && layout.chevrons.length > 0) {
            ctx.lineWidth = isFocused ? 2.4 : 1.7;
            ctx.globalAlpha = isFocused ? 0.92 : 0.45;
            for (const c of layout.chevrons) {
              drawChevron(ctx, c.x, c.y, c.angle, isFocused ? 7 : 5.5);
            }
          }

          // Animated moving pen tip dot
          if (tip && isAnimCurrent && partialProgress < 1) {
            ctx.globalAlpha = 1;
            ctx.fillStyle = badgeActiveBg;
            ctx.strokeStyle = bg;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(tip.tipX, tip.tipY, 6.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }

        // Layer 2: Exact start-point anchor dots (small & crisp, never stack badly)
        for (const idx of orderIndices) {
          const layout = strokeLayout[idx];
          const isFocused = idx === effectiveHighlight;
          const isDone = idx < strokesRef.current.length && onlyAnimatingIdx === null;
          ctx.save();
          ctx.globalAlpha = isFocused ? 1 : 0.65;
          ctx.fillStyle = isDone ? badgeDoneBg : isFocused ? badgeActiveBg : badgeMutedBg;
          ctx.strokeStyle = bg;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(layout.start.x, layout.start.y, isFocused ? 4.2 : 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Layer 3: Subtle leader tick only if collision avoidance moved a badge off its stroke
        for (const idx of orderIndices) {
          const layout = strokeLayout[idx];
          if (!layout.badgeDisplaced) continue;
          const isFocused = idx === effectiveHighlight;
          ctx.save();
          ctx.strokeStyle = isFocused ? badgeActiveBg : badgeMutedBg;
          ctx.globalAlpha = isFocused ? 0.75 : 0.45;
          ctx.lineWidth = 1.25;
          ctx.setLineDash([2, 2]);
          ctx.beginPath();
          ctx.moveTo(layout.start.x, layout.start.y);
          ctx.lineTo(layout.badge.x, layout.badge.y);
          ctx.stroke();
          ctx.restore();
        }

        // Layer 4: User strokes drawn underneath badges? No, draw user strokes BETWEEN guide paths and badges?
        // Actually draw user strokes right above guides & anchors, then draw numbered badges cleanly on top when focused,
        // or at high legibility so numbers stay easy to follow while tracing!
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

      // Layer 5: Collision-free numbered badges on top for crisp readability
      if (showGuides) {
        const orderIndices: number[] = [];
        for (let i = 0; i < maxVisible; i++) {
          if (i !== effectiveHighlight) orderIndices.push(i);
        }
        if (effectiveHighlight !== null && effectiveHighlight < maxVisible) {
          orderIndices.push(effectiveHighlight);
        }

        for (const idx of orderIndices) {
          const layout = strokeLayout[idx];
          const isFocused = idx === effectiveHighlight;
          const isDone = idx < strokesRef.current.length && onlyAnimatingIdx === null;
          const r = isFocused ? BADGE_RADIUS + 1.2 : BADGE_RADIUS - 0.5;
          const fill = isDone ? badgeDoneBg : isFocused ? badgeActiveBg : badgeMutedBg;

          ctx.save();
          ctx.globalAlpha = isFocused ? 1 : isDone ? 0.88 : 0.82;
          ctx.fillStyle = fill;
          ctx.strokeStyle = bg;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(layout.badge.x, layout.badge.y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#FFFFFF';
          ctx.font = `700 ${isFocused ? 11 : 10}px "JetBrains Mono", monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(layout.order), layout.badge.x, layout.badge.y + 0.5);
          ctx.restore();
        }
      }
    },
    [jamo, strokeLayout, showGuides, getBrushConfig]
  );

  const stopAnim = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setAnimating(false);
    setAnimStrokeIdx(null);
  }, []);

  useEffect(() => {
    stopAnim();
    strokesRef.current = [];
    activeStrokeRef.current = [];
    setDrawnCount(0);
    setFocusedStroke(null);
    setGrade(null);
    setStepLimit(jamo.strokes.length);
    renderFrame(jamo.strokes.length, 1, null, null);
    return stopAnim;
  }, [jamo, stopAnim, renderFrame]);

  useEffect(() => {
    if (!animating) renderFrame(stepLimit, 1, focusedStroke, null);
  }, [stepLimit, animating, focusedStroke, showGuides, themeTick, renderFrame]);

  const playAnimatedGuide = (fromStroke = 0, singleStep = false) => {
    stopAnim();
    setShowGuides(true);
    setAnimating(true);
    setFocusedStroke(fromStroke);
    setAnimStrokeIdx(fromStroke);
    let idx = fromStroke;
    const endIdx = singleStep
      ? Math.min(jamo.strokes.length - 1, fromStroke)
      : jamo.strokes.length - 1;
    let startedAt = performance.now();
    const durationMs = 680;

    const tick = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - startedAt) / durationMs));
      setStepLimit(idx + 1);
      setAnimStrokeIdx(idx);
      renderFrame(idx + 1, t, idx, idx);

      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else if (idx < endIdx) {
        idx += 1;
        startedAt = now + 200;
        setFocusedStroke(idx);
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        setAnimating(false);
        setAnimStrokeIdx(null);
        setFocusedStroke(singleStep ? fromStroke : null);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  const handleStep = () => {
    const nextIdx = animStrokeIdx !== null
      ? (animStrokeIdx + 1) % jamo.strokes.length
      : stepLimit >= jamo.strokes.length
        ? 0
        : stepLimit;
    playAnimatedGuide(nextIdx, true);
  };

  const handleUndo = () => {
    stopAnim();
    if (strokesRef.current.length === 0) return;
    strokesRef.current = strokesRef.current.slice(0, -1);
    setDrawnCount(strokesRef.current.length);
    setGrade(null);
    setStepLimit(jamo.strokes.length);
    renderFrame(jamo.strokes.length, 1, focusedStroke, null);
  };

  const clearCanvas = () => {
    stopAnim();
    strokesRef.current = [];
    activeStrokeRef.current = [];
    setDrawnCount(0);
    setFocusedStroke(null);
    setGrade(null);
    setStepLimit(jamo.strokes.length);
    renderFrame(jamo.strokes.length, 1, null, null);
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
    setFocusedStroke(null);
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    activeStrokeRef.current = [getNormCoords(e)];
    renderFrame(jamo.strokes.length, 1, null, null);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    activeStrokeRef.current.push(getNormCoords(e));
    renderFrame(jamo.strokes.length, 1, null, null);
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (activeStrokeRef.current.length >= 2) {
      strokesRef.current = [...strokesRef.current, activeStrokeRef.current];
      setDrawnCount(strokesRef.current.length);
    }
    activeStrokeRef.current = [];
    renderFrame(jamo.strokes.length, 1, null, null);
  };

  const checkTrace = () => {
    const result = gradeHangulTrace(strokesRef.current, jamo.strokes);
    setGrade(result);
    onScored(result.score);
  };

  const activeStepIdx =
    animStrokeIdx ??
    focusedStroke ??
    (drawnCount < jamo.strokes.length ? drawnCount : null);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
        <span className="font-mono-num">
          Strokes: {drawnCount}/{jamo.strokes.length}
        </span>
        <div className="inline-flex items-center gap-2">
          <span className="inline-flex items-center gap-1 font-mono-num">
            {mastered && (
              <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent-jade)]" aria-hidden="true" />
            )}
            Pass: {STRICT_STROKE_PASS_THRESHOLD}% | Best: {bestAccuracy}%
          </span>
          <button
            type="button"
            onClick={() => setShowGuides((v) => !v)}
            aria-label={showGuides ? 'Hide stroke numbers and guides' : 'Show stroke numbers and guides'}
            aria-pressed={showGuides}
            className="min-h-[28px] px-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] inline-flex items-center gap-1"
          >
            {showGuides ? (
              <Eye className="w-3 h-3" aria-hidden="true" />
            ) : (
              <EyeOff className="w-3 h-3" aria-hidden="true" />
            )}
            <span>Guide</span>
          </button>
        </div>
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
        className="w-full max-w-[300px] aspect-square mx-auto block rounded-lg border border-[var(--border-strong)] touch-none cursor-crosshair"
      />

      {/* Interactive stroke order legend: click any stroke to replay it, hover to highlight */}
      <div
        className="flex flex-wrap items-center justify-center gap-1.5"
        role="group"
        aria-label="Stroke order steps"
      >
        {strokeLayout.map((s) => {
          const isActive = activeStepIdx === s.index;
          const isDone = s.index < drawnCount && animStrokeIdx === null;
          return (
            <button
              key={s.order}
              type="button"
              onMouseEnter={() => {
                if (!animating) setFocusedStroke(s.index);
              }}
              onMouseLeave={() => {
                if (!animating) setFocusedStroke(null);
              }}
              onFocus={() => {
                if (!animating) setFocusedStroke(s.index);
              }}
              onBlur={() => {
                if (!animating) setFocusedStroke(null);
              }}
              onClick={() => playAnimatedGuide(s.index, true)}
              title={`Preview stroke ${s.order} (${s.directionLabel})`}
              className={`min-h-[30px] inline-flex items-center gap-1 px-2 rounded-md border text-[11px] font-mono-num transition ${
                isActive
                  ? 'border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-[var(--accent-coral)] font-semibold'
                  : isDone
                    ? 'border-[var(--accent-jade)]/50 bg-[var(--accent-jade-soft)] text-[var(--accent-jade)] font-medium'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span>{s.order}</span>
              <span aria-hidden="true">{s.directionLabel}</span>
            </button>
          );
        })}
      </div>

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
          onClick={handleUndo}
          disabled={drawnCount === 0}
          className="min-h-[42px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] disabled:opacity-40"
        >
          <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Undo</span>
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
