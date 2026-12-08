import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  GraduationCap,
  Layers,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { CourseDTO, LessonSummaryDTO, UnitDTO } from '@triolingo/shared';

interface CoursePathViewProps {
  courses: CourseDTO[];
  activeCourseId: string;
  isDev: boolean;
  onSelectCourse: (courseId: string) => void;
  onStartLesson: (lesson: LessonSummaryDTO) => void;
  onStartUnitTest: (unit: UnitDTO) => void;
  onStartCourseExam: (course: CourseDTO) => void;
  dueSrsCount: number;
  onOpenReview: () => void;
}

const cefrColorMap: Record<string, string> = {
  A1: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
  A2: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300',
  B1: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
  B2: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300',
};

export const CoursePathView: React.FC<CoursePathViewProps> = ({
  courses,
  activeCourseId,
  isDev,
  onSelectCourse,
  onStartLesson,
  onStartUnitTest,
  onStartCourseExam,
  dueSrsCount,
  onOpenReview,
}) => {
  const [peekedUnitIds, setPeekedUnitIds] = useState<Record<string, boolean>>({});
  const activeCourse = courses.find((c) => c.id === activeCourseId) ?? courses[0];

  if (!activeCourse) {
    return (
      <div className="p-8 text-center text-slate-500 dark:text-slate-400">
        No courses available yet.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Course Switcher + Hero Banner */}
      <section className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="tactile-card rounded-3xl p-6 relative overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                <Layers className="w-3.5 h-3.5" />
                Active CEFR Path
              </span>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1 flex items-center gap-2.5">
                <span>{activeCourse.flagEmoji}</span>
                <span>{activeCourse.name}</span>
                <span className="text-base font-semibold text-slate-400 dark:text-slate-500">
                  ({activeCourse.nativeName})
                </span>
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 max-w-xl">
                {activeCourse.description}
              </p>
            </div>

            {/* Course Pills */}
            <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-slate-900/70 p-1.5 rounded-2xl">
              {courses.map((course) => {
                const selected = course.id === activeCourse.id;
                return (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => onSelectCourse(course.id)}
                    className={`px-3.5 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 cursor-pointer ${
                      selected
                        ? 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span>{course.flagEmoji}</span>
                    <span>{course.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100 dark:border-slate-700/70">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Course Progress</p>
              <p className="font-display text-lg font-bold text-indigo-600 dark:text-indigo-400">
                {activeCourse.completionPercent}%
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Lessons Done</p>
              <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {activeCourse.completedLessons} / {activeCourse.totalLessons}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Words Learned</p>
              <p className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {activeCourse.wordsLearned}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Special Chars</p>
              <p className="font-phonetic text-xs font-medium text-indigo-600 dark:text-indigo-400 mt-1 truncate">
                {activeCourse.diacritics.slice(0, 6).join(' ')}
              </p>
            </div>
          </div>

          {/* Course Overall Completion Bar */}
          <div className="mt-3 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-[#FF6B4A] to-emerald-500 transition-all duration-500"
              style={{ width: `${activeCourse.completionPercent}%` }}
            />
          </div>
        </div>

        {/* Anki Quick Launch Card */}
        <div className="rounded-3xl p-6 bg-gradient-to-br from-indigo-600 via-indigo-700 to-blue-800 text-white shadow-lg flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                Anki Memory Engine
              </span>
              <span className="font-phonetic text-xs text-indigo-200">
                {dueSrsCount} due
              </span>
            </div>
            <h2 className="font-display text-xl font-extrabold mt-4">
              {dueSrsCount > 0
                ? `${dueSrsCount} Anki cards ready for review`
                : 'Your Anki queue is up to date!'}
            </h2>
            <p className="text-sm text-indigo-100 mt-1.5">
              Strengthen recall with Anki Flashcards, Rapid Recall, and Audio Dictation.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenReview}
            className="mt-5 w-full tactile-btn bg-[#FF6B4A] hover:bg-[#f45c3a] text-white font-display font-bold text-sm py-3 px-4 rounded-2xl flex items-center justify-center gap-2 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>Open Anki</span>
          </button>
        </div>
      </section>

      {/* Units & Lessons Path */}
      <section className="space-y-8">
        {activeCourse.units.map((unit, uIdx) => {
          const allLessonsDone =
            unit.totalLessons > 0 && unit.completedLessons >= unit.totalLessons;
          const showFullUnitCheckpoint =
            !unit.locked &&
            allLessonsDone &&
            !unit.unitTestPassed &&
            !peekedUnitIds[unit.id];

          return (
          <motion.div
            key={unit.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: uIdx * 0.05 }}
            className={`tactile-card rounded-3xl p-6 relative overflow-hidden ${
              unit.locked ? 'opacity-75' : ''
            }`}
          >
            <div
              className={
                showFullUnitCheckpoint
                  ? 'blur-[2px] opacity-70 pointer-events-none select-none transition duration-300'
                  : 'transition duration-300'
              }
              aria-hidden={showFullUnitCheckpoint}
            >
            {/* Unit Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-700/70">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      cefrColorMap[unit.cefrLevel] ?? cefrColorMap.A1
                    }`}
                  >
                    CEFR {unit.cefrLevel}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    Unit {unit.order} • {unit.theme}
                  </span>
                  {unit.locked && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                      <Lock className="w-3 h-3" />
                      Locked
                    </span>
                  )}
                </div>
                <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                  {unit.title}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {unit.locked && unit.lockReason ? unit.lockReason : unit.description}
                </p>
              </div>

              {/* Unit Completion & Mastery Meter */}
              <div className="min-w-[230px] bg-slate-50 dark:bg-slate-900/60 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-700/70 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-200">
                    <Award className="w-4 h-4 text-amber-500" />
                    Completed ({unit.completedLessons}/{unit.totalLessons} lessons)
                  </span>
                  <span className="font-phonetic text-indigo-600 dark:text-indigo-400 font-bold">
                    {unit.completionPercent}%
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500"
                    initial={{ width: 0 }}
                    animate={{ width: `${unit.completionPercent}%` }}
                    transition={{ duration: 0.5, ease: 'easeOut' }}
                  />
                </div>
              </div>
            </div>

            {/* Lessons Grid */}
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {unit.lessons.map((lesson) => (
                <div
                  key={lesson.id}
                  className={`rounded-2xl p-4 border-2 transition flex flex-col justify-between gap-4 ${
                    unit.locked
                      ? 'border-slate-200/60 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-900/40'
                      : lesson.completed
                        ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-800/60 dark:bg-emerald-950/20'
                        : 'border-slate-200/80 bg-white dark:border-slate-700/80 dark:bg-slate-800/50 hover:border-indigo-400 dark:hover:border-indigo-500'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-400">
                        Lesson {lesson.order} • {lesson.theme}
                      </span>
                      {lesson.completed ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-900/60 px-2.5 py-0.5 rounded-full">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {lesson.bestScore}%
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-[#FF6B4A] bg-orange-50 dark:bg-orange-950/50 px-2.5 py-0.5 rounded-full">
                          +{lesson.xpReward} XP
                        </span>
                      )}
                    </div>

                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-white mt-2">
                      {lesson.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                      {lesson.subtitle}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-700/60">
                    <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {lesson.estimatedMinutes}m
                      </span>
                      <span>{lesson.exerciseCount} exercises</span>
                    </div>

                    <button
                      type="button"
                      disabled={unit.locked}
                      onClick={() => onStartLesson(lesson)}
                      className={`tactile-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold ${
                        unit.locked
                          ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                          : lesson.completed
                            ? 'bg-white dark:bg-slate-700 text-slate-800 dark:text-white border border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-600 cursor-pointer'
                            : 'bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer'
                      }`}
                    >
                      {unit.locked ? (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          <span>Locked</span>
                        </>
                      ) : lesson.completed ? (
                        <>
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Practice</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Start</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* End-of-Unit Test Gate */}
            <div className="mt-5 p-4 rounded-2xl border-2 border-dashed border-indigo-200 dark:border-indigo-800/70 bg-indigo-50/40 dark:bg-indigo-950/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    unit.unitTestPassed
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300'
                      : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300'
                  }`}
                >
                  <ClipboardCheck className="w-5 h-5" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                      Unit {unit.order} Checkpoint Test (Includes Writing Task)
                    </h4>
                    {unit.unitTestPassed && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 text-[11px] font-bold">
                        Passed {unit.unitTestBestScore}%
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Score at least {unit.unitTestPassThreshold}% to unlock the next unit.
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={unit.locked}
                onClick={() => onStartUnitTest(unit)}
                className={`tactile-btn px-5 py-2.5 rounded-xl text-xs font-bold shrink-0 ${
                  unit.locked
                    ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                    : unit.unitTestPassed
                      ? 'bg-white dark:bg-slate-700 text-slate-800 dark:text-white border border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-600 cursor-pointer'
                      : 'bg-[#FF6B4A] hover:bg-[#f25a38] text-white cursor-pointer'
                }`}
              >
                {unit.locked
                  ? 'Locked'
                  : unit.unitTestPassed
                    ? 'Retake Unit Test'
                    : 'Take Unit Test'}
              </button>
            </div>
            </div>

            {/* Full-Unit Blurred Checkpoint Test Overlay when all lessons are completed */}
            {showFullUnitCheckpoint && (
              <div
                className="absolute inset-0 z-20 flex items-center justify-center p-5 sm:p-8 bg-slate-950/15 dark:bg-slate-950/35"
                data-unit-checkpoint-overlay={unit.id}
              >
                <div className="w-full max-w-lg rounded-3xl p-6 sm:p-8 bg-white/95 dark:bg-slate-900/95 border-2 border-amber-400/85 dark:border-amber-500/75 shadow-2xl text-center space-y-4">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      Unit {unit.order} Lessons Complete ({unit.completedLessons}/
                      {unit.totalLessons})
                    </span>
                  </div>

                  <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 via-[#FF6B4A] to-indigo-600 text-white flex items-center justify-center shadow-lg">
                    <ClipboardCheck className="w-7 h-7" />
                  </div>

                  <div className="space-y-1.5">
                    <h3 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                      Unit {unit.order} Checkpoint Test
                    </h3>
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      {unit.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                      Includes objective review questions and a written letter task. Score
                      at least <strong>{unit.unitTestPassThreshold}%</strong> to pass Unit{' '}
                      {unit.order} and unlock the next unit.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => onStartUnitTest(unit)}
                      className="w-full sm:w-auto tactile-btn px-7 py-3 rounded-2xl bg-[#FF6B4A] hover:bg-[#f25a38] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <ClipboardCheck className="w-4 h-4" />
                      <span>Take Unit {unit.order} Checkpoint Test</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setPeekedUnitIds((prev) => ({ ...prev, [unit.id]: true }))
                      }
                      className="px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 hover:border-indigo-400 cursor-pointer"
                    >
                      Review Lessons
                    </button>
                  </div>
                </div>
              </div>
            )}
          </motion.div>
          );
        })}

        {/* Final Course Exam Card */}
        <div className="tactile-card rounded-3xl p-6 border-2 border-indigo-300/70 dark:border-indigo-700/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div
              className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${
                activeCourse.examPassed
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300'
                  : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300'
              }`}
            >
              <GraduationCap className="w-7 h-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                  {activeCourse.name} Final Certification Exam
                </h2>
                {activeCourse.examPassed && (
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 text-xs font-bold">
                    Graduated ({activeCourse.examBestScore}%)
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                Features Reading Comprehension, Error Detection, Grammar Cloze, and a Formal Letter (Pass ≥ {activeCourse.examPassThreshold}%).
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!activeCourse.examUnlocked && !isDev}
            onClick={() => onStartCourseExam(activeCourse)}
            className={`tactile-btn px-6 py-3 rounded-2xl text-xs font-bold shrink-0 ${
              !activeCourse.examUnlocked && !isDev
                ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                : 'bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer'
            }`}
          >
            {!activeCourse.examUnlocked && !isDev
              ? 'Pass All Units to Unlock'
              : activeCourse.examPassed
                ? 'Retake Final Exam'
                : !activeCourse.examUnlocked && isDev
                  ? 'Dev: Open Final Exam'
                  : 'Start Final Exam'}
          </button>
        </div>
      </section>
    </div>
  );
};
