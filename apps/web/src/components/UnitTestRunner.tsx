import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  PenLine,
  Trophy,
  X,
} from 'lucide-react';
import { motion } from 'framer-motion';
import {
  evaluateTypedAnswer,
  type UnitTestDTO,
  type UnitTestResultDTO,
} from '@triolingo/shared';
import { api } from '../lib/api';
import { DevQaBar } from './DevQaBar';

interface UnitTestRunnerProps {
  unitTest: UnitTestDTO;
  isDev: boolean;
  onExit: () => void;
  onCompleted: (result: UnitTestResultDTO) => void;
}

export const UnitTestRunner: React.FC<UnitTestRunnerProps> = ({
  unitTest,
  isDev,
  onExit,
  onCompleted,
}) => {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [matchedPairs, setMatchedPairs] = useState<Record<string, boolean>>({});
  const [writingText, setWritingText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<UnitTestResultDTO | null>(null);
  const [error, setError] = useState<string | null>(null);

  const countObjectiveCorrect = (): number => {
    let correct = 0;
    for (const q of unitTest.questions) {
      if (q.type === 'matching_pairs') {
        if (matchedPairs[q.id]) correct += 1;
      } else {
        const userAns = answers[q.id] ?? '';
        if (
          evaluateTypedAnswer(userAns, q.correctAnswer, q.acceptedAnswers ?? [])
            .isCorrect
        ) {
          correct += 1;
        }
      }
    }
    return correct;
  };

  const handleSubmit = async (devOverrideScore?: number) => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.submitUnitTest(unitTest.unitId, {
        objectiveCorrect: countObjectiveCorrect(),
        objectiveTotal: Math.max(1, unitTest.questions.length),
        writingText,
        devOverrideScore,
      });
      setResult(res);
      onCompleted(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit Unit Test');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDevAutoFill = (correct: boolean) => {
    const nextAns: Record<string, string> = {};
    const nextMatched: Record<string, boolean> = {};
    for (const q of unitTest.questions) {
      if (q.type === 'matching_pairs') {
        nextMatched[q.id] = correct;
      } else {
        nextAns[q.id] = correct
          ? q.correctAnswer
          : 'incorrect-dev-answer';
      }
    }
    setAnswers(nextAns);
    setMatchedPairs(nextMatched);
    setWritingText(
      correct
        ? `${unitTest.writingTask.sampleHint} ${unitTest.writingTask.requiredKeywords.join(' ')}`
        : 'no'
    );
  };

  if (result) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-xl mx-auto tactile-card rounded-3xl p-8 text-center space-y-6"
      >
        <div
          className={`w-20 h-20 rounded-3xl mx-auto flex items-center justify-center text-white shadow-lg ${
            result.passed
              ? 'bg-gradient-to-br from-emerald-500 to-indigo-600'
              : 'bg-gradient-to-br from-rose-500 to-amber-500'
          }`}
        >
          {result.passed ? (
            <Trophy className="w-10 h-10" />
          ) : (
            <AlertCircle className="w-10 h-10" />
          )}
        </div>

        <div>
          <span
            className={`text-xs font-bold uppercase tracking-wider ${
              result.passed ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'
            }`}
          >
            {result.passed
              ? 'Unit Test Passed — Next Unit Unlocked!'
              : `Score Below ${unitTest.passThreshold}% Threshold`}
          </span>
          <h2 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
            {result.score}%
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Unit {unitTest.unitOrder}: {unitTest.unitTitle}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50">
            <p className="text-xs text-slate-500 dark:text-slate-400">Objective</p>
            <p className="font-display text-xl font-extrabold text-indigo-600 dark:text-indigo-400">
              {result.objectiveScore}%
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50">
            <p className="text-xs text-slate-500 dark:text-slate-400">Writing</p>
            <p className="font-display text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
              {result.writingScore}%
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-orange-50 dark:bg-orange-950/50">
            <p className="text-xs text-slate-500 dark:text-slate-400">XP Earned</p>
            <p className="font-display text-xl font-extrabold text-[#FF6B4A]">
              +{result.xpEarned}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-left text-xs space-y-1">
          <p className="font-bold text-slate-800 dark:text-slate-200">
            Writing Letter Feedback:
          </p>
          <p className="text-slate-600 dark:text-slate-300">{result.writingFeedback}</p>
        </div>

        <div className="flex gap-3">
          {!result.passed && (
            <button
              type="button"
              onClick={() => setResult(null)}
              className="flex-1 tactile-btn py-3.5 rounded-2xl bg-[#FF6B4A] hover:bg-[#f25a38] text-white font-display font-bold text-sm cursor-pointer"
            >
              Retry Unit Test
            </button>
          )}
          <button
            type="button"
            onClick={onExit}
            className="flex-1 tactile-btn py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-display font-bold text-sm cursor-pointer"
          >
            Back to Course Path
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onExit}
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 cursor-pointer"
            aria-label="Exit Unit Test"
          >
            <X className="w-5 h-5" />
          </button>
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              End-of-Unit Test • Pass ≥ {unitTest.passThreshold}%
            </span>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
              Unit {unitTest.unitOrder}: {unitTest.unitTitle}
            </h1>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 text-xs font-bold text-rose-700">
          {error}
        </div>
      )}

      {/* Part 1: Objective Unit Review Questions */}
      <div className="tactile-card rounded-3xl p-6 space-y-5">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="w-5 h-5 text-indigo-500" />
          <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
            Part 1: Knowledge Check ({unitTest.questions.length} questions)
          </h2>
        </div>

        <div className="space-y-5">
          {unitTest.questions.map((q, idx) => (
            <div
              key={q.id}
              className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-3"
            >
              <p className="font-display font-bold text-sm text-slate-900 dark:text-white">
                {idx + 1}. {q.prompt}
              </p>

              {q.type === 'multiple_choice' && q.options ? (
                <div className="grid gap-2">
                  {q.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                      className={`text-left px-3.5 py-2.5 rounded-xl border-2 text-xs font-semibold transition cursor-pointer ${
                        answers[q.id] === opt
                          ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              ) : q.type === 'matching_pairs' && q.pairs ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {q.pairs.map((p) => (
                      <div
                        key={p.id}
                        className="col-span-2 flex items-center justify-between px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                      >
                        <span className="font-bold">{p.left}</span>
                        <span className="text-slate-500">↔ {p.right}</span>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setMatchedPairs((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                    }
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border-2 cursor-pointer ${
                      matchedPairs[q.id]
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {matchedPairs[q.id] ? (
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Confirmed Pairs Verified
                      </span>
                    ) : (
                      'Confirm Vocabulary Pairs'
                    )}
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {q.targetText && (
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {q.targetText}
                    </p>
                  )}
                  <input
                    type="text"
                    value={answers[q.id] ?? ''}
                    onChange={(e) =>
                      setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                    placeholder="Type your answer..."
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Part 2: Writing Letter / Text Task */}
      <div className="tactile-card rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <PenLine className="w-5 h-5 text-[#FF6B4A]" />
          <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
            Part 2: {unitTest.writingTask.title}
          </h2>
        </div>

        <p className="text-sm text-slate-600 dark:text-slate-300">
          {unitTest.writingTask.scenario}
        </p>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-slate-500">Target keywords:</span>
          {unitTest.writingTask.requiredKeywords.map((kw) => (
            <span
              key={kw}
              className="px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 font-semibold"
            >
              {kw}
            </span>
          ))}
        </div>

        <textarea
          rows={4}
          value={writingText}
          onChange={(e) => setWritingText(e.target.value)}
          placeholder={unitTest.writingTask.prompt}
          className="w-full p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-indigo-500"
        />

        {unitTest.writingTask.diacritics.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500 mr-1">Accents:</span>
            {unitTest.writingTask.diacritics.map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setWritingText((prev) => prev + ch)}
                className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 text-sm font-semibold cursor-pointer"
              >
                {ch}
              </button>
            ))}
          </div>
        )}

        <div className="flex justify-end pt-2">
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit()}
            className="tactile-btn px-7 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-display font-bold text-sm cursor-pointer"
          >
            {submitting ? 'Grading Unit Test...' : 'Submit Unit Test'}
          </button>
        </div>

        <DevQaBar
          visible={isDev}
          onAutoCorrect={() => handleDevAutoFill(true)}
          onAutoIncorrect={() => handleDevAutoFill(false)}
          onSkipPass={() => handleSubmit(100)}
          onSkipFail={() => handleSubmit(20)}
        />
      </div>
    </div>
  );
};
