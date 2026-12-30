import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Keyboard,
  RefreshCw,
  RotateCw,
  Search,
  Volume2,
} from 'lucide-react';
import {
  HANJA_ROOTS,
  analyzeKoreanPronunciation,
  calculateSm2,
  evaluateKoreanAnswer,
  evaluateTypedAnswer,
  isHangulChar,
  type CourseDTO,
  type SrsReviewMode,
  type UserStatsDTO,
  type VocabularyItemDTO,
} from '@triolingo/shared';
import { api } from '../lib/api';
import { playKoreanAudio } from '../lib/speech';
import { BookmarkPinButton } from './BookmarkPinButton';
import { HangulKeyboard } from './HangulKeyboard';

interface SrsReviewHubProps {
  courses: CourseDTO[];
  activeCourseId: string;
  onStatsUpdated: (stats: UserStatsDTO) => void;
  onOpenHangame?: () => void;
  onOpenLearn?: () => void;
}

const SPEED_OPTIONS: ReadonlyArray<0.6 | 0.8 | 1.0> = [0.6, 0.8, 1.0];

function findHanjaForTerm(term: string) {
  const clean = term.normalize('NFC').trim();
  return HANJA_ROOTS.find((h) => clean === h.word || clean.includes(h.word)) ?? null;
}

export const SrsReviewHub: React.FC<SrsReviewHubProps> = ({
  courses,
  activeCourseId,
  onStatsUpdated,
  onOpenHangame,
  onOpenLearn,
}) => {
  const [selectedCourseId, setSelectedCourseId] = useState(activeCourseId);
  const [mode, setMode] = useState<SrsReviewMode>('flashcard');
  const [tab, setTab] = useState<'review' | 'lexicon'>('review');
  const [speed, setSpeed] = useState<0.6 | 0.8 | 1.0>(0.8);
  const [showKeyboard, setShowKeyboard] = useState(false);

  const [dueItems, setDueItems] = useState<VocabularyItemDTO[]>([]);
  const [upcomingItems, setUpcomingItems] = useState<VocabularyItemDTO[]>([]);
  const [allVocab, setAllVocab] = useState<VocabularyItemDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [flipped, setFlipped] = useState(false);
  const [dictationInput, setDictationInput] = useState('');
  const [dictationResult, setDictationResult] = useState<{
    isCorrect: boolean;
    hint?: string;
  } | null>(null);
  const [rapidChoice, setRapidChoice] = useState<string | null>(null);
  const [sessionReviewed, setSessionReviewed] = useState(0);
  const [practiceUpcoming, setPracticeUpcoming] = useState(false);
  const [grading, setGrading] = useState(false);

  const composingRef = useRef(false);
  const stopAudioRef = useRef<(() => void) | null>(null);

  const selectedCourse =
    courses.find((c) => c.id === selectedCourseId) ?? courses[0];

  const loadQueue = useCallback(async (courseId: string) => {
    setLoading(true);
    setError(null);
    try {
      const [queue, vocab] = await Promise.all([
        api.getSrsQueue(courseId),
        api.getCourseVocabulary(courseId),
      ]);
      setDueItems(queue.dueItems);
      setUpcomingItems(queue.upcomingItems);
      setAllVocab(vocab);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load review queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQueue(selectedCourseId);
    return () => stopAudioRef.current?.();
  }, [loadQueue, selectedCourseId]);

  const activeQueue = dueItems.length > 0 ? dueItems : practiceUpcoming ? upcomingItems : [];
  const currentCard = activeQueue[0];

  const nextDueLabel = useMemo(() => {
    const dated = upcomingItems
      .map((i) => i.srsState?.nextReviewAt)
      .filter((d): d is string => Boolean(d))
      .sort();
    if (dated.length === 0) return 'No scheduled reviews yet';
    const d = new Date(dated[0]);
    return Number.isFinite(d.getTime()) ? d.toLocaleString() : 'Scheduled soon';
  }, [upcomingItems]);

  useEffect(() => {
    setFlipped(false);
    setDictationInput('');
    setDictationResult(null);
    setRapidChoice(null);
  }, [currentCard?.id, mode]);

  const playCardAudio = useCallback(
    (text: string, rate = speed) => {
      stopAudioRef.current?.();
      stopAudioRef.current = playKoreanAudio(text, { rate });
    },
    [speed]
  );

  const pronunciation = useMemo(() => {
    if (!currentCard || !Array.from(currentCard.term).some((ch) => isHangulChar(ch))) {
      return null;
    }
    return analyzeKoreanPronunciation(currentCard.term);
  }, [currentCard]);

  const hanjaMatch = useMemo(() => {
    if (!currentCard) return null;
    return findHanjaForTerm(currentCard.term);
  }, [currentCard]);

  const rapidOptions = useMemo(() => {
    if (!currentCard || allVocab.length === 0) return [];
    const distractors = allVocab
      .filter((v) => v.id !== currentCard.id)
      .slice(0, 3)
      .map((v) => v.translation);
    return [currentCard.translation, ...distractors].sort((a, b) =>
      a.localeCompare(b)
    );
  }, [currentCard, allVocab]);

  const handleGrade = useCallback(
    async (quality: number) => {
      if (!currentCard || grading) return;
      const ratedId = currentCard.id;
      setGrading(true);
      setError(null);
      try {
        const res = await api.submitSrsReview({
          vocabularyId: ratedId,
          quality,
          mode,
        });
        onStatsUpdated(res.stats);
        setSessionReviewed((n) => n + 1);
        // Immediately remove the rated card from the active local queue so it never loops
        setDueItems((prev) => prev.filter((item) => item.id !== ratedId));
        setUpcomingItems((prev) => {
          const rest = prev.filter((item) => item.id !== ratedId);
          const updatedItem: VocabularyItemDTO = {
            ...currentCard,
            srsState: res.srsState,
          };
          return [...rest, updatedItem];
        });
        if (dueItems.length <= 1 && dueItems.some((item) => item.id === ratedId)) {
          setPracticeUpcoming(false);
        }
        setFlipped(false);
        setDictationInput('');
        setDictationResult(null);
        setRapidChoice(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to save review rating.');
      } finally {
        setGrading(false);
      }
    },
    [currentCard, dueItems, grading, mode, onStatsUpdated]
  );

  const handleCheckDictation = useCallback(() => {
    if (!currentCard || dictationResult || !dictationInput.trim()) return;
    const isKorean = Array.from(currentCard.term).some((c) => isHangulChar(c));
    if (isKorean) {
      const check = evaluateKoreanAnswer(dictationInput, currentCard.term);
      setDictationResult({
        isCorrect: check.isCorrect,
        hint: check.isSpacingHint
          ? 'Accepted. Check Korean spacing.'
          : check.isJamoTypoHint
            ? 'Accepted with minor Jamo typo.'
            : undefined,
      });
    } else {
      const check = evaluateTypedAnswer(dictationInput, currentCard.term);
      setDictationResult({
        isCorrect: check.isCorrect,
        hint: check.hasTypoOrDiacriticHint ? 'Accepted. Mind the accents.' : undefined,
      });
    }
  }, [currentCard, dictationInput, dictationResult]);

  // Keyboard shortcuts: Space replays audio, Enter reveals/submits, 1-4 selects choice/grade
  useEffect(() => {
    if (tab !== 'review' || !currentCard) return;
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
        playCardAudio(currentCard.term);
        return;
      }

      if (mode === 'flashcard' && !inInput) {
        if (e.key === 'Enter' && !flipped) {
          e.preventDefault();
          setFlipped(true);
        } else if (flipped) {
          const gradeMap: Record<string, number> = { '1': 1, '2': 3, '3': 4, '4': 5 };
          if (gradeMap[e.key]) {
            e.preventDefault();
            void handleGrade(gradeMap[e.key]);
          }
        }
      } else if (mode === 'rapid_recall' && !inInput) {
        if (!rapidChoice) {
          const idx = Number(e.key) - 1;
          if (idx >= 0 && idx < rapidOptions.length) {
            e.preventDefault();
            setRapidChoice(rapidOptions[idx]);
          }
        } else if (e.key === 'Enter') {
          e.preventDefault();
          void handleGrade(rapidChoice === currentCard.translation ? 5 : 2);
        }
      } else if (mode === 'dictation' && e.key === 'Enter' && dictationResult) {
        e.preventDefault();
        void handleGrade(dictationResult.isCorrect ? (dictationResult.hint ? 3 : 5) : 1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentCard, dictationResult, flipped, handleGrade, mode, playCardAudio, rapidChoice, rapidOptions, tab]);

  const filteredVocab = allVocab.filter(
    (v) =>
      v.term.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.translation.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.phonetic.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            Anki Flashcards & Recall
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Spaced repetition with sound-rule hints, Hanja roots, and 0.6x to 1.0x audio.
            Shortcuts: <kbd className="font-mono-num px-1.5 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[11px]">Space</kbd> play,{' '}
            <kbd className="font-mono-num px-1.5 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[11px]">1-4</kbd> rate or choose.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Speed control */}
          <div
            className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5"
            role="group"
            aria-label="Audio playback speed"
          >
            {SPEED_OPTIONS.map((rate) => (
              <button
                key={rate}
                type="button"
                aria-pressed={speed === rate}
                onClick={() => {
                  setSpeed(rate);
                  if (currentCard) playCardAudio(currentCard.term, rate);
                }}
                className={`min-h-[38px] px-2.5 rounded-md font-mono-num text-xs font-medium transition ${
                  speed === rate
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                    : 'text-[var(--text-secondary)] border border-transparent'
                }`}
              >
                {rate}x
              </button>
            ))}
          </div>

          {courses.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {courses.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCourseId(c.id)}
                  className={`min-h-[40px] px-3 rounded-lg border text-xs font-medium transition ${
                    selectedCourseId === c.id
                      ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="editorial-card p-4">
          <p className="text-xs text-[var(--text-secondary)]">Due now</p>
          <p className="font-mono-num text-2xl font-semibold text-[var(--accent-coral)] mt-0.5">
            {dueItems.length} cards
          </p>
        </div>
        <div className="editorial-card p-4">
          <p className="text-xs text-[var(--text-secondary)]">Course deck</p>
          <p className="font-mono-num text-2xl font-semibold text-[var(--text-primary)] mt-0.5">
            {allVocab.length} words
          </p>
        </div>
        <div className="editorial-card p-4">
          <p className="text-xs text-[var(--text-secondary)]">Reviewed this session</p>
          <p className="font-mono-num text-2xl font-semibold text-[var(--accent-jade)] mt-0.5">
            {sessionReviewed}
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] px-4 py-3 text-xs text-[var(--accent-coral)] flex items-center justify-between gap-3"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadQueue(selectedCourseId)}
            className="min-h-[36px] px-3 rounded border border-[var(--accent-coral)] font-semibold inline-flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-0.5"
          role="tablist"
          aria-label="SRS view"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'review'}
            onClick={() => setTab('review')}
            className={`min-h-[40px] px-4 rounded-md text-xs font-medium transition ${
              tab === 'review'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                : 'text-[var(--text-secondary)] border border-transparent'
            }`}
          >
            Review session
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'lexicon'}
            onClick={() => setTab('lexicon')}
            className={`min-h-[40px] px-4 rounded-md text-xs font-medium transition ${
              tab === 'lexicon'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                : 'text-[var(--text-secondary)] border border-transparent'
            }`}
          >
            Deck ({allVocab.length})
          </button>
        </div>

        {tab === 'review' && (
          <div className="inline-flex flex-wrap gap-1.5" role="group" aria-label="Review mode">
            {(
              [
                { id: 'flashcard', label: 'Flashcards' },
                { id: 'rapid_recall', label: 'Rapid Recall' },
                { id: 'dictation', label: 'Dictation' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={mode === m.id}
                onClick={() => setMode(m.id)}
                className={`min-h-[40px] px-3.5 rounded-lg text-xs font-medium border transition ${
                  mode === m.id
                    ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-fill)] text-white dark:text-[#121211]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Content */}
      {tab === 'review' ? (
        loading ? (
          <div className="editorial-card p-10 text-center text-sm text-[var(--text-secondary)]">
            Loading spaced repetition queue...
          </div>
        ) : !currentCard ? (
          <div className="editorial-card p-10 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-[var(--accent-jade)] mx-auto" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Queue cleared
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Complete Korean lessons to unlock more vocabulary cards.
            </p>
          </div>
        ) : !currentCard ? (
          <div className="editorial-card p-8 sm:p-10 text-center space-y-4 max-w-xl mx-auto">
            <CheckCircle2
              className="w-8 h-8 mx-auto text-[var(--accent-jade)]"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                All caught up — no flashcards due for review right now
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Reviewed this session: <strong className="font-mono-num text-[var(--text-primary)]">{sessionReviewed}</strong> | Next due: <span className="font-mono-num">{nextDueLabel}</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              {onOpenLearn && (
                <button
                  type="button"
                  onClick={onOpenLearn}
                  className="min-h-[42px] px-4 rounded-lg bg-[var(--accent-indigo-fill)] text-white text-xs font-semibold"
                >
                  Back to Lessons
                </button>
              )}
              {onOpenHangame && (
                <button
                  type="button"
                  onClick={onOpenHangame}
                  className="min-h-[42px] px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-xs font-semibold"
                >
                  Launch Hangame Drill
                </button>
              )}
              {upcomingItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setPracticeUpcoming(true)}
                  className="min-h-[42px] px-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] text-xs font-medium"
                >
                  Practice Upcoming ({upcomingItems.length})
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="max-w-2xl mx-auto space-y-3">
            {dueItems.length === 0 && practiceUpcoming && (
              <div className="rounded-lg border border-[var(--accent-jade)]/50 bg-[var(--accent-jade-soft)] px-4 py-2.5 text-xs text-[var(--accent-jade)] flex items-center justify-between gap-2">
                <span>All due cards cleared. Reviewing upcoming cards early.</span>
                <button
                  type="button"
                  onClick={() => setPracticeUpcoming(false)}
                  className="underline font-semibold"
                >
                  Finish
                </button>
              </div>
            )}

            {/* Shared Card Container */}
            <div className="editorial-card p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] font-medium text-[var(--text-primary)]">
                    {currentCard.partOfSpeech}
                  </span>
                  <span className="font-mono-num">
                    Retention {currentCard.srsState?.retentionStrength ?? 50}% | EF{' '}
                    {currentCard.srsState?.easeFactor.toFixed(2) ?? '2.50'}
                  </span>
                </div>

                <BookmarkPinButton
                  itemType="vocab"
                  itemKey={`vocab:${currentCard.id}`}
                  term={currentCard.term}
                  translation={currentCard.translation}
                  romanization={currentCard.phonetic}
                />
              </div>

              {/* MODE 1: FLASHCARDS */}
              {mode === 'flashcard' && (
                <>
                  <div className="text-center py-4 space-y-3">
                    <h2 className="font-hangul text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
                      {currentCard.term}
                    </h2>
                    <p className="font-mono-num text-sm text-[var(--accent-indigo)]">
                      {currentCard.phonetic}
                    </p>

                    {pronunciation && pronunciation.changed && (
                      <div className="inline-flex flex-wrap items-center justify-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--accent-ochre)]/40 bg-[var(--accent-ochre-soft)] text-xs text-[var(--accent-ochre)]">
                        <span>
                          Spoken: <strong className="font-hangul">{pronunciation.spoken}</strong>
                        </span>
                        {pronunciation.rules[0] && (
                          <span>
                            ({pronunciation.rules[0].koreanLabel}: {pronunciation.rules[0].label})
                          </span>
                        )}
                      </div>
                    )}

                    {hanjaMatch && (
                      <div className="flex justify-center">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-xs text-[var(--text-secondary)]">
                          <span className="font-hangul font-semibold text-[var(--text-primary)]">
                            {hanjaMatch.hanja}
                          </span>
                          <span>
                            {hanjaMatch.roots.map((r) => `${r.hanja}=${r.meaning}`).join(' + ')}
                          </span>
                        </span>
                      </div>
                    )}

                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => playCardAudio(currentCard.term)}
                        className="min-h-[44px] px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:border-[var(--accent-indigo)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-2 transition"
                      >
                        <Volume2 className="w-4 h-4" aria-hidden="true" />
                        <span>Play ({speed}x)</span>
                      </button>
                    </div>
                  </div>

                  {!flipped ? (
                    <button
                      type="button"
                      onClick={() => setFlipped(true)}
                      className="w-full min-h-[46px] rounded-lg bg-[var(--accent-indigo-fill)] text-white dark:text-[#121211] text-sm font-semibold inline-flex items-center justify-center gap-2"
                    >
                      <RotateCw className="w-4 h-4" aria-hidden="true" />
                      <span>Reveal meaning (Enter)</span>
                    </button>
                  ) : (
                    <div className="space-y-5 pt-4 border-t border-[var(--border-subtle)]">
                      <div className="text-center space-y-1.5">
                        <p className="font-display text-2xl font-bold text-[var(--accent-jade)]">
                          {currentCard.translation}
                        </p>
                        <p className="font-hangul text-sm text-[var(--text-primary)] pt-1">
                          {currentCard.exampleSentence}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {currentCard.exampleTranslation}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {(
                          [
                            { label: 'Again', key: '1', q: 1, cls: 'border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-[var(--accent-coral)]' },
                            { label: 'Hard', key: '2', q: 3, cls: 'border-[var(--accent-ochre)] bg-[var(--accent-ochre-soft)] text-[var(--accent-ochre)]' },
                            { label: 'Good', key: '3', q: 4, cls: 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]' },
                            { label: 'Easy', key: '4', q: 5, cls: 'border-[var(--accent-jade)] bg-[var(--accent-jade-soft)] text-[var(--accent-jade)]' },
                          ] as const
                        ).map((btn) => {
                          const preview = calculateSm2({
                            easeFactor: currentCard.srsState?.easeFactor ?? 2.5,
                            intervalDays: currentCard.srsState?.intervalDays ?? 1,
                            repetitions: currentCard.srsState?.repetitions ?? 0,
                            quality: btn.q,
                          });
                          return (
                            <button
                              key={btn.label}
                              type="button"
                              onClick={() => void handleGrade(btn.q)}
                              className={`min-h-[54px] rounded-lg border px-3 py-2 flex flex-col items-center justify-center transition hover:opacity-90 ${btn.cls}`}
                            >
                              <span className="text-xs font-bold">
                                {btn.label} ({btn.key})
                              </span>
                              <span className="font-mono-num text-[11px]">
                                {preview.intervalLabel}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* MODE 2: RAPID RECALL */}
              {mode === 'rapid_recall' && (
                <div className="space-y-5">
                  <div className="text-center space-y-2">
                    <h2 className="font-hangul text-3xl font-bold text-[var(--text-primary)]">
                      {currentCard.term}
                    </h2>
                    <p className="font-mono-num text-xs text-[var(--accent-indigo)]">
                      {currentCard.phonetic}
                    </p>
                    <button
                      type="button"
                      onClick={() => playCardAudio(currentCard.term)}
                      className="min-h-[40px] px-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-medium inline-flex items-center gap-1.5"
                    >
                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Play ({speed}x)</span>
                    </button>
                  </div>

                  <div className="grid gap-2.5">
                    {rapidOptions.map((opt, idx) => {
                      const chosen = rapidChoice === opt;
                      const isRight = opt === currentCard.translation;
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={Boolean(rapidChoice)}
                          onClick={() => setRapidChoice(opt)}
                          className={`min-h-[48px] px-4 py-3 rounded-lg border text-left text-sm font-medium flex items-center justify-between gap-2 transition ${
                            rapidChoice
                              ? isRight
                                ? 'border-[var(--accent-jade)] bg-[var(--accent-jade-soft)] text-[var(--accent-jade)]'
                                : chosen
                                  ? 'border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-[var(--accent-coral)]'
                                  : 'border-[var(--border-subtle)] opacity-50'
                              : 'border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:border-[var(--accent-indigo)] text-[var(--text-primary)]'
                          }`}
                        >
                          <span>{opt}</span>
                          <span className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                            {idx + 1}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {rapidChoice && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleGrade(rapidChoice === currentCard.translation ? 5 : 2)
                      }
                      className="w-full min-h-[46px] rounded-lg bg-[var(--accent-indigo-fill)] text-white dark:text-[#121211] text-sm font-semibold"
                    >
                      Next card (Enter)
                    </button>
                  )}
                </div>
              )}

              {/* MODE 3: AUDIO DICTATION */}
              {mode === 'dictation' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <p className="text-xs text-[var(--text-secondary)]">
                        Meaning hint:{' '}
                        <strong className="text-[var(--text-primary)]">
                          {currentCard.translation}
                        </strong>
                      </p>
                      {pronunciation && pronunciation.changed && (
                        <p className="text-xs text-[var(--accent-ochre)]">
                          Sound rule: {pronunciation.rules[0]?.koreanLabel} ({pronunciation.rules[0]?.label})
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => playCardAudio(currentCard.term)}
                      className="min-h-[44px] px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs font-medium inline-flex items-center gap-2"
                    >
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                      <span>Listen ({speed}x)</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                    <label htmlFor="srs-dictation-input" className="font-medium">
                      Type what you hear ({selectedCourse?.name ?? 'Korean'})
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowKeyboard((k) => !k)}
                      aria-pressed={showKeyboard}
                      className="min-h-[34px] px-2.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[11px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1"
                    >
                      <Keyboard className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>2-Set</span>
                    </button>
                  </div>

                  <input
                    id="srs-dictation-input"
                    type="text"
                    value={dictationInput}
                    disabled={Boolean(dictationResult)}
                    onChange={(e) => setDictationInput(e.target.value)}
                    onCompositionStart={() => {
                      composingRef.current = true;
                    }}
                    onCompositionEnd={(e) => {
                      composingRef.current = false;
                      setDictationInput(e.currentTarget.value.normalize('NFC'));
                    }}
                    onKeyDown={(e) => {
                      if (
                        e.key === 'Enter' &&
                        !e.nativeEvent.isComposing &&
                        !composingRef.current &&
                        !dictationResult
                      ) {
                        e.preventDefault();
                        handleCheckDictation();
                      }
                    }}
                    placeholder="한글로 입력하세요..."
                    className="w-full min-h-[48px] px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-hangul text-lg text-[var(--text-primary)]"
                  />

                  {showKeyboard && !dictationResult && (
                    <HangulKeyboard
                      value={dictationInput}
                      onChange={setDictationInput}
                      onSubmit={handleCheckDictation}
                    />
                  )}

                  {!dictationResult ? (
                    <button
                      type="button"
                      disabled={!dictationInput.trim()}
                      onClick={handleCheckDictation}
                      className="w-full min-h-[46px] rounded-lg bg-[var(--accent-indigo-fill)] text-white dark:text-[#121211] text-sm font-semibold disabled:opacity-45"
                    >
                      Check dictation
                    </button>
                  ) : (
                    <div className="space-y-3" role="status">
                      <div
                        className={`p-4 rounded-lg border text-xs space-y-1 ${
                          dictationResult.isCorrect
                            ? 'border-[var(--accent-jade)] bg-[var(--accent-jade-soft)] text-[var(--accent-jade)]'
                            : 'border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-[var(--accent-coral)]'
                        }`}
                      >
                        <p className="font-semibold">
                          {dictationResult.isCorrect
                            ? dictationResult.hint ?? 'Exact match.'
                            : 'Not quite.'}
                        </p>
                        <p className="font-hangul text-sm text-[var(--text-primary)]">
                          Expected: <strong>{currentCard.term}</strong> ({currentCard.phonetic})
                        </p>
                        {pronunciation && pronunciation.changed && (
                          <p className="text-[var(--text-secondary)]">
                            Spoken form: <span className="font-hangul font-medium">{pronunciation.spoken}</span>
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void handleGrade(
                            dictationResult.isCorrect ? (dictationResult.hint ? 3 : 5) : 1
                          )
                        }
                        className="w-full min-h-[46px] rounded-lg bg-[var(--accent-coral-fill)] text-white text-sm font-semibold"
                      >
                        Record and continue (Enter)
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )
      ) : (
        /* Vocabulary Lexicon */
        <div className="editorial-card p-5 sm:p-6 space-y-4">
          <div className="relative">
            <Search
              className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <label htmlFor="srs-lexicon-search" className="sr-only">
              Search deck vocabulary
            </label>
            <input
              id="srs-lexicon-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Hangul, romanization, or meaning..."
              className="w-full min-h-[44px] pl-10 pr-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
            />
          </div>

          {filteredVocab.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)] py-6 text-center">
              No deck entries match your search.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {filteredVocab.map((item) => {
                const strength = item.srsState?.retentionStrength ?? 0;
                const itemPron = Array.from(item.term).some((c) => isHangulChar(c))
                  ? analyzeKoreanPronunciation(item.term)
                  : null;
                return (
                  <div
                    key={item.id}
                    className="p-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-hangul font-bold text-base text-[var(--text-primary)]">
                          {item.term}
                        </h3>
                        <p className="font-mono-num text-xs text-[var(--accent-indigo)]">
                          {item.phonetic}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <BookmarkPinButton
                          itemType="vocab"
                          itemKey={`vocab:${item.id}`}
                          term={item.term}
                          translation={item.translation}
                          romanization={item.phonetic}
                          compact
                        />
                        <button
                          type="button"
                          onClick={() => playCardAudio(item.term)}
                          aria-label={`Play audio for ${item.term}`}
                          className="min-h-[34px] min-w-[34px] rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        >
                          <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {item.translation}
                    </p>
                    {itemPron && itemPron.changed && (
                      <p className="text-[11px] text-[var(--accent-ochre)]">
                        Spoken: <span className="font-hangul font-semibold">{itemPron.spoken}</span> ({itemPron.rules[0]?.label})
                      </p>
                    )}
                    <p className="font-hangul text-xs text-[var(--text-secondary)]">
                      {item.exampleSentence}
                    </p>
                    <div className="pt-1 flex items-center justify-between text-[11px] font-mono-num text-[var(--text-secondary)]">
                      <span>Retention {strength}%</span>
                      {item.srsState && (
                        <span>
                          Interval {item.srsState.intervalDays}d | EF{' '}
                          {item.srsState.easeFactor.toFixed(2)}
                        </span>
                      )}
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--accent-jade-fill)]"
                        style={{ width: `${strength}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
