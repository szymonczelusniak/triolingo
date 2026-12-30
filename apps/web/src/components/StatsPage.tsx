import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  RefreshCw,
  Shield,
  Target,
} from 'lucide-react';
import {
  KO_SPEECH_LEVELS,
  STATS_RANGES,
  type HangameMode,
  type KoreanSpeechLevel,
  type KoreanStatsOverviewDTO,
  type StatsRange,
  type UserStatsDTO,
} from '@triolingo/shared';
import { api } from '../lib/api';

interface StatsPageProps {
  onStatsUpdated: (stats: UserStatsDTO) => void;
  onDrillWeakSpots?: (targets: string[]) => void;
}

const RANGE_LABELS: Record<StatsRange, { short: string; title: string }> = {
  '7d': { short: '7 days', title: 'Daily XP earned, last 7 days' },
  '30d': { short: '30 days', title: 'Daily XP earned, last 30 days' },
  all: { short: 'All time', title: 'Daily XP earned across recorded days' },
};

const SPEECH_LABELS: Record<KoreanSpeechLevel, { ko: string; en: string }> = {
  banmal: { ko: '반말', en: 'Banmal' },
  haeyoche: { ko: '해요체', en: 'Haeyoche' },
  hasipsioche: { ko: '하십시오체', en: 'Hasipsioche' },
};

const MODE_LABELS: Record<HangameMode, string> = {
  jamo_rush: 'Jamo Rush',
  hangul_blaster: 'Hangul Blaster',
  particle_quiz: 'Particle Quiz',
};

const SKILL_META = [
  { key: 'lessons' as const, label: 'Korean lessons' },
  { key: 'srs' as const, label: 'Anki SRS review' },
  { key: 'kokoa' as const, label: 'Kokoa speaking' },
  { key: 'hangame' as const, label: 'Hangame arcade' },
  { key: 'arena' as const, label: 'Challenge arena' },
];

const GOAL_OPTIONS = [20, 40, 60, 100];

function safePercent(num: number, den: number): number {
  if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((num / den) * 100)));
}

export const StatsPage: React.FC<StatsPageProps> = ({
  onStatsUpdated,
  onDrillWeakSpots,
}) => {
  const [range, setRange] = useState<StatsRange>('7d');
  const [overview, setOverview] = useState<KoreanStatsOverviewDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingGoal, setSavingGoal] = useState(false);
  const [buyingFreeze, setBuyingFreeze] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadOverview = useCallback(
    async (selectedRange: StatsRange) => {
      setLoading(true);
      setError(null);
      try {
        const data = await api.getStatsOverview(selectedRange);
        setOverview(data);
        onStatsUpdated(data.stats);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Unable to load Korean study statistics'
        );
      } finally {
        setLoading(false);
      }
    },
    [onStatsUpdated]
  );

  useEffect(() => {
    void loadOverview(range);
  }, [loadOverview, range]);

  const handleGoalChange = async (goal: number) => {
    setSavingGoal(true);
    setNotice(null);
    try {
      const updatedStats = await api.updateSettings({ dailyXpGoal: goal });
      onStatsUpdated(updatedStats);
      setOverview((prev) => (prev ? { ...prev, stats: updatedStats } : prev));
      setNotice(`Daily goal set to ${goal} XP.`);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not update daily goal.');
    } finally {
      setSavingGoal(false);
    }
  };

  const handleBuyFreeze = async () => {
    setBuyingFreeze(true);
    setNotice(null);
    try {
      const updatedStats = await api.updateSettings({ buyStreakFreeze: true });
      onStatsUpdated(updatedStats);
      setOverview((prev) => (prev ? { ...prev, stats: updatedStats } : prev));
      setNotice('Added 1 Streak Freeze.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not purchase Streak Freeze.');
    } finally {
      setBuyingFreeze(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header + Range Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            Korean Study Stats
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Course mastery, Hangul accuracy, Kokoa speaking habits, and Hangame highs for{' '}
            <code className="font-mono-num">course-ko</code>.
          </p>
        </div>

        <div
          className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1 self-start sm:self-auto"
          role="tablist"
          aria-label="Statistics time range"
        >
          {STATS_RANGES.map((r) => {
            const active = range === r;
            return (
              <button
                key={r}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setRange(r)}
                className={`min-h-[40px] px-3.5 rounded-md text-xs font-medium transition whitespace-nowrap ${
                  active
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                {RANGE_LABELS[r].short}
              </button>
            );
          })}
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-[var(--accent-jade)] bg-[var(--accent-jade-soft)] px-4 py-2.5 text-xs text-[var(--accent-jade)]"
        >
          {notice}
        </div>
      )}

      {loading && !overview ? (
        <div className="space-y-4" aria-busy="true" aria-label="Loading Korean study statistics">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="editorial-card p-5 space-y-2">
                <div className="h-3 w-24 rounded bg-[var(--bg-subtle)]" />
                <div className="h-8 w-16 rounded bg-[var(--bg-subtle)]" />
                <div className="h-3 w-32 rounded bg-[var(--bg-subtle)]" />
              </div>
            ))}
          </div>
          <div className="editorial-card p-6 text-center space-y-1">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              Loading {RANGE_LABELS[range].short} statistics...
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              Aggregating lessons, SRS reviews, Kokoa calls, and Hangame runs.
            </p>
          </div>
        </div>
      ) : error ? (
        <div
          role="alert"
          className="editorial-card rounded-2xl p-8 text-center space-y-3 border-[var(--accent-coral)]"
        >
          <p className="text-sm font-semibold text-[var(--accent-coral)]">{error}</p>
          <button
            type="button"
            onClick={() => void loadOverview(range)}
            className="min-h-[44px] px-4 rounded-lg bg-[var(--accent-indigo)] text-white dark:text-[#121211] text-xs font-semibold inline-flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            Retry
          </button>
        </div>
      ) : overview ? (
        <div className={`space-y-8 ${loading ? 'opacity-70 transition-opacity' : ''}`}>
          {/* Top-level Headline Metrics */}
          <section
            aria-label="Key metrics"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div className="editorial-card rounded-xl p-5 space-y-1.5">
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                Course completion
              </p>
              <p className="font-mono-num text-3xl font-semibold text-[var(--text-primary)]">
                {overview.course.completionPercent}%
              </p>
              <p className="text-xs text-[var(--text-secondary)] font-mono-num">
                {overview.course.completedLessons}/{overview.course.totalLessons} lessons,{' '}
                {overview.course.completedUnits}/{overview.course.totalUnits} units
              </p>
            </div>

            <div className="editorial-card rounded-xl p-5 space-y-1.5">
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                Hangul accuracy
              </p>
              <p className="font-mono-num text-3xl font-semibold text-[var(--accent-jade)]">
                {overview.course.hangulAccuracy}%
              </p>
              <p className="text-xs text-[var(--text-secondary)] font-mono-num">
                Overall accuracy {overview.stats.accuracyRate}%
              </p>
            </div>

            <div className="editorial-card rounded-xl p-5 space-y-1.5">
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                Active streak
              </p>
              <p className="font-mono-num text-3xl font-semibold text-[var(--accent-coral)]">
                {overview.stats.streakDays}d
              </p>
              <p className="text-xs text-[var(--text-secondary)] font-mono-num">
                Best {overview.stats.longestStreak}d, {overview.stats.streakFreezes} freezes
              </p>
            </div>

            <div className="editorial-card rounded-xl p-5 space-y-1.5">
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                Total XP & level
              </p>
              <p className="font-mono-num text-3xl font-semibold text-[var(--accent-indigo)]">
                {overview.stats.totalXp}
              </p>
              <p className="text-xs text-[var(--text-secondary)] font-mono-num">
                Lv.{overview.stats.accountLevel.level} ({overview.stats.accountLevel.title})
              </p>
            </div>
          </section>

          {/* Activity Chart + Daily Goal Controls */}
          <section className="grid gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
            <div className="editorial-card rounded-2xl p-5 sm:p-6 space-y-5 min-w-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                    {RANGE_LABELS[overview.range].title}
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] font-mono-num">
                    Today: {overview.stats.dailyXp} / {overview.stats.dailyXpGoal} XP (
                    {safePercent(overview.stats.dailyXp, overview.stats.dailyXpGoal)}%)
                  </p>
                </div>
                <span className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                  Updated {new Date(overview.generatedAt).toLocaleDateString()}
                </span>
              </div>

              {overview.activity.length === 0 ? (
                <div className="py-10 text-center rounded-xl border border-dashed border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
                  No Korean study activity recorded yet. Complete a lesson, Kokoa call, or
                  Hangame round to start your timeline.
                </div>
              ) : (
                <ActivityBarChart
                  points={overview.activity}
                  dailyGoal={overview.stats.dailyXpGoal}
                />
              )}
            </div>

            <div className="editorial-card rounded-2xl p-5 sm:p-6 space-y-5">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-[var(--accent-indigo)]" aria-hidden="true" />
                <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                  Daily goal & freeze
                </h2>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs text-[var(--text-secondary)] font-mono-num">
                  <span>Progress today</span>
                  <span>
                    {overview.stats.dailyXp}/{overview.stats.dailyXpGoal} XP
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--accent-indigo)] transition-all"
                    style={{
                      width: `${safePercent(
                        overview.stats.dailyXp,
                        overview.stats.dailyXpGoal
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-medium text-[var(--text-secondary)]">
                  Daily XP target
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {GOAL_OPTIONS.map((goal) => {
                    const active = overview.stats.dailyXpGoal === goal;
                    return (
                      <button
                        key={goal}
                        type="button"
                        disabled={savingGoal}
                        aria-pressed={active}
                        onClick={() => void handleGoalChange(goal)}
                        className={`min-h-[44px] rounded-lg border font-mono-num text-xs font-semibold transition disabled:opacity-50 ${
                          active
                            ? 'bg-[var(--accent-indigo)] border-[var(--accent-indigo)] text-white dark:text-[#121211]'
                            : 'bg-[var(--bg-canvas)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        {goal}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)] font-medium">
                    <Shield className="w-4 h-4 text-[var(--accent-jade)]" aria-hidden="true" />
                    Streak Freezes
                  </span>
                  <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                    {overview.stats.streakFreezes} equipped
                  </span>
                </div>
                <button
                  type="button"
                  disabled={buyingFreeze || overview.stats.totalXp < 50}
                  onClick={() => void handleBuyFreeze()}
                  className="w-full min-h-[44px] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:border-[var(--accent-indigo)] text-xs font-semibold text-[var(--text-primary)] transition disabled:opacity-50"
                >
                  {buyingFreeze ? 'Equipping...' : 'Equip +1 Streak Freeze (50 XP)'}
                </button>
              </div>
            </div>
          </section>

          {/* Lexicon Split + Skill Breakdown Table */}
          <section className="grid gap-6 lg:grid-cols-2">
            <div className="editorial-card rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                  Korean lexicon status
                </h2>
                <span className="font-mono-num text-xs text-[var(--text-secondary)]">
                  {overview.course.totalWords} words
                </span>
              </div>

              <div className="h-3 rounded-full bg-[var(--bg-subtle)] overflow-hidden flex">
                <div
                  className="h-full bg-[var(--accent-jade)]"
                  style={{
                    width: `${safePercent(
                      overview.course.knownWords,
                      overview.course.totalWords
                    )}%`,
                  }}
                />
                <div
                  className="h-full bg-[var(--accent-ochre)]"
                  style={{
                    width: `${safePercent(
                      overview.course.learningWords,
                      overview.course.totalWords
                    )}%`,
                  }}
                />
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  <p className="text-[var(--text-secondary)]">Known</p>
                  <p className="font-mono-num text-xl font-semibold text-[var(--accent-jade)] mt-0.5">
                    {overview.course.knownWords}
                  </p>
                  <p className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                    {safePercent(overview.course.knownWords, overview.course.totalWords)}%
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  <p className="text-[var(--text-secondary)]">Learning</p>
                  <p className="font-mono-num text-xl font-semibold text-[var(--accent-ochre)] mt-0.5">
                    {overview.course.learningWords}
                  </p>
                  <p className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                    {safePercent(overview.course.learningWords, overview.course.totalWords)}%
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  <p className="text-[var(--text-secondary)]">Unseen</p>
                  <p className="font-mono-num text-xl font-semibold text-[var(--text-primary)] mt-0.5">
                    {overview.course.unseenWords}
                  </p>
                  <p className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                    {safePercent(overview.course.unseenWords, overview.course.totalWords)}%
                  </p>
                </div>
              </div>
            </div>

            <div className="editorial-card rounded-2xl p-5 sm:p-6 space-y-4 overflow-x-auto">
              <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                Skill breakdown
              </h2>

              <table className="w-full text-left text-xs border-collapse min-w-[280px]">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                    <th className="py-2 font-medium">Mode</th>
                    <th className="py-2 font-medium text-right">XP</th>
                    <th className="py-2 font-medium text-right">Minutes</th>
                    <th className="py-2 font-medium text-right">Sessions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] font-mono-num">
                  {SKILL_META.map((row) => {
                    const metric = overview.skills[row.key];
                    return (
                      <tr key={row.key}>
                        <td className="py-2.5 font-sans font-medium text-[var(--text-primary)]">
                          {row.label}
                        </td>
                        <td className="py-2.5 text-right text-[var(--text-primary)]">
                          {metric.xp}
                        </td>
                        <td className="py-2.5 text-right text-[var(--text-secondary)]">
                          {metric.minutes}
                        </td>
                        <td className="py-2.5 text-right text-[var(--text-secondary)]">
                          {metric.sessions}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Kokoa Speech-Level Distribution + Hangame Highs */}
          <section className="grid gap-6 lg:grid-cols-2">
            <div className="editorial-card rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                  Kokoa speaking summary
                </h2>
                <span className="font-mono-num text-xs text-[var(--text-secondary)]">
                  {overview.kokoa.totalSessions} calls
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <p className="text-[var(--text-secondary)]">Turns</p>
                  <p className="font-mono-num text-lg font-semibold text-[var(--text-primary)]">
                    {overview.kokoa.totalTurns}
                  </p>
                </div>
                <div>
                  <p className="text-[var(--text-secondary)]">Avg Hangul</p>
                  <p className="font-mono-num text-lg font-semibold text-[var(--accent-jade)]">
                    {Math.round(Math.min(1, Math.max(0, overview.kokoa.avgHangulRatio)) * 100)}%
                  </p>
                </div>
                <div>
                  <p className="text-[var(--text-secondary)]">Minutes</p>
                  <p className="font-mono-num text-lg font-semibold text-[var(--text-primary)]">
                    {overview.kokoa.totalMinutes}
                  </p>
                </div>
                <div>
                  <p className="text-[var(--text-secondary)]">Favorite</p>
                  <p className="text-sm font-semibold text-[var(--text-primary)] capitalize">
                    {overview.kokoa.favoriteScenario
                      ? overview.kokoa.favoriteScenario.replace('_', ' ')
                      : 'None yet'}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  Speech-level distribution
                </p>
                {(() => {
                  const dist = overview.course.speechLevelDistribution;
                  const total = KO_SPEECH_LEVELS.reduce((acc, k) => acc + (dist[k] ?? 0), 0);
                  return KO_SPEECH_LEVELS.map((lvl) => {
                    const count = dist[lvl] ?? 0;
                    const pct = safePercent(count, total);
                    return (
                      <div key={lvl} className="space-y-1 text-xs">
                        <div className="flex justify-between gap-2">
                          <span className="font-hangul text-[var(--text-primary)]">
                            {SPEECH_LABELS[lvl].ko}{' '}
                            <span className="text-[var(--text-secondary)] font-sans">
                              ({SPEECH_LABELS[lvl].en})
                            </span>
                          </span>
                          <span className="font-mono-num text-[var(--text-secondary)]">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                          <div
                            className="h-full bg-[var(--accent-indigo)]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>

            <div className="editorial-card rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                  Hangame high scores
                </h2>
                <span className="font-mono-num text-xs text-[var(--text-secondary)]">
                  {overview.hangame.totalRounds} rounds
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <p className="text-[var(--text-secondary)]">Best score</p>
                  <p className="font-mono-num text-lg font-semibold text-[var(--accent-indigo)]">
                    {overview.hangame.highScore}
                  </p>
                </div>
                <div>
                  <p className="text-[var(--text-secondary)]">Best combo</p>
                  <p className="font-mono-num text-lg font-semibold text-[var(--text-primary)]">
                    {overview.hangame.bestCombo}x
                  </p>
                </div>
                <div>
                  <p className="text-[var(--text-secondary)]">Cleared</p>
                  <p className="font-mono-num text-lg font-semibold text-[var(--text-primary)]">
                    {overview.hangame.totalItemsCleared}
                  </p>
                </div>
                <div>
                  <p className="text-[var(--text-secondary)]">Accuracy</p>
                  <p className="font-mono-num text-lg font-semibold text-[var(--accent-jade)]">
                    {overview.hangame.avgAccuracyPercent}%
                  </p>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                {(Object.keys(MODE_LABELS) as HangameMode[]).map((mode) => (
                  <div
                    key={mode}
                    className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs"
                  >
                    <span className="font-medium text-[var(--text-primary)]">
                      {MODE_LABELS[mode]}
                    </span>
                    <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                      {overview.hangame.modeHighScores[mode] ?? 0} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Milestones */}
          <section className="editorial-card rounded-2xl p-5 sm:p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
              Milestones
            </h2>
            {overview.milestones.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                No milestones available yet.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {overview.milestones.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {m.achieved ? (
                          <CheckCircle2
                            className="w-4 h-4 text-[var(--accent-jade)] shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <Circle
                            className="w-4 h-4 text-[var(--text-secondary)] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <h3 className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {m.title}
                        </h3>
                      </div>
                      <span className="font-mono-num text-[11px] text-[var(--text-secondary)] shrink-0">
                        {Math.min(100, Math.max(0, Math.round(m.progressPercent)))}%
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">{m.description}</p>
                    <div className="h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div
                        className={
                          m.achieved
                            ? 'h-full bg-[var(--accent-jade)]'
                            : 'h-full bg-[var(--accent-indigo)]'
                        }
                        style={{
                          width: `${Math.min(100, Math.max(0, Math.round(m.progressPercent)))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 12-Week Study Consistency Heatmap */}
          {overview.heatmap && overview.heatmap.length > 0 && (
            <section className="editorial-card p-5 space-y-3 min-w-0 overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                    12-Week Study Consistency Heatmap
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Daily XP, study minutes, and SRS reviews across the last 84 days.
                  </p>
                </div>
                <span className="font-mono-num text-xs font-semibold text-[var(--text-primary)]">
                  {overview.totalHoursStudied ?? Number((overview.stats.totalMinutesStudied / 60).toFixed(1))}h total studied
                </span>
              </div>
              <div className="overflow-x-auto pb-1">
                <div
                  className="grid w-max"
                  style={{
                    gridTemplateRows: 'repeat(7, 14px)',
                    gridAutoFlow: 'column',
                    gridAutoColumns: '14px',
                    gap: '4px',
                  }}
                  role="img"
                  aria-label="12-week daily Korean study activity heatmap"
                >
                  {overview.heatmap.map((cell) => {
                    const levelClass =
                      cell.level === 0
                        ? 'bg-[var(--bg-subtle)]'
                        : cell.level === 1
                          ? 'bg-[var(--accent-indigo)]/25'
                          : cell.level === 2
                            ? 'bg-[var(--accent-indigo)]/50'
                            : cell.level === 3
                              ? 'bg-[var(--accent-indigo)]/75'
                              : 'bg-[var(--accent-indigo-fill)]';
                    return (
                      <div
                        key={cell.date}
                        tabIndex={0}
                        role="gridcell"
                        aria-label={`${cell.date}: ${cell.xp} XP, ${cell.minutes} minutes, ${cell.reviews} reviews`}
                        title={`${cell.date}: ${cell.xp} XP, ${cell.minutes}m, ${cell.reviews} reviews`}
                        className={`w-[14px] h-[14px] aspect-square rounded-[3px] border border-[var(--border-subtle)]/60 ${levelClass}`}
                      />
                    );
                  })}
                </div>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
                <span>Less</span>
                <span className="w-3 h-3 rounded-[2px] bg-[var(--bg-subtle)] border border-[var(--border-subtle)]" />
                <span className="w-3 h-3 rounded-[2px] bg-[var(--accent-indigo)]/25" />
                <span className="w-3 h-3 rounded-[2px] bg-[var(--accent-indigo)]/50" />
                <span className="w-3 h-3 rounded-[2px] bg-[var(--accent-indigo)]/75" />
                <span className="w-3 h-3 rounded-[2px] bg-[var(--accent-indigo-fill)]" />
                <span>More</span>
              </div>
            </section>
          )}

          {/* Hangul Mastery + SRS Retention & 7-Day Forecast */}
          <div className="grid gap-5 lg:grid-cols-2">
            {overview.hangulMasterySummary && (
              <section className="editorial-card p-5 space-y-4">
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Hangul & Grammar Mastery
                </h2>
                <div className="space-y-3 text-xs">
                  {(
                    [
                      {
                        label: 'Consonants (basic, aspirated, tense)',
                        val: overview.hangulMasterySummary.consonantsMastered,
                        total: overview.hangulMasterySummary.consonantsTotal,
                        color: 'bg-[var(--accent-indigo-fill)]',
                      },
                      {
                        label: 'Vowels (basic & compound)',
                        val: overview.hangulMasterySummary.vowelsMastered,
                        total: overview.hangulMasterySummary.vowelsTotal,
                        color: 'bg-[var(--accent-jade-fill)]',
                      },
                      {
                        label: 'Grammar rules unlocked',
                        val: overview.hangulMasterySummary.grammarRulesUnlocked,
                        total: 12,
                        color: 'bg-[var(--accent-ochre-fill)]',
                      },
                    ] as const
                  ).map((row) => (
                    <div key={row.label} className="space-y-1">
                      <div className="flex justify-between">
                        <span className="text-[var(--text-secondary)]">{row.label}</span>
                        <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                          {row.val}/{row.total}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <div
                          className={`h-full ${row.color}`}
                          style={{ width: `${safePercent(row.val, row.total)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                  <p className="text-[11px] text-[var(--text-secondary)] pt-1">
                    Representative batchim sounds covered: <span className="font-mono-num font-semibold">{overview.hangulMasterySummary.batchimTotal}</span>
                  </p>
                </div>
              </section>
            )}

            {overview.srsBreakdown && overview.forecast7d && (
              <section className="editorial-card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                    SRS Retention & 7-Day Review Forecast
                  </h2>
                  <span className="font-mono-num text-xs text-[var(--text-secondary)]">
                    Ease {overview.srsBreakdown.averageEaseFactor} | Ret. {overview.srsBreakdown.retentionRate}%
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="editorial-subcard p-2.5">
                    <p className="font-mono-num text-lg font-bold text-[var(--accent-jade)]">
                      {overview.srsBreakdown.matureCards}
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)]">Mature</p>
                  </div>
                  <div className="editorial-subcard p-2.5">
                    <p className="font-mono-num text-lg font-bold text-[var(--accent-indigo)]">
                      {overview.srsBreakdown.learningCards}
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)]">Learning</p>
                  </div>
                  <div className="editorial-subcard p-2.5">
                    <p className="font-mono-num text-lg font-bold text-[var(--text-primary)]">
                      {overview.srsBreakdown.newCards}
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)]">New</p>
                  </div>
                </div>
                <div className="flex items-end gap-2 h-28 pt-2">
                  {(() => {
                    const maxDue = Math.max(1, ...overview.forecast7d.map((d) => d.dueCount));
                    return overview.forecast7d.map((d) => (
                      <div key={d.date} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                        <span className="font-mono-num text-[10px] text-[var(--text-secondary)]">
                          {d.dueCount}
                        </span>
                        <div className="w-full flex-1 bg-[var(--bg-subtle)] rounded flex items-end p-0.5">
                          <div
                            className="w-full rounded-sm bg-[var(--accent-indigo-fill)]"
                            style={{ height: `${Math.max(4, Math.round((d.dueCount / maxDue) * 100))}%` }}
                          />
                        </div>
                        <span className="font-mono-num text-[10px] text-[var(--text-secondary)] truncate max-w-full">
                          {d.label}
                        </span>
                      </div>
                    ));
                  })()}
                </div>
              </section>
            )}
          </div>

          {/* 6-Skill Accuracy Split & Weak-Spot Diagnostics */}
          <div className="grid gap-5 lg:grid-cols-2">
            {overview.skillAccuracy && (
              <section className="editorial-card p-5 space-y-3">
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Skill Accuracy Split
                </h2>
                <div className="space-y-2.5 text-xs">
                  {(
                    [
                      { label: 'Reading', val: overview.skillAccuracy.reading },
                      { label: 'Listening (Dictation)', val: overview.skillAccuracy.listening },
                      { label: 'Writing / Typing', val: overview.skillAccuracy.writing },
                      { label: 'Grammar / Particles', val: overview.skillAccuracy.grammar },
                      { label: 'Speaking (Hangul %)', val: overview.skillAccuracy.speaking },
                      { label: 'Hangame', val: overview.skillAccuracy.hangame },
                    ] as const
                  ).map((sk) => (
                    <div key={sk.label} className="space-y-1">
                      <div className="flex justify-between">
                        <span className="text-[var(--text-secondary)]">{sk.label}</span>
                        <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                          {sk.val}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                        <div
                          className={`h-full ${
                            sk.val >= 80
                              ? 'bg-[var(--accent-jade-fill)]'
                              : sk.val >= 50
                                ? 'bg-[var(--accent-indigo-fill)]'
                                : 'bg-[var(--accent-coral-fill)]'
                          }`}
                          style={{ width: `${Math.max(2, sk.val)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="editorial-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                    Weak-Spot Diagnostics
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Top missed Korean words & phrases across Hangame and SRS.
                  </p>
                </div>
                {overview.weakSpots && overview.weakSpots.length > 0 && onDrillWeakSpots && (
                  <button
                    type="button"
                    onClick={() => onDrillWeakSpots(overview.weakSpots!.map((w) => w.target))}
                    className="min-h-[40px] px-3.5 rounded-lg bg-[var(--accent-coral-fill)] text-white text-xs font-semibold"
                  >
                    Drill Weak Spots
                  </button>
                )}
              </div>

              {!overview.weakSpots || overview.weakSpots.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)] py-3">
                  No missed Korean items recorded yet. Complete a Hangame sandbox round or SRS review to populate weak-spot diagnostics.
                </p>
              ) : (
                <ul className="divide-y divide-[var(--border-subtle)]">
                  {overview.weakSpots.map((spot) => (
                    <li key={spot.itemId} className="py-2.5 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-hangul text-base font-bold text-[var(--text-primary)]">
                          {spot.target}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {spot.translation ?? 'Korean item'} ({spot.source})
                        </p>
                      </div>
                      <span className="font-mono-num text-xs font-semibold px-2 py-0.5 rounded bg-[var(--accent-coral-soft)] text-[var(--accent-coral)]">
                        {spot.missCount} misses
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      ) : null}
    </div>
  );
};

interface ActivityBarChartProps {
  points: KoreanStatsOverviewDTO['activity'];
  dailyGoal: number;
}

const ActivityBarChart: React.FC<ActivityBarChartProps> = ({ points, dailyGoal }) => {
  const maxXp = Math.max(dailyGoal, ...points.map((p) => p.xp), 20);
  const dense = points.length > 12;

  return (
    <div className="space-y-3 overflow-x-auto">
      <div
        className={`flex items-end gap-1.5 sm:gap-2 h-44 pt-4 ${dense ? 'min-w-[520px]' : ''}`}
        role="img"
        aria-label={`Bar chart showing ${points.length} days of XP earned`}
      >
        {points.map((pt, idx) => {
          const pct = pt.xp > 0 ? Math.max(6, Math.round((pt.xp / maxXp) * 100)) : 2;
          const metGoal = pt.xp >= dailyGoal && dailyGoal > 0;
          const showLabel = !dense || idx === 0 || idx === points.length - 1 || idx % 5 === 0;
          return (
            <div
              key={pt.date}
              className="flex-1 min-w-0 flex flex-col items-center gap-1.5 h-full justify-end"
              title={`${pt.date}: ${pt.xp} XP, ${pt.minutes}m, ${pt.lessonsCount} lessons, ${pt.kokoaTurns} Kokoa turns, ${pt.hangameRounds} Hangame rounds`}
            >
              {!dense && (
                <span className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                  {pt.xp}
                </span>
              )}
              <div className="w-full flex-1 rounded-md bg-[var(--bg-subtle)] flex items-end overflow-hidden p-0.5">
                <div
                  className={`w-full rounded-sm transition-all ${
                    metGoal
                      ? 'bg-[var(--accent-jade)]'
                      : pt.xp > 0
                        ? 'bg-[var(--accent-indigo)]'
                        : 'bg-[var(--border-strong)]/40'
                  }`}
                  style={{ height: `${pct}%` }}
                />
              </div>
              <span className="font-mono-num text-[10px] text-[var(--text-secondary)] truncate max-w-full">
                {showLabel ? pt.label : ''}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--text-secondary)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[var(--accent-jade)]" />
          Goal met ({dailyGoal}+ XP)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[var(--accent-indigo)]" />
          Active day
        </span>
      </div>
    </div>
  );
};
