import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Delete,
  Keyboard,
  Play,
  RefreshCw,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  HANGAME_DIFFICULTIES,
  HANGAME_MODES,
  KOREAN_COURSE_ID,
  KOREAN_SPEECH_LOCALE,
  composeHangulSyllable,
  createJamoBank,
  decomposeHangulSyllable,
  evaluateKoreanAnswer,
  placeJamoTile,
  popLastJamoTile,
  removeJamoTileById,
  type HangameDifficulty,
  type HangameMode,
  type HangamePromptDTO,
  type HangameRoundResultItem,
  type HangameScoresResponseDTO,
  type HangameSessionResponseDTO,
  type HangameSubmitResponseDTO,
  type JamoBankTile,
  type UserStatsDTO,
} from '@triolingo/shared';
import { api } from '../lib/api';
import { playArcadeSfx } from '../lib/call-audio';
import { appendDubeolsikJamo, backspaceDubeolsik } from '../lib/hangul-keyboard';
import { speakText } from '../lib/speech';
import { HangulKeyboard } from './HangulKeyboard';
import { HangameSandboxView } from './HangameSandboxView';

interface HangamePageProps {
  onStatsUpdated: (stats: UserStatsDTO) => void;
  focusTargets?: string[];
  onClearFocus?: () => void;
  onActiveGameChange?: (active: boolean) => void;
}

const MODE_META: Record<
  HangameMode,
  { title: string; koLabel: string; description: string }
> = {
  jamo_rush: {
    title: 'Jamo Rush',
    koLabel: '자모 조합',
    description: 'Assemble Hangul syllables from shuffled Jamo pieces or type them.',
  },
  hangul_blaster: {
    title: 'Hangul Blaster',
    koLabel: '한글 타자',
    description: 'Race the clock by typing Hangul or choosing 1-4 rapid translations.',
  },
  particle_quiz: {
    title: 'Particle Quiz',
    koLabel: '조사 퀴즈',
    description: 'Pick the right Korean topic, subject, or object particle for each blank.',
  },
};

const DIFFICULTY_META: Record<HangameDifficulty, { label: string; multiplier: string }> = {
  beginner: { label: 'Beginner', multiplier: '1.0x XP' },
  intermediate: { label: 'Intermediate', multiplier: '1.25x XP' },
  advanced: { label: 'Advanced', multiplier: '1.5x XP' },
};

type GameStage = 'lobby' | 'loading' | 'playing' | 'submitting' | 'summary';

function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export const HangamePage: React.FC<HangamePageProps> = ({
  onStatsUpdated,
  focusTargets = [],
  onClearFocus,
  onActiveGameChange,
}) => {
  const [surface, setSurface] = useState<'sandbox' | 'arcade'>('sandbox');
  const [mode, setMode] = useState<HangameMode>('jamo_rush');
  const [difficulty, setDifficulty] = useState<HangameDifficulty>('beginner');
  const [blasterSubmode, setBlasterSubmode] = useState<'type' | 'blitz'>('type');
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [showKeyboard, setShowKeyboard] = useState(false);

  const [scoresData, setScoresData] = useState<HangameScoresResponseDTO | null>(null);
  const [loadingScores, setLoadingScores] = useState(true);
  const [scoresError, setScoresError] = useState<string | null>(null);

  const [stage, setStage] = useState<GameStage>('lobby');
  const [session, setSession] = useState<HangameSessionResponseDTO | null>(null);
  const [promptIndex, setPromptIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [results, setResults] = useState<HangameRoundResultItem[]>([]);

  // Active prompt interaction state
  const [typedInput, setTypedInput] = useState('');
  const [placedTiles, setPlacedTiles] = useState<JamoBankTile[]>([]);
  const [feedback, setFeedback] = useState<{
    correct: boolean;
    message: string;
    expected: string;
  } | null>(null);
  const [submitResult, setSubmitResult] = useState<HangameSubmitResponseDTO | null>(null);
  const [gameError, setGameError] = useState<string | null>(null);

  const composingRef = useRef(false);
  const promptStartedAtRef = useRef<number>(Date.now());
  const finishedRef = useRef(false);
  const scoreRef = useRef(0);
  const maxComboRef = useRef(0);
  const resultsRef = useRef<HangameRoundResultItem[]>([]);
  const elapsedRef = useRef(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    scoreRef.current = score;
  }, [score]);
  useEffect(() => {
    maxComboRef.current = maxCombo;
  }, [maxCombo]);
  useEffect(() => {
    resultsRef.current = results;
  }, [results]);
  useEffect(() => {
    elapsedRef.current = elapsedSec;
  }, [elapsedSec]);

  const loadScores = useCallback(async () => {
    setLoadingScores(true);
    setScoresError(null);
    try {
      const data = await api.getHangameScores();
      setScoresData(data);
    } catch (err) {
      setScoresError(
        err instanceof Error ? err.message : 'Unable to load Hangame scores'
      );
    } finally {
      setLoadingScores(false);
    }
  }, []);

  useEffect(() => {
    void loadScores();
  }, [loadScores]);

  // Automatically bring user to Infinite Sandbox when weak-spot drill targets arrive
  useEffect(() => {
    if (focusTargets.length > 0) {
      setSurface('sandbox');
    }
  }, [focusTargets]);

  const playSound = useCallback(
    (kind: 'hit' | 'miss' | 'levelup') => {
      if (sfxEnabled) playArcadeSfx(kind);
    },
    [sfxEnabled]
  );

  const finishRound = useCallback(
    async (activeSession: HangameSessionResponseDTO) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setStage('submitting');
      setGameError(null);

      const finalResults = resultsRef.current;
      const cleared = finalResults.filter((r) => r.isCorrect).length;
      const total = Math.max(1, finalResults.length || activeSession.prompts.length);
      const accuracyPercent = Math.round((cleared / total) * 100);

      try {
        const res = await api.submitHangameScore({
          sessionId: activeSession.sessionId,
          courseId: KOREAN_COURSE_ID,
          mode: activeSession.mode,
          difficulty: activeSession.difficulty,
          score: scoreRef.current,
          maxCombo: maxComboRef.current,
          itemsCleared: cleared,
          accuracyPercent,
          durationSeconds: Math.max(1, elapsedRef.current),
          results: finalResults,
        });
        setSubmitResult(res);
        onStatsUpdated(res.stats);
        if (res.isPersonalBest) playSound('levelup');
        setStage('summary');
        void loadScores();
      } catch (err) {
        setGameError(
          err instanceof Error ? err.message : 'Could not save round score.'
        );
        setStage('summary');
      }
    },
    [loadScores, onStatsUpdated, playSound]
  );

  // Countdown timer
  useEffect(() => {
    if (stage !== 'playing' || !session) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          void finishRound(session);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [finishRound, session, stage]);

  const startRound = async () => {
    setStage('loading');
    setGameError(null);
    setSubmitResult(null);
    setFeedback(null);
    setTypedInput('');
    setPlacedTiles([]);
    setResults([]);
    resultsRef.current = [];
    setScore(0);
    scoreRef.current = 0;
    setCombo(0);
    setMaxCombo(0);
    maxComboRef.current = 0;
    setPromptIndex(0);
    setElapsedSec(0);
    elapsedRef.current = 0;
    finishedRef.current = false;

    try {
      const nextSession = await api.getHangameSession({
        mode,
        difficulty,
        limit: 10,
      });
      if (!nextSession.prompts.length) {
        setGameError('No Hangame prompts returned. Ensure course-ko vocabulary is seeded.');
        setStage('lobby');
        return;
      }
      setSession(nextSession);
      setTimeLeft(nextSession.timeLimitSeconds);
      promptStartedAtRef.current = Date.now();
      setStage('playing');
      speakText(nextSession.prompts[0].targetHangul, KOREAN_SPEECH_LOCALE, 1.0);
    } catch (err) {
      setGameError(
        err instanceof Error ? err.message : 'Unable to start Hangame session.'
      );
      setStage('lobby');
    }
  };

  const currentPrompt: HangamePromptDTO | null =
    session && session.prompts[promptIndex] ? session.prompts[promptIndex] : null;

  const jamoBankTiles: JamoBankTile[] = React.useMemo(
    () => createJamoBank(currentPrompt?.jamoPieces ?? []),
    [currentPrompt?.id, currentPrompt?.jamoPieces]
  );

  useEffect(() => {
    onActiveGameChange?.(stage === 'playing');
    return () => onActiveGameChange?.(false);
  }, [stage, onActiveGameChange]);

  useEffect(() => {
    setPlacedTiles([]);
  }, [currentPrompt?.id]);

  const advanceToNext = useCallback(
    (activeSession: HangameSessionResponseDTO, nextIdx: number) => {
      setFeedback(null);
      setTypedInput('');
      setPlacedTiles([]);
      if (nextIdx >= activeSession.prompts.length) {
        void finishRound(activeSession);
        return;
      }
      setPromptIndex(nextIdx);
      promptStartedAtRef.current = Date.now();
      speakText(activeSession.prompts[nextIdx].targetHangul, KOREAN_SPEECH_LOCALE, 1.0);
      window.setTimeout(() => inputRef.current?.focus(), 40);
    },
    [finishRound]
  );

  const evaluateSubmission = useCallback(
    (rawAnswer: string) => {
      if (!session || !currentPrompt || feedback || stage !== 'playing') return;
      const trimmed = rawAnswer.normalize('NFC').trim();
      if (!trimmed) return;

      const evalResult = evaluateKoreanAnswer(
        trimmed,
        currentPrompt.correctAnswer,
        currentPrompt.acceptedAnswers ?? []
      );
      const isCorrect =
        evalResult.isCorrect ||
        trimmed === currentPrompt.correctAnswer.normalize('NFC').trim();

      const responseTimeMs = Math.max(0, Date.now() - promptStartedAtRef.current);
      const item: HangameRoundResultItem = {
        promptId: currentPrompt.id,
        userAnswer: trimmed,
        isCorrect,
        responseTimeMs,
      };
      const nextResults = [...resultsRef.current, item];
      resultsRef.current = nextResults;
      setResults(nextResults);

      if (isCorrect) {
        const nextCombo = combo + 1;
        const speedBonus = responseTimeMs < 3500 ? 40 : responseTimeMs < 7000 ? 20 : 0;
        const diffBonus =
          difficulty === 'advanced' ? 40 : difficulty === 'intermediate' ? 20 : 0;
        const delta = 100 + nextCombo * 15 + speedBonus + diffBonus;
        const nextScore = scoreRef.current + delta;

        setCombo(nextCombo);
        setMaxCombo((prev) => {
          const val = Math.max(prev, nextCombo);
          maxComboRef.current = val;
          return val;
        });
        setScore(nextScore);
        scoreRef.current = nextScore;
        playSound('hit');

        const note = evalResult.isSpacingHint
          ? 'Correct (check Korean spacing next time).'
          : evalResult.isJamoTypoHint
            ? 'Accepted with minor Jamo typo hint.'
            : `Correct (+${delta} pts).`;
        setFeedback({
          correct: true,
          message: note,
          expected: currentPrompt.correctAnswer,
        });
      } else {
        setCombo(0);
        playSound('miss');
        setFeedback({
          correct: false,
          message: 'Not quite. Study the Hangul spelling below.',
          expected: currentPrompt.correctAnswer,
        });
      }

      const nextIndex = promptIndex + 1;
      window.setTimeout(() => {
        if (!finishedRef.current) {
          advanceToNext(session, nextIndex);
        }
      }, isCorrect ? 650 : 1150);
    },
    [advanceToNext, combo, currentPrompt, difficulty, feedback, playSound, promptIndex, session, stage]
  );

  // Keyboard shortcuts: Space replays audio when not typing; 1-4 select choices
  useEffect(() => {
    if (stage !== 'playing' || !currentPrompt) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (composingRef.current || e.isComposing) return;
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if (e.code === 'Space' && !inInput) {
        e.preventDefault();
        speakText(currentPrompt.targetHangul, KOREAN_SPEECH_LOCALE, 1.0);
        return;
      }

      const hasChoiceGrid =
        (currentPrompt.mode === 'particle_quiz' ||
          (currentPrompt.mode === 'hangul_blaster' && blasterSubmode === 'blitz')) &&
        currentPrompt.options &&
        currentPrompt.options.length > 0;

      if (
        e.key === 'Backspace' &&
        !inInput &&
        !feedback &&
        currentPrompt.mode === 'jamo_rush' &&
        placedTiles.length > 0
      ) {
        e.preventDefault();
        const popped = popLastJamoTile(placedTiles);
        setPlacedTiles(popped.placed);
        setTypedInput(popped.text);
        return;
      }

      if (hasChoiceGrid && !inInput && !feedback) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < (currentPrompt.options?.length ?? 0)) {
          e.preventDefault();
          const chosen = currentPrompt.options?.[idx];
          if (chosen) evaluateSubmission(chosen);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [blasterSubmode, currentPrompt, evaluateSubmission, feedback, placedTiles, stage]);

  const handleTapJamoTile = (tile: JamoBankTile) => {
    if (feedback || placedTiles.some((t) => t.id === tile.id)) return;
    const next = placeJamoTile(placedTiles, tile);
    setPlacedTiles(next.placed);
    setTypedInput(next.text);
  };

  const handleRemovePlacedTile = (tileId: string) => {
    if (feedback) return;
    const next = removeJamoTileById(placedTiles, tileId);
    setPlacedTiles(next.placed);
    setTypedInput(next.text);
  };

  const handleBackspaceJamo = () => {
    if (feedback) return;
    if (placedTiles.length > 0) {
      const popped = popLastJamoTile(placedTiles);
      setPlacedTiles(popped.placed);
      setTypedInput(popped.text);
    } else {
      setTypedInput((prev) => backspaceDubeolsik(prev));
    }
  };

  const targetSyllables = currentPrompt
    ? Array.from(currentPrompt.targetHangul.normalize('NFC')).filter((c) => c.trim().length > 0)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            Hangame Korean Studio
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Infinite 3-mode dictation & tracing sandbox plus timed Hangul arcade drills.
          </p>
        </div>
        <div role="tablist" aria-label="Hangame mode group" className="flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
          <button
            type="button"
            role="tab"
            aria-selected={surface === 'sandbox'}
            onClick={() => {
              if (surface !== 'sandbox' && stage === 'playing') {
                setStage('lobby');
                setSession(null);
              }
              setSurface('sandbox');
            }}
            className={`min-h-[40px] px-3.5 rounded-md text-xs font-semibold transition ${
              surface === 'sandbox'
                ? 'bg-[var(--accent-indigo-fill)] text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Infinite Sandbox
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={surface === 'arcade'}
            onClick={() => {
              setSurface('arcade');
              void loadScores();
            }}
            className={`min-h-[40px] px-3.5 rounded-md text-xs font-semibold transition ${
              surface === 'arcade'
                ? 'bg-[var(--accent-indigo-fill)] text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Timed Arcade
          </button>
        </div>
      </div>

      {surface === 'sandbox' ? (
        <HangameSandboxView
          onStatsUpdated={onStatsUpdated}
          focusTargets={focusTargets}
          onClearFocus={onClearFocus}
        />
      ) : (
        <>
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="space-y-1">
          <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
            Timed Hangul Arcade
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Train syllable assembly, typing speed, and Korean particles. Press{' '}
            <kbd className="px-1.5 py-0.5 rounded border border-[var(--border-subtle)] font-mono-num text-[11px]">
              Space
            </kbd>{' '}
            to replay audio and{' '}
            <kbd className="px-1.5 py-0.5 rounded border border-[var(--border-subtle)] font-mono-num text-[11px]">
              1-4
            </kbd>{' '}
            for choices.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSfxEnabled((prev) => !prev)}
          aria-pressed={sfxEnabled}
          className="min-h-[44px] px-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          {sfxEnabled ? (
            <Volume2 className="w-4 h-4 text-[var(--accent-jade)]" aria-hidden="true" />
          ) : (
            <VolumeX className="w-4 h-4 text-[var(--text-secondary)]" aria-hidden="true" />
          )}
          <span>SFX {sfxEnabled ? 'on' : 'off'}</span>
        </button>
      </div>

      {gameError && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] px-4 py-3 text-xs text-[var(--accent-coral)]"
        >
          {gameError}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] items-start">
        {/* Main Playfield */}
        <section className="editorial-card rounded-2xl p-5 sm:p-6 space-y-6">
          {stage === 'lobby' && (
            <>
              <div className="space-y-2.5">
                <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
                  Select game mode
                </h2>
                <div className="grid gap-3 sm:grid-cols-3">
                  {HANGAME_MODES.map((m) => {
                    const meta = MODE_META[m];
                    const active = mode === m;
                    const best = scoresData?.modeHighScores[m] ?? 0;
                    return (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setMode(m)}
                        className={`min-h-[44px] p-4 rounded-xl border text-left space-y-1.5 transition ${
                          active
                            ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[var(--text-primary)]">
                            {meta.title}
                          </span>
                          <span className="font-hangul text-xs text-[var(--text-secondary)]">
                            {meta.koLabel}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {meta.description}
                        </p>
                        <p className="font-mono-num text-[11px] text-[var(--accent-indigo)] pt-1">
                          Best: {best} pts
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {mode === 'hangul_blaster' && (
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-[var(--text-secondary)]">
                    Input style
                  </span>
                  <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1">
                    <button
                      type="button"
                      aria-pressed={blasterSubmode === 'type'}
                      onClick={() => setBlasterSubmode('type')}
                      className={`min-h-[40px] px-3.5 rounded-md text-xs font-medium ${
                        blasterSubmode === 'type'
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      Type Hangul
                    </button>
                    <button
                      type="button"
                      aria-pressed={blasterSubmode === 'blitz'}
                      onClick={() => setBlasterSubmode('blitz')}
                      className={`min-h-[40px] px-3.5 rounded-md text-xs font-medium ${
                        blasterSubmode === 'blitz'
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                          : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      Blitz Choices (1-4)
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
                  Difficulty
                </h2>
                <div className="grid grid-cols-3 gap-2">
                  {HANGAME_DIFFICULTIES.map((diff) => {
                    const active = difficulty === diff;
                    return (
                      <button
                        key={diff}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setDifficulty(diff)}
                        className={`min-h-[44px] px-3 py-2 rounded-lg border text-left transition ${
                          active
                            ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          {DIFFICULTY_META[diff].label}
                        </p>
                        <p className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                          {DIFFICULTY_META[diff].multiplier}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={() => void startRound()}
                className="w-full sm:w-auto min-h-[48px] px-6 rounded-lg bg-[var(--accent-indigo)] text-white dark:text-[#121211] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:opacity-90 transition"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Start {MODE_META[mode].title}</span>
              </button>
            </>
          )}

          {stage === 'loading' && (
            <div className="py-16 text-center space-y-2">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Preparing Hangul prompt deck...
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Loading {MODE_META[mode].title} ({DIFFICULTY_META[difficulty].label}).
              </p>
            </div>
          )}

          {stage === 'playing' && session && currentPrompt && (
            <div className="space-y-5">
              {/* HUD Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)] font-mono-num text-xs">
                <div className="flex items-center gap-4">
                  <span>
                    <span className="text-[var(--text-secondary)]">Q </span>
                    <strong className="text-[var(--text-primary)]">
                      {promptIndex + 1}/{session.prompts.length}
                    </strong>
                  </span>
                  <span>
                    <span className="text-[var(--text-secondary)]">Score </span>
                    <strong className="text-[var(--accent-indigo)]">{score}</strong>
                  </span>
                  <span>
                    <span className="text-[var(--text-secondary)]">Combo </span>
                    <strong className="text-[var(--accent-jade)]">{combo}x</strong>
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`px-2.5 py-1 rounded-md border font-semibold ${
                      timeLeft <= 10
                        ? 'border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-[var(--accent-coral)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                    }`}
                  >
                    {formatSeconds(timeLeft)}
                  </span>
                  <button
                    type="button"
                    onClick={() => void finishRound(session)}
                    className="min-h-[36px] px-2.5 rounded-md border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-sans text-xs"
                  >
                    Finish early
                  </button>
                </div>
              </div>

              {/* Prompt Card */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 p-5 sm:p-6 space-y-3 text-center">
                <div className="flex items-center justify-center gap-2 text-xs text-[var(--text-secondary)]">
                  <span>{MODE_META[currentPrompt.mode].title}</span>
                  <span>/</span>
                  <span className="font-hangul">{MODE_META[currentPrompt.mode].koLabel}</span>
                </div>

                <p className="font-hangul text-2xl sm:text-3xl font-bold text-[var(--text-primary)] leading-snug">
                  {currentPrompt.mode === 'jamo_rush'
                    ? currentPrompt.translation
                    : currentPrompt.mode === 'hangul_blaster' && blasterSubmode === 'type'
                      ? currentPrompt.translation
                      : currentPrompt.prompt}
                </p>

                {currentPrompt.romanization && (
                  <p className="font-mono-num text-xs text-[var(--text-secondary)]">
                    {currentPrompt.romanization}
                  </p>
                )}

                {currentPrompt.hint && (
                  <p className="text-xs text-[var(--accent-ochre)]">{currentPrompt.hint}</p>
                )}

                <button
                  type="button"
                  onClick={() =>
                    speakText(currentPrompt.targetHangul, KOREAN_SPEECH_LOCALE, 1.0)
                  }
                  className="min-h-[40px] px-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 hover:border-[var(--accent-indigo)]"
                >
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                  <span>Play audio (Space)</span>
                </button>
              </div>

              {/* Mode 1: Jamo Rush character boxes + shuffled pieces */}
              {currentPrompt.mode === 'jamo_rush' && (
                <div className="space-y-4">
                  {/* Character boxes showing live IME / composed syllables */}
                  <div
                    className="flex flex-wrap items-center justify-center gap-2"
                    aria-label="Hangul syllable boxes"
                  >
                    {targetSyllables.map((_, i) => {
                      const char = typedInput.normalize('NFC')[i] ?? '';
                      const decomposed = char ? decomposeHangulSyllable(char) : null;
                      return (
                        <div
                          key={i}
                          className={`w-14 h-16 rounded-xl border flex flex-col items-center justify-center ${
                            char
                              ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)]'
                              : 'border-[var(--border-strong)] bg-[var(--bg-surface)]'
                          }`}
                        >
                          <span className="font-hangul text-2xl font-bold text-[var(--text-primary)] leading-none">
                            {char || '_'}
                          </span>
                          {decomposed && (
                            <span className="font-mono-num text-[10px] text-[var(--text-secondary)] mt-1">
                              {composeHangulSyllable(
                                decomposed.initial,
                                decomposed.medial,
                                decomposed.final
                              )
                                ? `${decomposed.initial}${decomposed.medial}${decomposed.final}`
                                : ''}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Shuffled Jamo bank (unique tile IDs restore exact slot on backspace/tap) */}
                  {jamoBankTiles.length > 0 && (
                    <div className="space-y-3">
                      {placedTiles.length > 0 && (
                        <div className="flex flex-wrap items-center justify-center gap-1.5" aria-label="Placed Jamo tiles">
                          {placedTiles.map((tile) => (
                            <button
                              key={tile.id}
                              type="button"
                              disabled={Boolean(feedback)}
                              onClick={() => handleRemovePlacedTile(tile.id)}
                              title="Click to return tile to bank"
                              className="min-h-[36px] min-w-[36px] px-2.5 rounded-md border border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)] font-hangul text-sm font-semibold hover:border-[var(--accent-coral)]"
                            >
                              {tile.jamo}
                            </button>
                          ))}
                        </div>
                      )}
                      <p className="text-xs text-[var(--text-secondary)] text-center">
                        Tap Jamo pieces in order, click a placed tile or press Backspace to return it.
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        {jamoBankTiles.map((tile) => {
                          const used = placedTiles.some((t) => t.id === tile.id);
                          return (
                            <button
                              key={tile.id}
                              type="button"
                              disabled={used || Boolean(feedback)}
                              onClick={() => handleTapJamoTile(tile)}
                              className={`min-w-[44px] min-h-[44px] px-3 rounded-lg border font-hangul text-lg font-semibold transition ${
                                used
                                  ? 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] opacity-35'
                                  : 'border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--accent-indigo)] text-[var(--text-primary)]'
                              }`}
                            >
                              {tile.jamo}
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          disabled={!typedInput || Boolean(feedback)}
                          onClick={handleBackspaceJamo}
                          aria-label="Remove last Jamo"
                          className="min-w-[44px] min-h-[44px] px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--accent-coral)] inline-flex items-center justify-center disabled:opacity-45"
                        >
                          <Delete className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Choice Grid (Particle Quiz or Blaster Blitz) */}
              {(currentPrompt.mode === 'particle_quiz' ||
                (currentPrompt.mode === 'hangul_blaster' && blasterSubmode === 'blitz')) &&
                currentPrompt.options && (
                  <div className="grid grid-cols-2 gap-3">
                    {currentPrompt.options.map((opt, idx) => (
                      <button
                        key={`${opt}-${idx}`}
                        type="button"
                        disabled={Boolean(feedback)}
                        onClick={() => evaluateSubmission(opt)}
                        className="min-h-[56px] px-4 py-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--accent-indigo)] hover:bg-[var(--accent-indigo-soft)]/50 text-left flex items-center justify-between gap-2 transition disabled:opacity-60"
                      >
                        <span className="font-hangul text-lg font-semibold text-[var(--text-primary)]">
                          {opt}
                        </span>
                        <span className="font-mono-num text-[11px] px-1.5 py-0.5 rounded border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                          {idx + 1}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

              {/* IME-Safe Typing Input (Jamo Rush & Hangul Blaster Type mode) */}
              {(currentPrompt.mode === 'jamo_rush' ||
                (currentPrompt.mode === 'hangul_blaster' && blasterSubmode === 'type')) && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                    <label htmlFor="hangame-input" className="font-medium">
                      Type Hangul answer
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowKeyboard((prev) => !prev)}
                      aria-pressed={showKeyboard}
                      className="min-h-[36px] px-2.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[11px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5"
                    >
                      <Keyboard className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{showKeyboard ? 'Hide 두벌식' : '두벌식 Keys'}</span>
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <input
                      ref={inputRef}
                      id="hangame-input"
                      type="text"
                      value={typedInput}
                      disabled={Boolean(feedback)}
                      placeholder="여기에 한글로 입력하세요"
                      onChange={(e) => setTypedInput(e.target.value)}
                      onCompositionStart={() => {
                        composingRef.current = true;
                      }}
                      onCompositionUpdate={() => {
                        composingRef.current = true;
                      }}
                      onCompositionEnd={(e) => {
                        composingRef.current = false;
                        setTypedInput(e.currentTarget.value.normalize('NFC'));
                      }}
                      onKeyDown={(e) => {
                        if (
                          e.key === 'Enter' &&
                          !e.nativeEvent.isComposing &&
                          !composingRef.current
                        ) {
                          e.preventDefault();
                          evaluateSubmission(typedInput);
                        }
                      }}
                      className="flex-1 min-w-0 min-h-[46px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 font-hangul text-base text-[var(--text-primary)]"
                    />
                    <button
                      type="button"
                      disabled={Boolean(feedback) || !typedInput.trim()}
                      onClick={() => evaluateSubmission(typedInput)}
                      className="min-h-[46px] px-5 rounded-lg bg-[var(--accent-indigo)] text-white dark:text-[#121211] text-sm font-semibold shrink-0 disabled:opacity-45"
                    >
                      Check
                    </button>
                  </div>

                  {showKeyboard && (
                    <HangulKeyboard
                      value={typedInput}
                      onChange={setTypedInput}
                      onSubmit={() => evaluateSubmission(typedInput)}
                      disabled={Boolean(feedback)}
                    />
                  )}
                </div>
              )}

              {/* Answer Feedback */}
              {feedback && (
                <div
                  role="status"
                  className={`rounded-xl border px-4 py-3 text-xs flex items-start gap-2.5 ${
                    feedback.correct
                      ? 'border-[var(--accent-jade)] bg-[var(--accent-jade-soft)] text-[var(--accent-jade)]'
                      : 'border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-[var(--accent-coral)]'
                  }`}
                >
                  {feedback.correct ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : (
                    <XCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <div className="space-y-0.5">
                    <p className="font-semibold">{feedback.message}</p>
                    <p className="font-hangul text-sm text-[var(--text-primary)]">
                      Answer: <strong>{feedback.expected}</strong>
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {stage === 'submitting' && (
            <div className="py-16 text-center space-y-2">
              <p className="text-sm font-medium text-[var(--text-primary)]">
                Saving your Hangame score...
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Computing XP and updating leaderboard rankings.
              </p>
            </div>
          )}

          {stage === 'summary' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                    Round complete
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {MODE_META[mode].title} ({DIFFICULTY_META[difficulty].label})
                  </p>
                </div>
                {submitResult?.isPersonalBest && (
                  <span className="px-3 py-1 rounded-md border border-[var(--accent-ochre)] bg-[var(--accent-ochre-soft)] text-xs font-semibold text-[var(--accent-ochre)] inline-flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                    Personal Best
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                  <p className="text-[11px] text-[var(--text-secondary)]">Score</p>
                  <p className="font-mono-num text-2xl font-semibold text-[var(--accent-indigo)]">
                    {score}
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                  <p className="text-[11px] text-[var(--text-secondary)]">XP earned</p>
                  <p className="font-mono-num text-2xl font-semibold text-[var(--accent-jade)]">
                    +{submitResult?.xpEarned ?? 0}
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                  <p className="text-[11px] text-[var(--text-secondary)]">Max combo</p>
                  <p className="font-mono-num text-2xl font-semibold text-[var(--text-primary)]">
                    {maxCombo}x
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                  <p className="text-[11px] text-[var(--text-secondary)]">Accuracy</p>
                  <p className="font-mono-num text-2xl font-semibold text-[var(--text-primary)]">
                    {submitResult?.gameScore.accuracyPercent ??
                      Math.round(
                        (results.filter((r) => r.isCorrect).length /
                          Math.max(1, results.length)) *
                          100
                      )}
                    %
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void startRound()}
                  className="min-h-[44px] px-5 rounded-lg bg-[var(--accent-indigo)] text-white dark:text-[#121211] text-xs font-semibold inline-flex items-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  Play again
                </button>
                <button
                  type="button"
                  onClick={() => setStage('lobby')}
                  className="min-h-[44px] px-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--text-primary)]"
                >
                  Change mode
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Right Rail: Leaderboard & Recent Runs */}
        <aside className="space-y-4">
          <div className="editorial-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
                Leaderboard
              </h2>
              <button
                type="button"
                onClick={() => void loadScores()}
                aria-label="Refresh leaderboard"
                className="min-h-[36px] min-w-[36px] rounded-md border border-[var(--border-subtle)] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {loadingScores ? (
              <p className="text-xs text-[var(--text-secondary)]">Loading rankings...</p>
            ) : scoresError ? (
              <p className="text-xs text-[var(--accent-coral)]">{scoresError}</p>
            ) : !scoresData || scoresData.leaderboard.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                No Hangame runs recorded yet in this bucket. Finish a round to claim #1.
              </p>
            ) : (
              <ol className="space-y-2">
                {scoresData.leaderboard.slice(0, 8).map((entry) => (
                  <li
                    key={`${entry.userId}-${entry.rank}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono-num font-semibold text-[var(--text-secondary)] w-5">
                        #{entry.rank}
                      </span>
                      <span
                        className="w-6 h-6 rounded-md text-white text-[10px] font-bold flex items-center justify-center shrink-0"
                        style={{ backgroundColor: entry.avatarColor }}
                      >
                        {entry.displayName.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-[var(--text-primary)] truncate">
                          {entry.displayName}
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)] truncate">
                          {MODE_META[entry.mode]?.title ?? entry.mode}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono-num font-semibold text-[var(--accent-indigo)] shrink-0">
                      {entry.score}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className="editorial-card rounded-2xl p-5 space-y-3">
            <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
              Your recent runs
            </h2>

            {!scoresData || scoresData.recentScores.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                No completed rounds yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {scoresData.recentScores.slice(0, 5).map((run) => (
                  <li
                    key={run.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[var(--text-primary)] truncate">
                        {MODE_META[run.mode]?.title ?? run.mode}
                      </p>
                      <p className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                        {run.accuracyPercent}% acc, {run.maxCombo}x combo
                      </p>
                    </div>
                    <div className="text-right font-mono-num shrink-0">
                      <p className="font-semibold text-[var(--text-primary)]">{run.score}</p>
                      <p className="text-[11px] text-[var(--accent-jade)]">+{run.xpEarned} XP</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
        </>
      )}
    </div>
  );
};
