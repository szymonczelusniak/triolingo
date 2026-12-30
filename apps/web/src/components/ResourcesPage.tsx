import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Eraser,
  FileText,
  Highlighter,
  MousePointer2,
  PenTool,
  StickyNote,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import type {
  PdfAnnotationDTO,
  PdfAnnotationTool,
  PdfHighlightColor,
  PdfResourceSummaryDTO,
} from '@triolingo/shared';
import { api, getStoredBucket, getStoredToken } from '../lib/api';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

const HIGHLIGHT_FILL: Record<PdfHighlightColor, string> = {
  yellow: 'rgba(234, 179, 8, 0.34)',
  jade: 'rgba(31, 138, 112, 0.28)',
  coral: 'rgba(224, 90, 71, 0.28)',
};

export const ResourcesPage: React.FC = () => {
  const [resources, setResources] = useState<PdfResourceSummaryDTO[]>([]);
  const [directory, setDirectory] = useState('data/resources/pdf/');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeDoc, setActiveDoc] = useState<PdfResourceSummaryDTO | null>(null);
  const [pdfProxy, setPdfProxy] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNum, setPageNum] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [zoom, setZoom] = useState(1.1);
  const [annotations, setAnnotations] = useState<PdfAnnotationDTO[]>([]);
  const [tool, setTool] = useState<PdfAnnotationTool>('select');
  const [hlColor, setHlColor] = useState<PdfHighlightColor>('yellow');
  const [saveLabel, setSaveLabel] = useState<string | null>(null);

  const pdfCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const drawingRef = useRef(false);
  const draftStrokeRef = useRef<Array<{ x: number; y: number }>>([]);
  const draftHighlightStartRef = useRef<{ x: number; y: number } | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getPdfResources();
      setResources(data.resources);
      setDirectory(data.directory);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load PDF resources.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  const flushSave = useCallback(
    async (
      docId: string,
      page: number,
      pages: number,
      nextZoom: number,
      nextAnnotations: PdfAnnotationDTO[]
    ) => {
      const pct = Math.min(100, Math.round((page / Math.max(1, pages)) * 100));
      try {
        await api.savePdfResourceState(docId, {
          currentPage: page,
          totalPages: pages,
          scrollOffset: scrollRef.current?.scrollTop ?? 0,
          zoom: nextZoom,
          completionPercent: pct,
          annotations: nextAnnotations,
        });
        setSaveLabel(`Saved page ${page}/${pages}`);
      } catch {
        setSaveLabel('Save failed');
      }
    },
    []
  );

  const scheduleSave = useCallback(
    (
      docId: string,
      page: number,
      pages: number,
      nextZoom: number,
      nextAnnotations: PdfAnnotationDTO[]
    ) => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      setSaveLabel('Saving...');
      saveTimerRef.current = window.setTimeout(() => {
        void flushSave(docId, page, pages, nextZoom, nextAnnotations);
      }, 450);
    },
    [flushSave]
  );

  const openDocument = async (doc: PdfResourceSummaryDTO) => {
    setError(null);
    setActiveDoc(doc);
    setSaveLabel('Loading PDF...');
    try {
      const [state, pdfResp] = await Promise.all([
        api.getPdfResourceState(doc.id),
        fetch(api.getPdfResourceFileUrl(doc.id), {
          headers: {
            Authorization: `Bearer ${getStoredToken() ?? ''}`,
            'X-Triolingo-Bucket': getStoredBucket(),
          },
        }),
      ]);
      if (!pdfResp.ok) throw new Error('Could not fetch PDF file.');
      const bytes = await pdfResp.arrayBuffer();
      const loaded = await pdfjsLib.getDocument({ data: bytes }).promise;
      setPdfProxy(loaded);
      setTotalPages(loaded.numPages);
      setPageNum(Math.min(loaded.numPages, Math.max(1, state.currentPage)));
      setZoom(state.zoom || 1.1);
      setAnnotations(state.annotations ?? []);
      setSaveLabel(`Resumed at page ${Math.min(loaded.numPages, state.currentPage)}/${loaded.numPages}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open PDF.');
      setActiveDoc(null);
    }
  };

  const drawAnnotations = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const pageAnns = annotations.filter((a) => a.page === pageNum);
    for (const ann of pageAnns) {
      if (ann.kind === 'highlight') {
        ctx.fillStyle = HIGHLIGHT_FILL[ann.color];
        ctx.fillRect(ann.x * canvas.width, ann.y * canvas.height, ann.w * canvas.width, ann.h * canvas.height);
      } else if (ann.kind === 'stroke' && ann.points.length >= 2) {
        ctx.save();
        ctx.strokeStyle = ann.color;
        ctx.lineWidth = ann.width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ann.points.forEach((p, idx) => {
          const x = p.x * canvas.width;
          const y = p.y * canvas.height;
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
        ctx.restore();
      }
    }
  }, [annotations, pageNum]);

  useEffect(() => {
    if (!pdfProxy || !pdfCanvasRef.current || !overlayCanvasRef.current) return;
    let cancelled = false;
    const render = async () => {
      const page = await pdfProxy.getPage(pageNum);
      if (cancelled || !pdfCanvasRef.current || !overlayCanvasRef.current) return;
      const viewport = page.getViewport({ scale: zoom });
      const pdfCanvas = pdfCanvasRef.current;
      const overlay = overlayCanvasRef.current;
      pdfCanvas.width = viewport.width;
      pdfCanvas.height = viewport.height;
      overlay.width = viewport.width;
      overlay.height = viewport.height;
      const ctx = pdfCanvas.getContext('2d');
      if (!ctx) return;
      await page.render({ canvas: pdfCanvas, canvasContext: ctx, viewport }).promise;
      if (!cancelled) drawAnnotations();
    };
    void render();
    return () => {
      cancelled = true;
    };
  }, [pdfProxy, pageNum, zoom, drawAnnotations]);

  useEffect(() => {
    drawAnnotations();
  }, [drawAnnotations]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const getNormPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const commitAnnotations = (next: PdfAnnotationDTO[]) => {
    setAnnotations(next);
    if (activeDoc) {
      scheduleSave(activeDoc.id, pageNum, totalPages, zoom, next);
    }
  };

  const handleOverlayDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (tool === 'select') return;
    const p = getNormPt(e);

    if (tool === 'note') {
      const text = window.prompt('Add sticky note text:');
      if (text && text.trim()) {
        commitAnnotations([
          ...annotations,
          { id: `n-${Date.now()}`, kind: 'note', page: pageNum, x: p.x, y: p.y, text: text.trim() },
        ]);
      }
      return;
    }

    if (tool === 'eraser') {
      const kept = annotations.filter((a) => {
        if (a.page !== pageNum) return true;
        if (a.kind === 'highlight') {
          return !(p.x >= a.x && p.x <= a.x + a.w && p.y >= a.y && p.y <= a.y + a.h);
        }
        if (a.kind === 'note') {
          return Math.hypot(p.x - a.x, p.y - a.y) > 0.05;
        }
        return !a.points.some((pt) => Math.hypot(p.x - pt.x, p.y - pt.y) < 0.03);
      });
      if (kept.length !== annotations.length) commitAnnotations(kept);
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    if (tool === 'pen') draftStrokeRef.current = [p];
    if (tool === 'highlight') draftHighlightStartRef.current = p;
  };

  const handleOverlayMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const p = getNormPt(e);
    if (tool === 'pen') {
      draftStrokeRef.current.push(p);
      drawAnnotations();
      const canvas = overlayCanvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx && draftStrokeRef.current.length >= 2) {
        ctx.save();
        ctx.strokeStyle = '#3B4CCA';
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        draftStrokeRef.current.forEach((pt, idx) => {
          const x = pt.x * canvas.width;
          const y = pt.y * canvas.height;
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
        ctx.restore();
      }
    } else if (tool === 'highlight' && draftHighlightStartRef.current) {
      drawAnnotations();
      const canvas = overlayCanvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const s = draftHighlightStartRef.current;
        ctx.fillStyle = HIGHLIGHT_FILL[hlColor];
        ctx.fillRect(
          Math.min(s.x, p.x) * canvas.width,
          Math.min(s.y, p.y) * canvas.height,
          Math.abs(p.x - s.x) * canvas.width,
          Math.abs(p.y - s.y) * canvas.height
        );
      }
    }
  };

  const handleOverlayUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const p = getNormPt(e);

    if (tool === 'pen' && draftStrokeRef.current.length >= 2) {
      commitAnnotations([
        ...annotations,
        {
          id: `s-${Date.now()}`,
          kind: 'stroke',
          page: pageNum,
          color: '#3B4CCA',
          width: 2.5,
          points: draftStrokeRef.current.slice(0, 1500),
        },
      ]);
    } else if (tool === 'highlight' && draftHighlightStartRef.current) {
      const s = draftHighlightStartRef.current;
      const w = Math.abs(p.x - s.x);
      const h = Math.abs(p.y - s.y);
      if (w > 0.01 && h > 0.008) {
        commitAnnotations([
          ...annotations,
          {
            id: `h-${Date.now()}`,
            kind: 'highlight',
            page: pageNum,
            color: hlColor,
            x: Math.min(s.x, p.x),
            y: Math.min(s.y, p.y),
            w,
            h,
          },
        ]);
      }
    }
    draftStrokeRef.current = [];
    draftHighlightStartRef.current = null;
  };

  const handlePageChange = (nextPage: number) => {
    const safe = Math.max(1, Math.min(totalPages, nextPage));
    setPageNum(safe);
    if (activeDoc) {
      scheduleSave(activeDoc.id, safe, totalPages, zoom, annotations);
    }
  };

  if (activeDoc && pdfProxy) {
    const pageNotes = annotations.filter((a) => a.kind === 'note' && a.page === pageNum);
    return (
      <div className="space-y-4">
        <div className="editorial-card p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void flushSave(activeDoc.id, pageNum, totalPages, zoom, annotations);
                setActiveDoc(null);
                setPdfProxy(null);
                void loadLibrary();
              }}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-medium"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Library</span>
            </button>
            <span className="font-display text-sm font-semibold text-[var(--text-primary)] truncate max-w-[200px]">
              {activeDoc.title}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'select', icon: MousePointer2, label: 'Scroll' },
                { id: 'highlight', icon: Highlighter, label: 'Highlight' },
                { id: 'pen', icon: PenTool, label: 'Pen' },
                { id: 'note', icon: StickyNote, label: 'Note' },
                { id: 'eraser', icon: Eraser, label: 'Erase' },
              ] as const
            ).map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTool(id)}
                className={`min-h-[36px] inline-flex items-center gap-1 px-2.5 rounded border text-xs font-medium ${
                  tool === id
                    ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}

            {tool === 'highlight' && (
              <div className="flex items-center gap-1 pl-1">
                {(['yellow', 'jade', 'coral'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Highlight color ${c}`}
                    onClick={() => setHlColor(c)}
                    className={`w-6 h-6 rounded border ${hlColor === c ? 'border-[var(--text-primary)] scale-110' : 'border-transparent'}`}
                    style={{ backgroundColor: HIGHLIGHT_FILL[c] }}
                  />
                ))}
              </div>
            )}

            <button
              type="button"
              disabled={annotations.length === 0}
              onClick={() => commitAnnotations(annotations.slice(0, -1))}
              className="min-h-[36px] px-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-medium inline-flex items-center gap-1 disabled:opacity-40"
              aria-label="Undo last annotation"
            >
              <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-xs font-mono-num">
            <button
              type="button"
              onClick={() => handlePageChange(pageNum - 1)}
              disabled={pageNum <= 1}
              className="min-h-[36px] min-w-[36px] rounded border border-[var(--border-subtle)] flex items-center justify-center disabled:opacity-40"
              aria-label="Previous page"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span>{pageNum}/{totalPages}</span>
            <button
              type="button"
              onClick={() => handlePageChange(pageNum + 1)}
              disabled={pageNum >= totalPages}
              className="min-h-[36px] min-w-[36px] rounded border border-[var(--border-subtle)] flex items-center justify-center disabled:opacity-40"
              aria-label="Next page"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
              className="min-h-[36px] min-w-[36px] rounded border border-[var(--border-subtle)] flex items-center justify-center"
              aria-label="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
              className="min-h-[36px] min-w-[36px] rounded border border-[var(--border-subtle)] flex items-center justify-center"
              aria-label="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {saveLabel && (
          <p className="font-mono-num text-[11px] text-[var(--text-secondary)] text-right">
            {saveLabel}
          </p>
        )}

        <div
          ref={scrollRef}
          className="editorial-card p-4 overflow-auto flex justify-center bg-[var(--bg-subtle)] max-h-[75dvh]"
        >
          <div className="relative inline-block shadow-sm">
            <canvas ref={pdfCanvasRef} className="block bg-white rounded" />
            <canvas
              ref={overlayCanvasRef}
              onPointerDown={handleOverlayDown}
              onPointerMove={handleOverlayMove}
              onPointerUp={handleOverlayUp}
              onPointerCancel={handleOverlayUp}
              className={`absolute inset-0 w-full h-full touch-none ${
                tool === 'select' ? 'pointer-events-none' : 'cursor-crosshair'
              }`}
            />
            {pageNotes.map((note) =>
              note.kind === 'note' ? (
                <div
                  key={note.id}
                  style={{ left: `${note.x * 100}%`, top: `${note.y * 100}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 max-w-[180px] px-2 py-1 rounded border border-[var(--accent-ochre)] bg-[var(--accent-ochre-soft)] text-[11px] text-[var(--text-primary)] shadow-sm"
                >
                  {note.text}
                </div>
              ) : null
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--border-subtle)] pb-4">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
          PDF Resources
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">
          Drop study PDFs into <code className="text-xs px-1.5 py-0.5 rounded bg-[var(--bg-subtle)]">{directory}</code>. Reading progress and annotations save per account without modifying the source PDF.
        </p>
      </div>

      {error && (
        <div role="alert" className="px-4 py-2.5 rounded-lg border border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-xs text-[var(--accent-coral)]">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-[var(--text-secondary)]">Scanning local PDF directory...</p>
      ) : resources.length === 0 ? (
        <div className="editorial-card p-8 text-sm text-[var(--text-secondary)]">
          No PDF files found in <code>{directory}</code> yet.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {resources.map((doc) => (
            <div key={doc.id} className="editorial-card p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-start gap-2.5">
                  <FileText className="w-5 h-5 text-[var(--accent-indigo)] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="min-w-0">
                    <h2 className="font-display text-sm font-bold text-[var(--text-primary)] truncate">
                      {doc.title}
                    </h2>
                    <p className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                      {doc.pageCount} pages | {Math.max(1, Math.round(doc.sizeBytes / 1024))} KB | {doc.annotationCount} notes
                    </p>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-mono-num text-[var(--text-secondary)]">
                    <span>Progress</span>
                    <span>{doc.completionPercent}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                    <div
                      className="h-full bg-[var(--accent-jade-fill)]"
                      style={{ width: `${doc.completionPercent}%` }}
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void openDocument(doc)}
                className="min-h-[42px] w-full rounded-lg bg-[var(--accent-indigo-fill)] text-white text-xs font-semibold"
              >
                {doc.currentPage > 1 ? `Continue from page ${doc.currentPage}` : 'Open PDF'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
