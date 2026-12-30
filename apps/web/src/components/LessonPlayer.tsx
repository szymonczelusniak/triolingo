import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  X,
  Mic,
  MicOff,
  Trophy,
  Gauge,
  Eye,
  GraduationCap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  HANJA_ROOTS,
  deconstructKoreanSentence,
  evaluateTypedAnswer,
  extractMatchedVocabulary,
  isHangulChar,
  type ExerciseDTO,
  type LessonDetailDTO,
  type MorphologyRole,
  type TeachingPageDTO,
  type UserStatsDTO,
  type VocabularyItemDTO,
} from '@triolingo/shared';
import { api } from '../lib/api';
import { startPronunciationCheck, type PronunciationResult } from '../lib/speech';
import {
  playFirstSeenDiscoverySfx,
  unlockDiscoveryAudio,
} from '../lib/discovery-sfx';
import { AudioWaveform } from './AudioWaveform';
import { GrammarPopover } from './GrammarPopover';
import { DevQaBar } from './DevQaBar';
import { LexiconAnnotatedText } from './LexiconAnnotatedText';
import { FirstSeenDiscoveryPopup } from './FirstSeenDiscoveryPopup';
import { BookmarkPinButton } from './BookmarkPinButton';

const MORPH_CLASS: Record<MorphologyRole, string> = {
  topic_subject: 'morph-topic',
  object: 'morph-object',
  verb_stem: 'morph-verb',
  honorific: 'morph-honorific',
  ending_tense: 'morph-ending',
  connector: 'morph-ending',
  noun: 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]',
};

interface LessonPlayerProps {
  lesson: LessonDetailDTO;
  isDev?: boolean;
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
  isDev = false,
  onExit,
  onComplete,
}) => {
  const synthesizedBriefingPages = useMemo<TeachingPageDTO[]>(() => {
    if ((lesson.teachingPages?.length ?? 0) > 0) {
      return lesson.teachingPages!;
    }
    if (lesson.vocabulary.length === 0 && lesson.grammarNotes.length === 0) {
      return [];
    }
    const knownCount = lesson.vocabulary.filter((v) => v.knownStatus === 'known').length;
    const primaryGrammar = lesson.grammarNotes[0];
    return [
      {
        id: `${lesson.id}-briefing`,
        order: 1,
        badge: 'Pre-Lesson Briefing',
        title: `Key Vocabulary & Grammar for ${lesson.title}`,
        body: [
          `Review every word and grammar rule below before starting the quiz (${knownCount}/${lesson.vocabulary.length} marked as Known in your Lexicon).`,
          ...(primaryGrammar
            ? [`${primaryGrammar.title}: ${primaryGrammar.summary}. ${primaryGrammar.explanation}`]
            : []),
        ],
        table:
          lesson.vocabulary.length > 0
            ? {
                caption: 'Lesson Vocabulary Roster',
                headers: ['Term', 'IPA', 'Meaning', 'Status'],
                rows: lesson.vocabulary.map((v) => [
                  v.term,
                  v.phonetic,
                  v.translation,
                  v.knownStatus === 'known'
                    ? '✓ Known'
                    : v.knownStatus === 'learning'
                      ? 'Learning'
                      : 'New Word',
                ]),
              }
            : undefined,
        examples: [
          ...lesson.vocabulary.slice(0, 4).map((v) => ({
            target: v.exampleSentence,
            translation: v.exampleTranslation,
            note: `${v.term} (${v.translation})`,
            highlight: v.term,
          })),
          ...(primaryGrammar?.examples ?? []).map((ex) => ({
            target: ex.target,
            translation: ex.translation,
            note: primaryGrammar.title,
            highlight: ex.highlight,
          })),
        ],
        tip: primaryGrammar
          ? `${primaryGrammar.title}: ${primaryGrammar.summary}`
          : 'Speak each word out loud and toggle familiar words as Known in your Library.',
      },
    ];
  }, [lesson]);

  const hasTeaching = synthesizedBriefingPages.length > 0;
  const [phase, setPhase] = useState<'lesson' | 'quiz'>(
    hasTeaching ? 'lesson' : 'quiz'
  );
  const [teachingIdx, setTeachingIdx] = useState(0);
  const [showLessonDrawer, setShowLessonDrawer] = useState(false);
  const [showMorphology, setShowMorphology] = useState(false);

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
  const triggeredDiscoveryIdsRef = useRef<Set<string>>(new Set());
  const [discoveryQueue, setDiscoveryQueue] = useState<VocabularyItemDTO[]>([]);
  const exercise: ExerciseDTO | undefined = lesson.exercises[index];

  // Deterministic shuffle for matching pairs right column
  const shuffledRightPairs = useMemo(() => {
    if (!exercise?.pairs) return [];
    const copy = [...exercise.pairs];
    return copy.sort((a, b) => a.right.localeCompare(b.right));
  }, [exercise]);

  useEffect(() => {
    triggeredDiscoveryIdsRef.current = new Set();
    setDiscoveryQueue([]);
  }, [lesson.id]);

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

  // Trigger custom discovery popup + SFX once per newly visible `unseen` word/sentence
  useEffect(() => {
    if (summary || lesson.vocabulary.length === 0) return;

    const currentPage = synthesizedBriefingPages[teachingIdx];
    const visibleTexts: Array<string | undefined | null> = [];

    if (phase === 'lesson' && currentPage) {
      visibleTexts.push(...currentPage.body);
      if (currentPage.contrastPair) {
        visibleTexts.push(
          currentPage.contrastPair.left.sentence,
          currentPage.contrastPair.right.sentence
        );
      }
      if (currentPage.table) {
        visibleTexts.push(...currentPage.table.rows.map((r) => r[0]));
      }
      if (currentPage.examples) {
        visibleTexts.push(...currentPage.examples.map((ex) => ex.target));
      }
    } else if (phase === 'quiz' && exercise) {
      visibleTexts.push(exercise.prompt, exercise.targetText, exercise.audioText);
      if (exercise.dialogueLines) {
        visibleTexts.push(...exercise.dialogueLines.map((l) => l.text));
      }
      if (exercise.options) {
        visibleTexts.push(...exercise.options);
      }
      if (exercise.wordBank) {
        visibleTexts.push(...exercise.wordBank);
      }
      if (exercise.pairs) {
        visibleTexts.push(...exercise.pairs.flatMap((p) => [p.left, p.right]));
      }
    }

    const unseenMatched = extractMatchedVocabulary(
      visibleTexts,
      lesson.vocabulary,
      'unseen'
    );
    const newlyDiscovered = unseenMatched.filter(
      (item) => !triggeredDiscoveryIdsRef.current.has(item.id)
    );

    if (newlyDiscovered.length > 0) {
      for (const item of newlyDiscovered) {
        triggeredDiscoveryIdsRef.current.add(item.id);
      }
      setDiscoveryQueue(newlyDiscovered);
      playFirstSeenDiscoverySfx();
    }
  }, [phase, teachingIdx, index, summary, lesson.id, lesson.vocabulary, synthesizedBriefingPages, exercise]);

  useEffect(() => {
    return () => {
      stopMicRef.current?.();
    };
  }, []);

  if (!exercise && !summary) {
    return null;
  }

  const noteLookup = new Map(lesson.grammarNotes.map((g) => [g.id, g]));
  const teachingPages = synthesizedBriefingPages;
  const currentTeachingPage = teachingPages[teachingIdx];

  const enterKnowledgeCheck = () => {
    unlockDiscoveryAudio();
    startedAtRef.current = Date.now();
    setPhase('quiz');
  };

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
    unlockDiscoveryAudio();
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

  const handleDevSkipLesson = async (pass: boolean) => {
    setSubmitting(true);
    try {
      const total = Math.max(1, lesson.exercises.length);
      const targetCorrect = pass ? total : 0;
      const res = await api.submitLesson({
        lessonId: lesson.id,
        correctCount: targetCorrect,
        totalCount: total,
        durationSeconds: 30,
        mistakes: pass ? [] : lesson.exercises.map((e) => e.id),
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

  const handleDevAutoQuestion = (correct: boolean) => {
    if (!exercise || feedback) return;

    if (exercise.type === 'multiple_choice') {
      const choice = correct
        ? exercise.correctAnswer
        : (exercise.options ?? []).find((o) => o !== exercise.correctAnswer) ??
          'wrong-option';
      setSelectedOption(choice);
      if (correct) {
        setCorrectCount((c) => c + 1);
        setFeedback({ status: 'correct', message: '[Dev QA] Auto-tested correct!' });
      } else {
        setMistakes((m) => [...m, exercise.id]);
        setFeedback({
          status: 'wrong',
          message: '[Dev QA] Auto-tested incorrect.',
          detail: `Correct answer: ${exercise.correctAnswer}`,
        });
      }
      return;
    }

    if (exercise.type === 'word_bank') {
      const words = exercise.wordBank ?? [];
      if (correct) {
        const targetWords = exercise.correctAnswer.split(' ');
        const used = new Set<number>();
        const idxs: number[] = [];
        for (const tw of targetWords) {
          const foundIdx = words.findIndex((w, i) => !used.has(i) && w === tw);
          if (foundIdx >= 0) {
            used.add(foundIdx);
            idxs.push(foundIdx);
          }
        }
        setWordBankSelected(idxs);
        setCorrectCount((c) => c + 1);
        setFeedback({ status: 'correct', message: '[Dev QA] Auto-tested correct!' });
      } else {
        setWordBankSelected(words.length > 0 ? [words.length - 1] : []);
        setMistakes((m) => [...m, exercise.id]);
        setFeedback({
          status: 'wrong',
          message: '[Dev QA] Auto-tested incorrect.',
          detail: `Expected: ${exercise.correctAnswer}`,
        });
      }
      return;
    }

    if (exercise.type === 'fill_blank' || exercise.type === 'listening') {
      setTypedInput(correct ? exercise.correctAnswer : 'incorrect-dev');
      if (correct) {
        setCorrectCount((c) => c + 1);
        setFeedback({ status: 'correct', message: '[Dev QA] Auto-tested correct!' });
      } else {
        setMistakes((m) => [...m, exercise.id]);
        setFeedback({
          status: 'wrong',
          message: '[Dev QA] Auto-tested incorrect.',
          detail: `Correct answer: ${exercise.correctAnswer}`,
        });
      }
      return;
    }

    if (exercise.type === 'matching_pairs') {
      if (correct) {
        setMatchedPairIds((exercise.pairs ?? []).map((p) => p.id));
        setCorrectCount((c) => c + 1);
        setFeedback({ status: 'correct', message: '[Dev QA] Auto-tested pairs!' });
      } else {
        setMatchedPairIds([]);
        setMistakes((m) => [...m, exercise.id]);
        setFeedback({ status: 'wrong', message: '[Dev QA] Auto-tested incorrect.' });
      }
      return;
    }

    if (exercise.type === 'dialogue_builder') {
      const blanks = exercise.dialogueLines?.filter((l) => l.isBlank) ?? [];
      const ansMap: Record<string, string> = {};
      for (const b of blanks) {
        ansMap[b.id] = correct ? (b.blankAnswer ?? '') : 'wrong-reply';
      }
      setDialogueAnswers(ansMap);
      if (correct) {
        setCorrectCount((c) => c + 1);
        setFeedback({ status: 'correct', message: '[Dev QA] Auto-tested dialogue!' });
      } else {
        setMistakes((m) => [...m, exercise.id]);
        setFeedback({ status: 'wrong', message: '[Dev QA] Auto-tested incorrect.' });
      }
      return;
    }

    if (exercise.type === 'pronunciation') {
      setPronunciationResult({
        transcript: correct ? exercise.targetText ?? '' : 'wrong',
        confidence: correct ? 95 : 30,
        passed: correct,
        simulated: true,
      });
      if (correct) {
        setCorrectCount((c) => c + 1);
        setFeedback({ status: 'correct', message: '[Dev QA] Auto-tested speech pass!' });
      } else {
        setMistakes((m) => [...m, exercise.id]);
        setFeedback({ status: 'wrong', message: '[Dev QA] Auto-tested speech fail.' });
      }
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
        className="max-w-xl mx-auto editorial-card p-8 text-center space-y-6"
      >
        <div className="w-20 h-20 rounded-xl border border-[var(--accent-ochre)] bg-[var(--accent-ochre-soft)] text-[var(--accent-ochre)] flex items-center justify-center mx-auto">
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

  const classifySentenceStatus = (text?: string): 'unseen' | 'learning' | 'none' => {
    if (!text) return 'none';
    const matched = extractMatchedVocabulary([text], lesson.vocabulary);
    if (matched.some((v) => (v.knownStatus ?? 'unseen') === 'unseen')) return 'unseen';
    if (matched.some((v) => v.knownStatus === 'learning')) return 'learning';
    return 'none';
  };

  const discoveryPopupEl = (
    <FirstSeenDiscoveryPopup
      items={discoveryQueue}
      speechLocale={lesson.speechLocale}
      onReplaySfx={() => {
        unlockDiscoveryAudio();
        playFirstSeenDiscoverySfx();
      }}
      onDismiss={() => setDiscoveryQueue([])}
    />
  );

  // PHASE 1: TEXTBOOK LESSON (TEACHING BEFORE TESTING)
  if (phase === 'lesson' && currentTeachingPage) {
    const lessonProgressPct = Math.round(
      ((teachingIdx + 1) / teachingPages.length) * 100
    );
    const isLastPage = teachingIdx + 1 >= teachingPages.length;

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
              <span className="inline-flex items-center gap-1.5 text-[var(--accent-indigo)] font-bold">
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                Part 1: Lesson ({teachingIdx + 1}/{teachingPages.length}) · {lesson.title}
              </span>
              <span className="font-mono-num">{lessonProgressPct}%</span>
            </div>
            <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-[var(--accent-jade-fill)]"
                animate={{ width: `${lessonProgressPct}%` }}
                transition={{ type: 'spring', stiffness: 220, damping: 24 }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={enterKnowledgeCheck}
            className="hidden sm:inline-flex text-xs font-bold text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300 cursor-pointer"
          >
            Skip to Check →
          </button>
        </div>

        {/* Textbook Page Card */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentTeachingPage.id}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.2 }}
            className="editorial-card p-6 sm:p-8 space-y-6"
          >
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                <GraduationCap className="w-3.5 h-3.5" />
                {currentTeachingPage.badge}
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
                {currentTeachingPage.title}
              </h2>
            </div>

            {/* Textbook Paragraphs */}
            <div className="space-y-3">
              {currentTeachingPage.body.map((para, pIdx) => (
                <p
                  key={pIdx}
                  className="text-sm sm:text-base leading-relaxed text-slate-700 dark:text-slate-200"
                >
                  <LexiconAnnotatedText
                    text={para}
                    vocabulary={lesson.vocabulary}
                    grammarNotes={lesson.grammarNotes}
                  />
                </p>
              ))}
            </div>

            {/* Compare & Contrast Box */}
            {currentTeachingPage.contrastPair && (
              <div className="rounded-2xl p-4 sm:p-5 bg-indigo-50/70 dark:bg-indigo-950/35 border border-indigo-200 dark:border-indigo-800/60 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent-indigo)]">
                  Compare the Difference: {currentTeachingPage.contrastPair.title}
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900/80 border border-indigo-100 dark:border-indigo-900 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-display font-bold text-sm text-slate-900 dark:text-white">
                        <LexiconAnnotatedText
                          text={currentTeachingPage.contrastPair.left.sentence}
                          vocabulary={lesson.vocabulary}
                          grammarNotes={lesson.grammarNotes}
                        />
                      </p>
                      <AudioWaveform
                        text={currentTeachingPage.contrastPair.left.sentence}
                        lang={lesson.speechLocale}
                        compact
                        showSpeedToggle={false}
                      />
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {currentTeachingPage.contrastPair.left.explanation}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900/80 border border-indigo-100 dark:border-indigo-900 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-display font-bold text-sm text-slate-900 dark:text-white">
                        <LexiconAnnotatedText
                          text={currentTeachingPage.contrastPair.right.sentence}
                          vocabulary={lesson.vocabulary}
                          grammarNotes={lesson.grammarNotes}
                        />
                      </p>
                      <AudioWaveform
                        text={currentTeachingPage.contrastPair.right.sentence}
                        lang={lesson.speechLocale}
                        compact
                        showSpeedToggle={false}
                      />
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {currentTeachingPage.contrastPair.right.explanation}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Structured Reference Table */}
            {currentTeachingPage.table && (
              <div className="space-y-2">
                {currentTeachingPage.table.caption && (
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {currentTeachingPage.table.caption}
                  </p>
                )}
                <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-700">
                  <table className="w-full text-left text-xs sm:text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 text-xs">
                      <tr>
                        {currentTeachingPage.table.headers.map((h) => (
                          <th key={h} className="py-2.5 px-3.5 font-bold">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {currentTeachingPage.table.rows.map((row, rIdx) => (
                        <tr key={rIdx} className="bg-white dark:bg-slate-800/50">
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className={`py-2.5 px-3.5 ${
                                cIdx === 0
                                  ? 'font-bold text-slate-900 dark:text-white'
                                  : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {cIdx === 0 ? (
                                <LexiconAnnotatedText
                                  text={cell}
                                  vocabulary={lesson.vocabulary}
                                  grammarNotes={lesson.grammarNotes}
                                />
                              ) : (
                                cell
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Highlighted Examples with Audio, Bookmark Pin, Hanja & Morphology Toggle */}
            {currentTeachingPage.examples && currentTeachingPage.examples.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Examples & Pronunciation
                  </p>
                  {lesson.languageCode === 'ko' && (
                    <button
                      type="button"
                      aria-pressed={showMorphology}
                      onClick={() => setShowMorphology((prev) => !prev)}
                      className={`min-h-[34px] px-2.5 rounded-md border text-[11px] font-medium transition ${
                        showMorphology
                          ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {showMorphology ? 'Hide morphology' : 'Grammar colors'}
                    </button>
                  )}
                </div>
                <div className="space-y-2.5">
                  {currentTeachingPage.examples.map((ex, i) => {
                    const sentenceStatus = classifySentenceStatus(ex.target);
                    const hasHangul = Array.from(ex.target).some((c) => isHangulChar(c));
                    const morphTokens =
                      showMorphology && hasHangul
                        ? deconstructKoreanSentence(ex.target)
                        : [];
                    const hanjaHit = hasHangul
                      ? HANJA_ROOTS.find((h) => ex.target.includes(h.word))
                      : undefined;
                    return (
                    <div
                      key={i}
                      className={`p-3.5 rounded-lg border flex flex-col gap-2.5 ${
                        sentenceStatus === 'unseen'
                          ? 'bg-[var(--accent-ochre-soft)]/50 border-[var(--accent-ochre)]/50'
                          : sentenceStatus === 'learning'
                            ? 'bg-[var(--accent-indigo-soft)]/40 border-[var(--accent-indigo)]/40 border-dashed'
                            : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-hangul font-bold text-sm sm:text-base text-[var(--text-primary)]">
                              <LexiconAnnotatedText
                                text={ex.target}
                                vocabulary={lesson.vocabulary}
                                grammarNotes={lesson.grammarNotes}
                              />
                            </p>
                            {sentenceStatus === 'unseen' && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded border border-[var(--accent-ochre)]/40 text-[10px] font-semibold bg-[var(--accent-ochre-soft)] text-[var(--accent-ochre)]">
                                First-time sentence
                              </span>
                            )}
                            {sentenceStatus === 'learning' && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded border border-[var(--accent-indigo)]/30 text-[10px] font-semibold bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]">
                                Still learning
                              </span>
                            )}
                            {hanjaHit && (
                              <span
                                title={hanjaHit.roots.map((r) => `${r.hanja} (${r.meaning})`).join(' + ')}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[10px] font-mono-num text-[var(--text-secondary)]"
                              >
                                <span className="font-hangul font-semibold text-[var(--text-primary)]">
                                  {hanjaHit.hanja}
                                </span>
                                <span>{hanjaHit.word}</span>
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[var(--text-secondary)]">
                            {ex.translation}
                          </p>
                          {ex.note && (
                            <p className="font-mono-num text-[11px] text-[var(--accent-indigo)]">
                              {ex.note}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <BookmarkPinButton
                            itemType="phrase"
                            itemKey={`lesson:${lesson.id}:${i}`}
                            term={ex.target}
                            translation={ex.translation}
                            romanization={ex.note ?? ''}
                            compact
                          />
                          <AudioWaveform
                            text={ex.target}
                            lang={lesson.speechLocale}
                            compact
                            showSpeedToggle={false}
                          />
                        </div>
                      </div>

                      {morphTokens.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[var(--border-subtle)]">
                          {morphTokens.map((tok, tIdx) => (
                            <span
                              key={`${tok.text}-${tIdx}`}
                              title={tok.label}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-hangul ${MORPH_CLASS[tok.role]}`}
                            >
                              <strong className="font-semibold">{tok.text}</strong>
                              <span className="font-sans text-[10px] opacity-80">{tok.label}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );})}
                </div>
              </div>
            )}

            {/* Textbook Tip */}
            {currentTeachingPage.tip && (
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                <Sparkles className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong>Study Tip:</strong> {currentTeachingPage.tip}
                </p>
              </div>
            )}

            {/* Teaching Footer Navigation */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-700/70 flex items-center justify-between gap-3">
              {teachingIdx > 0 ? (
                <button
                  type="button"
                  onClick={() => setTeachingIdx((p) => p - 1)}
                  className="px-5 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>
              ) : (
                <div />
              )}

              {!isLastPage ? (
                <button
                  type="button"
                  onClick={() => {
                    unlockDiscoveryAudio();
                    setTeachingIdx((p) => p + 1);
                  }}
                  className="tactile-btn px-7 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Next Lesson Page</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={enterKnowledgeCheck}
                  className="tactile-btn px-7 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Start Knowledge Check</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
        {discoveryPopupEl}
      </div>
    );
  }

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
              {hasTeaching ? 'Part 2: Knowledge Check' : lesson.title} ({index + 1}/
              {lesson.exercises.length})
            </span>
            <span className="font-phonetic">{progressPct}%</span>
          </div>
          <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-[var(--accent-indigo-fill)]"
              animate={{ width: `${progressPct}%` }}
              transition={{ type: 'spring', stiffness: 220, damping: 24 }}
            />
          </div>
        </div>

        {hasTeaching && (
          <button
            type="button"
            onClick={() => setShowLessonDrawer((v) => !v)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-400 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-indigo-500" />
            <span className="hidden sm:inline">
              {showLessonDrawer ? 'Hide Lesson' : 'Review Lesson'}
            </span>
          </button>
        )}
      </div>

      {/* Optional Mid-Quiz Lesson Reference Drawer */}
      <AnimatePresence>
        {hasTeaching && showLessonDrawer && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="tactile-card rounded-2xl p-5 space-y-4 border-emerald-200 dark:border-emerald-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  Lesson Reference Notes
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowLessonDrawer(false);
                    setTeachingIdx(0);
                    setPhase('lesson');
                  }}
                  className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  Re-open Full Lesson View
                </button>
              </div>
              {teachingPages.map((tp) => (
                <div
                  key={tp.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 space-y-1.5 text-xs"
                >
                  <p className="font-display font-bold text-slate-900 dark:text-white">
                    {tp.title}
                  </p>
                  <p className="text-slate-600 dark:text-slate-300">{tp.body[0]}</p>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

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
                <LexiconAnnotatedText
                  text={exercise.prompt}
                  vocabulary={lesson.vocabulary}
                  grammarNotes={lesson.grammarNotes}
                />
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
                    <span className="text-base">
                      <LexiconAnnotatedText
                        text={opt}
                        vocabulary={lesson.vocabulary}
                        grammarNotes={lesson.grammarNotes}
                      />
                    </span>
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
                      <LexiconAnnotatedText
                        text={word}
                        vocabulary={lesson.vocabulary}
                        grammarNotes={lesson.grammarNotes}
                      />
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
                    <LexiconAnnotatedText
                      text={exercise.targetText}
                      vocabulary={lesson.vocabulary}
                      grammarNotes={lesson.grammarNotes}
                    />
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
                      <LexiconAnnotatedText
                        text={pair.left}
                        vocabulary={lesson.vocabulary}
                        grammarNotes={lesson.grammarNotes}
                      />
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
                      <LexiconAnnotatedText
                        text={pair.right}
                        vocabulary={lesson.vocabulary}
                        grammarNotes={lesson.grammarNotes}
                      />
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
                              <LexiconAnnotatedText
                                text={line.text.split('_____')[0]}
                                vocabulary={lesson.vocabulary}
                                grammarNotes={lesson.grammarNotes}
                              />
                              <span
                                className={`inline-block px-2.5 py-0.5 mx-1 rounded-lg border-2 font-bold ${
                                  chosen
                                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                                    : 'border-dashed border-amber-400 text-amber-600'
                                }`}
                              >
                                {chosen ?? '_____'}
                              </span>
                              <LexiconAnnotatedText
                                text={line.text.split('_____')[1] ?? ''}
                                vocabulary={lesson.vocabulary}
                                grammarNotes={lesson.grammarNotes}
                              />
                            </>
                          ) : (
                            <LexiconAnnotatedText
                              text={line.text}
                              vocabulary={lesson.vocabulary}
                              grammarNotes={lesson.grammarNotes}
                            />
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
                  {exercise.targetText && (
                    <LexiconAnnotatedText
                      text={exercise.targetText}
                      vocabulary={lesson.vocabulary}
                      grammarNotes={lesson.grammarNotes}
                    />
                  )}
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

            <DevQaBar
              visible={isDev}
              onAutoCorrect={feedback ? undefined : () => handleDevAutoQuestion(true)}
              onAutoIncorrect={feedback ? undefined : () => handleDevAutoQuestion(false)}
              onSkipPass={() => handleDevSkipLesson(true)}
              onSkipFail={() => handleDevSkipLesson(false)}
              skipPassLabel="Skip & Pass Lesson (100%)"
              skipFailLabel="Skip & Fail Lesson (0%)"
            />
          </div>
        </motion.div>
      </AnimatePresence>
      {discoveryPopupEl}
    </div>
  );
};
