import React from 'react';
import {
  CheckCircle2,
  Clock,
  Play,
  RotateCcw,
  Sparkles,
  Award,
  BookOpen,
  Layers,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { CourseDTO, LessonSummaryDTO } from '@triolingo/shared';

interface CoursePathViewProps {
  courses: CourseDTO[];
  activeCourseId: string;
  onSelectCourse: (courseId: string) => void;
  onStartLesson: (lesson: LessonSummaryDTO) => void;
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
  onSelectCourse,
  onStartLesson,
  dueSrsCount,
  onOpenReview,
}) => {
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
            <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-900/70 p-1.5 rounded-2xl">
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

          <div className="mt-6 grid grid-cols-3 gap-3 pt-4 border-t border-slate-100 dark:border-slate-700/70">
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
        {activeCourse.units.map((unit, uIdx) => (
          <motion.div
            key={unit.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: uIdx * 0.06 }}
            className="tactile-card rounded-3xl p-6"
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
                </div>
                <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                  {unit.title}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {unit.description}
                </p>
              </div>

              {/* Unit Mastery Meter */}
              <div className="min-w-[200px] bg-slate-50 dark:bg-slate-900/60 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-700/70">
                <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                  <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-200">
                    <Award className="w-4 h-4 text-amber-500" />
                    Mastery Tier {unit.masteryLevel}/5
                  </span>
                  <span className="font-phonetic text-indigo-600 dark:text-indigo-400">
                    {unit.masteryPercent}%
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500"
                    initial={{ width: 0 }}
                    animate={{ width: `${unit.masteryPercent}%` }}
                    transition={{ duration: 0.6, ease: 'easeOut' }}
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
                    lesson.completed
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
                      onClick={() => onStartLesson(lesson)}
                      className={`tactile-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                        lesson.completed
                          ? 'bg-white dark:bg-slate-700 text-slate-800 dark:text-white border border-slate-200 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-600'
                          : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                      }`}
                    >
                      {lesson.completed ? (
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
          </motion.div>
        ))}
      </section>
    </div>
  );
};
