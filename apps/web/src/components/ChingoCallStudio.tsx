import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Gauge,
  Hand,
  History,
  Mic,
  MicOff,
  Palette,
  PhoneCall,
  PhoneOff,
  Save,
  Send,
  Sliders,
  Sparkles,
  Trophy,
  Volume2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type {
  CallScenario,
  CallSessionDTO,
  CallTurnDTO,
  CefrLevel,
  ChingoConfigDTO,
  ChingoPersonality,
  ChingoVoicePreset,
  CourseDTO,
  UserStatsDTO,
} from '@triolingo/shared';
import { api } from '../lib/api';
import {
  listRankedVoices,
  playPhoneRingtone,
  speakAsChingo,
  startLiveUtteranceCapture,
  startMicVadMonitor,
  VOICE_PRESETS,
  type ChingoSpeakHandle,
  type MicMonitorHandle,
  type RankedVoiceOption,
  type SpeechCaptureHandle,
} from '../lib/call-audio';
import { ChingoAvatar, type CallPhase } from './ChingoAvatar';

interface ChingoCallStudioProps {
  courses: CourseDTO[];
  activeCourseId: string;
  chingoConfig: ChingoConfigDTO;
  onChingoConfigUpdated: (config: ChingoConfigDTO) => void;
  onStatsUpdated: (stats: UserStatsDTO) => void;
}

const SCENARIOS: Array<{
  id: CallScenario;
  title: string;
  desc: string;
}> = [
  { id: 'casual', title: 'Casual Catch-Up', desc: 'Daily life, music, weekend plans' },
  { id: 'cafe', title: 'Café & Ordering', desc: 'Coffee, snacks, ordering naturally' },
  { id: 'travel', title: 'City & Travel', desc: 'Metro, trams, asking directions' },
  { id: 'free', title: 'Free Talk', desc: 'Open chat adapted to your level' },
];

const PERSONALITIES: Array<{
  id: ChingoPersonality;
  label: string;
  desc: string;
}> = [
  { id: 'chill', label: 'Chill Buddy', desc: 'Relaxed, supportive friend' },
  { id: 'slang', label: 'Street Slang', desc: 'Modern idioms & hype' },
  { id: 'coach', label: 'Patient Coach', desc: 'Step-by-step guidance' },
  { id: 'banter', label: 'Playful Banter', desc: 'Witty jokes & challenges' },
];

const HOODIE_SWATCHES = ['#FF6B4A', '#4F46E5', '#10B981', '#0EA5E9', '#EC4899', '#F59E0B'];
const HEADPHONE_SWATCHES = ['#10B981', '#38BDF8', '#F43F5E', '#FBBF24', '#A855F7', '#F8FAFC'];
const HAIR_SWATCHES = ['#1E1B4B', '#3B2314', '#713F12', '#111827', '#B45309'];
const SKIN_SWATCHES = ['#FDE2C8', '#F6D0B1', '#D9A077', '#A56A43', '#6E4226'];

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const ChingoCallStudio: React.FC<ChingoCallStudioProps> = ({
  courses,
  activeCourseId,
  chingoConfig,
  onChingoConfigUpdated,
  onStatsUpdated,
}) => {
  const [selectedCourseId, setSelectedCourseId] = useState(activeCourseId);
  const [scenario, setScenario] = useState<CallScenario>('casual');
  const [cefrLevel, setCefrLevel] = useState<CefrLevel>('A1');
  const [showTranslations, setShowTranslations] = useState(true);
  const [autoBargeIn, setAutoBargeIn] = useState(true);
  const [muted, setMuted] = useState(false);

  // Customization panel state
  const [customizing, setCustomizing] = useState(false);
  const [draftConfig, setDraftConfig] = useState<ChingoConfigDTO>(chingoConfig);
  const [availableVoices, setAvailableVoices] = useState<RankedVoiceOption[]>([]);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configSavedMsg, setConfigSavedMsg] = useState<string | null>(null);

  const [phase, setPhase] = useState<CallPhase>('idle');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [turns, setTurns] = useState<CallTurnDTO[]>([]);
  const [suggestedReplies, setSuggestedReplies] = useState<string[]>([]);
  const [interimText, setInterimText] = useState('');
  const [manualText, setManualText] = useState('');
  const [micLevel, setMicLevel] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [aiEngine, setAiEngine] = useState<string>('gemini-3.5-flash-lite');
  const [callSummary, setCallSummary] = useState<{
    xpEarned: number;
    durationSeconds: number;
    userTurns: number;
    corrections: string[];
  } | null>(null);
  const [history, setHistory] = useState<CallSessionDTO[]>([]);
  const [error, setError] = useState<string | null>(null);

  const phaseRef = useRef<CallPhase>('idle');
  const mutedRef = useRef<boolean>(false);
  const autoBargeInRef = useRef<boolean>(true);
  const sessionIdRef = useRef<string | null>(null);
  const draftConfigRef = useRef<ChingoConfigDTO>(draftConfig);
  const interruptedPendingRef = useRef<{
    flag: boolean;
    partialText?: string;
  }>({ flag: false });

  const speakHandleRef = useRef<ChingoSpeakHandle | null>(null);
  const speechCaptureRef = useRef<SpeechCaptureHandle | null>(null);
  const micMonitorRef = useRef<MicMonitorHandle | null>(null);
  const stopRingRef = useRef<(() => void) | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  const activeCourse =
    courses.find((c) => c.id === selectedCourseId) ?? courses[0];

  const setCallPhase = useCallback((next: CallPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  useEffect(() => {
    setDraftConfig(chingoConfig);
  }, [chingoConfig]);

  useEffect(() => {
    draftConfigRef.current = draftConfig;
  }, [draftConfig]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    autoBargeInRef.current = autoBargeIn;
  }, [autoBargeIn]);

  useEffect(() => {
    sessionIdRef.current = sessionId;
  }, [sessionId]);

  useEffect(() => {
    api.getChingoCallHistory().then(setHistory).catch(() => {});
  }, []);

  // Load and rank browser voices for the selected language
  useEffect(() => {
    if (!activeCourse) return;
    const refreshVoices = () => {
      setAvailableVoices(listRankedVoices(activeCourse.speechLocale));
    };
    refreshVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
      return () => {
        window.speechSynthesis.removeEventListener('voiceschanged', refreshVoices);
      };
    }
  }, [activeCourse]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns, interimText]);

  useEffect(() => {
    if (phase === 'idle' || phase === 'ended' || phase === 'ringing') {
      return;
    }
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  const cleanupAudio = useCallback(() => {
    stopRingRef.current?.();
    stopRingRef.current = null;
    speakHandleRef.current?.cancel();
    speakHandleRef.current = null;
    speechCaptureRef.current?.stop();
    speechCaptureRef.current = null;
    micMonitorRef.current?.stop();
    micMonitorRef.current = null;
    setMicLevel(0);
    setInterimText('');
  }, []);

  useEffect(() => {
    return () => {
      cleanupAudio();
    };
  }, [cleanupAudio]);

  const handleSelectVoicePreset = (preset: ChingoVoicePreset) => {
    const p = VOICE_PRESETS[preset];
    setDraftConfig((prev) => ({
      ...prev,
      voicePreset: preset,
      pitch: p.pitch,
      rate: p.rate,
    }));
  };

  const handlePreviewVoice = () => {
    if (!activeCourse) return;
    const sample =
      activeCourse.code === 'pl'
        ? `Hej! Tu ${draftConfig.nickname}. Brzmię teraz dużo bardziej naturalnie, prawda?`
        : `¡Ey! Soy ${draftConfig.nickname}. ¿Qué tal suena mi voz ahora para practicar?`;

    speakHandleRef.current?.cancel();
    speakHandleRef.current = speakAsChingo(
      sample,
      activeCourse.speechLocale,
      {
        rate: draftConfig.rate,
        pitch: draftConfig.pitch,
        voiceName: draftConfig.voiceName,
      },
      {}
    );
  };

  const handleSaveConfig = async () => {
    setSavingConfig(true);
    setConfigSavedMsg(null);
    setError(null);
    try {
      const res = await api.updateChingoConfig(draftConfig);
      onChingoConfigUpdated(res.chingoConfig);
      setConfigSavedMsg('Saved customization & voice!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save customization');
    } finally {
      setSavingConfig(false);
    }
  };

  const submitUserTranscript = useCallback(
    async (rawText: string) => {
      const clean = rawText.trim();
      const activeSid = sessionIdRef.current;
      if (!clean || !activeSid) return;

      if (phaseRef.current === 'speaking' && speakHandleRef.current) {
        const res = speakHandleRef.current.cancel();
        speakHandleRef.current = null;
        if (res.wasInterrupted) {
          interruptedPendingRef.current = {
            flag: true,
            partialText: res.spokenText,
          };
          setTurns((prev) =>
            prev.map((t, idx) =>
              idx === prev.length - 1 && t.role === 'chingo'
                ? { ...t, text: res.spokenText, interrupted: true }
                : t
            )
          );
        }
      }

      speechCaptureRef.current?.stop();
      speechCaptureRef.current = null;
      setInterimText('');
      setManualText('');
      setCallPhase('thinking');

      const interruptCtx = interruptedPendingRef.current;
      interruptedPendingRef.current = { flag: false };

      try {
        const resp = await api.sendChingoTurn({
          sessionId: activeSid,
          transcript: clean,
          interruptedPrevious: interruptCtx.flag,
          interruptedChingoText: interruptCtx.partialText,
        });

        setTurns((prev) => [...prev, resp.userTurn, resp.chingoTurn]);
        setSuggestedReplies(resp.suggestedReplies);
        if (resp.engine) setAiEngine(resp.engine);
        speakAndThenListen(resp.chingoTurn.text);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to send turn');
        setCallPhase('listening');
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeCourse?.speechLocale]
  );

  const beginListening = useCallback(() => {
    if (phaseRef.current === 'ended' || phaseRef.current === 'idle') return;
    setCallPhase('listening');
    if (mutedRef.current || !activeCourse) return;

    speechCaptureRef.current?.stop();
    speechCaptureRef.current = startLiveUtteranceCapture(activeCourse.speechLocale, {
      onInterim: (txt) => setInterimText(txt),
      onFinal: (finalTxt) => {
        submitUserTranscript(finalTxt);
      },
      onError: () => {},
    });
  }, [activeCourse, setCallPhase, submitUserTranscript]);

  const speakAndThenListen = useCallback(
    (text: string) => {
      if (!activeCourse) return;
      speechCaptureRef.current?.stop();
      speechCaptureRef.current = null;
      setInterimText('');
      setCallPhase('speaking');

      const cfg = draftConfigRef.current;
      speakHandleRef.current = speakAsChingo(
        text,
        activeCourse.speechLocale,
        {
          rate: cfg.rate,
          pitch: cfg.pitch,
          voiceName: cfg.voiceName,
        },
        {
          onComplete: () => {
            speakHandleRef.current = null;
            if (phaseRef.current === 'speaking') {
              beginListening();
            }
          },
        }
      );
    },
    [activeCourse, beginListening, setCallPhase]
  );

  const handleInterruptChingo = useCallback(() => {
    if (phaseRef.current !== 'speaking') return;

    const cancelInfo = speakHandleRef.current?.cancel();
    speakHandleRef.current = null;

    interruptedPendingRef.current = {
      flag: true,
      partialText: cancelInfo?.spokenText,
    };
    setTurns((prev) =>
      prev.map((t, idx) =>
        idx === prev.length - 1 && t.role === 'chingo'
          ? {
              ...t,
              text: cancelInfo?.spokenText ?? t.text,
              interrupted: true,
            }
          : t
      )
    );

    beginListening();
  }, [beginListening]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';
      if (e.code === 'Space' && !isTyping && phaseRef.current === 'speaking') {
        e.preventDefault();
        handleInterruptChingo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleInterruptChingo]);

  const handleStartCall = async () => {
    if (!activeCourse) return;
    setError(null);
    setCallSummary(null);
    setElapsedSec(0);
    setTurns([]);
    interruptedPendingRef.current = { flag: false };
    setCallPhase('ringing');

    stopRingRef.current = playPhoneRingtone();

    startMicVadMonitor({
      onLevel: (lvl) => setMicLevel(mutedRef.current ? 0 : lvl),
      shouldDetectBargeIn: () =>
        autoBargeInRef.current &&
        !mutedRef.current &&
        phaseRef.current === 'speaking',
      onVoiceActivity: () => {
        handleInterruptChingo();
      },
    }).then((monitor) => {
      micMonitorRef.current = monitor;
    });

    try {
      const [{ session, suggestedReplies: initialReplies, engine }] = await Promise.all([
        api.startChingoCall({
          courseId: activeCourse.id,
          scenario,
          cefrLevel,
        }),
        new Promise((r) => window.setTimeout(r, 750)),
      ]);

      stopRingRef.current?.();
      stopRingRef.current = null;

      setSessionId(session.id);
      setTurns(session.turns);
      setSuggestedReplies(initialReplies);
      if (engine) setAiEngine(engine);

      const openingLine = session.turns[0]?.text;
      if (openingLine) {
        speakAndThenListen(openingLine);
      } else {
        beginListening();
      }
    } catch (err) {
      cleanupAudio();
      setCallPhase('idle');
      setError(err instanceof Error ? err.message : 'Unable to start call');
    }
  };

  const handleEndCall = async () => {
    const activeSid = sessionIdRef.current;
    cleanupAudio();

    if (!activeSid) {
      setCallPhase('idle');
      return;
    }

    try {
      const res = await api.endChingoCall({
        sessionId: activeSid,
        durationSeconds: Math.max(5, elapsedSec),
      });
      onStatsUpdated(res.stats);
      const userTurns = res.session.turns.filter((t) => t.role === 'user').length;
      const corrections = res.session.turns
        .map((t) => t.correction)
        .filter((c): c is string => Boolean(c));
      setCallSummary({
        xpEarned: res.xpEarned,
        durationSeconds: res.session.durationSeconds,
        userTurns,
        corrections,
      });
      setCallPhase('ended');
      api.getChingoCallHistory().then(setHistory).catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to end call');
      setCallPhase('idle');
    }
  };

  const statusLabel: Record<CallPhase, string> = {
    idle: 'Ready to call',
    ringing: `Ringing ${draftConfig.nickname}...`,
    listening: muted ? 'Mic muted (type or unmute)' : 'Listening — your turn to talk',
    thinking: `${draftConfig.nickname} is thinking...`,
    speaking: `${draftConfig.nickname} is speaking — talk or tap Interrupt anytime`,
    ended: 'Call ended',
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            <PhoneCall className="w-4 h-4" />
            Live Voice Partner
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
            Talk & Call with {draftConfig.nickname}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            20yo bilingual buddy • Customizable voice, look & personality with instant barge-in
          </p>
        </div>

        {phase === 'idle' && (
          <button
            type="button"
            onClick={() => {
              setCustomizing((v) => !v);
              setConfigSavedMsg(null);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold border-2 transition cursor-pointer ${
              customizing
                ? 'border-indigo-600 bg-indigo-600 text-white'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-400'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>{customizing ? 'Close Customizer' : 'Customize Chingo & Voice'}</span>
          </button>
        )}
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-800 dark:text-rose-200">
          {error}
        </div>
      )}

      {/* CHINGO CUSTOMIZATION STUDIO */}
      <AnimatePresence>
        {phase === 'idle' && customizing && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="tactile-card rounded-3xl p-6 sm:p-8 space-y-6 border-indigo-200 dark:border-indigo-800/70"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-700/70 pb-4">
              <div className="flex items-center gap-4">
                <ChingoAvatar phase="idle" config={draftConfig} />
                <div>
                  <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <Palette className="w-4 h-4 text-indigo-500" />
                    Customize {draftConfig.nickname}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Pick natural human/neural voices, tweak pitch & speed, and style his look.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePreviewVoice}
                  className="px-4 py-2 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Preview Voice</span>
                </button>
                <button
                  type="button"
                  disabled={savingConfig}
                  onClick={handleSaveConfig}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingConfig ? 'Saving...' : 'Save Chingo'}</span>
                </button>
              </div>
            </div>

            {configSavedMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>{configSavedMsg}</span>
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Left: Identity, Personality & Appearance */}
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Buddy Name / Nickname
                  </label>
                  <input
                    type="text"
                    maxLength={24}
                    value={draftConfig.nickname}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        nickname: e.target.value || 'Chingo',
                      }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                    Personality Vibe
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {PERSONALITIES.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          setDraftConfig((prev) => ({ ...prev, personality: p.id }))
                        }
                        className={`p-2.5 rounded-xl border-2 text-left transition cursor-pointer ${
                          draftConfig.personality === p.id
                            ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <p className="font-display font-bold text-xs text-slate-900 dark:text-white">
                          {p.label}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {p.desc}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <span className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                      Hoodie Color
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {HOODIE_SWATCHES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() =>
                            setDraftConfig((prev) => ({ ...prev, hoodieColor: c }))
                          }
                          className={`w-6 h-6 rounded-full cursor-pointer ${
                            draftConfig.hoodieColor === c
                              ? 'ring-2 ring-offset-2 ring-indigo-500'
                              : ''
                          }`}
                          style={{ backgroundColor: c }}
                          aria-label={`Hoodie ${c}`}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                      Headphones Accent
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {HEADPHONE_SWATCHES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() =>
                            setDraftConfig((prev) => ({ ...prev, headphonesColor: c }))
                          }
                          className={`w-6 h-6 rounded-full border border-slate-300 cursor-pointer ${
                            draftConfig.headphonesColor === c
                              ? 'ring-2 ring-offset-2 ring-indigo-500'
                              : ''
                          }`}
                          style={{ backgroundColor: c }}
                          aria-label={`Headphones ${c}`}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                      Hair Color
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {HAIR_SWATCHES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() =>
                            setDraftConfig((prev) => ({ ...prev, hairColor: c }))
                          }
                          className={`w-6 h-6 rounded-full cursor-pointer ${
                            draftConfig.hairColor === c
                              ? 'ring-2 ring-offset-2 ring-indigo-500'
                              : ''
                          }`}
                          style={{ backgroundColor: c }}
                          aria-label={`Hair ${c}`}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                      Skin Tone
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {SKIN_SWATCHES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() =>
                            setDraftConfig((prev) => ({ ...prev, skinColor: c }))
                          }
                          className={`w-6 h-6 rounded-full border border-slate-300 cursor-pointer ${
                            draftConfig.skinColor === c
                              ? 'ring-2 ring-offset-2 ring-indigo-500'
                              : ''
                          }`}
                          style={{ backgroundColor: c }}
                          aria-label={`Skin ${c}`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Natural Voice Studio */}
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                    Voice Style Preset
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(VOICE_PRESETS) as ChingoVoicePreset[]).map((key) => {
                      const preset = VOICE_PRESETS[key];
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => handleSelectVoicePreset(key)}
                          className={`p-2.5 rounded-xl border-2 text-left transition cursor-pointer ${
                            draftConfig.voicePreset === key
                              ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <p className="font-display font-bold text-xs text-slate-900 dark:text-white">
                            {preset.label}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {preset.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    System / Neural Voice ({activeCourse?.name})
                  </label>
                  <select
                    value={draftConfig.voiceName}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({ ...prev, voiceName: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
                  >
                    <option value="auto">
                      Auto-Select Best Human/Neural Voice (Recommended)
                    </option>
                    {availableVoices.map((v) => (
                      <option key={v.name} value={v.name}>
                        {v.name} ({v.lang}) — {v.qualityTag}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Automatically skips robotic legacy voices and prioritizes Google/Neural/Siri voices.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-1">
                  <div>
                    <div className="flex justify-between text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                      <span>Voice Pitch</span>
                      <span className="font-phonetic">{draftConfig.pitch.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0.75}
                      max={1.25}
                      step={0.02}
                      value={draftConfig.pitch}
                      onChange={(e) =>
                        setDraftConfig((prev) => ({
                          ...prev,
                          pitch: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-indigo-600"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                      <span>Speaking Rate</span>
                      <span className="font-phonetic">{draftConfig.rate.toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      min={0.75}
                      max={1.25}
                      step={0.02}
                      value={draftConfig.rate}
                      onChange={(e) =>
                        setDraftConfig((prev) => ({
                          ...prev,
                          rate: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-indigo-600"
                    />
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* PRE-CALL LOBBY */}
      {phase === 'idle' && (
        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <div className="tactile-card rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row items-center gap-5">
              <ChingoAvatar phase="idle" config={draftConfig} />
              <div className="text-center sm:text-left space-y-1.5">
                <div className="inline-flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
                    {draftConfig.nickname}
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300">
                    20 y/o • {VOICE_PRESETS[draftConfig.voicePreset].label}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-orange-100 text-[#FF6B4A] dark:bg-orange-950/60">
                    {PERSONALITIES.find((p) => p.id === draftConfig.personality)?.label}
                  </span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  University student into coffee, street food, music, and travel. Speak naturally—if you cut in mid-sentence, he stops talking and listens immediately!
                </p>
              </div>
            </div>

            {/* Setup Controls */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                  Language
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
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {c.flagEmoji} {c.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                  CEFR Level
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(['A1', 'A2', 'B1', 'B2'] as CefrLevel[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setCefrLevel(lvl)}
                      className={`py-2.5 rounded-xl border-2 text-xs font-bold transition cursor-pointer ${
                        cefrLevel === lvl
                          ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-2">
                Conversation Scenario
              </label>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {SCENARIOS.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => setScenario(sc.id)}
                    className={`text-left p-3.5 rounded-2xl border-2 transition cursor-pointer ${
                      scenario === sc.id
                        ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/50'
                        : 'border-slate-200 dark:border-slate-700 hover:border-indigo-300'
                    }`}
                  >
                    <p className="font-display font-bold text-sm text-slate-900 dark:text-white">
                      {sc.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {sc.desc}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleStartCall}
              className="w-full tactile-btn bg-emerald-600 hover:bg-emerald-700 text-white font-display font-bold py-4 rounded-2xl text-base inline-flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <PhoneCall className="w-5 h-5" />
              <span>
                Call {draftConfig.nickname} ({activeCourse?.name})
              </span>
            </button>
          </div>

          {/* Recent Calls Card */}
          <div className="tactile-card rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
              <History className="w-4 h-4 text-indigo-500" />
              <h3 className="font-display font-bold text-base">Recent Calls</h3>
            </div>
            {history.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                No calls logged yet in this bucket. Start your first conversation with {draftConfig.nickname}!
              </p>
            ) : (
              <div className="space-y-2.5">
                {history.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-display font-bold text-xs text-slate-900 dark:text-white uppercase">
                        {item.languageCode} • {item.scenario} ({item.cefrLevel})
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {item.turns.filter((t) => t.role === 'user').length} turns •{' '}
                        {formatDuration(item.durationSeconds)}
                      </p>
                    </div>
                    <span className="font-phonetic text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      +{item.xpEarned} XP
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ACTIVE PHONE CALL INTERFACE */}
      {(phase === 'ringing' ||
        phase === 'listening' ||
        phase === 'thinking' ||
        phase === 'speaking') && (
        <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
          {/* Left Phone Dialer / Live Presence Card */}
          <div className="rounded-3xl p-6 bg-gradient-to-b from-slate-900 to-indigo-950 text-white shadow-xl flex flex-col justify-between gap-6 border border-slate-800">
            <div className="flex items-center justify-between text-xs">
              <span className="px-2.5 py-1 rounded-full bg-white/10 font-semibold uppercase tracking-wider">
                {activeCourse?.flagEmoji} {activeCourse?.name} • {cefrLevel}
              </span>
              <span className="font-phonetic text-emerald-300 font-bold">
                {formatDuration(elapsedSec)}
              </span>
            </div>

            <div className="flex flex-col items-center text-center gap-3 py-2">
              <ChingoAvatar phase={phase} micLevel={micLevel} config={draftConfig} />
              <div>
                <h2 className="font-display text-2xl font-extrabold">
                  {draftConfig.nickname}
                </h2>
                <p
                  className={`text-xs font-semibold mt-1 ${
                    phase === 'speaking'
                      ? 'text-[#FF6B4A]'
                      : phase === 'listening'
                        ? 'text-emerald-400'
                        : 'text-indigo-200'
                  }`}
                >
                  {statusLabel[phase]}
                </p>
              </div>

              <div className="w-48 h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all duration-75"
                  style={{ width: `${Math.round(micLevel * 100)}%` }}
                />
              </div>
            </div>

            <div className="space-y-3">
              {phase === 'speaking' && (
                <button
                  type="button"
                  onClick={handleInterruptChingo}
                  className="w-full tactile-btn bg-amber-500 hover:bg-amber-600 text-slate-950 font-display font-extrabold py-3 rounded-2xl text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Hand className="w-4 h-4" />
                  <span>Interrupt & Speak (Space)</span>
                </button>
              )}

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className={`py-2.5 rounded-xl text-xs font-bold flex flex-col items-center gap-1 transition cursor-pointer ${
                    muted ? 'bg-rose-600 text-white' : 'bg-white/10 hover:bg-white/20'
                  }`}
                >
                  {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  <span>{muted ? 'Muted' : 'Mic On'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAutoBargeIn((v) => !v)}
                  className={`py-2.5 rounded-xl text-xs font-bold flex flex-col items-center gap-1 transition cursor-pointer ${
                    autoBargeIn
                      ? 'bg-emerald-600/80 text-white'
                      : 'bg-white/10 hover:bg-white/20'
                  }`}
                  title="Automatically stop speaking when your voice is detected"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>{autoBargeIn ? 'Barge-In ON' : 'Barge-In OFF'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setDraftConfig((prev) => ({
                      ...prev,
                      rate: prev.rate >= 1.0 ? 0.85 : 1.0,
                    }))
                  }
                  className="py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold flex flex-col items-center gap-1 cursor-pointer"
                >
                  <Gauge className="w-4 h-4" />
                  <span className="font-phonetic">{draftConfig.rate.toFixed(2)}x</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleEndCall}
                className="w-full tactile-btn bg-rose-600 hover:bg-rose-700 text-white font-display font-bold py-3.5 rounded-2xl text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <PhoneOff className="w-4 h-4" />
                <span>End Call</span>
              </button>
            </div>
          </div>

          {/* Right Live Transcript */}
          <div className="tactile-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between min-h-[460px] max-h-[600px]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-700/70">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Live Phone Transcript
                </span>
                <span className="font-phonetic text-[10px] px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold">
                  {aiEngine}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowTranslations((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-indigo-500" />
                <span>{showTranslations ? 'Hide' : 'Show'} translations</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3 pr-1">
              <AnimatePresence>
                {turns.map((turn) => {
                  const isUser = turn.role === 'user';
                  return (
                    <motion.div
                      key={turn.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm space-y-1 ${
                          isUser
                            ? 'bg-indigo-600 text-white rounded-br-sm'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white rounded-bl-sm'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase opacity-75">
                          <span>{isUser ? 'You' : draftConfig.nickname}</span>
                          {turn.interrupted && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950">
                              Interrupted
                            </span>
                          )}
                        </div>
                        <p className="font-medium leading-relaxed">{turn.text}</p>
                        {!isUser && showTranslations && turn.translation && (
                          <p className="text-xs opacity-75 pt-0.5">{turn.translation}</p>
                        )}
                      </div>

                      {turn.correction && (
                        <div className="mt-1.5 max-w-[85%] px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-[11px] font-semibold text-amber-800 dark:text-amber-300 inline-flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                          <span>{turn.correction}</span>
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </AnimatePresence>

              {interimText && (
                <div className="flex justify-end">
                  <div className="max-w-[80%] rounded-2xl px-4 py-2.5 bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-xs text-indigo-700 dark:text-indigo-300 italic">
                    Hearing: “{interimText}”
                  </div>
                </div>
              )}

              <div ref={transcriptEndRef} />
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-700/70 space-y-3">
              {suggestedReplies.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  <span className="text-[11px] font-bold text-slate-400 self-center mr-1">
                    Say:
                  </span>
                  {suggestedReplies.map((reply) => (
                    <button
                      key={reply}
                      type="button"
                      disabled={phase === 'thinking' || phase === 'ringing'}
                      onClick={() => submitUserTranscript(reply)}
                      className="px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-400 text-xs font-medium text-slate-700 dark:text-slate-200 transition cursor-pointer"
                    >
                      {reply}
                    </button>
                  ))}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (manualText.trim()) submitUserTranscript(manualText);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={manualText}
                  disabled={phase === 'thinking' || phase === 'ringing'}
                  onChange={(e) => setManualText(e.target.value)}
                  placeholder={
                    phase === 'speaking'
                      ? `Send or interrupt ${draftConfig.nickname} mid-sentence...`
                      : 'Speak into mic or type a reply...'
                  }
                  className="flex-1 px-4 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-indigo-500"
                />
                <button
                  type="submit"
                  disabled={
                    !manualText.trim() || phase === 'thinking' || phase === 'ringing'
                  }
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* POST-CALL SUMMARY */}
      {phase === 'ended' && callSummary && (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className="max-w-xl mx-auto tactile-card rounded-3xl p-8 text-center space-y-6"
        >
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-emerald-500 to-indigo-600 text-white flex items-center justify-center mx-auto shadow-lg">
            <Trophy className="w-8 h-8" />
          </div>

          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Call Completed with {draftConfig.nickname}
            </span>
            <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
              Great Speaking Practice!
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="p-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50">
              <p className="text-xs text-slate-500 dark:text-slate-400">XP Earned</p>
              <p className="font-display text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
                +{callSummary.xpEarned}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50">
              <p className="text-xs text-slate-500 dark:text-slate-400">Turns Spoken</p>
              <p className="font-display text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                {callSummary.userTurns}
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-orange-50 dark:bg-orange-950/50">
              <p className="text-xs text-slate-500 dark:text-slate-400">Duration</p>
              <p className="font-display text-2xl font-extrabold text-[#FF6B4A]">
                {formatDuration(callSummary.durationSeconds)}
              </p>
            </div>
          </div>

          {callSummary.corrections.length > 0 && (
            <div className="text-left p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-1.5">
              <p className="text-xs font-bold text-amber-800 dark:text-amber-300">
                {draftConfig.nickname}’s Grammar Notes from This Call:
              </p>
              {callSummary.corrections.map((c, idx) => (
                <p key={idx} className="text-xs text-amber-900 dark:text-amber-200">
                  • {c}
                </p>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => setCallPhase('idle')}
            className="w-full tactile-btn bg-indigo-600 hover:bg-indigo-700 text-white font-display font-bold py-3.5 rounded-2xl cursor-pointer"
          >
            Back to Call Lobby
          </button>
        </motion.div>
      )}
    </div>
  );
};
