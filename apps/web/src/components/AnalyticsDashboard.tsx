import React, { useState } from 'react';
import {
  Award,
  BookMarked,
  Clock,
  Flame,
  ShieldCheck,
  Target,
  TrendingUp,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type { CourseDTO, UserStatsDTO } from '@triolingo/shared';
import { api } from '../lib/api';

interface AnalyticsDashboardProps {
  stats: UserStatsDTO;
  courses: CourseDTO[];
  onStatsUpdated: (stats: UserStatsDTO) => void;
}

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  stats,
  courses,
  onStatsUpdated,
}) => {
  const [savingGoal, setSavingGoal] = useState(false);
  const [buyingFreeze, setBuyingFreeze] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const dailyPct = Math.min(
    100,
    Math.round((stats.dailyXp / Math.max(1, stats.dailyXpGoal)) * 100)
  );
  const maxWeekXp = Math.max(
    stats.dailyXpGoal,
    ...stats.weeklyXpHistory.map((d) => d.xp),
    20
  );

  const handleGoalChange = async (goal: number) => {
    setSavingGoal(true);
    setNotice(null);
    try {
      const updated = await api.updateSettings({ dailyXpGoal: goal });
      onStatsUpdated(updated);
      setNotice(`Daily XP goal updated to ${goal} XP.`);
    } finally {
      setSavingGoal(false);
    }
  };

  const handleBuyFreeze = async () => {
    setBuyingFreeze(true);
    setNotice(null);
    try {
      const updated = await api.updateSettings({ buyStreakFreeze: true });
      onStatsUpdated(updated);
      setNotice('Equipped +1 Streak Freeze (-50 XP).');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to equip freeze');
    } finally {
      setBuyingFreeze(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
          <TrendingUp className="w-4 h-4" />
          Habit Loop & Telemetry
        </span>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
          Progress Analytics
        </h1>
      </div>

      {notice && (
        <div className="px-4 py-3 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-xs font-semibold text-indigo-800 dark:text-indigo-200">
          {notice}
        </div>
      )}

      {/* Informational Account Level Banner */}
      <div className="tactile-card rounded-2xl p-5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="px-3 py-1 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-display font-extrabold text-sm">
              Level {stats.accountLevel.level}
            </span>
            <div>
              <p className="font-display font-bold text-sm text-slate-900 dark:text-white">
                {stats.accountLevel.title}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Informational milestone ({stats.totalXp} total XP • {stats.accountLevel.xpToNextLevel} XP to Level {stats.accountLevel.level + 1})
              </p>
            </div>
          </div>
          <span className="font-phonetic text-xs font-bold text-slate-500 dark:text-slate-400">
            {stats.accountLevel.progressPercent}%
          </span>
        </div>
        <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-400 via-[#FF6B4A] to-indigo-600"
            style={{ width: `${stats.accountLevel.progressPercent}%` }}
          />
        </div>
      </div>

      {/* Top KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="tactile-card rounded-2xl p-5 space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold">
            <span>Words Learned</span>
            <BookMarked className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">
            {stats.wordsLearned}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {stats.lessonsCompleted} lessons completed
          </p>
        </div>

        <div className="tactile-card rounded-2xl p-5 space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold">
            <span>Accuracy Rate</span>
            <Target className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="font-display text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {stats.accuracyRate}%
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Across exercises & SRS reviews
          </p>
        </div>

        <div className="tactile-card rounded-2xl p-5 space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold">
            <span>Time Studied</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">
            {stats.totalMinutesStudied}m
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {stats.totalXp} lifetime XP earned
          </p>
        </div>

        <div className="tactile-card rounded-2xl p-5 space-y-1">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold">
            <span>Active Streak</span>
            <Flame className="w-4 h-4 text-[#FF6B4A]" />
          </div>
          <p className="font-display text-3xl font-extrabold text-[#FF6B4A]">
            {stats.streakDays} days
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Best: {stats.longestStreak} days • {stats.streakFreezes} freezes
          </p>
        </div>
      </div>

      {/* Daily Goal + 7-Day Activity Chart */}
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="tactile-card rounded-3xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                7-Day XP Momentum
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Daily goal target: {stats.dailyXpGoal} XP
              </p>
            </div>
            <span className="font-phonetic text-xs font-bold px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
              Today: {stats.dailyXp} / {stats.dailyXpGoal} XP ({dailyPct}%)
            </span>
          </div>

          <div className="grid grid-cols-7 gap-3 items-end h-44 pt-4">
            {stats.weeklyXpHistory.map((day) => {
              const barPct = Math.max(6, Math.round((day.xp / maxWeekXp) * 100));
              const metGoal = day.xp >= stats.dailyXpGoal;
              return (
                <div key={day.date} className="flex flex-col items-center gap-2 h-full justify-end">
                  <span className="font-phonetic text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {day.xp}
                  </span>
                  <div className="w-full max-w-[38px] flex-1 bg-slate-100 dark:bg-slate-800 rounded-xl flex items-end overflow-hidden p-1">
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: `${barPct}%` }}
                      transition={{ duration: 0.5 }}
                      className={`w-full rounded-lg ${
                        metGoal
                          ? 'bg-gradient-to-t from-emerald-500 to-emerald-400'
                          : 'bg-gradient-to-t from-indigo-600 to-indigo-400'
                      }`}
                    />
                  </div>
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Habit Settings & Streak Freeze Inventory */}
        <div className="tactile-card rounded-3xl p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
              Daily XP Goal & Streak Shield
            </h2>

            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2">
                Select Daily Target
              </p>
              <div className="grid grid-cols-3 gap-2">
                {[30, 50, 100].map((goal) => (
                  <button
                    key={goal}
                    type="button"
                    disabled={savingGoal}
                    onClick={() => handleGoalChange(goal)}
                    className={`py-2.5 rounded-xl text-xs font-bold border-2 transition cursor-pointer ${
                      stats.dailyXpGoal === goal
                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {goal} XP
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-950 text-sky-600 dark:text-sky-300 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </span>
                <div>
                  <p className="font-display font-bold text-sm text-slate-900 dark:text-white">
                    Streak Freeze ({stats.streakFreezes})
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Protects your streak if you miss a day
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={buyingFreeze || stats.totalXp < 50}
                onClick={handleBuyFreeze}
                className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold shrink-0 cursor-pointer"
              >
                +1 (50 XP)
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Course & Unit Mastery Breakdown */}
      <div className="tactile-card rounded-3xl p-6 space-y-4">
        <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
          Unit Mastery Across Languages
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {courses.map((course) => (
            <div
              key={course.id}
              className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-base">
                  {course.flagEmoji} {course.name}
                </span>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {course.completionPercent}% • {course.completedLessons}/{course.totalLessons} lessons
                </span>
              </div>

              {course.units.map((u) => (
                <div key={u.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {u.cefrLevel} • {u.title}
                    </span>
                    <span className="inline-flex items-center gap-1 font-phonetic text-indigo-600 dark:text-indigo-400">
                      <Award className="w-3.5 h-3.5 text-amber-500" />
                      {u.completionPercent}% done • Tier {u.masteryLevel} ({u.masteryPercent}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-600"
                      style={{ width: `${u.completionPercent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
