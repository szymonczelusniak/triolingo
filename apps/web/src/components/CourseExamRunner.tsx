import React, { useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  GraduationCap,
  PenLine,
  SearchCheck,
  X,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { CourseExamDTO, CourseExamResultDTO } from '@triolingo/shared';
import { api } from '../lib/api';
import { DevQaBar } from './DevQaBar';

interface CourseExamRunnerProps {
  exam: CourseExamDTO;
  isDev: boolean;
  onExit: () => void;
  onCompleted: (result: CourseExamResultDTO) => void;
}

export const CourseExamRunner: React.FC<CourseExamRunnerProps> = ({
  exam,
  isDev,
  onExit,
  onCompleted,
}) => {
  const [readingAnswers, setReadingAnswers] = useState<Record<string, string>>({});
  const [flaggedErrorIds, setFlaggedErrorIds] = useState<Record<string, boolean>>({});
  const [clozeAnswers, setClozeAnswers] = useState<Record<string, string>>({});
  const [writingText, setWritingText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<CourseExamResultDTO | null>(null);

  const handleSubmit = async (devOverrideScore?: number) => {
    setSubmitting(true);
    try {
      const readingCorrect = exam.readingPassage.questions.filter(
        (q) => readingAnswers[q.id] === q.correctAnswer
      ).length;

      const errorSpans = exam.errorChallenge.spans.filter((s) => s.isError);
      const errorCorrect = errorSpans.filter((s) => flaggedErrorIds[s.id]).length;

      const clozeCorrect = exam.clozeTask.blanks.filter(
        (b) => clozeAnswers[b.id] === b.correctAnswer
      ).length;

      const res = await api.submitCourseExam(exam.courseId, {
        readingCorrect,
        readingTotal: Math.max(1, exam.readingPassage.questions.length),
        errorCorrect,
        errorTotal: Math.max(1, errorSpans.length),
        clozeCorrect,
        clozeTotal: Math.max(1, exam.clozeTask.blanks.length),
        writingText,
        devOverrideScore,
      });
      setResult(res);
      onCompleted(res);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDevAutoFill = (correct: boolean) => {
    const rAns: Record<string, string> = {};
    for (const q of exam.readingPassage.questions) {
      rAns[q.id] = correct ? q.correctAnswer : 'wrong';
    }
    setReadingAnswers(rAns);

    const eFlags: Record<string, boolean> = {};
    for (const s of exam.errorChallenge.spans) {
      if (correct && s.isError) eFlags[s.id] = true;
      if (!correct && !s.isError) eFlags[s.id] = true;
    }
    setFlaggedErrorIds(eFlags);

    const cAns: Record<string, string> = {};
    for (const b of exam.clozeTask.blanks) {
      cAns[b.id] = correct ? b.correctAnswer : 'wrong';
    }
    setClozeAnswers(cAns);

    setWritingText(
      correct
        ? `${exam.writingTask.sampleHint} ${exam.writingTask.requiredKeywords.join(' ')}`
        : 'bad'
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
            <GraduationCap className="w-10 h-10" />
          ) : (
            <AlertCircle className="w-10 h-10" />
          )}
        </div>

        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            {result.passed
              ? `${exam.languageName} Course Graduated!`
              : `Score Below ${exam.passThreshold}% Pass Threshold`}
          </span>
          <h2 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
            {result.score}% (+{result.xpEarned} XP)
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60">
            <p className="text-slate-500">Reading</p>
            <p className="font-display text-lg font-extrabold">{result.breakdown.readingScore}%</p>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60">
            <p className="text-slate-500">Errors</p>
            <p className="font-display text-lg font-extrabold">{result.breakdown.errorScore}%</p>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60">
            <p className="text-slate-500">Cloze</p>
            <p className="font-display text-lg font-extrabold">{result.breakdown.clozeScore}%</p>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60">
            <p className="text-slate-500">Letter</p>
            <p className="font-display text-lg font-extrabold">{result.breakdown.writingScore}%</p>
          </div>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/60 p-4 rounded-2xl">
          {result.writingFeedback}
        </p>

        <button
          type="button"
          onClick={onExit}
          className="w-full tactile-btn py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-display font-bold text-sm cursor-pointer"
        >
          Back to Course Path
        </button>
      </motion.div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onExit}
          className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            Final Course Exam • {exam.cefrRange} • Pass ≥ {exam.passThreshold}%
          </span>
          <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
            {exam.languageName} Comprehensive Certification Exam
          </h1>
        </div>
      </div>

      {/* Section 1: Reading Comprehension */}
      <div className="tactile-card rounded-3xl p-6 space-y-4">
        <h2 className="font-display font-extrabold text-base flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-indigo-500" />
          Section 1: Reading Comprehension — {exam.readingPassage.title}
        </h2>
        <p className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 text-sm leading-relaxed">
          {exam.readingPassage.text}
        </p>

        {exam.readingPassage.questions.map((q) => (
          <div key={q.id} className="space-y-2">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
              {q.question}
            </p>
            <div className="grid gap-2">
              {q.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() =>
                    setReadingAnswers((prev) => ({ ...prev, [q.id]: opt }))
                  }
                  className={`text-left px-3.5 py-2.5 rounded-xl border-2 text-xs font-semibold cursor-pointer ${
                    readingAnswers[q.id] === opt
                      ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Section 2: Error Detection */}
      <div className="tactile-card rounded-3xl p-6 space-y-4">
        <h2 className="font-display font-extrabold text-base flex items-center gap-2">
          <SearchCheck className="w-4 h-4 text-[#FF6B4A]" />
          Section 2: Spot the Grammar Errors in Student Text
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Click the segments below that contain an error:
        </p>
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 flex flex-wrap gap-2 leading-loose">
          {exam.errorChallenge.spans.map((span) => {
            const flagged = Boolean(flaggedErrorIds[span.id]);
            return (
              <button
                key={span.id}
                type="button"
                onClick={() =>
                  setFlaggedErrorIds((prev) => ({ ...prev, [span.id]: !prev[span.id] }))
                }
                className={`px-2.5 py-1 rounded-xl text-sm font-medium border transition cursor-pointer ${
                  flagged
                    ? 'border-rose-500 bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 underline decoration-wavy'
                    : 'border-transparent hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                {span.text}
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 3: Contextual Cloze */}
      <div className="tactile-card rounded-3xl p-6 space-y-4">
        <h2 className="font-display font-extrabold text-base">
          Section 3: {exam.clozeTask.title}
        </h2>
        {exam.clozeTask.blanks.map((blank) => (
          <div key={blank.id} className="space-y-2">
            <p className="text-xs font-bold">{blank.prompt}</p>
            <div className="flex flex-wrap gap-2">
              {blank.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() =>
                    setClozeAnswers((prev) => ({ ...prev, [blank.id]: opt }))
                  }
                  className={`px-3.5 py-2 rounded-xl border-2 text-xs font-bold cursor-pointer ${
                    clozeAnswers[blank.id] === opt
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Section 4: Formal Letter */}
      <div className="tactile-card rounded-3xl p-6 space-y-4">
        <h2 className="font-display font-extrabold text-base flex items-center gap-2">
          <PenLine className="w-4 h-4 text-emerald-500" />
          Section 4: {exam.writingTask.title}
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-300">
          {exam.writingTask.scenario}
        </p>
        <textarea
          rows={4}
          value={writingText}
          onChange={(e) => setWritingText(e.target.value)}
          placeholder={exam.writingTask.prompt}
          className="w-full p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
        />

        <div className="flex justify-end">
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit()}
            className="tactile-btn px-7 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-display font-bold text-sm cursor-pointer"
          >
            {submitting ? 'Grading Exam...' : 'Submit Final Exam'}
          </button>
        </div>

        <DevQaBar
          visible={isDev}
          onAutoCorrect={() => handleDevAutoFill(true)}
          onAutoIncorrect={() => handleDevAutoFill(false)}
          onSkipPass={() => handleSubmit(100)}
          onSkipFail={() => handleSubmit(30)}
        />
      </div>
    </div>
  );
};
