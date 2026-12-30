import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileWarning,
  RotateCcw,
  Send,
  Shield,
  Sparkles,
  Swords,
  Target,
  Trophy,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type {
  BossScenarioDTO,
  BossTurnResponseDTO,
  CourseDTO,
  ErrorChallengeDTO,
  ErrorChallengeResultDTO,
  UserStatsDTO,
} from '@triolingo/shared';
import { api } from '../lib/api';
import { DevQaBar } from './DevQaBar';

interface ArenaViewProps {
  courses: CourseDTO[];
  activeCourseId: string;
  isDev: boolean;
  onStatsUpdated: (stats: UserStatsDTO) => void;
  onActiveGameChange?: (active: boolean) => void;
}

export const ArenaView: React.FC<ArenaViewProps> = ({
  courses,
  activeCourseId,
  isDev,
  onStatsUpdated,
  onActiveGameChange,
}) => {
  const [tab, setTab] = useState<'boss' | 'errors'>('boss');
  const [selectedCourseId, setSelectedCourseId] = useState(activeCourseId);

  // Boss Fights state
  const [bosses, setBosses] = useState<BossScenarioDTO[]>([]);
  const [activeBoss, setActiveBoss] = useState<BossScenarioDTO | null>(null);
  const [bossMessages, setBossMessages] = useState<
    Array<{ role: 'user' | 'boss'; text: string; translation?: string }>
  >([]);
  const [bossInput, setBossInput] = useState('');
  const [bossTurn, setBossTurn] = useState(1);
  const [goalProgress, setGoalProgress] = useState(0);
  const [patience, setPatience] = useState(100);
  const [matchedKeywords, setMatchedKeywords] = useState<string[]>([]);
  const [lastBossEval, setLastBossEval] = useState<BossTurnResponseDTO | null>(null);
  const [bossStatus, setBossStatus] = useState<'active' | 'won' | 'lost'>('active');
  const [sendingBoss, setSendingBoss] = useState(false);

  // Error-Detection state
  const [errorChallenges, setErrorChallenges] = useState<ErrorChallengeDTO[]>([]);
  const [activeChallenge, setActiveChallenge] = useState<ErrorChallengeDTO | null>(null);
  const [selectedSpans, setSelectedSpans] = useState<Record<string, string>>({});
  const [editingSpanId, setEditingSpanId] = useState<string | null>(null);
  const [errorResult, setErrorResult] = useState<ErrorChallengeResultDTO | null>(null);
  const [submittingErrors, setSubmittingErrors] = useState(false);

  const selectedCourse = courses.find((c) => c.id === selectedCourseId) ?? courses[0];

  useEffect(() => {
    onActiveGameChange?.(Boolean(activeBoss && bossStatus === 'active'));
    return () => onActiveGameChange?.(false);
  }, [activeBoss, bossStatus, onActiveGameChange]);

  useEffect(() => {
    api.getBosses(selectedCourseId).then((list) => {
      setBosses(list);
      setActiveBoss(null);
    });
    api.getErrorChallenges(selectedCourseId).then((list) => {
      setErrorChallenges(list);
      setActiveChallenge(list[0] ?? null);
      setSelectedSpans({});
      setEditingSpanId(null);
      setErrorResult(null);
    });
  }, [selectedCourseId]);

  const startBossFight = (boss: BossScenarioDTO) => {
    setActiveBoss(boss);
    setBossMessages([
      {
        role: 'boss',
        text: boss.openingLine,
        translation: boss.openingTranslation,
      },
    ]);
    setBossInput('');
    setBossTurn(1);
    setGoalProgress(0);
    setPatience(100);
    setMatchedKeywords([]);
    setLastBossEval(null);
    setBossStatus('active');
  };

  const submitBossMessage = async (msgText: string) => {
    if (!activeBoss || !msgText.trim() || bossStatus !== 'active') return;
    setSendingBoss(true);
    const clean = msgText.trim();
    const updatedHistory = [...bossMessages, { role: 'user' as const, text: clean }];
    setBossMessages(updatedHistory);
    setBossInput('');

    try {
      const res = await api.sendBossTurn({
        bossId: activeBoss.id,
        message: clean,
        turnNumber: bossTurn,
        currentGoalProgress: goalProgress,
        currentPatience: patience,
        matchedKeywordsSoFar: matchedKeywords,
        history: updatedHistory.map((m) => ({ role: m.role, text: m.text })),
      });

      setBossMessages((prev) => [
        ...prev,
        { role: 'boss', text: res.bossReply, translation: res.bossTranslation },
      ]);
      setBossTurn((t) => t + 1);
      setGoalProgress(res.goalProgress);
      setPatience(res.patience);
      setMatchedKeywords(res.allMatchedKeywords);
      setLastBossEval(res);
      setBossStatus(res.status);
      if (res.stats) onStatsUpdated(res.stats);
    } finally {
      setSendingBoss(false);
    }
  };

  const toggleErrorSpan = (spanId: string) => {
    if (errorResult) return;
    if (spanId in selectedSpans) {
      setSelectedSpans((prev) => {
        const copy = { ...prev };
        delete copy[spanId];
        return copy;
      });
      if (editingSpanId === spanId) setEditingSpanId(null);
    } else {
      setSelectedSpans((prev) => ({ ...prev, [spanId]: '' }));
      setEditingSpanId(spanId);
    }
  };

  const handleSubmitErrors = async () => {
    if (!activeChallenge) return;
    setSubmittingErrors(true);
    try {
      const selections = Object.entries(selectedSpans).map(([spanId, proposedFix]) => ({
        spanId,
        proposedFix,
      }));
      const res = await api.submitErrorChallenge({
        challengeId: activeChallenge.id,
        selections,
      });
      setErrorResult(res);
      onStatsUpdated(res.stats);
    } finally {
      setSubmittingErrors(false);
    }
  };

  const handleDevAutoErrors = (correct: boolean) => {
    if (!activeChallenge) return;
    const next: Record<string, string> = {};
    if (correct) {
      for (const s of activeChallenge.spans) {
        if (s.isError) next[s.id] = s.expectedFix ?? '';
      }
    } else {
      const distractor = activeChallenge.spans.find((s) => !s.isError);
      if (distractor) next[distractor.id] = 'wrong fix';
    }
    setSelectedSpans(next);
    setEditingSpanId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            <Swords className="w-4 h-4" />
            Applied Challenges
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
            Boss Fights & Error Detection
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Negotiate your way past real-world Bosses or grade student drafts with a red pen.
          </p>
        </div>

        {courses.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {courses.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCourseId(c.id)}
                className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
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

      {/* Mode Switcher */}
      <div className="inline-flex p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
        <button
          type="button"
          onClick={() => setTab('boss')}
          className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
            tab === 'boss'
              ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Swords className="w-3.5 h-3.5 text-[#FF6B4A]" />
          <span>Boss Fights (Negotiation)</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('errors')}
          className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
            tab === 'errors'
              ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <FileWarning className="w-3.5 h-3.5 text-amber-500" />
          <span>Error-Detection Challenges</span>
        </button>
      </div>

      {/* TAB 1: BOSS FIGHTS */}
      {tab === 'boss' && (
        !activeBoss ? (
          <div className="grid gap-4 md:grid-cols-2">
            {bosses.map((boss) => (
              <div
                key={boss.id}
                className="editorial-card p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-mono-num font-bold px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)]">
                      {boss.cefrLevel}
                    </span>
                    <span className="px-2.5 py-0.5 rounded border border-[var(--accent-coral)]/40 text-xs font-mono-num font-semibold bg-[var(--accent-coral-soft)] text-[var(--accent-coral)]">
                      +{boss.xpReward} XP
                    </span>
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                      {boss.title}
                    </h2>
                    <p className="text-xs font-medium text-[var(--accent-indigo)]">
                      {boss.bossName} ({boss.bossRole})
                    </p>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {boss.goalDescription}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {boss.requiredKeywords.map((kw) => (
                      <span
                        key={kw}
                        className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-phonetic text-[11px]"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => startBossFight(boss)}
                  className="w-full tactile-btn py-3 rounded-2xl bg-[#FF6B4A] hover:bg-[#f25a38] text-white font-display font-bold text-xs cursor-pointer"
                >
                  Challenge {boss.bossName}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
            {/* Boss Status HUD */}
            <div className="tactile-card rounded-3xl p-6 space-y-5">
              <div className="flex items-center gap-3">
                <span className="text-4xl">{activeBoss.avatarEmoji}</span>
                <div>
                  <h2 className="font-display font-extrabold text-lg text-slate-900 dark:text-white">
                    {activeBoss.bossName}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {activeBoss.bossRole}
                  </p>
                </div>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/60 p-3 rounded-xl">
                <strong>Goal:</strong> {activeBoss.goalDescription}
              </p>

              {/* Progress & Patience Meters */}
              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs font-bold mb-1">
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                      <Target className="w-3.5 h-3.5" /> Deal Progress
                    </span>
                    <span className="font-phonetic">{goalProgress}% / 75%</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${goalProgress}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-bold mb-1">
                    <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                      <Shield className="w-3.5 h-3.5" /> Boss Patience
                    </span>
                    <span className="font-phonetic">{patience}%</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className="h-full bg-amber-500 transition-all duration-300"
                      style={{ width: `${patience}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Target Keyword Checklist */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-500 uppercase">
                  Target Keywords ({matchedKeywords.length}/{activeBoss.requiredKeywords.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {activeBoss.requiredKeywords.map((kw) => {
                    const hit = matchedKeywords.includes(kw);
                    return (
                      <span
                        key={kw}
                        className={`px-2.5 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1 ${
                          hit
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                        }`}
                      >
                        {hit && <CheckCircle2 className="w-3 h-3" />}
                        {kw}
                      </span>
                    );
                  })}
                </div>
              </div>

              {lastBossEval && (
                <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-[11px] space-y-1">
                  <p className="font-bold text-indigo-700 dark:text-indigo-300">
                    Rating Breakdown:
                  </p>
                  <p>
                    Keywords: {lastBossEval.breakdown.keywordScore}% • Politeness:{' '}
                    {lastBossEval.breakdown.politenessScore}% • Persuasion:{' '}
                    {lastBossEval.breakdown.persuasionScore}%
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => setActiveBoss(null)}
                className="w-full py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
              >
                ← Back to Bosses
              </button>
            </div>

            {/* Negotiation Chat */}
            <div className="tactile-card rounded-3xl p-6 flex flex-col justify-between min-h-[450px]">
              <div className="space-y-3 overflow-y-auto max-h-[340px] pr-1">
                {bossMessages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`flex flex-col ${
                      m.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                        m.role === 'user'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                      }`}
                    >
                      <p className="font-medium">{m.text}</p>
                      {m.translation && (
                        <p className="text-xs opacity-75 mt-1">{m.translation}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {lastBossEval?.coachFeedback && (
                <div className="my-3 px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 shrink-0 text-amber-500" />
                  <span>{lastBossEval.coachFeedback}</span>
                </div>
              )}

              {bossStatus !== 'active' ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className={`p-4 rounded-2xl border text-center space-y-3 ${
                    bossStatus === 'won'
                      ? 'bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-800'
                      : 'bg-rose-50 border-rose-200 dark:bg-rose-950/40 dark:border-rose-800'
                  }`}
                >
                  <p className="font-display font-bold text-lg">
                    {bossStatus === 'won'
                      ? `Negotiation won (+${lastBossEval?.xpEarned ?? activeBoss.xpReward} XP)`
                      : 'Negotiation ended. Try again.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => startBossFight(activeBoss)}
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Rematch {activeBoss.bossName}</span>
                  </button>
                </motion.div>
              ) : (
                <div className="space-y-2">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      submitBossMessage(bossInput);
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      value={bossInput}
                      disabled={sendingBoss}
                      onChange={(e) => setBossInput(e.target.value)}
                      placeholder={`Negotiate in ${activeBoss.languageName} (Turn ${bossTurn}/${activeBoss.maxTurns})...`}
                      className="flex-1 px-4 py-3 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                    />
                    <button
                      type="submit"
                      disabled={sendingBoss || !bossInput.trim()}
                      className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Send</span>
                    </button>
                  </form>

                  <DevQaBar
                    visible={isDev}
                    correctLabel="Dev: Send Winning Offer"
                    incorrectLabel="Dev: Send Weak Offer"
                    onAutoCorrect={() =>
                      submitBossMessage(
                        activeBoss.requiredKeywords.join(' ') + '!'
                      )
                    }
                    onAutoIncorrect={() => submitBossMessage('no')}
                  />
                </div>
              )}
            </div>
          </div>
        )
      )}

      {/* TAB 2: ERROR-DETECTION CHALLENGES */}
      {tab === 'errors' && (
        <div className="space-y-5">
          {/* Challenge Selector */}
          <div className="flex flex-wrap gap-2">
            {errorChallenges.map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setActiveChallenge(ch);
                  setSelectedSpans({});
                  setEditingSpanId(null);
                  setErrorResult(null);
                }}
                className={`px-3.5 py-2 rounded-xl border-2 text-xs font-bold cursor-pointer ${
                  activeChallenge?.id === ch.id
                    ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'
                }`}
              >
                {ch.title}
              </button>
            ))}
          </div>

          {activeChallenge && (
            <div className="tactile-card rounded-3xl p-6 sm:p-8 space-y-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Student Paper Red-Pen Review • CEFR {activeChallenge.cefrLevel} • +
                  {activeChallenge.xpReward} XP
                </span>
                <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white mt-1">
                  {activeChallenge.title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {activeChallenge.contextNote}
                </p>
              </div>

              {/* Paper Document */}
              <div className="p-6 rounded-2xl bg-amber-50/40 dark:bg-slate-900/70 border-2 border-amber-200/70 dark:border-slate-700 leading-loose flex flex-wrap gap-2">
                {activeChallenge.spans.map((span) => {
                  const flagged = span.id in selectedSpans;
                  const ann = errorResult?.annotations.find(
                    (a) => a.spanId === span.id
                  );

                  return (
                    <button
                      key={span.id}
                      type="button"
                      disabled={Boolean(errorResult)}
                      onClick={() => toggleErrorSpan(span.id)}
                      className={`px-2.5 py-1 rounded-xl text-sm font-medium border transition cursor-pointer ${
                        errorResult
                          ? ann?.isError && ann.fixCorrect
                            ? 'border-emerald-500 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200'
                            : ann?.isError
                              ? 'border-rose-500 bg-rose-100 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200'
                              : ann?.userFlagged
                                ? 'border-amber-500 bg-amber-100 dark:bg-amber-950/60'
                                : 'border-transparent'
                          : flagged
                            ? 'border-rose-500 bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 underline decoration-wavy'
                            : 'border-transparent hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      {span.text}
                    </button>
                  );
                })}
              </div>

              {/* Correction Inputs for Flagged Spans */}
              {!errorResult && Object.keys(selectedSpans).length > 0 && (
                <div className="space-y-3">
                  <p className="text-xs font-bold uppercase text-slate-500">
                    Your Corrections:
                  </p>
                  {Object.entries(selectedSpans).map(([spanId, fixVal]) => {
                    const span = activeChallenge.spans.find((s) => s.id === spanId);
                    if (!span) return null;
                    return (
                      <div
                        key={spanId}
                        className="flex flex-col sm:flex-row sm:items-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700"
                      >
                        <span className="text-xs font-bold text-rose-600 line-through shrink-0">
                          {span.text}
                        </span>
                        <span className="text-xs text-slate-400">→</span>
                        <input
                          type="text"
                          value={fixVal}
                          autoFocus={editingSpanId === spanId}
                          onChange={(e) =>
                            setSelectedSpans((prev) => ({
                              ...prev,
                              [spanId]: e.target.value,
                            }))
                          }
                          placeholder="Type corrected phrase..."
                          className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs"
                        />
                      </div>
                    );
                  })}

                  {selectedCourse && (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedCourse.diacritics.map((ch) => (
                        <button
                          key={ch}
                          type="button"
                          onClick={() => {
                            if (!editingSpanId) return;
                            setSelectedSpans((prev) => ({
                              ...prev,
                              [editingSpanId]: (prev[editingSpanId] ?? '') + ch,
                            }));
                          }}
                          className="w-7 h-7 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold cursor-pointer"
                        >
                          {ch}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {errorResult ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Trophy className="w-8 h-8 text-amber-500" />
                      <div>
                        <p className="font-display font-extrabold text-lg">
                          Grade: {errorResult.score}% (+{errorResult.xpEarned} XP)
                        </p>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          Found {errorResult.foundErrors}/{errorResult.totalErrors} errors • Fixed{' '}
                          {errorResult.fixedCount} • False alarms: {errorResult.falsePositives}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSpans({});
                        setErrorResult(null);
                      }}
                      className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
                    >
                      Try Again
                    </button>
                  </div>

                  <div className="space-y-2">
                    {errorResult.annotations
                      .filter((a) => a.isError || a.userFlagged)
                      .map((a) => (
                        <div
                          key={a.spanId}
                          className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1"
                        >
                          <div className="flex items-center gap-2 font-bold">
                            {a.isError && a.fixCorrect ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-rose-500" />
                            )}
                            <span>
                              “{a.text}”{' '}
                              {a.correctFix ? `→ ${a.correctFix}` : '(No error here)'}
                            </span>
                          </div>
                          {a.explanation && (
                            <p className="text-slate-500 dark:text-slate-400 pl-6">
                              {a.explanation}
                            </p>
                          )}
                        </div>
                      ))}
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={submittingErrors}
                      onClick={handleSubmitErrors}
                      className="tactile-btn px-7 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-display font-bold text-sm cursor-pointer"
                    >
                      {submittingErrors ? 'Grading Paper...' : 'Submit Red-Pen Corrections'}
                    </button>
                  </div>

                  <DevQaBar
                    visible={isDev}
                    correctLabel="Dev: Mark All Correct Fixes"
                    incorrectLabel="Dev: Mark Wrong Span"
                    onAutoCorrect={() => handleDevAutoErrors(true)}
                    onAutoIncorrect={() => handleDevAutoErrors(false)}
                  />
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
