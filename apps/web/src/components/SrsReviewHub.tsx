import React, { useEffect, useMemo, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  FlipHorizontal,
  Headphones,
  RotateCw,
  Search,
  Sparkles,
  Zap,
} from 'lucide-react';
import { motion } from 'framer-motion';
import {
  calculateSm2,
  evaluateTypedAnswer,
  type CourseDTO,
  type SrsReviewMode,
  type UserStatsDTO,
  type VocabularyItemDTO,
} from '@triolingo/shared';
import { api } from '../lib/api';
import { AudioWaveform } from './AudioWaveform';

interface SrsReviewHubProps {
  courses: CourseDTO[];
  activeCourseId: string;
  onStatsUpdated: (stats: UserStatsDTO) => void;
}

export const SrsReviewHub: React.FC<SrsReviewHubProps> = ({
  courses,
  activeCourseId,
  onStatsUpdated,
}) => {
  const [selectedCourseId, setSelectedCourseId] = useState(activeCourseId);
  const [mode, setMode] = useState<SrsReviewMode>('flashcard');
  const [tab, setTab] = useState<'review' | 'lexicon'>('review');
  const [dueItems, setDueItems] = useState<VocabularyItemDTO[]>([]);
  const [upcomingItems, setUpcomingItems] = useState<VocabularyItemDTO[]>([]);
  const [allVocab, setAllVocab] = useState<VocabularyItemDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Card / exercise state
  const [flipped, setFlipped] = useState(false);
  const [dictationInput, setDictationInput] = useState('');
  const [dictationResult, setDictationResult] = useState<{
    isCorrect: boolean;
    hint?: boolean;
  } | null>(null);
  const [rapidChoice, setRapidChoice] = useState<string | null>(null);
  const [sessionReviewed, setSessionReviewed] = useState(0);

  const selectedCourse =
    courses.find((c) => c.id === selectedCourseId) ?? courses[0];

  const loadQueue = async (courseId: string) => {
    setLoading(true);
    try {
      const [queue, vocab] = await Promise.all([
        api.getSrsQueue(courseId),
        api.getCourseVocabulary(courseId),
      ]);
      setDueItems(queue.dueItems);
      setUpcomingItems(queue.upcomingItems);
      setAllVocab(vocab);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueue(selectedCourseId);
  }, [selectedCourseId]);

  const activeQueue = dueItems.length > 0 ? dueItems : upcomingItems;
  const currentCard = activeQueue[0];

  useEffect(() => {
    setFlipped(false);
    setDictationInput('');
    setDictationResult(null);
    setRapidChoice(null);
  }, [currentCard?.id, mode]);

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

  const handleGrade = async (quality: number) => {
    if (!currentCard) return;
    const res = await api.submitSrsReview({
      vocabularyId: currentCard.id,
      quality,
      mode,
    });
    onStatsUpdated(res.stats);
    setSessionReviewed((n) => n + 1);
    await loadQueue(selectedCourseId);
  };

  const handleCheckDictation = () => {
    if (!currentCard || dictationResult) return;
    const check = evaluateTypedAnswer(dictationInput, currentCard.term);
    setDictationResult({
      isCorrect: check.isCorrect,
      hint: check.hasTypoOrDiacriticHint,
    });
  };

  const filteredVocab = allVocab.filter(
    (v) =>
      v.term.toLowerCase().includes(searchQuery.toLowerCase()) ||
      v.translation.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header & Course Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            <Brain className="w-4 h-4" />
            Anki Spaced Repetition
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
            Anki Flashcards & Recall
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {courses.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCourseId(c.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                selectedCourseId === c.id
                  ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {c.flagEmoji} {c.name}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Strip & View Switch */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="tactile-card rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Due Now</p>
          <p className="font-display text-2xl font-extrabold text-[#FF6B4A]">
            {dueItems.length} cards
          </p>
        </div>
        <div className="tactile-card rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Course Deck</p>
          <p className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            {allVocab.length} words
          </p>
        </div>
        <div className="tactile-card rounded-2xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Session Reviewed</p>
          <p className="font-display text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {sessionReviewed} (+{sessionReviewed * 5} XP max)
          </p>
        </div>
      </div>

      {/* Sub-navigation: Review vs Lexicon */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setTab('review')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              tab === 'review'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Review Session
          </button>
          <button
            type="button"
            onClick={() => setTab('lexicon')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              tab === 'lexicon'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Anki Deck ({allVocab.length})
          </button>
        </div>

        {tab === 'review' && (
          <div className="inline-flex flex-wrap gap-2">
            {(
              [
                { id: 'flashcard', label: 'Flashcards', icon: FlipHorizontal },
                { id: 'rapid_recall', label: 'Rapid Recall', icon: Zap },
                { id: 'dictation', label: 'Audio Dictation', icon: Headphones },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    mode === m.id
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Content */}
      {tab === 'review' ? (
        loading ? (
          <div className="tactile-card rounded-3xl p-12 text-center text-slate-500">
            Loading Anki memory queue...
          </div>
        ) : !currentCard ? (
          <div className="tactile-card rounded-3xl p-12 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
            <h3 className="font-display text-xl font-bold">All caught up!</h3>
            <p className="text-sm text-slate-500">
              Complete lessons to unlock more Anki cards.
            </p>
          </div>
        ) : (
          <div className="max-w-2xl mx-auto">
            {dueItems.length === 0 && (
              <div className="mb-4 px-4 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>
                  All due Anki cards cleared! Practicing early from upcoming deck.
                </span>
              </div>
            )}

            {/* MODE 1: FLASHCARDS */}
            {mode === 'flashcard' && (
              <motion.div
                key={currentCard.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="tactile-card rounded-3xl p-8 space-y-6"
              >
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 font-semibold">
                    {currentCard.partOfSpeech}
                  </span>
                  <span className="font-phonetic">
                    Retention: {currentCard.srsState?.retentionStrength ?? 50}% • EF{' '}
                    {currentCard.srsState?.easeFactor.toFixed(2) ?? '2.50'}
                  </span>
                </div>

                <div className="text-center py-6 space-y-3">
                  <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
                    {currentCard.term}
                  </h2>
                  <p className="font-phonetic text-sm text-indigo-600 dark:text-indigo-400">
                    {currentCard.phonetic}
                  </p>
                  <div className="pt-2">
                    <AudioWaveform
                      text={currentCard.term}
                      lang={currentCard.audioLang}
                      label="Pronounce"
                    />
                  </div>
                </div>

                {!flipped ? (
                  <button
                    type="button"
                    onClick={() => setFlipped(true)}
                    className="w-full tactile-btn bg-indigo-600 hover:bg-indigo-700 text-white font-display font-bold py-3.5 rounded-2xl inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <RotateCw className="w-4 h-4" />
                    <span>Reveal Meaning & Examples</span>
                  </button>
                ) : (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-5 pt-4 border-t border-slate-100 dark:border-slate-700"
                  >
                    <div className="text-center space-y-1">
                      <p className="font-display text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                        {currentCard.translation}
                      </p>
                      <p className="text-sm text-slate-700 dark:text-slate-200 pt-2">
                        “{currentCard.exampleSentence}”
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {currentCard.exampleTranslation}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {(
                        [
                          { label: 'Again', q: 1, color: 'bg-rose-500 hover:bg-rose-600' },
                          { label: 'Hard', q: 3, color: 'bg-amber-500 hover:bg-amber-600' },
                          { label: 'Good', q: 4, color: 'bg-indigo-600 hover:bg-indigo-700' },
                          { label: 'Easy', q: 5, color: 'bg-emerald-600 hover:bg-emerald-700' },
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
                            onClick={() => handleGrade(btn.q)}
                            className={`tactile-btn ${btn.color} text-white rounded-2xl py-2.5 px-3 flex flex-col items-center cursor-pointer`}
                          >
                            <span className="font-display font-bold text-sm">
                              {btn.label}
                            </span>
                            <span className="text-[11px] opacity-90 font-phonetic">
                              {preview.intervalLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </motion.div>
            )}

            {/* MODE 2: RAPID RECALL */}
            {mode === 'rapid_recall' && (
              <motion.div
                key={currentCard.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="tactile-card rounded-3xl p-8 space-y-6"
              >
                <div className="text-center space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#FF6B4A]">
                    Rapid Recall Blitz
                  </span>
                  <h2 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">
                    {currentCard.term}
                  </h2>
                  <p className="font-phonetic text-xs text-indigo-600 dark:text-indigo-400">
                    {currentCard.phonetic}
                  </p>
                </div>

                <div className="grid gap-3">
                  {rapidOptions.map((opt) => {
                    const chosen = rapidChoice === opt;
                    const isRight = opt === currentCard.translation;
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={Boolean(rapidChoice)}
                        onClick={() => setRapidChoice(opt)}
                        className={`p-4 rounded-2xl border-2 text-left font-semibold transition cursor-pointer ${
                          rapidChoice
                            ? isRight
                              ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200'
                              : chosen
                                ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200'
                                : 'border-slate-200 dark:border-slate-700 opacity-50'
                            : 'border-slate-200 dark:border-slate-700 hover:border-indigo-500'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {rapidChoice && (
                  <button
                    type="button"
                    onClick={() =>
                      handleGrade(rapidChoice === currentCard.translation ? 5 : 2)
                    }
                    className="w-full tactile-btn bg-indigo-600 hover:bg-indigo-700 text-white font-display font-bold py-3 rounded-2xl cursor-pointer"
                  >
                    Next Card
                  </button>
                )}
              </motion.div>
            )}

            {/* MODE 3: AUDIO-TO-TEXT DICTATION */}
            {mode === 'dictation' && (
              <motion.div
                key={currentCard.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="tactile-card rounded-3xl p-8 space-y-6"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                      Audio-to-Text Dictation
                    </span>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                      Meaning hint: <strong className="text-slate-800 dark:text-slate-200">{currentCard.translation}</strong>
                    </p>
                  </div>
                  <AudioWaveform
                    text={currentCard.term}
                    lang={currentCard.audioLang}
                    label="Listen"
                  />
                </div>

                <input
                  type="text"
                  value={dictationInput}
                  disabled={Boolean(dictationResult)}
                  onChange={(e) => setDictationInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !dictationResult) handleCheckDictation();
                  }}
                  placeholder={`Type in ${selectedCourse?.name ?? 'target language'}...`}
                  className="w-full px-4 py-3.5 rounded-2xl border-2 border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 font-medium focus:outline-none focus:border-indigo-500"
                />

                {selectedCourse && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedCourse.diacritics.map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        disabled={Boolean(dictationResult)}
                        onClick={() => setDictationInput((prev) => prev + ch)}
                        className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-sm font-semibold cursor-pointer"
                      >
                        {ch}
                      </button>
                    ))}
                  </div>
                )}

                {!dictationResult ? (
                  <button
                    type="button"
                    disabled={!dictationInput.trim()}
                    onClick={handleCheckDictation}
                    className="w-full tactile-btn bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-display font-bold py-3 rounded-2xl cursor-pointer"
                  >
                    Check Dictation
                  </button>
                ) : (
                  <div className="space-y-4">
                    <div
                      className={`p-4 rounded-2xl border ${
                        dictationResult.isCorrect
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-200'
                          : 'bg-rose-50 border-rose-200 text-rose-900 dark:bg-rose-950/50 dark:border-rose-800 dark:text-rose-200'
                      }`}
                    >
                      <p className="font-bold text-sm">
                        {dictationResult.isCorrect
                          ? dictationResult.hint
                            ? 'Accepted! Mind the accents.'
                            : 'Exact spelling!'
                          : 'Not quite.'}
                      </p>
                      <p className="text-xs mt-1">
                        Expected: <strong>{currentCard.term}</strong> ({currentCard.phonetic})
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleGrade(dictationResult.isCorrect ? (dictationResult.hint ? 3 : 5) : 1)
                      }
                      className="w-full tactile-btn bg-[#FF6B4A] hover:bg-[#f25a38] text-white font-display font-bold py-3 rounded-2xl cursor-pointer"
                    >
                      Record & Continue
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </div>
        )
      ) : (
        /* Vocabulary Lexicon Table */
        <div className="tactile-card rounded-3xl p-6 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search words, phrases, or translations..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {filteredVocab.map((item) => {
              const strength = item.srsState?.retentionStrength ?? 0;
              return (
                <div
                  key={item.id}
                  className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-800/50 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-display font-bold text-base text-slate-900 dark:text-white">
                        {item.term}
                      </h4>
                      <p className="font-phonetic text-xs text-indigo-600 dark:text-indigo-400">
                        {item.phonetic}
                      </p>
                    </div>
                    <AudioWaveform
                      text={item.term}
                      lang={item.audioLang}
                      compact
                      showSpeedToggle={false}
                    />
                  </div>
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                    {item.translation}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    “{item.exampleSentence}”
                  </p>
                  <div className="pt-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Retention {strength}%</span>
                    {item.srsState && (
                      <span className="font-phonetic">
                        Interval {item.srsState.intervalDays}d • EF{' '}
                        {item.srsState.easeFactor.toFixed(2)}
                      </span>
                    )}
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${strength}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
