import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  RotateCcw,
  Save,
  SkipForward,
  Volume2,
} from 'lucide-react';
import {
  diffKoreanCharacters,
  selectNextSandboxItem,
  splitIntoSandboxBoxes,
  type HangameContentType,
  type HangameSandboxItemDTO,
  type HangameSandboxMode,
  type HangameSandboxPoolResponseDTO,
  type UserStatsDTO,
} from '@triolingo/shared';
import { api } from '../lib/api';
import { appendDubeolsikJamo, backspaceDubeolsik } from '../lib/hangul-keyboard';
import { playKoreanAudio } from '../lib/speech';
import { HangulKeyboard } from './HangulKeyboard';

interface HangameSandboxViewProps {
  onStatsUpdated: (stats: UserStatsDTO) => void;
  focusTargets?: string[];
  onClearFocus?: () => void;
}

const MODE_LABELS: Record<HangameSandboxMode, { label: string; desc: string }> = {
  listen_write: { label: 'Listen & Write', desc: 'Audio only' },
  listen_trace: { label: 'Listen & Trace', desc: 'Audio + greyed text' },
  boxed_fill: { label: 'Boxed Fill', desc: 'Audio + syllable boxes' },
};

const SANDBOX_PREFS_KEY = 'triolingo-hangame-sandbox-prefs';

interface SandboxPrefs {
  mode: HangameSandboxMode;
  contentType: HangameContentType;
  speed: 0.6 | 0.8 | 1.0;
  showKeyboard: boolean;
  ignoreSpaces: boolean;
  ignorePunctuation: boolean;
}

const DEFAULT_SANDBOX_PREFS: SandboxPrefs = {
  mode: 'listen_trace',
  contentType: 'words',
  speed: 0.8,
  showKeyboard: false,
  ignoreSpaces: false,
  ignorePunctuation: true,
};

function loadSandboxPrefs(): SandboxPrefs {
  if (typeof window === 'undefined') return DEFAULT_SANDBOX_PREFS;
  try {
    const raw = localStorage.getItem(SANDBOX_PREFS_KEY);
    if (!raw) return DEFAULT_SANDBOX_PREFS;
    const parsed = JSON.parse(raw) as Partial<SandboxPrefs>;
    const validModes: HangameSandboxMode[] = ['listen_write', 'listen_trace', 'boxed_fill'];
    const validContent: HangameContentType[] = ['words', 'sentences'];
    const validSpeeds: Array<0.6 | 0.8 | 1.0> = [0.6, 0.8, 1.0];
    return {
      mode: parsed.mode && validModes.includes(parsed.mode) ? parsed.mode : DEFAULT_SANDBOX_PREFS.mode,
      contentType:
        parsed.contentType && validContent.includes(parsed.contentType)
          ? parsed.contentType
          : DEFAULT_SANDBOX_PREFS.contentType,
      speed:
        parsed.speed && validSpeeds.includes(parsed.speed)
          ? parsed.speed
          : DEFAULT_SANDBOX_PREFS.speed,
      showKeyboard: Boolean(parsed.showKeyboard),
      ignoreSpaces: Boolean(parsed.ignoreSpaces),
      ignorePunctuation:
        parsed.ignorePunctuation === undefined ? true : Boolean(parsed.ignorePunctuation),
    };
  } catch {
    return DEFAULT_SANDBOX_PREFS;
  }
}

export const HangameSandboxView: React.FC<HangameSandboxViewProps> = ({
  onStatsUpdated,
  focusTargets = [],
  onClearFocus,
}) => {
  const initialPrefs = useMemo(() => loadSandboxPrefs(), []);
  const [poolData, setPoolData] = useState<HangameSandboxPoolResponseDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [mode, setMode] = useState<HangameSandboxMode>(initialPrefs.mode);
  const [contentType, setContentType] = useState<HangameContentType>(initialPrefs.contentType);
  const [speed, setSpeed] = useState<0.6 | 0.8 | 1.0>(initialPrefs.speed);
  const [showKeyboard, setShowKeyboard] = useState(initialPrefs.showKeyboard);
  const [ignoreSpaces, setIgnoreSpaces] = useState(initialPrefs.ignoreSpaces);
  const [ignorePunctuation, setIgnorePunctuation] = useState(initialPrefs.ignorePunctuation);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const [currentItem, setCurrentItem] = useState<HangameSandboxItemDTO | null>(null);
  const [typedInput, setTypedInput] = useState('');
  const [boxValues, setBoxValues] = useState<string[]>([]);
  const [activeBoxIdx, setActiveBoxIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const [completed, setCompleted] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [streak, setStreak] = useState(0);
  const [streakBest, setStreakBest] = useState(0);
  const [missedLog, setMissedLog] = useState<Array<{ itemId: string; target: string; userAnswer: string }>>([]);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const statsMapRef = useRef<Record<string, { seen: number; missed: number }>>({});
  const sessionStartRef = useRef<number>(Date.now());
  const composingRef = useRef(false);
  const boxRefs = useRef<Array<HTMLInputElement | null>>([]);
  const mainInputRef = useRef<HTMLInputElement | null>(null);
  const stopAudioRef = useRef<(() => void) | null>(null);

  const activePool = useMemo(() => {
    if (!poolData) return [];
    const base = contentType === 'words' ? poolData.words : poolData.sentences;
    if (focusTargets.length === 0) return base;
    const targetSet = new Set(focusTargets);
    const filtered = base.filter((i) => targetSet.has(i.target));
    return filtered.length > 0 ? filtered : base;
  }, [poolData, contentType, focusTargets]);

  const boxes = useMemo(
    () => (currentItem ? splitIntoSandboxBoxes(currentItem.target) : []),
    [currentItem]
  );
  const syllableBoxes = useMemo(
    () => boxes.filter((b) => b.kind === 'syllable'),
    [boxes]
  );

  const playCurrent = useCallback(
    (item: HangameSandboxItemDTO | null, rate = speed) => {
      if (!item) return;
      stopAudioRef.current?.();
      stopAudioRef.current = playKoreanAudio(item.target, {
        mediaUrl: item.audioUrl,
        rate,
      });
    },
    [speed]
  );

  const loadNext = useCallback(
    (pool: HangameSandboxItemDTO[], prevId: string | null, autoPlay = true) => {
      const next = selectNextSandboxItem(pool, prevId, statsMapRef.current);
      setCurrentItem(next);
      setTypedInput('');
      setRevealed(false);
      if (next) {
        const nextSyllables = splitIntoSandboxBoxes(next.target).filter(
          (b) => b.kind === 'syllable'
        );
        setBoxValues(Array<string>(nextSyllables.length).fill(''));
        setActiveBoxIdx(0);
        if (autoPlay) playCurrent(next);
      }
      window.setTimeout(() => {
        if (mode === 'boxed_fill') boxRefs.current[0]?.focus();
        else mainInputRef.current?.focus();
      }, 30);
    },
    [mode, playCurrent]
  );

  const fetchPool = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getHangameSandboxPool();
      setPoolData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Korean practice pool');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPool();
    return () => stopAudioRef.current?.();
  }, [fetchPool]);

  // Persist sandbox preferences in localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const payload: SandboxPrefs = {
        mode,
        contentType,
        speed,
        showKeyboard,
        ignoreSpaces,
        ignorePunctuation,
      };
      localStorage.setItem(SANDBOX_PREFS_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [mode, contentType, speed, showKeyboard, ignoreSpaces, ignorePunctuation]);

  // Track latest session state for auto-save on unmount
  const unsavedRef = useRef({
    completed: 0,
    correct: 0,
    streakBest: 0,
    mode: initialPrefs.mode,
    contentType: initialPrefs.contentType,
    missedLog: [] as Array<{ itemId: string; target: string; userAnswer: string }>,
  });
  useEffect(() => {
    unsavedRef.current = {
      completed,
      correct,
      streakBest,
      mode,
      contentType,
      missedLog,
    };
  }, [completed, correct, streakBest, mode, contentType, missedLog]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (unsavedRef.current.completed > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      const snap = unsavedRef.current;
      if (snap.completed > 0) {
        const durationSeconds = Math.max(
          5,
          Math.round((Date.now() - sessionStartRef.current) / 1000)
        );
        void api
          .submitHangameSandboxSession({
            mode: snap.mode,
            contentType: snap.contentType,
            completedCount: snap.completed,
            correctCount: snap.correct,
            streakBest: snap.streakBest,
            durationSeconds,
            missedItems: snap.missedLog,
          })
          .catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    if (activePool.length > 0) {
      loadNext(activePool, null, false);
    }
    // Only reset item when contentType/pool/focus changes, not on mode change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentType, poolData, focusTargets.length]);

  useEffect(() => {
    if (!currentItem) return;
    if (mode === 'boxed_fill') {
      boxRefs.current[activeBoxIdx]?.focus();
    } else {
      mainInputRef.current?.focus();
    }
  }, [mode, currentItem, activeBoxIdx]);

  // Global keyboard shortcut: Space replays audio when not typing inside an input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.code === 'Space' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'BUTTON') {
        e.preventDefault();
        playCurrent(currentItem);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentItem, playCurrent]);

  const combinedAnswer = useMemo(() => {
    if (mode !== 'boxed_fill') return typedInput;
    let cursor = 0;
    return boxes
      .map((tok) => {
        if (tok.kind === 'space') return ' ';
        if (tok.kind === 'punctuation') return tok.char;
        const val = boxValues[cursor] ?? '';
        cursor += 1;
        return val;
      })
      .join('');
  }, [mode, typedInput, boxes, boxValues]);

  const diffResult = useMemo(() => {
    if (!currentItem) return null;
    return diffKoreanCharacters(combinedAnswer, currentItem.target, {
      ignoreSpaces,
      ignorePunctuation,
    });
  }, [combinedAnswer, currentItem, ignoreSpaces, ignorePunctuation]);

  const handleSubmit = () => {
    if (!currentItem || !diffResult) return;
    if (revealed) {
      loadNext(activePool, currentItem.id, true);
      return;
    }

    const isExact = diffResult.exact;
    const prev = statsMapRef.current[currentItem.id] ?? { seen: 0, missed: 0 };
    statsMapRef.current[currentItem.id] = {
      seen: prev.seen + 1,
      missed: isExact ? prev.missed : prev.missed + 1,
    };

    setCompleted((c) => c + 1);
    if (isExact) {
      setCorrect((c) => c + 1);
      setStreak((s) => {
        const next = s + 1;
        setStreakBest((b) => Math.max(b, next));
        return next;
      });
      setLiveAnnouncement(`Exact match for ${currentItem.target}.`);
    } else {
      setStreak(0);
      setMissedLog((prevLog) => [
        ...prevLog.slice(-49),
        { itemId: currentItem.id, target: currentItem.target, userAnswer: combinedAnswer },
      ]);
      setLiveAnnouncement(
        `Needs review: ${diffResult.accuracyPercent}% match. Expected ${currentItem.target}.`
      );
    }
    setRevealed(true);
  };

  const persistSession = async (resetAfter = false) => {
    if (completed === 0) return;
    setSaving(true);
    setSaveNotice(null);
    try {
      const durationSeconds = Math.max(
        5,
        Math.round((Date.now() - sessionStartRef.current) / 1000)
      );
      const res = await api.submitHangameSandboxSession({
        mode,
        contentType,
        completedCount: completed,
        correctCount: correct,
        streakBest,
        durationSeconds,
        missedItems: missedLog,
      });
      onStatsUpdated(res.stats);
      setSaveNotice(`Saved ${completed} items to Stats (+${res.xpEarned} XP).`);
      if (resetAfter) {
        setCompleted(0);
        setCorrect(0);
        setStreak(0);
        setStreakBest(0);
        setMissedLog([]);
        sessionStartRef.current = Date.now();
        loadNext(activePool, currentItem?.id ?? null, false);
      }
    } catch (err) {
      setSaveNotice(err instanceof Error ? err.message : 'Unable to save session');
    } finally {
      setSaving(false);
    }
  };

  const handleBoxChange = (idx: number, raw: string) => {
    const val = raw.normalize('NFC');
    const next = [...boxValues];
    if (!val) {
      next[idx] = '';
      setBoxValues(next);
      return;
    }

    const chars = Array.from(val);
    if (chars.length > 1 && !composingRef.current) {
      // Distribute multi-character paste or committed replacement cleanly across boxes
      const cleanChars = chars.filter((ch) => ch.trim() !== '' && !/[.,!?~·]/.test(ch));
      if (cleanChars.length > 1) {
        let cursor = idx;
        for (const ch of cleanChars) {
          if (cursor >= syllableBoxes.length) break;
          next[cursor] = ch;
          cursor += 1;
        }
        setBoxValues(next);
        setRevealed(false);
        const focusIdx = Math.min(cursor, syllableBoxes.length - 1);
        setActiveBoxIdx(focusIdx);
        boxRefs.current[focusIdx]?.focus();
        return;
      }
    }

    const lastChar = chars[chars.length - 1];
    next[idx] = lastChar;
    setBoxValues(next);
    setRevealed(false);

    // Only auto-advance focus once IME syllable composition has committed
    if (!composingRef.current && idx < syllableBoxes.length - 1) {
      setActiveBoxIdx(idx + 1);
      boxRefs.current[idx + 1]?.focus();
    }
  };

  const handleBoxPaste = (e: React.ClipboardEvent<HTMLInputElement>, idx: number) => {
    const pasted = e.clipboardData.getData('text').normalize('NFC');
    const cleanChars = Array.from(pasted).filter(
      (ch) => !/\s/.test(ch) && !/[.,!?~·;:"'()]/.test(ch)
    );
    if (cleanChars.length === 0) return;
    e.preventDefault();
    const next = [...boxValues];
    let cursor = idx;
    for (const ch of cleanChars) {
      if (cursor >= syllableBoxes.length) break;
      next[cursor] = ch;
      cursor += 1;
    }
    setBoxValues(next);
    setRevealed(false);
    const focusIdx = Math.min(cursor, syllableBoxes.length - 1);
    setActiveBoxIdx(focusIdx);
    window.setTimeout(() => boxRefs.current[focusIdx]?.focus(), 0);
  };

  const handleBoxKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, idx: number) => {
    if (e.key === 'Backspace' && !boxValues[idx] && idx > 0 && !composingRef.current) {
      e.preventDefault();
      setActiveBoxIdx(idx - 1);
      boxRefs.current[idx - 1]?.focus();
    } else if (e.key === 'Enter' && !composingRef.current) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleVirtualKbChange = (nextVal: string) => {
    if (mode !== 'boxed_fill') {
      setTypedInput(nextVal);
      setRevealed(false);
      return;
    }
    const next = [...boxValues];
    const chars = Array.from(nextVal.normalize('NFC'));
    const idx = Math.min(activeBoxIdx, syllableBoxes.length - 1);
    const val = chars[chars.length - 1] ?? '';
    next[idx] = val;
    setBoxValues(next);
    setRevealed(false);
  };

  const accuracyPct = completed > 0 ? Math.round((correct / completed) * 100) : 0;

  if (loading) {
    return (
      <div className="editorial-card p-8 text-center text-sm text-[var(--text-secondary)]">
        Loading Korean infinite sandbox pool...
      </div>
    );
  }

  if (error || !poolData || !currentItem) {
    return (
      <div role="alert" className="editorial-card p-8 text-center space-y-3">
        <p className="text-sm text-[var(--accent-coral)]">
          {error ?? 'No Korean practice items available yet.'}
        </p>
        <button
          type="button"
          onClick={() => void fetchPool()}
          className="min-h-[44px] px-4 rounded-lg bg-[var(--accent-indigo-fill)] text-white text-sm font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Sticky Minimal Session Tracker Bar */}
      <div className="sticky top-14 z-30 editorial-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-mono-num font-bold text-[var(--text-primary)]">
            {completed} completed
          </span>
          <span className="px-2 py-0.5 rounded border border-[var(--accent-indigo)]/40 bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)] font-semibold">
            {MODE_LABELS[mode].label}
          </span>
          <span className="px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] font-hangul font-medium text-[var(--text-primary)]">
            {contentType === 'words' ? 'Words (단어)' : 'Sentences (문장)'}
          </span>
          <span className="font-mono-num text-[var(--accent-coral)] font-semibold">
            Streak {streak}
          </span>
          <span className="font-mono-num text-[var(--accent-jade)] font-semibold">
            {accuracyPct}% acc
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {([0.6, 0.8, 1.0] as const).map((rate) => (
            <button
              key={rate}
              type="button"
              onClick={() => {
                setSpeed(rate);
                playCurrent(currentItem, rate);
              }}
              className={`min-h-[38px] px-2 rounded border font-mono-num text-xs ${
                speed === rate
                  ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)] font-semibold'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
              }`}
            >
              {rate}x
            </button>
          ))}
          <button
            type="button"
            onClick={() => playCurrent(currentItem)}
            className="min-h-[38px] px-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-medium inline-flex items-center gap-1"
            title="Replay Audio (Space)"
          >
            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Replay</span>
          </button>
          <button
            type="button"
            onClick={() => loadNext(activePool, currentItem.id, true)}
            className="min-h-[38px] px-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-medium inline-flex items-center gap-1"
          >
            <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Skip</span>
          </button>
          <button
            type="button"
            onClick={() => setShowKeyboard((k) => !k)}
            aria-pressed={showKeyboard}
            className={`min-h-[38px] px-2.5 rounded border text-xs font-medium inline-flex items-center gap-1 ${
              showKeyboard
                ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" aria-hidden="true" />
            <span>2-Set</span>
          </button>
          <button
            type="button"
            disabled={completed === 0 || saving}
            onClick={() => void persistSession(false)}
            className="min-h-[38px] px-2.5 rounded border border-[var(--accent-jade)]/50 bg-[var(--accent-jade-soft)] text-[var(--accent-jade)] text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Save</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (completed > 0) void persistSession(true);
              else {
                setStreak(0);
                loadNext(activePool, currentItem.id, false);
              }
            }}
            className="min-h-[38px] px-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-medium inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {focusTargets.length > 0 && (
        <div className="px-4 py-2.5 rounded-lg border border-[var(--accent-ochre)] bg-[var(--accent-ochre-soft)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--accent-ochre)]">
          <span>
            Weak-Spot Drill active: focusing on {focusTargets.length} Korean items ({focusTargets.slice(0, 3).join(', ')})
          </span>
          {onClearFocus && (
            <button
              type="button"
              onClick={onClearFocus}
              className="underline font-semibold"
            >
              Return to full pool
            </button>
          )}
        </div>
      )}

      {saveNotice && (
        <div role="status" className="px-4 py-2 rounded-lg border border-[var(--accent-jade)] bg-[var(--accent-jade-soft)] text-xs font-medium text-[var(--accent-jade)]">
          {saveNotice}
        </div>
      )}

      {/* Mode Switcher + Content Type Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Sandbox game mode">
          {(Object.keys(MODE_LABELS) as HangameSandboxMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMode(m);
                setRevealed(false);
              }}
              className={`min-h-[44px] px-3.5 rounded-lg border text-xs font-semibold transition ${
                mode === m
                  ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-fill)] text-white'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {MODE_LABELS[m].label}{' '}
              <span className="font-normal opacity-80">({MODE_LABELS[m].desc})</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
            {(['words', 'sentences'] as const).map((ct) => (
              <button
                key={ct}
                type="button"
                onClick={() => setContentType(ct)}
                className={`min-h-[38px] px-3 rounded-md font-hangul text-xs font-semibold transition ${
                  contentType === ct
                    ? 'bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {ct === 'words' ? 'Words (단어)' : 'Sentences (문장)'}
              </button>
            ))}
          </div>

          {contentType === 'sentences' && (
            <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)]">
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={ignoreSpaces}
                  onChange={(e) => setIgnoreSpaces(e.target.checked)}
                />
                <span>Forgive spaces</span>
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={ignorePunctuation}
                  onChange={(e) => setIgnorePunctuation(e.target.checked)}
                />
                <span>Ignore punctuation</span>
              </label>
            </div>
          )}
        </div>
      </div>

      {/* Main Sandbox Arena */}
      <div className="editorial-card p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              {mode === 'listen_write'
                ? 'Listen carefully and type the exact Hangul.'
                : mode === 'listen_trace'
                  ? 'Trace the greyed-out Hangul as you listen.'
                  : 'Fill each syllable box from the audio and guide.'}
            </p>
            <p className="text-sm text-[var(--text-primary)] mt-0.5">
              Meaning: <strong>{currentItem.translation}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => playCurrent(currentItem)}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-lg bg-[var(--accent-indigo-fill)] text-white text-sm font-semibold"
          >
            <Volume2 className="w-4 h-4" aria-hidden="true" />
            <span>Play Audio ({speed}x)</span>
          </button>
        </div>

        {/* Mode 1: Audio Only / Mode 2: Ghost Trace */}
        {mode !== 'boxed_fill' && (
          <div className="space-y-4">
            {mode === 'listen_trace' && (
              <div
                aria-label="Ghost text guide"
                className="p-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-hangul text-2xl sm:text-3xl font-bold tracking-wide leading-relaxed select-none"
              >
                {Array.from(currentItem.target.normalize('NFC')).map((ch, idx) => {
                  const usr = Array.from(typedInput.normalize('NFC'))[idx];
                  if (ch === ' ') return <span key={idx} className="inline-block w-3" />;
                  const colorClass =
                    usr === undefined
                      ? 'text-[var(--text-primary)] opacity-25'
                      : usr === ch
                        ? 'text-[var(--accent-jade)] opacity-100'
                        : 'text-[var(--accent-coral)] opacity-100 underline decoration-2';
                  return (
                    <span key={idx} className={`transition-colors duration-100 ${colorClass}`}>
                      {ch}
                    </span>
                  );
                })}
              </div>
            )}

            <input
              ref={mainInputRef}
              type="text"
              value={typedInput}
              onCompositionStart={() => {
                composingRef.current = true;
              }}
              onCompositionEnd={(e) => {
                composingRef.current = false;
                setTypedInput(e.currentTarget.value);
              }}
              onChange={(e) => {
                setTypedInput(e.target.value);
                setRevealed(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !composingRef.current) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              placeholder={
                mode === 'listen_write'
                  ? 'Type what you hear in Hangul...'
                  : 'Type directly over the guide...'
              }
              aria-label="Korean answer input"
              className="w-full min-h-[54px] px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] font-hangul text-xl sm:text-2xl text-[var(--text-primary)]"
            />
          </div>
        )}

        {/* Mode 3: Boxed Fill (IME-Safe Square Syllable Boxes) */}
        {mode === 'boxed_fill' && (
          <div className="flex flex-wrap items-center gap-y-3 gap-x-1.5 py-2" role="group" aria-label="Syllable fill boxes">
            {boxes.map((tok, i) => {
              if (tok.kind === 'space') {
                return <span key={`sp-${i}`} className="w-5 sm:w-7" aria-hidden="true" />;
              }
              if (tok.kind === 'punctuation') {
                return (
                  <span
                    key={`p-${i}`}
                    className="font-hangul text-2xl font-bold text-[var(--text-secondary)] px-0.5 self-end pb-2"
                  >
                    {tok.char}
                  </span>
                );
              }

              const bIdx = tok.index;
              const val = boxValues[bIdx] ?? '';
              const isMatch = val !== '' && val === tok.char;
              const isMismatch = val !== '' && val !== tok.char;

              return (
                <div key={`b-${bIdx}`} className="relative w-12 h-14 sm:w-14 sm:h-16">
                  {/* Greyed guide character */}
                  {!val && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 flex items-center justify-center font-hangul text-2xl sm:text-3xl font-bold text-[var(--text-primary)] opacity-25"
                    >
                      {tok.char}
                    </span>
                  )}
                  <input
                    ref={(el) => {
                      boxRefs.current[bIdx] = el;
                    }}
                    type="text"
                    value={val}
                    aria-label={`Syllable box ${bIdx + 1}`}
                    onFocus={() => setActiveBoxIdx(bIdx)}
                    onCompositionStart={() => {
                      composingRef.current = true;
                    }}
                    onCompositionEnd={(e) => {
                      composingRef.current = false;
                      handleBoxChange(bIdx, e.currentTarget.value);
                    }}
                    onChange={(e) => handleBoxChange(bIdx, e.target.value)}
                    onPaste={(e) => handleBoxPaste(e, bIdx)}
                    onKeyDown={(e) => handleBoxKeyDown(e, bIdx)}
                    className={`w-full h-full rounded-lg border text-center font-hangul text-2xl sm:text-3xl font-bold bg-transparent transition ${
                      isMatch
                        ? 'border-[var(--accent-jade)] bg-[var(--accent-jade-soft)] text-[var(--accent-jade)]'
                        : isMismatch
                          ? 'border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-[var(--accent-coral)]'
                          : activeBoxIdx === bIdx
                            ? 'border-[var(--accent-indigo)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                            : 'border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                    }`}
                  />
                </div>
              );
            })}
          </div>
        )}

        {/* Submit / Advance Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <p className="text-xs text-[var(--text-secondary)]">
            Shortcuts: <kbd className="font-mono-num px-1.5 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)]">Enter</kbd> submit / next,{' '}
            <kbd className="font-mono-num px-1.5 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)]">Space</kbd> replay audio
          </p>
          <button
            type="button"
            onClick={handleSubmit}
            className="min-h-[46px] px-6 rounded-lg bg-[var(--accent-indigo-fill)] text-white text-sm font-semibold"
          >
            {revealed ? 'Next Item (Enter)' : 'Check Answer (Enter)'}
          </button>
        </div>

        {/* Screen-reader live region for character diff feedback */}
        <div aria-live="polite" aria-atomic="true" className="sr-only">
          {liveAnnouncement}
        </div>

        {/* Character-Level Diff Reveal */}
        {revealed && diffResult && (
          <div className="editorial-subcard p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`text-sm font-semibold ${
                  diffResult.exact ? 'text-[var(--accent-jade)]' : 'text-[var(--accent-coral)]'
                }`}
              >
                {diffResult.exact ? 'Exact match' : `Needs review (${diffResult.accuracyPercent}% match)`}
              </span>
              <span className="font-mono-num text-xs text-[var(--text-secondary)]">
                {currentItem.romanization}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5 font-hangul text-2xl font-bold">
              {diffResult.cells.map((cell, idx) => (
                <span
                  key={idx}
                  title={cell.status === 'mismatch' ? `Typed "${cell.actual}", expected "${cell.expected}"` : undefined}
                  className={`px-2 py-0.5 rounded border ${
                    cell.status === 'space'
                      ? 'border-transparent px-1.5'
                      : cell.status === 'match'
                        ? 'border-[var(--accent-jade)] bg-[var(--accent-jade-soft)] text-[var(--accent-jade)]'
                        : 'border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-[var(--accent-coral)]'
                  }`}
                >
                  {cell.status === 'space' ? ' ' : cell.expected || cell.actual}
                </span>
              ))}
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Expected: <strong className="font-hangul text-[var(--text-primary)]">{currentItem.target}</strong> ({currentItem.translation})
            </p>
          </div>
        )}

        {/* Built-in 2-Set Virtual Keyboard */}
        {showKeyboard && (
          <div className="pt-2">
            <HangulKeyboard
              value={mode === 'boxed_fill' ? (boxValues[activeBoxIdx] ?? '') : typedInput}
              onChange={(next) => {
                if (mode === 'boxed_fill') {
                  const raw = next.length < (boxValues[activeBoxIdx] ?? '').length
                    ? backspaceDubeolsik(boxValues[activeBoxIdx] ?? '')
                    : appendDubeolsikJamo(boxValues[activeBoxIdx] ?? '', next.slice(-1));
                  handleVirtualKbChange(next.length > 0 ? next : raw);
                } else {
                  setTypedInput(next);
                  setRevealed(false);
                }
              }}
              onSubmit={handleSubmit}
            />
          </div>
        )}
      </div>
    </div>
  );
};
