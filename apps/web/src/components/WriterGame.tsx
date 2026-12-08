import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  Gamepad2,
  Heart,
  Play,
  RotateCcw,
  ShieldAlert,
  Snowflake,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { motion } from 'framer-motion';
import {
  evaluateTypedAnswer,
  type CourseDTO,
  type GameScoreDTO,
  type UserStatsDTO,
  type VocabularyItemDTO,
} from '@triolingo/shared';
import { api } from '../lib/api';
import { playArcadeSfx } from '../lib/call-audio';
import { speakText } from '../lib/speech';

interface WriterGameProps {
  courses: CourseDTO[];
  activeCourseId: string;
  onStatsUpdated: (stats: UserStatsDTO) => void;
}

interface FallingPod {
  uid: string;
  vocab: VocabularyItemDTO;
  xPercent: number;
  yPercent: number;
  speed: number; // % per second
  color: string;
}

const POD_COLORS = [
  'from-indigo-500 to-blue-600',
  'from-[#FF6B4A] to-amber-500',
  'from-emerald-500 to-teal-600',
  'from-violet-500 to-fuchsia-600',
];

export const WriterGame: React.FC<WriterGameProps> = ({
  courses,
  activeCourseId,
  onStatsUpdated,
}) => {
  const [selectedCourseId, setSelectedCourseId] = useState(activeCourseId);
  const [playMode, setPlayMode] = useState<'type' | 'blitz'>('type');
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [vocabPool, setVocabPool] = useState<VocabularyItemDTO[]>([]);

  const [gameState, setGameState] = useState<'lobby' | 'playing' | 'gameover'>('lobby');
  const [pods, setPods] = useState<FallingPod[]>([]);
  const [shields, setShields] = useState(3);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [wordsCleared, setWordsCleared] = useState(0);
  const [wave, setWave] = useState(1);
  const [freezeCharges, setFreezeCharges] = useState(1);
  const [frozenUntil, setFrozenUntil] = useState<number>(0);

  const [typedAnswer, setTypedAnswer] = useState('');
  const [lastBlastText, setLastBlastText] = useState<string | null>(null);
  const [highScore, setHighScore] = useState(0);
  const [recentScores, setRecentScores] = useState<GameScoreDTO[]>([]);
  const [earnedXp, setEarnedXp] = useState(0);

  const podsRef = useRef<FallingPod[]>([]);
  const gameStateRef = useRef(gameState);
  const shieldsRef = useRef(shields);
  const scoreRef = useRef(score);
  const comboRef = useRef(combo);
  const maxComboRef = useRef(maxCombo);
  const wordsClearedRef = useRef(wordsCleared);
  const waveRef = useRef(wave);
  const frozenUntilRef = useRef(frozenUntil);
  const sfxRef = useRef(sfxEnabled);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);
  useEffect(() => {
    shieldsRef.current = shields;
  }, [shields]);
  useEffect(() => {
    scoreRef.current = score;
  }, [score]);
  useEffect(() => {
    comboRef.current = combo;
  }, [combo]);
  useEffect(() => {
    maxComboRef.current = maxCombo;
  }, [maxCombo]);
  useEffect(() => {
    wordsClearedRef.current = wordsCleared;
  }, [wordsCleared]);
  useEffect(() => {
    waveRef.current = wave;
  }, [wave]);
  useEffect(() => {
    frozenUntilRef.current = frozenUntil;
  }, [frozenUntil]);
  useEffect(() => {
    sfxRef.current = sfxEnabled;
  }, [sfxEnabled]);

  const selectedCourse =
    courses.find((c) => c.id === selectedCourseId) ?? courses[0];

  useEffect(() => {
    api.getCourseVocabulary(selectedCourseId).then(setVocabPool).catch(() => {});
  }, [selectedCourseId]);

  useEffect(() => {
    api
      .getGameScores()
      .then((res) => {
        setHighScore(res.highScore);
        setRecentScores(res.recentScores);
      })
      .catch(() => {});
  }, []);

  const spawnPod = useCallback(
    (currentWave: number) => {
      if (vocabPool.length === 0) return;
      const vocab = vocabPool[Math.floor(Math.random() * vocabPool.length)];
      const newPod: FallingPod = {
        uid: `${vocab.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        vocab,
        xPercent: 10 + Math.floor(Math.random() * 68),
        yPercent: 0,
        speed: 4.8 + currentWave * 0.95 + Math.random() * 1.4,
        color: POD_COLORS[Math.floor(Math.random() * POD_COLORS.length)],
      };
      podsRef.current = [...podsRef.current, newPod];
      setPods(podsRef.current);
    },
    [vocabPool]
  );

  const finishGame = useCallback(async () => {
    if (gameStateRef.current !== 'playing') return;
    gameStateRef.current = 'gameover';
    setGameState('gameover');
    podsRef.current = [];
    setPods([]);

    try {
      const res = await api.submitGameScore({
        courseId: selectedCourseId,
        score: scoreRef.current,
        maxCombo: maxComboRef.current,
        wordsCleared: wordsClearedRef.current,
      });
      setEarnedXp(res.xpEarned);
      onStatsUpdated(res.stats);
      const latest = await api.getGameScores();
      setHighScore(latest.highScore);
      setRecentScores(latest.recentScores);
    } catch {
      setEarnedXp(5);
    }
  }, [onStatsUpdated, selectedCourseId]);

  // Main game loop (60ms tick)
  useEffect(() => {
    if (gameState !== 'playing') return;

    let lastTick = Date.now();
    let spawnCooldown = 1400;

    const interval = window.setInterval(() => {
      const now = Date.now();
      const dt = Math.min(0.2, (now - lastTick) / 1000);
      lastTick = now;

      const isFrozen = now < frozenUntilRef.current;
      const speedFactor = isFrozen ? 0.22 : 1;

      spawnCooldown -= dt * 1000 * (isFrozen ? 0.35 : 1);
      if (spawnCooldown <= 0 && podsRef.current.length < 4 + Math.min(3, waveRef.current)) {
        spawnPod(waveRef.current);
        spawnCooldown = Math.max(1200, 3100 - waveRef.current * 260);
      }

      const survived: FallingPod[] = [];
      let breached = 0;

      for (const pod of podsRef.current) {
        const nextY = pod.yPercent + pod.speed * speedFactor * dt;
        if (nextY >= 88) {
          breached += 1;
        } else {
          survived.push({ ...pod, yPercent: nextY });
        }
      }

      if (breached > 0) {
        if (sfxRef.current) playArcadeSfx('miss');
        const nextShields = Math.max(0, shieldsRef.current - breached);
        shieldsRef.current = nextShields;
        setShields(nextShields);
        comboRef.current = 0;
        setCombo(0);

        if (nextShields <= 0) {
          finishGame();
          return;
        }
      }

      podsRef.current = survived;
      setPods(survived);
    }, 60);

    return () => window.clearInterval(interval);
  }, [finishGame, gameState, spawnPod]);

  const handleStartGame = () => {
    if (vocabPool.length === 0) return;
    podsRef.current = [];
    setPods([]);
    shieldsRef.current = 3;
    setShields(3);
    scoreRef.current = 0;
    setScore(0);
    comboRef.current = 0;
    setCombo(0);
    maxComboRef.current = 0;
    setMaxCombo(0);
    wordsClearedRef.current = 0;
    setWordsCleared(0);
    waveRef.current = 1;
    setWave(1);
    setFreezeCharges(1);
    frozenUntilRef.current = 0;
    setFrozenUntil(0);
    setTypedAnswer('');
    setLastBlastText(null);
    setEarnedXp(0);
    gameStateRef.current = 'playing';
    setGameState('playing');
    spawnPod(1);
  };

  const blastPod = useCallback(
    (targetPod: FallingPod) => {
      if (sfxRef.current) playArcadeSfx('hit');
      speakText(targetPod.vocab.term, targetPod.vocab.audioLang, 1.0);

      podsRef.current = podsRef.current.filter((p) => p.uid !== targetPod.uid);
      setPods(podsRef.current);

      const nextCombo = comboRef.current + 1;
      comboRef.current = nextCombo;
      setCombo(nextCombo);

      if (nextCombo > maxComboRef.current) {
        maxComboRef.current = nextCombo;
        setMaxCombo(nextCombo);
      }

      const multiplier = Math.min(5, 1 + Math.floor(nextCombo / 3));
      const gained = 100 * multiplier;
      scoreRef.current += gained;
      setScore(scoreRef.current);

      const nextCleared = wordsClearedRef.current + 1;
      wordsClearedRef.current = nextCleared;
      setWordsCleared(nextCleared);

      if (nextCombo > 0 && nextCombo % 5 === 0) {
        setFreezeCharges((c) => Math.min(3, c + 1));
      }

      const nextWave = 1 + Math.floor(nextCleared / 6);
      if (nextWave > waveRef.current) {
        waveRef.current = nextWave;
        setWave(nextWave);
        if (sfxRef.current) playArcadeSfx('levelup');
      }

      setLastBlastText(
        `Blasted "${targetPod.vocab.term}" = ${targetPod.vocab.translation} (+${gained})`
      );
      setTypedAnswer('');

      if (podsRef.current.length === 0) {
        spawnPod(waveRef.current);
      }
    },
    [spawnPod]
  );

  const handleTypeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedAnswer.trim() || podsRef.current.length === 0) return;

    // Prioritize lowest (most urgent) matching pod
    const sorted = [...podsRef.current].sort((a, b) => b.yPercent - a.yPercent);
    const match = sorted.find((pod) => {
      const candidates = pod.vocab.translation
        .split('/')
        .map((s) => s.trim())
        .filter(Boolean);
      const check = evaluateTypedAnswer(
        typedAnswer,
        candidates[0] ?? pod.vocab.translation,
        [...candidates, pod.vocab.term]
      );
      return check.isCorrect;
    });

    if (match) {
      blastPod(match);
    } else {
      if (sfxRef.current) playArcadeSfx('miss');
      comboRef.current = 0;
      setCombo(0);
      setTypedAnswer('');
    }
  };

  // Lowest pod for Blitz Choice mode
  const lowestPod = useMemo(() => {
    if (pods.length === 0) return null;
    return [...pods].sort((a, b) => b.yPercent - a.yPercent)[0];
  }, [pods]);

  const blitzChoices = useMemo(() => {
    if (!lowestPod || vocabPool.length === 0) return [];
    const distractors = vocabPool
      .filter((v) => v.id !== lowestPod.vocab.id)
      .sort((a, b) => a.translation.localeCompare(b.translation))
      .slice(0, 3)
      .map((v) => v.translation);
    return [lowestPod.vocab.translation, ...distractors].sort((a, b) =>
      a.localeCompare(b)
    );
  }, [lowestPod, vocabPool]);

  const handleActivateFreeze = () => {
    if (freezeCharges <= 0 || gameState !== 'playing') return;
    if (sfxRef.current) playArcadeSfx('freeze');
    setFreezeCharges((c) => c - 1);
    const until = Date.now() + 4000;
    frozenUntilRef.current = until;
    setFrozenUntil(until);
  };

  const isFrozen = gameState === 'playing' && Date.now() < frozenUntil;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            <Gamepad2 className="w-4 h-4" />
            Writer Arcade Practice
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
            Writer Word Blaster
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Intercept falling {selectedCourse?.name} pods before they breach your shield!
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSfxEnabled((s) => !s)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold cursor-pointer self-start sm:self-auto"
        >
          {sfxEnabled ? (
            <Volume2 className="w-4 h-4 text-indigo-500" />
          ) : (
            <VolumeX className="w-4 h-4 text-slate-400" />
          )}
          <span>{sfxEnabled ? 'SFX On' : 'SFX Muted'}</span>
        </button>
      </div>

      {/* LOBBY */}
      {gameState === 'lobby' && (
        <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <div className="tactile-card rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                  Target Language Deck ({vocabPool.length} words)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {courses.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCourseId(c.id)}
                      className={`py-2.5 px-3 rounded-xl border-2 text-xs font-bold transition cursor-pointer ${
                        selectedCourseId === c.id
                          ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {c.flagEmoji} {c.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                  Blaster Mode
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPlayMode('type')}
                    className={`py-2.5 px-3 rounded-xl border-2 text-xs font-bold transition cursor-pointer ${
                      playMode === 'type'
                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    ⌨️ Type Blaster
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlayMode('blitz')}
                    className={`py-2.5 px-3 rounded-xl border-2 text-xs font-bold transition cursor-pointer ${
                      playMode === 'blitz'
                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    ⚡ Blitz Choice
                  </button>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
              <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#FF6B4A]" />
                How Writer Works
              </p>
              <p>
                • <strong>Type Blaster:</strong> Type the English meaning (or target term) and press Enter to vaporize matching pods.
              </p>
              <p>
                • <strong>Blitz Choice:</strong> Lock onto the lowest falling pod and tap its translation at high speed.
              </p>
              <p>
                • Build <strong>5x combos</strong> to earn <strong>Time Freeze</strong> charges!
              </p>
            </div>

            <button
              type="button"
              disabled={vocabPool.length === 0}
              onClick={handleStartGame}
              className="w-full tactile-btn bg-[#FF6B4A] hover:bg-[#f25a38] disabled:opacity-40 text-white font-display font-bold py-4 rounded-2xl text-base inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Launch Writer ({selectedCourse?.name})</span>
            </button>
          </div>

          {/* High Score & Recent Runs */}
          <div className="tactile-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-display font-bold text-base inline-flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-500" />
                Best Score
              </span>
              <span className="font-phonetic text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
                {highScore}
              </span>
            </div>

            <div className="border-t border-slate-100 dark:border-slate-700 pt-3 space-y-2">
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">
                Recent Runs
              </p>
              {recentScores.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  No Writer runs recorded yet in this bucket.
                </p>
              ) : (
                recentScores.slice(0, 5).map((run) => (
                  <div
                    key={run.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">
                        {run.score} pts • {run.wordsCleared} words
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Max combo x{run.maxCombo}
                      </p>
                    </div>
                    <span className="font-phonetic font-bold text-emerald-600 dark:text-emerald-400">
                      +{run.xpEarned} XP
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ACTIVE GAME ARENA */}
      {gameState === 'playing' && (
        <div className="space-y-4">
          {/* HUD Bar */}
          <div className="tactile-card rounded-2xl px-5 py-3 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1" title="Shields remaining">
                {[0, 1, 2].map((i) => (
                  <Heart
                    key={i}
                    className={`w-5 h-5 ${
                      i < shields
                        ? 'text-rose-500 fill-rose-500'
                        : 'text-slate-300 dark:text-slate-700'
                    }`}
                  />
                ))}
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold font-phonetic">
                WAVE {wave}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-xs font-bold font-phonetic">
                COMBO x{combo}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={freezeCharges <= 0 || isFrozen}
                onClick={handleActivateFreeze}
                className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Snowflake className="w-3.5 h-3.5" />
                <span>Freeze ({freezeCharges})</span>
              </button>

              <span className="font-phonetic text-lg font-extrabold text-slate-900 dark:text-white">
                {score} pts
              </span>

              <button
                type="button"
                onClick={finishGame}
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                End Run
              </button>
            </div>
          </div>

          {/* Space / Meteor Arena */}
          <div
            className={`relative h-[380px] rounded-3xl overflow-hidden border-2 shadow-inner transition ${
              isFrozen
                ? 'bg-gradient-to-b from-slate-950 via-sky-950 to-slate-900 border-sky-400'
                : 'bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-900 border-slate-800'
            }`}
          >
            {isFrozen && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-sky-500/20 border border-sky-400 text-sky-200 text-xs font-bold z-20">
                ❄️ TIME FREEZE ACTIVE
              </div>
            )}

            {pods.map((pod) => {
              const isTarget = lowestPod?.uid === pod.uid;
              return (
                <div
                  key={pod.uid}
                  style={{
                    left: `${pod.xPercent}%`,
                    top: `${pod.yPercent}%`,
                  }}
                  className={`absolute px-3.5 py-2 rounded-2xl bg-gradient-to-r ${pod.color} text-white shadow-lg transition-transform ${
                    isTarget && playMode === 'blitz'
                      ? 'ring-2 ring-amber-300 scale-105'
                      : ''
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    {isTarget && playMode === 'blitz' && (
                      <Crosshair className="w-3.5 h-3.5 text-amber-200" />
                    )}
                    <span className="font-display font-bold text-sm whitespace-nowrap">
                      {pod.vocab.term}
                    </span>
                  </div>
                  <span className="block font-phonetic text-[10px] opacity-85">
                    {pod.vocab.phonetic}
                  </span>
                </div>
              );
            })}

            {/* Shield Defense Line */}
            <div className="absolute bottom-0 inset-x-0 h-11 bg-gradient-to-t from-indigo-600/35 to-transparent border-t border-indigo-400/40 flex items-center justify-center text-[11px] font-bold tracking-widest uppercase text-indigo-200/80">
              <ShieldAlert className="w-3.5 h-3.5 mr-1.5 text-indigo-300" />
              Shield Perimeter — Blast Pods Before Impact
            </div>
          </div>

          {lastBlastText && (
            <div className="text-center text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <Zap className="w-3.5 h-3.5 inline mr-1" />
              {lastBlastText}
            </div>
          )}

          {/* Blaster Controls */}
          {playMode === 'type' ? (
            <form onSubmit={handleTypeSubmit} className="flex gap-2">
              <input
                type="text"
                autoFocus
                value={typedAnswer}
                onChange={(e) => setTypedAnswer(e.target.value)}
                placeholder="Type English translation (e.g. Good morning) & press Enter..."
                className="flex-1 px-4 py-3.5 rounded-2xl border-2 border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-900 text-base font-medium focus:outline-none focus:border-indigo-600"
              />
              <button
                type="submit"
                className="tactile-btn px-6 py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-display font-bold text-sm cursor-pointer"
              >
                Blast!
              </button>
            </form>
          ) : (
            <div className="tactile-card rounded-2xl p-4 space-y-2">
              <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                Target Pod:{' '}
                <span className="text-indigo-600 dark:text-indigo-400">
                  {lowestPod?.vocab.term ?? '...'}
                </span>
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {blitzChoices.map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => {
                      if (!lowestPod) return;
                      if (choice === lowestPod.vocab.translation) {
                        blastPod(lowestPod);
                      } else {
                        if (sfxRef.current) playArcadeSfx('miss');
                        comboRef.current = 0;
                        setCombo(0);
                      }
                    }}
                    className="p-3 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-500 font-semibold text-xs text-slate-800 dark:text-white cursor-pointer"
                  >
                    {choice}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* GAME OVER SUMMARY */}
      {gameState === 'gameover' && (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-xl mx-auto tactile-card rounded-3xl p-8 text-center space-y-6"
        >
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-[#FF6B4A] to-indigo-600 text-white flex items-center justify-center mx-auto shadow-lg">
            <Trophy className="w-8 h-8" />
          </div>

          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#FF6B4A]">
              Writer Run Complete
            </span>
            <h2 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
              {score} Points
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50">
              <p className="text-xs text-slate-500 dark:text-slate-400">XP Earned</p>
              <p className="font-display text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
                +{earnedXp}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50">
              <p className="text-xs text-slate-500 dark:text-slate-400">Words Cleared</p>
              <p className="font-display text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                {wordsCleared}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/50">
              <p className="text-xs text-slate-500 dark:text-slate-400">Max Combo</p>
              <p className="font-display text-2xl font-extrabold text-amber-600 dark:text-amber-400">
                x{maxCombo}
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={handleStartGame}
              className="flex-1 tactile-btn bg-[#FF6B4A] hover:bg-[#f25a38] text-white font-display font-bold py-3.5 rounded-2xl inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Play Again</span>
            </button>
            <button
              type="button"
              onClick={() => setGameState('lobby')}
              className="px-6 py-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 font-display font-bold text-sm cursor-pointer"
            >
              Lobby
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
};
