import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  X,
  Mic,
  MicOff,
  Trophy,
  Gauge,
  Eye,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  evaluateTypedAnswer,
  type ExerciseDTO,
  type LessonDetailDTO,
  type UserStatsDTO,
} from '@triolingo/shared';
import { api } from '../lib/api';
import { startPronunciationCheck, type PronunciationResult } from '../lib/speech';
import { AudioWaveform } from './AudioWaveform';
import { GrammarPopover } from './GrammarPopover';

interface LessonPlayerProps {
  lesson: LessonDetailDTO;
  onExit: () => void;
  onComplete: (result: {
    scorePercent: number;
    earnedXp: number;
    newlyUnlockedVocab: number;
    stats: UserStatsDTO;
  }) => void;
}

type FeedbackState =
  | {
      status: 'correct' | 'hint' | 'wrong';
      message: string;
      detail?: string;
    }
  | null;

export const LessonPlayer: React.FC<LessonPlayerProps> = ({
  lesson,
  onExit,
  onComplete,
}) => {
  const [index, setIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [mistakes, setMistakes] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [submitting, setSubmitting] = useState(false);
  const [summary, setSummary] = useState<{
    scorePercent: number;
    earnedXp: number;
    newlyUnlockedVocab: number;
  } | null>(null);

  // Per-exercise state
  const [selectedOption, setSelectedOption] = useState<string>('');
  const [typedInput, setTypedInput] = useState<string>('');
  const [wordBankSelected, setWordBankSelected] = useState<number[]>([]);
  const [dialogueAnswers, setDialogueAnswers] = useState<Record<string, string>>({});
  const [dialogueSpeed, setDialogueSpeed] = useState<1.0 | 0.75>(1.0);
  const [showTranslations, setShowTranslations] = useState(true);

  // Matching pairs state
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);
  const [wrongPairFlash, setWrongPairFlash] = useState(false);

  // Pronunciation state
  const [isListening, setIsListening] = useState(false);
  const [pronunciationResult, setPronunciationResult] =
    useState<PronunciationResult | null>(null);
  const stopMicRef = useRef<(() => void) | null>(null);

  const startedAtRef = useRef<number>(Date.now());
  const exercise: ExerciseDTO | undefined = lesson.exercises[index];

  // Deterministic shuffle for matching pairs right column
  const shuffledRightPairs = useMemo(() => {
    if (!exercise?.pairs) return [];
    const copy = [...exercise.pairs];
    return copy.sort((a, b) => a.right.localeCompare(b.right));
  }, [exercise]);

  useEffect(() => {
    setSelectedOption('');
    setTypedInput('');
    setWordBankSelected([]);
    setDialogueAnswers({});
    setSelectedLeftId(null);
    setMatchedPairIds([]);
    setWrongPairFlash(false);
    setPronunciationResult(null);
    setIsListening(false);
    setFeedback(null);
    stopMicRef.current?.();
  }, [index, lesson.id]);

  useEffect(() => {
    return () => {
      stopMicRef.current?.();
    };
  }, []);

  if (!exercise && !summary) {
    return null;
  }

  const noteLookup = new Map(lesson.grammarNotes.map((g) => [g.id, g]));

  const canCheck = (): boolean => {
    if (!exercise || feedback) return false;
    switch (exercise.type) {
      case 'multiple_choice':
        return selectedOption.length > 0;
      case 'word_bank':
        return wordBankSelected.length > 0;
      case 'fill_blank':
      case 'listening':
        return typedInput.trim().length > 0;
      case 'matching_pairs':
        return matchedPairIds.length === (exercise.pairs?.length ?? 0);
      case 'dialogue_builder': {
        const blanks = exercise.dialogueLines?.filter((l) => l.isBlank) ?? [];
        return blanks.every((l) => Boolean(dialogueAnswers[l.id]));
      }
      case 'pronunciation':
        return Boolean(pronunciationResult);
      default:
        return false;
    }
  };

  const handleCheck = () => {
    if (!exercise || feedback) return;
    let isCorrect = false;
    let isHint = false;
    let message = '';
    let detail: string | undefined;

    if (exercise.type === 'multiple_choice') {
      isCorrect = selectedOption === exercise.correctAnswer;
      message = isCorrect ? 'Spot on!' : 'Not quite right.';
      detail = isCorrect ? undefined : `Correct answer: ${exercise.correctAnswer}`;
    } else if (exercise.type === 'word_bank') {
      const assembled = wordBankSelected
        .map((idx) => exercise.wordBank?.[idx] ?? '')
        .join(' ')
        .trim();
      const check = evaluateTypedAnswer(assembled, exercise.correctAnswer);
      isCorrect = check.isCorrect;
      message = isCorrect ? 'Great sentence structure!' : 'Check word order.';
      detail = isCorrect ? undefined : `Expected: ${exercise.correctAnswer}`;
    } else if (exercise.type === 'fill_blank' || exercise.type === 'listening') {
      const check = evaluateTypedAnswer(
        typedInput,
        exercise.correctAnswer,
        exercise.acceptedAnswers ?? []
      );
      isCorrect = check.isCorrect;
      isHint = check.isCorrect && check.hasTypoOrDiacriticHint;
      if (isHint) {
        message = 'Accepted! Watch the accents/spelling.';
        detail = `Exact form: ${check.matchedTarget}`;
      } else if (isCorrect) {
        message = 'Exact match!';
      } else {
        message = 'Let’s review that one.';
        detail = `Correct answer: ${exercise.correctAnswer}`;
      }
    } else if (exercise.type === 'matching_pairs') {
      isCorrect = matchedPairIds.length === (exercise.pairs?.length ?? 0);
      message = 'All pairs connected!';
    } else if (exercise.type === 'dialogue_builder') {
      const blanks = exercise.dialogueLines?.filter((l) => l.isBlank) ?? [];
      const allRight = blanks.every(
        (l) => dialogueAnswers[l.id] === l.blankAnswer
      );
      isCorrect = allRight;
      message = allRight ? 'Natural dialogue flow!' : 'One or more replies didn’t fit.';
      if (!allRight) {
        detail = blanks.map((b) => b.blankAnswer).join(' / ');
      }
    } else if (exercise.type === 'pronunciation') {
      isCorrect = Boolean(pronunciationResult?.passed);
      message = isCorrect
        ? `Great pronunciation (${pronunciationResult?.confidence ?? 90}% match)!`
        : 'Try speaking a bit clearer next time.';
      detail = `Target: ${exercise.targetText}`;
    }

    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      setFeedback({
        status: isHint ? 'hint' : 'correct',
        message,
        detail,
      });
    } else {
      setMistakes((m) => [...m, exercise.id]);
      setFeedback({
        status: 'wrong',
        message,
        detail,
      });
    }
  };

  const handleNext = async () => {
    if (index + 1 < lesson.exercises.length) {
      setIndex((i) => i + 1);
      return;
    }

    setSubmitting(true);
    try {
      const durationSeconds = Math.max(
        15,
        Math.round((Date.now() - startedAtRef.current) / 1000)
      );
      const res = await api.submitLesson({
        lessonId: lesson.id,
        correctCount,
        totalCount: lesson.exercises.length,
        durationSeconds,
        mistakes,
      });
      setSummary({
        scorePercent: res.scorePercent,
        earnedXp: res.earnedXp,
        newlyUnlockedVocab: res.newlyUnlockedVocab,
      });
      onComplete(res);
    } finally {
      setSubmitting(false);
    }
  };

  const handleMatchRightClick = (rightPairId: string) => {
    if (!selectedLeftId || matchedPairIds.includes(rightPairId)) return;
    if (selectedLeftId === rightPairId) {
      setMatchedPairIds((prev) => [...prev, rightPairId]);
      setSelectedLeftId(null);
    } else {
      setWrongPairFlash(true);
      window.setTimeout(() => {
        setWrongPairFlash(false);
        setSelectedLeftId(null);
      }, 420);
    }
  };

  const handleToggleMic = () => {
    if (!exercise?.targetText) return;
    if (isListening) {
      stopMicRef.current?.();
      return;
    }
    stopMicRef.current = startPronunciationCheck(
      exercise.targetText,
      lesson.speechLocale,
      (res) => setPronunciationResult(res),
      (listening) => setIsListening(listening)
    );
  };

  // Summary screen after finishing all exercises
  if (summary) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-xl mx-auto tactile-card rounded-3xl p-8 text-center space-y-6"
      >
        <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-400 to-[#FF6B4A] text-white flex items-center justify-center mx-auto shadow-lg">
          <Trophy className="w-10 h-10" />
        </div>

        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            Lesson Complete
          </span>
          <h2 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
            {lesson.title}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            {lesson.languageName} • CEFR {lesson.cefrLevel}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">XP Earned</p>
            <p className="font-display text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
              +{summary.earnedXp}
            </p>
          </div>
          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">Accuracy</p>
            <p className="font-display text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
              {summary.scorePercent}%
            </p>
          </div>
          <div className="rounded-2xl bg-orange-50 dark:bg-orange-950/50 p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">New SRS Cards</p>
            <p className="font-display text-2xl font-extrabold text-[#FF6B4A]">
              +{summary.newlyUnlockedVocab}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onExit}
          className="w-full tactile-btn bg-indigo-600 hover:bg-indigo-700 text-white font-display font-bold py-3.5 rounded-2xl cursor-pointer"
        >
          Back to Course Path
        </button>
      </motion.div>
    );
  }

  const progressPct = Math.round(
    ((index + (feedback ? 1 : 0)) / lesson.exercises.length) * 100
  );
  const helpers =
    exercise.diacriticHelpers && exercise.diacriticHelpers.length > 0
      ? exercise.diacriticHelpers
      : lesson.diacritics;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Top Lesson Bar */}
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={onExit}
          className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          aria-label="Exit lesson"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex-1">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
            <span>
              {lesson.title} ({index + 1}/{lesson.exercises.length})
            </span>
            <span className="font-phonetic">{progressPct}%</span>
          </div>
          <div className="h-3 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-indigo-600 to-[#FF6B4A]"
              animate={{ width: `${progressPct}%` }}
              transition={{ type: 'spring', stiffness: 220, damping: 24 }}
            />
          </div>
        </div>
      </div>

      {/* Exercise Card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={exercise.id}
          initial={{ opacity: 0, x: 18 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -18 }}
          transition={{ duration: 0.2 }}
          className="tactile-card rounded-3xl p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                {exercise.type.replace('_', ' ')} • {exercise.instruction}
              </span>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
                {exercise.prompt}
              </h2>
            </div>

            {exercise.grammarNote && <GrammarPopover note={exercise.grammarNote} />}
          </div>

          {/* Optional Audio Prompt */}
          {exercise.audioText &&
            exercise.type !== 'listening' &&
            exercise.type !== 'pronunciation' && (
              <div>
                <AudioWaveform
                  text={exercise.audioText}
                  lang={lesson.speechLocale}
                  compact
                  label="Listen"
                />
              </div>
            )}

          {/* 1. MULTIPLE CHOICE */}
          {exercise.type === 'multiple_choice' && (
            <div className="grid gap-3">
              {(exercise.options ?? []).map((opt, idx) => {
                const isSelected = selectedOption === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={Boolean(feedback)}
                    onClick={() => setSelectedOption(opt)}
                    className={`w-full text-left p-4 rounded-2xl border-2 font-medium transition flex items-center gap-3 cursor-pointer ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-100'
                        : 'border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-600 bg-white dark:bg-slate-800/60'
                    }`}
                  >
                    <span className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-700 text-xs font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="text-base">{opt}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* 2. WORD BANK */}
          {exercise.type === 'word_bank' && (
            <div className="space-y-5">
              {/* Answer Tray */}
              <div className="min-h-[68px] p-3.5 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-600 bg-slate-50/80 dark:bg-slate-900/50 flex flex-wrap gap-2 items-center">
                {wordBankSelected.length === 0 ? (
                  <span className="text-sm text-slate-400">
                    Tap word tiles below to construct the sentence...
                  </span>
                ) : (
                  wordBankSelected.map((tokenIdx, pos) => (
                    <motion.button
                      key={`${tokenIdx}-${pos}`}
                      layout
                      type="button"
                      disabled={Boolean(feedback)}
                      onClick={() =>
                        setWordBankSelected((prev) => prev.filter((_, i) => i !== pos))
                      }
                      className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white font-semibold text-sm shadow-sm cursor-pointer"
                    >
                      {exercise.wordBank?.[tokenIdx]}
                    </motion.button>
                  ))
                )}
              </div>

              {/* Word Pool */}
              <div className="flex flex-wrap gap-2.5">
                {(exercise.wordBank ?? []).map((word, tokenIdx) => {
                  const used = wordBankSelected.includes(tokenIdx);
                  return (
                    <button
                      key={`${word}-${tokenIdx}`}
                      type="button"
                      disabled={used || Boolean(feedback)}
                      onClick={() =>
                        setWordBankSelected((prev) => [...prev, tokenIdx])
                      }
                      className={`px-3.5 py-2 rounded-xl border-2 font-semibold text-sm transition cursor-pointer ${
                        used
                          ? 'opacity-30 border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800'
                          : 'border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 hover:border-indigo-400'
                      }`}
                    >
                      {word}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. FILL IN THE BLANK */}
          {exercise.type === 'fill_blank' && (
            <div className="space-y-4">
              {exercise.targetText && (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
                  <p className="text-lg font-semibold text-slate-900 dark:text-white">
                    {exercise.targetText}
                  </p>
                  {exercise.translation && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {exercise.translation}
                    </p>
                  )}
                </div>
              )}

              <input
                type="text"
                value={typedInput}
                disabled={Boolean(feedback)}
                onChange={(e) => setTypedInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && canCheck()) handleCheck();
                }}
                placeholder="Type the missing word..."
                className="w-full px-4 py-3.5 rounded-2xl border-2 border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-base font-medium focus:outline-none focus:border-indigo-500"
              />

              {/* Diacritic / Accent Helpers */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-slate-500 dark:text-slate-400 mr-1">
                  Accents:
                </span>
                {helpers.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    disabled={Boolean(feedback)}
                    onClick={() => setTypedInput((prev) => prev + ch)}
                    className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 font-semibold text-sm cursor-pointer"
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 4. MATCHING PAIRS */}
          {exercise.type === 'matching_pairs' && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2.5">
                {(exercise.pairs ?? []).map((pair) => {
                  const matched = matchedPairIds.includes(pair.id);
                  const selected = selectedLeftId === pair.id;
                  return (
                    <button
                      key={pair.id}
                      type="button"
                      disabled={matched}
                      onClick={() => setSelectedLeftId(pair.id)}
                      className={`w-full p-3.5 rounded-2xl border-2 font-semibold text-sm transition cursor-pointer ${
                        matched
                          ? 'border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 opacity-75'
                          : selected
                            ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-300'
                      }`}
                    >
                      {pair.left}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2.5">
                {shuffledRightPairs.map((pair) => {
                  const matched = matchedPairIds.includes(pair.id);
                  return (
                    <button
                      key={pair.id}
                      type="button"
                      disabled={matched || !selectedLeftId}
                      onClick={() => handleMatchRightClick(pair.id)}
                      className={`w-full p-3.5 rounded-2xl border-2 font-semibold text-sm transition cursor-pointer ${
                        matched
                          ? 'border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 opacity-75'
                          : wrongPairFlash
                            ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/40'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-300'
                      }`}
                    >
                      {pair.right}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5. LISTENING COMPREHENSION */}
          {exercise.type === 'listening' && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/60 flex flex-wrap items-center justify-between gap-4">
                <AudioWaveform
                  text={exercise.audioText ?? exercise.correctAnswer}
                  lang={lesson.speechLocale}
                  label="Play Audio"
                />
                {exercise.phonetic && (
                  <span className="font-phonetic text-xs text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 px-3 py-1.5 rounded-lg">
                    {exercise.phonetic}
                  </span>
                )}
              </div>

              <input
                type="text"
                value={typedInput}
                disabled={Boolean(feedback)}
                onChange={(e) => setTypedInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && canCheck()) handleCheck();
                }}
                placeholder="Type what you heard..."
                className="w-full px-4 py-3.5 rounded-2xl border-2 border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-base font-medium focus:outline-none focus:border-indigo-500"
              />

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-slate-500 dark:text-slate-400 mr-1">
                  Accents:
                </span>
                {helpers.map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    disabled={Boolean(feedback)}
                    onClick={() => setTypedInput((prev) => prev + ch)}
                    className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 font-semibold text-sm cursor-pointer"
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 6. DIALOGUE BUILDER */}
          {exercise.type === 'dialogue_builder' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-700/70">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDialogueSpeed((s) => (s === 1.0 ? 0.75 : 1.0))}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Gauge className="w-3.5 h-3.5 text-indigo-500" />
                    <span>Speed: {dialogueSpeed === 1.0 ? '1.0x' : '0.75x'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTranslations((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-indigo-500" />
                    <span>{showTranslations ? 'Hide' : 'Show'} translations</span>
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {(exercise.dialogueLines ?? []).map((line) => {
                  const chosen = dialogueAnswers[line.id];
                  const resolvedText = line.isBlank
                    ? line.text.replace('_____', chosen ?? '_____')
                    : line.text;
                  const lineNote = line.grammarNoteId
                    ? noteLookup.get(line.grammarNoteId)
                    : undefined;

                  return (
                    <div
                      key={line.id}
                      className="flex items-start gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/80"
                    >
                      <div
                        className="w-10 h-10 rounded-2xl text-white font-display font-bold text-xs flex items-center justify-center shrink-0 shadow-sm"
                        style={{ backgroundColor: line.avatarColor }}
                      >
                        {line.avatarInitials}
                      </div>

                      <div className="flex-1 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {line.speaker}
                          </span>
                          <div className="flex items-center gap-2">
                            {lineNote && (
                              <GrammarPopover note={lineNote} label="Grammar tip" />
                            )}
                            <AudioWaveform
                              text={resolvedText.replace('_____', line.blankAnswer ?? '')}
                              lang={lesson.speechLocale}
                              compact
                              showSpeedToggle={false}
                            />
                          </div>
                        </div>

                        <p className="text-base font-semibold text-slate-900 dark:text-white">
                          {line.isBlank ? (
                            <>
                              {line.text.split('_____')[0]}
                              <span
                                className={`inline-block px-2.5 py-0.5 mx-1 rounded-lg border-2 font-bold ${
                                  chosen
                                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                                    : 'border-dashed border-amber-400 text-amber-600'
                                }`}
                              >
                                {chosen ?? '_____'}
                              </span>
                              {line.text.split('_____')[1]}
                            </>
                          ) : (
                            line.text
                          )}
                        </p>

                        {showTranslations && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {line.translation}
                          </p>
                        )}

                        {line.isBlank && line.blankOptions && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {line.blankOptions.map((opt) => (
                              <button
                                key={opt}
                                type="button"
                                disabled={Boolean(feedback)}
                                onClick={() =>
                                  setDialogueAnswers((prev) => ({
                                    ...prev,
                                    [line.id]: opt,
                                  }))
                                }
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold border-2 transition cursor-pointer ${
                                  chosen === opt
                                    ? 'border-indigo-600 bg-indigo-600 text-white'
                                    : 'border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 hover:border-indigo-400'
                                }`}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 7. PRONUNCIATION PRACTICE */}
          {exercise.type === 'pronunciation' && (
            <div className="space-y-5">
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-2">
                <p className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {exercise.targetText}
                </p>
                {exercise.phonetic && (
                  <p className="font-phonetic text-xs text-indigo-600 dark:text-indigo-400">
                    {exercise.phonetic}
                  </p>
                )}
                {exercise.translation && (
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    “{exercise.translation}”
                  </p>
                )}
                <div className="pt-2">
                  <AudioWaveform
                    text={exercise.targetText ?? exercise.correctAnswer}
                    lang={lesson.speechLocale}
                    label="Hear Reference"
                  />
                </div>
              </div>

              <div className="flex flex-col items-center gap-3 py-2">
                <button
                  type="button"
                  disabled={Boolean(feedback)}
                  onClick={handleToggleMic}
                  className={`w-20 h-20 rounded-full flex items-center justify-center text-white shadow-lg transition cursor-pointer ${
                    isListening
                      ? 'bg-[#FF6B4A] animate-pulse'
                      : 'bg-indigo-600 hover:bg-indigo-700'
                  }`}
                  aria-label="Record pronunciation"
                >
                  {isListening ? (
                    <MicOff className="w-8 h-8" />
                  ) : (
                    <Mic className="w-8 h-8" />
                  )}
                </button>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {isListening
                    ? 'Listening... speak the phrase now'
                    : 'Tap microphone to record pronunciation'}
                </span>

                {pronunciationResult && (
                  <div className="w-full p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Heard {pronunciationResult.simulated ? '(Speech Simulator)' : '(Live Mic)'}
                      </p>
                      <p className="font-semibold text-sm text-slate-900 dark:text-white">
                        “{pronunciationResult.transcript}”
                      </p>
                    </div>
                    <span
                      className={`font-phonetic text-sm font-bold px-3 py-1 rounded-full ${
                        pronunciationResult.passed
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {pronunciationResult.confidence}% match
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Feedback Banner + Action Footer */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-700/70 space-y-4">
            <AnimatePresence>
              {feedback && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  className={`p-4 rounded-2xl flex items-start gap-3 border ${
                    feedback.status === 'correct'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-200'
                      : feedback.status === 'hint'
                        ? 'bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/50 dark:border-amber-800 dark:text-amber-200'
                        : 'bg-rose-50 border-rose-200 text-rose-900 dark:bg-rose-950/50 dark:border-rose-800 dark:text-rose-200'
                  }`}
                >
                  {feedback.status === 'correct' ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : feedback.status === 'hint' ? (
                    <Sparkles className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="font-display font-bold text-sm">{feedback.message}</p>
                    {feedback.detail && (
                      <p className="text-xs mt-0.5 opacity-90">{feedback.detail}</p>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex justify-end">
              {!feedback ? (
                <button
                  type="button"
                  disabled={!canCheck()}
                  onClick={handleCheck}
                  className="tactile-btn px-7 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-display font-bold text-sm cursor-pointer"
                >
                  Check Answer
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleNext}
                  className="tactile-btn px-7 py-3 rounded-2xl bg-[#FF6B4A] hover:bg-[#f25a38] text-white font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>
                    {index + 1 < lesson.exercises.length
                      ? 'Continue'
                      : submitting
                        ? 'Saving...'
                        : 'Finish Lesson'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
