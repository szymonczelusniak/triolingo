import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Hand,
  History,
  Keyboard,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  SlidersHorizontal,
  Volume2,
  X,
} from 'lucide-react';
import {
  DEFAULT_KOKOA_CONFIG,
  KOREAN_COURSE_ID,
  KOREAN_SPEECH_LOCALE,
  KO_SPEECH_LEVELS,
  decomposeHangulSyllable,
  detectHangulRatio,
  isHangulSyllable,
  type CefrLevel,
  type CourseDTO,
  type KokoaConfigDTO,
  type KokoaEndResponseDTO,
  type KokoaPersonality,
  type KokoaScenario,
  type KokoaSessionDTO,
  type KokoaTurnDTO,
  type KokoaVoicePreset,
  type KoreanSpeechLevel,
  type UserStatsDTO,
} from '@triolingo/shared';
import { api } from '../lib/api';
import {
  VOICE_PRESETS,
  listRankedVoices,
  playPhoneRingtone,
  speakAsChingo,
  startLiveUtteranceCapture,
  startMicVadMonitor,
  type ChingoSpeakHandle,
  type MicMonitorHandle,
  type RankedVoiceOption,
  type SpeechCaptureHandle,
} from '../lib/call-audio';
import { ChingoAvatar, type CallPhase } from './ChingoAvatar';
import { HangulKeyboard } from './HangulKeyboard';
import { BookmarkPinButton } from './BookmarkPinButton';

interface KokoaCallStudioProps {
  courses: CourseDTO[];
  onStatsUpdated: (stats: UserStatsDTO) => void;
}

const SCENARIO_META: Record<
  KokoaScenario,
  { title: string; koLabel: string; description: string }
> = {
  casual: {
    title: 'Casual Catch-Up',
    koLabel: '일상 대화',
    description: 'Daily plans, food, weather, and weekend talk.',
  },
  cafe: {
    title: 'Cafe Order',
    koLabel: '카페 주문',
    description: 'Order espresso, adjust ice, and ask for takeout.',
  },
  travel: {
    title: 'Subway & Travel',
    koLabel: '길찾기',
    description: 'Directions, transfers, and neighborhood navigation.',
  },
  convenience_store: {
    title: 'Convenience Store',
    koLabel: '편의점',
    description: 'Bags, card payment, heating lunch boxes, and receipts.',
  },
  free: {
    title: 'Free Talk',
    koLabel: '자유 대화',
    description: 'Open Korean conversation at your chosen CEFR level.',
  },
};

const SPEECH_LEVEL_META: Record<
  KoreanSpeechLevel,
  { label: string; koLabel: string; note: string }
> = {
  banmal: {
    label: 'Banmal',
    koLabel: '반말',
    note: 'Close friends and younger peers',
  },
  haeyoche: {
    label: 'Haeyoche',
    koLabel: '해요체',
    note: 'Standard polite everyday Korean',
  },
  hasipsioche: {
    label: 'Hasipsioche',
    koLabel: '하십시오체',
    note: 'Formal polite service and workplace',
  },
};

const PERSONALITY_META: Array<{
  id: KokoaPersonality;
  label: string;
  desc: string;
}> = [
  { id: 'chill', label: 'Chill Buddy', desc: 'Calm and conversational' },
  { id: 'slang', label: 'Seoul Slang', desc: 'Everyday expressions and rhythm' },
  { id: 'coach', label: 'Patient Coach', desc: 'Focused grammar feedback' },
  { id: 'banter', label: 'Playful Banter', desc: 'Light teasing and prompts' },
];

const HOODIE_SWATCHES = ['#2F3E9E', '#B8402C', '#1D6A5A', '#8F5B12', '#3B3A36', '#5A4A7A'];
const HEADPHONE_SWATCHES = ['#E5B466', '#B8402C', '#1D6A5A', '#98A8FF', '#F2F0EA', '#2E2E2A'];
const HAIR_SWATCHES = ['#191816', '#3B2820', '#5A3A28', '#2F3E9E', '#6B4A2B'];
const SKIN_SWATCHES = ['#FDE2C8', '#F6D0B1', '#D9A077', '#A56A43', '#6E4226'];

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getHangulBreakdownItems(text: string): Array<{
  syllable: string;
  parts: string;
}> {
  const seen = new Set<string>();
  const items: Array<{ syllable: string; parts: string }> = [];
  for (const ch of text.normalize('NFC')) {
    if (!isHangulSyllable(ch) || seen.has(ch)) continue;
    const parts = decomposeHangulSyllable(ch);
    if (!parts) continue;
    seen.add(ch);
    const joined = [parts.initial, parts.medial, parts.final].filter(Boolean).join('+');
    items.push({ syllable: ch, parts: joined });
    if (items.length >= 10) break;
  }
  return items;
}

export const KokoaCallStudio: React.FC<KokoaCallStudioProps> = ({
  courses,
  onStatsUpdated,
}) => {
  const koreanCourse = useMemo(
    () => courses.find((c) => c.id === KOREAN_COURSE_ID || c.code === 'ko') ?? null,
    [courses]
  );

  const [config, setConfig] = useState<KokoaConfigDTO>(DEFAULT_KOKOA_CONFIG);
  const [draftConfig, setDraftConfig] = useState<KokoaConfigDTO>(DEFAULT_KOKOA_CONFIG);
  const [loadingInit, setLoadingInit] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);

  const [scenario, setScenario] = useState<KokoaScenario>('casual');
  const [cefrLevel, setCefrLevel] = useState<CefrLevel>('A1');
  const [speechLevel, setSpeechLevel] = useState<KoreanSpeechLevel>(
    DEFAULT_KOKOA_CONFIG.defaultSpeechLevel
  );
  const [showTranslations, setShowTranslations] = useState(true);
  const [showVirtualKeyboard, setShowVirtualKeyboard] = useState(false);
  const [autoBargeIn, setAutoBargeIn] = useState(true);
  const [muted, setMuted] = useState(false);

  const [customizing, setCustomizing] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configNotice, setConfigNotice] = useState<string | null>(null);
  const [availableVoices, setAvailableVoices] = useState<RankedVoiceOption[]>([]);

  const [phase, setPhase] = useState<CallPhase>('idle');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [turns, setTurns] = useState<KokoaTurnDTO[]>([]);
  const [suggestedReplies, setSuggestedReplies] = useState<
    Array<{ text: string; romanization: string; translation: string }>
  >([]);
  const [interimText, setInterimText] = useState('');
  const [manualText, setManualText] = useState('');
  const [isComposing, setIsComposing] = useState(false);
  const [speechLevelFeedback, setSpeechLevelFeedback] = useState<string | null>(null);
  const [detectedTopic, setDetectedTopic] = useState<string | null>(null);
  const [engine, setEngine] = useState<string>('local-fallback');
  const [micLevel, setMicLevel] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [summaryModal, setSummaryModal] = useState<{
    xpEarned: number;
    durationSeconds: number;
    summary: KokoaEndResponseDTO['summary'];
  } | null>(null);
  const [history, setHistory] = useState<KokoaSessionDTO[]>([]);
  const [error, setError] = useState<string | null>(null);

  const phaseRef = useRef<CallPhase>('idle');
  const mutedRef = useRef(false);
  const autoBargeInRef = useRef(true);
  const sessionIdRef = useRef<string | null>(null);
  const configRef = useRef<KokoaConfigDTO>(DEFAULT_KOKOA_CONFIG);
  const interruptedPendingRef = useRef<{ flag: boolean; partialText?: string }>({
    flag: false,
  });

  const speakHandleRef = useRef<ChingoSpeakHandle | null>(null);
  const speechCaptureRef = useRef<SpeechCaptureHandle | null>(null);
  const micMonitorRef = useRef<MicMonitorHandle | null>(null);
  const stopRingRef = useRef<(() => void) | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const composingRef = useRef(false);
  const lastKokoaTextRef = useRef<string>('');

  const setCallPhase = useCallback((next: CallPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    autoBargeInRef.current = autoBargeIn;
  }, [autoBargeIn]);

  useEffect(() => {
    sessionIdRef.current = sessionId;
  }, [sessionId]);

  const loadKokoaData = useCallback(async () => {
    setLoadingInit(true);
    setInitError(null);
    try {
      const [cfg, hist] = await Promise.all([
        api.getKokoaConfig().catch(() => DEFAULT_KOKOA_CONFIG),
        api.getKokoaHistory().catch(() => []),
      ]);
      const merged = { ...DEFAULT_KOKOA_CONFIG, ...cfg };
      setConfig(merged);
      setDraftConfig(merged);
      setSpeechLevel(merged.defaultSpeechLevel);
      setHistory(hist);
    } catch (err) {
      setInitError(err instanceof Error ? err.message : 'Unable to load Kokoa studio');
    } finally {
      setLoadingInit(false);
    }
  }, []);

  useEffect(() => {
    loadKokoaData();
  }, [loadKokoaData]);

  useEffect(() => {
    const refreshVoices = () => {
      setAvailableVoices(listRankedVoices(KOREAN_SPEECH_LOCALE));
    };
    refreshVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
      return () => {
        window.speechSynthesis.removeEventListener('voiceschanged', refreshVoices);
      };
    }
  }, []);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns, interimText]);

  useEffect(() => {
    if (phase === 'idle' || phase === 'ended' || phase === 'ringing') return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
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

  const beginListening = useCallback(() => {
    if (phaseRef.current === 'ended' || phaseRef.current === 'idle') return;
    speechCaptureRef.current?.stop();
    setCallPhase('listening');
    setInterimText('');

    if (mutedRef.current) return;

    speechCaptureRef.current = startLiveUtteranceCapture(KOREAN_SPEECH_LOCALE, {
      onInterim: (text) => setInterimText(text),
      onFinal: (text) => {
        setInterimText('');
        if (text.trim()) {
          void submitUserUtteranceRef.current(text.trim());
        } else if (phaseRef.current === 'listening') {
          setCallPhase('listening');
        }
      },
      onError: (errMsg) => {
        if (errMsg === 'not-allowed') {
          setError('Microphone permission denied. Type in Korean below or use the 2-Set keyboard.');
        }
      },
      onEnd: () => {
        if (phaseRef.current === 'listening' && !mutedRef.current) {
          setInterimText('');
        }
      },
    });
  }, [setCallPhase]);

  const handleInterrupt = useCallback(() => {
    if (phaseRef.current !== 'speaking') return;
    const result = speakHandleRef.current?.cancel();
    speakHandleRef.current = null;
    if (result?.wasInterrupted) {
      interruptedPendingRef.current = {
        flag: true,
        partialText: result.spokenText,
      };
      setTurns((prev) => {
        const next = [...prev];
        for (let i = next.length - 1; i >= 0; i--) {
          if (next[i].role === 'kokoa') {
            next[i] = { ...next[i], text: result.spokenText, interrupted: true };
            break;
          }
        }
        return next;
      });
    }
    beginListening();
  }, [beginListening]);

  const speakKokoaTurn = useCallback(
    (text: string) => {
      lastKokoaTextRef.current = text;
      speechCaptureRef.current?.stop();
      setCallPhase('speaking');
      const cfg = configRef.current;
      speakHandleRef.current?.cancel();
      speakHandleRef.current = speakAsChingo(
        text,
        KOREAN_SPEECH_LOCALE,
        {
          rate: cfg.rate,
          pitch: cfg.pitch,
          voiceName: cfg.voiceName,
        },
        {
          onComplete: () => {
            if (phaseRef.current === 'speaking') {
              beginListening();
            }
          },
        }
      );
    },
    [beginListening, setCallPhase]
  );

  const submitUserUtterance = useCallback(
    async (transcript: string) => {
      const activeId = sessionIdRef.current;
      const trimmed = transcript.trim();
      if (!activeId || !trimmed) return;

      speechCaptureRef.current?.stop();
      speakHandleRef.current?.cancel();
      setError(null);
      setSpeechLevelFeedback(null);
      setCallPhase('thinking');

      const pendingInterrupt = interruptedPendingRef.current;
      interruptedPendingRef.current = { flag: false };

      const optimisticUserTurn: KokoaTurnDTO = {
        id: `temp-${Date.now()}`,
        role: 'user',
        text: trimmed,
        speechLevel,
        hangulRatio: detectHangulRatio(trimmed),
        createdAt: new Date().toISOString(),
      };
      setTurns((prev) => [...prev, optimisticUserTurn]);

      try {
        const res = await api.sendKokoaTurn({
          sessionId: activeId,
          transcript: trimmed,
          speechLevel,
          interruptedPrevious: pendingInterrupt.flag,
          interruptedKokoaText: pendingInterrupt.partialText,
        });

        setTurns((prev) => {
          const withoutTemp = prev.filter((t) => t.id !== optimisticUserTurn.id);
          return [...withoutTemp, res.userTurn, res.kokoaTurn];
        });
        setSuggestedReplies(res.suggestedReplies);
        setDetectedTopic(res.detectedTopic ?? null);
        setSpeechLevelFeedback(res.speechLevelFeedback ?? null);
        setEngine(res.engine);
        speakKokoaTurn(res.kokoaTurn.text);
      } catch (err) {
        setTurns((prev) => prev.filter((t) => t.id !== optimisticUserTurn.id));
        setError(err instanceof Error ? err.message : 'Could not send turn to Kokoa');
        beginListening();
      }
    },
    [beginListening, setCallPhase, speakKokoaTurn, speechLevel]
  );

  const submitUserUtteranceRef = useRef(submitUserUtterance);
  useEffect(() => {
    submitUserUtteranceRef.current = submitUserUtterance;
  }, [submitUserUtterance]);

  // Keyboard shortcuts: Escape closes overlays; Space replays or interrupts when not typing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (summaryModal) setSummaryModal(null);
        else if (customizing) setCustomizing(false);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTypingTarget =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (isTypingTarget || composingRef.current) return;

      if (e.code === 'Space') {
        if (phaseRef.current === 'speaking') {
          e.preventDefault();
          handleInterrupt();
        } else if (lastKokoaTextRef.current && sessionIdRef.current) {
          e.preventDefault();
          speakKokoaTurn(lastKokoaTextRef.current);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [customizing, handleInterrupt, speakKokoaTurn, summaryModal]);

  const handleStartCall = async () => {
    if (!koreanCourse) {
      setError('Korean course (course-ko) is not seeded yet. Ask the Backend Agent to complete BE-01.');
      return;
    }

    cleanupAudio();
    setError(null);
    setSummaryModal(null);
    setTurns([]);
    setSuggestedReplies([]);
    setSpeechLevelFeedback(null);
    setDetectedTopic(null);
    setElapsedSec(0);
    setCallPhase('ringing');

    const stopRing = playPhoneRingtone();
    stopRingRef.current = stopRing;

    try {
      const startRes = await api.startKokoaCall({
        courseId: KOREAN_COURSE_ID,
        scenario,
        cefrLevel,
        speechLevel,
      });

      stopRing();
      stopRingRef.current = null;

      setSessionId(startRes.session.id);
      sessionIdRef.current = startRes.session.id;
      setTurns(startRes.session.turns);
      setSuggestedReplies(startRes.suggestedReplies);
      setEngine(startRes.engine);

      const vadHandle = await startMicVadMonitor({
        onLevel: (lvl) => setMicLevel(lvl),
        onVoiceActivity: () => {
          if (autoBargeInRef.current && phaseRef.current === 'speaking') {
            handleInterrupt();
          }
        },
        shouldDetectBargeIn: () =>
          autoBargeInRef.current && phaseRef.current === 'speaking' && !mutedRef.current,
      });
      micMonitorRef.current = vadHandle;

      const opening = startRes.session.turns[startRes.session.turns.length - 1];
      if (opening) {
        speakKokoaTurn(opening.text);
      } else {
        beginListening();
      }
    } catch (err) {
      stopRing();
      stopRingRef.current = null;
      setCallPhase('idle');
      setError(err instanceof Error ? err.message : 'Unable to start Kokoa session');
    }
  };

  const handleEndCall = async () => {
    const activeId = sessionIdRef.current;
    cleanupAudio();
    if (!activeId) {
      setCallPhase('idle');
      return;
    }

    try {
      const res = await api.endKokoaCall({
        sessionId: activeId,
        durationSeconds: Math.max(1, elapsedSec),
      });
      setSessionId(null);
      sessionIdRef.current = null;
      setCallPhase('ended');
      setSummaryModal({
        xpEarned: res.xpEarned,
        durationSeconds: Math.max(1, elapsedSec),
        summary: res.summary,
      });
      onStatsUpdated(res.stats);
      const updatedHistory = await api.getKokoaHistory().catch(() => history);
      setHistory(updatedHistory);
    } catch (err) {
      setCallPhase('idle');
      setError(err instanceof Error ? err.message : 'Failed to end session');
    }
  };

  const persistConfigPatch = async (
    patch: Partial<KokoaConfigDTO>,
    noticeText?: string
  ) => {
    setSavingConfig(true);
    setConfigNotice(null);
    try {
      const res = await api.updateKokoaConfig(patch);
      setConfig(res.kokoaConfig);
      setDraftConfig(res.kokoaConfig);
      if (noticeText) setConfigNotice(noticeText);
    } catch (err) {
      setConfigNotice(
        err instanceof Error ? err.message : 'Could not save Kokoa preferences'
      );
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSaveCustomization = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistConfigPatch(draftConfig, 'Kokoa settings saved.');
    setSpeechLevel(draftConfig.defaultSpeechLevel);
  };

  const handleToggleRomanization = async () => {
    const nextVal = !config.showRomanization;
    setConfig((prev) => ({ ...prev, showRomanization: nextVal }));
    setDraftConfig((prev) => ({ ...prev, showRomanization: nextVal }));
    await persistConfigPatch({ showRomanization: nextVal });
  };

  const handleToggleHangulBreakdown = async () => {
    const nextVal = !config.showHangulBreakdown;
    setConfig((prev) => ({ ...prev, showHangulBreakdown: nextVal }));
    setDraftConfig((prev) => ({ ...prev, showHangulBreakdown: nextVal }));
    await persistConfigPatch({ showHangulBreakdown: nextVal });
  };

  const handlePreviewVoice = () => {
    const sample =
      speechLevel === 'banmal'
        ? `안녕! 나는 ${draftConfig.nickname}야. 오늘 한국어 연습 같이 해보자.`
        : speechLevel === 'hasipsioche'
          ? `안녕하십니까. 저는 ${draftConfig.nickname}입니다. 오늘 회화 연습을 시작하겠습니다.`
          : `안녕하세요! 저는 ${draftConfig.nickname}예요. 오늘 편하게 한국어로 이야기해요.`;

    speakHandleRef.current?.cancel();
    speakHandleRef.current = speakAsChingo(
      sample,
      KOREAN_SPEECH_LOCALE,
      {
        rate: draftConfig.rate,
        pitch: draftConfig.pitch,
        voiceName: draftConfig.voiceName,
      },
      {}
    );
  };

  const handleSendManual = () => {
    const value = manualText.trim();
    if (!value || phase === 'thinking' || !sessionId) return;
    setManualText('');
    void submitUserUtterance(value);
  };

  const draftHangulRatio = detectHangulRatio(manualText);
  const inActiveCall =
    phase === 'ringing' ||
    phase === 'listening' ||
    phase === 'thinking' ||
    phase === 'speaking';

  if (loadingInit) {
    return (
      <div className="editorial-card rounded-2xl p-8 text-center space-y-2">
        <p className="text-sm font-medium text-[var(--text-primary)]">
          Loading Kokoa speaking studio...
        </p>
        <p className="text-xs text-[var(--text-secondary)]">
          Fetching voice preferences and Korean conversation history.
        </p>
      </div>
    );
  }

  if (initError) {
    return (
      <div className="editorial-card rounded-2xl p-8 text-center space-y-3 border-[var(--accent-coral)]">
        <p className="text-sm font-semibold text-[var(--accent-coral)]">{initError}</p>
        <button
          type="button"
          onClick={loadKokoaData}
          className="min-h-[44px] px-4 py-2 rounded-lg bg-[var(--accent-indigo)] text-white dark:text-[#121211] text-xs font-semibold inline-flex items-center gap-2"
        >
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          Retry loading studio
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            Kokoa Speaking Studio
          </h1>
          <p className="text-sm text-[var(--text-secondary)] max-w-2xl">
            Practice Korean conversations in <span className="font-hangul">반말</span>,{' '}
            <span className="font-hangul">해요체</span>, or{' '}
            <span className="font-hangul">하십시오체</span> with live Hangul checks and
            barge-in audio.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleRomanization}
            aria-pressed={config.showRomanization}
            className={`min-h-[44px] px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition ${
              config.showRomanization
                ? 'bg-[var(--accent-indigo-soft)] border-[var(--accent-indigo)] text-[var(--accent-indigo)]'
                : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Romanization</span>
          </button>

          <button
            type="button"
            onClick={handleToggleHangulBreakdown}
            aria-pressed={config.showHangulBreakdown}
            className={`min-h-[44px] px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition ${
              config.showHangulBreakdown
                ? 'bg-[var(--accent-jade-soft)] border-[var(--accent-jade)] text-[var(--accent-jade)]'
                : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            <span className="font-hangul font-semibold">자모</span>
            <span>Breakdown</span>
          </button>

          <button
            type="button"
            onClick={() => setCustomizing((prev) => !prev)}
            aria-expanded={customizing}
            className="min-h-[44px] px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 transition"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Voice & Avatar</span>
          </button>
        </div>
      </div>

      {/* Offline / missing seed notices */}
      {!koreanCourse && (
        <div className="rounded-xl border border-[var(--accent-ochre)] bg-[var(--accent-ochre-soft)] px-4 py-3 text-xs text-[var(--accent-ochre)]">
          <strong>Korean course not seeded yet:</strong> Kokoa requires{' '}
          <code className="font-mono-num">course-ko</code> in the active database bucket.
          Calls can still be configured, and start once the backend seeds Korean content.
        </div>
      )}

      {engine === 'local-fallback' && sessionId && (
        <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 py-2.5 text-xs text-[var(--text-secondary)] flex items-center justify-between gap-2">
          <span>
            Running offline deterministic Korean mode (
            <code className="font-mono-num">local-fallback</code>).
          </span>
          <span className="font-mono-num text-[11px]">{KOREAN_SPEECH_LOCALE}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] px-4 py-3 text-xs text-[var(--accent-coral)] flex items-center justify-between gap-3"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Dismiss error"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md hover:bg-black/5"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Customization Drawer */}
      {customizing && (
        <form
          onSubmit={handleSaveCustomization}
          className="editorial-card rounded-2xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                Kokoa Voice & Appearance
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Changes persist to your account via <code className="font-mono-num">PATCH /api/kokoa/config</code>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCustomizing(false)}
              aria-label="Close voice settings"
              className="min-h-[44px] min-w-[44px] rounded-lg border border-[var(--border-subtle)] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="kokoa-nickname"
                  className="block text-xs font-medium text-[var(--text-primary)] mb-1.5"
                >
                  Partner nickname
                </label>
                <input
                  id="kokoa-nickname"
                  type="text"
                  maxLength={24}
                  value={draftConfig.nickname}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({ ...prev, nickname: e.target.value }))
                  }
                  className="w-full min-h-[44px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-[var(--text-primary)] mb-1.5">
                  Personality style
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {PERSONALITY_META.map((p) => {
                    const active = draftConfig.personality === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          setDraftConfig((prev) => ({ ...prev, personality: p.id }))
                        }
                        aria-pressed={active}
                        className={`min-h-[44px] rounded-lg border px-3 py-2 text-left transition ${
                          active
                            ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          {p.label}
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {p.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="kokoa-default-level"
                  className="block text-xs font-medium text-[var(--text-primary)] mb-1.5"
                >
                  Default speech level
                </label>
                <select
                  id="kokoa-default-level"
                  value={draftConfig.defaultSpeechLevel}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({
                      ...prev,
                      defaultSpeechLevel: e.target.value as KoreanSpeechLevel,
                    }))
                  }
                  className="w-full min-h-[44px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)]"
                >
                  {KO_SPEECH_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {SPEECH_LEVEL_META[lvl].koLabel} ({SPEECH_LEVEL_META[lvl].label})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <span className="block text-xs font-medium text-[var(--text-primary)] mb-1.5">
                  Voice preset
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(VOICE_PRESETS) as KokoaVoicePreset[]).map((preset) => {
                    const meta = VOICE_PRESETS[preset];
                    const active = draftConfig.voicePreset === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          setDraftConfig((prev) => ({
                            ...prev,
                            voicePreset: preset,
                            pitch: meta.pitch,
                            rate: meta.rate,
                          }))
                        }
                        className={`min-h-[44px] rounded-lg border px-3 py-2 text-left transition ${
                          active
                            ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          {meta.label}
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          {meta.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="kokoa-voice-name"
                  className="block text-xs font-medium text-[var(--text-primary)] mb-1.5"
                >
                  Korean browser voice (<code className="font-mono-num">ko-KR</code>)
                </label>
                <select
                  id="kokoa-voice-name"
                  value={draftConfig.voiceName}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({ ...prev, voiceName: e.target.value }))
                  }
                  className="w-full min-h-[44px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--text-primary)]"
                >
                  <option value="auto">Auto (best Korean voice)</option>
                  {availableVoices.map((v) => (
                    <option key={v.name} value={v.name}>
                      {v.name} ({v.lang}, {v.qualityTag})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="kokoa-rate"
                    className="flex justify-between text-xs text-[var(--text-secondary)] mb-1"
                  >
                    <span>Speed</span>
                    <span className="font-mono-num">{draftConfig.rate.toFixed(2)}x</span>
                  </label>
                  <input
                    id="kokoa-rate"
                    type="range"
                    min={0.65}
                    max={1.3}
                    step={0.05}
                    value={draftConfig.rate}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        rate: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[var(--accent-indigo)]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="kokoa-pitch"
                    className="flex justify-between text-xs text-[var(--text-secondary)] mb-1"
                  >
                    <span>Pitch</span>
                    <span className="font-mono-num">{draftConfig.pitch.toFixed(2)}</span>
                  </label>
                  <input
                    id="kokoa-pitch"
                    type="range"
                    min={0.6}
                    max={1.4}
                    step={0.05}
                    value={draftConfig.pitch}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        pitch: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[var(--accent-indigo)]"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 pt-2 border-t border-[var(--border-subtle)]">
            {[
              { label: 'Hoodie', key: 'hoodieColor' as const, swatches: HOODIE_SWATCHES },
              {
                label: 'Headphones',
                key: 'headphonesColor' as const,
                swatches: HEADPHONE_SWATCHES,
              },
              { label: 'Hair', key: 'hairColor' as const, swatches: HAIR_SWATCHES },
              { label: 'Skin', key: 'skinColor' as const, swatches: SKIN_SWATCHES },
            ].map((group) => (
              <div key={group.key} className="space-y-1.5">
                <span className="block text-xs font-medium text-[var(--text-secondary)]">
                  {group.label}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {group.swatches.map((hex) => {
                    const selected = draftConfig[group.key].toLowerCase() === hex.toLowerCase();
                    return (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`${group.label} color ${hex}`}
                        aria-pressed={selected}
                        onClick={() =>
                          setDraftConfig((prev) => ({ ...prev, [group.key]: hex }))
                        }
                        className={`w-7 h-7 rounded-full border-2 transition ${
                          selected
                            ? 'border-[var(--text-primary)] scale-110'
                            : 'border-[var(--border-subtle)]'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={handlePreviewVoice}
              className="min-h-[44px] px-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-2 hover:border-[var(--border-strong)]"
            >
              <Volume2 className="w-4 h-4" aria-hidden="true" />
              Preview Korean voice
            </button>

            <div className="flex items-center gap-3">
              {configNotice && (
                <span className="text-xs text-[var(--accent-jade)]">{configNotice}</span>
              )}
              <button
                type="submit"
                disabled={savingConfig}
                className="min-h-[44px] px-4 rounded-lg bg-[var(--accent-indigo)] text-white dark:text-[#121211] text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-50"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                {savingConfig ? 'Saving...' : 'Save preferences'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Main Asymmetric Workspace */}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] items-start">
        {/* Left: Call Stage & Transcript */}
        <section className="editorial-card rounded-2xl overflow-hidden flex flex-col">
          {/* Active partner strip */}
          <div className="p-5 sm:p-6 border-b border-[var(--border-subtle)] flex flex-col sm:flex-row items-center gap-5 bg-[var(--bg-subtle)]/60">
            <ChingoAvatar
              phase={phase}
              micLevel={micLevel}
              config={{
                nickname: config.nickname,
                hoodieColor: config.hoodieColor,
                headphonesColor: config.headphonesColor,
                hairColor: config.hairColor,
                skinColor: config.skinColor,
              }}
            />

            <div className="flex-1 text-center sm:text-left space-y-2 min-w-0">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                  {config.nickname}
                </h2>
                <span className="px-2 py-0.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-hangul text-[var(--text-primary)]">
                  {SPEECH_LEVEL_META[speechLevel].koLabel}
                </span>
                <span className="font-mono-num text-xs text-[var(--text-secondary)]">
                  {formatDuration(elapsedSec)}
                </span>
              </div>

              <p className="text-xs text-[var(--text-secondary)]">
                {phase === 'idle' && 'Choose a scenario and speech level, then start the call.'}
                {phase === 'ringing' && 'Connecting Korean line...'}
                {phase === 'listening' && 'Listening for Korean speech (or type below).'}
                {phase === 'thinking' && `${config.nickname} is drafting a response...`}
                {phase === 'speaking' && 'Speaking now. Press Space or Interrupt to jump in.'}
                {phase === 'ended' && 'Call ended. Review your summary or start another session.'}
              </p>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                {!inActiveCall ? (
                  <button
                    type="button"
                    onClick={handleStartCall}
                    className="min-h-[44px] px-5 rounded-lg bg-[var(--accent-indigo)] text-white dark:text-[#121211] text-sm font-semibold inline-flex items-center gap-2 hover:opacity-90 transition"
                  >
                    <PhoneCall className="w-4 h-4" aria-hidden="true" />
                    Start Korean call
                  </button>
                ) : (
                  <>
                    {phase === 'speaking' && (
                      <button
                        type="button"
                        onClick={handleInterrupt}
                        className="min-h-[44px] px-4 rounded-lg bg-[var(--accent-coral)] text-white dark:text-[#121211] text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Hand className="w-4 h-4" aria-hidden="true" />
                        Interrupt (Space)
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setMuted((prev) => !prev)}
                      aria-pressed={muted}
                      className={`min-h-[44px] px-3.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 ${
                        muted
                          ? 'border-[var(--accent-ochre)] bg-[var(--accent-ochre-soft)] text-[var(--accent-ochre)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      }`}
                    >
                      {muted ? (
                        <MicOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Mic className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>{muted ? 'Muted' : 'Mic on'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (lastKokoaTextRef.current) speakKokoaTurn(lastKokoaTextRef.current);
                      }}
                      disabled={!lastKokoaTextRef.current}
                      className="min-h-[44px] px-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 disabled:opacity-45"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Replay</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleEndCall}
                      className="min-h-[44px] px-4 rounded-lg border border-[var(--accent-coral)] text-[var(--accent-coral)] bg-[var(--bg-surface)] hover:bg-[var(--accent-coral-soft)] text-xs font-semibold inline-flex items-center gap-1.5 transition"
                    >
                      <PhoneOff className="w-4 h-4" aria-hidden="true" />
                      <span>End call</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Speech-level coaching feedback */}
          {speechLevelFeedback && (
            <div className="px-5 py-3 border-b border-[var(--border-subtle)] bg-[var(--accent-ochre-soft)] text-xs text-[var(--accent-ochre)] flex items-start justify-between gap-3">
              <div>
                <strong className="font-semibold">Speech level note:</strong>{' '}
                {speechLevelFeedback}
              </div>
              {detectedTopic && (
                <span className="font-mono-num text-[11px] shrink-0">{detectedTopic}</span>
              )}
            </div>
          )}

          {/* Transcript stream */}
          <div className="p-5 space-y-4 min-h-[280px] max-h-[460px] overflow-y-auto">
            {turns.length === 0 ? (
              <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center space-y-2 text-[var(--text-secondary)]">
                <p className="font-hangul text-lg font-medium text-[var(--text-primary)]">
                  안녕하세요! 준비되면 시작해요.
                </p>
                <p className="text-xs max-w-sm">
                  Start a call to get Kokoa&apos;s Korean opening, live grammar coaching, and
                  reply suggestions.
                </p>
              </div>
            ) : (
              turns.map((turn) => {
                const isUser = turn.role === 'user';
                const ratioPct = Math.round(Math.min(1, Math.max(0, turn.hangulRatio)) * 100);
                const breakdown =
                  !isUser && config.showHangulBreakdown
                    ? getHangulBreakdownItems(turn.text)
                    : [];

                return (
                  <article
                    key={turn.id}
                    className={`flex flex-col gap-1.5 ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[92%] sm:max-w-[82%] rounded-xl border px-4 py-3 space-y-2 ${
                        isUser
                          ? 'bg-[var(--accent-indigo-soft)] border-[var(--accent-indigo)]/35'
                          : 'bg-[var(--bg-surface)] border-[var(--border-subtle)]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                        <span className="font-semibold text-[var(--text-primary)]">
                          {isUser ? 'You' : config.nickname}
                        </span>
                        <div className="flex items-center gap-2 font-mono-num">
                          <span className="font-hangul">
                            {SPEECH_LEVEL_META[turn.speechLevel].koLabel}
                          </span>
                          {isUser && (
                            <span
                              className={
                                ratioPct >= 70
                                  ? 'text-[var(--accent-jade)]'
                                  : ratioPct >= 30
                                    ? 'text-[var(--accent-ochre)]'
                                    : 'text-[var(--accent-coral)]'
                              }
                            >
                              Hangul {ratioPct}%
                            </span>
                          )}
                          {turn.interrupted && (
                            <span className="text-[var(--accent-coral)]">Interrupted</span>
                          )}
                          {!isUser && (
                            <BookmarkPinButton
                              itemType="phrase"
                              itemKey={`kokoa:${turn.id}`}
                              term={turn.text}
                              translation={turn.translation ?? 'Kokoa Korean phrase'}
                              romanization={turn.romanization ?? ''}
                              compact
                            />
                          )}
                        </div>
                      </div>

                      <p className="font-hangul text-base leading-relaxed text-[var(--text-primary)]">
                        {turn.text}
                      </p>

                      {config.showRomanization && turn.romanization && (
                        <p className="font-mono-num text-xs text-[var(--text-secondary)]">
                          {turn.romanization}
                        </p>
                      )}

                      {showTranslations && turn.translation && (
                        <p className="text-xs text-[var(--text-secondary)] border-t border-[var(--border-subtle)] pt-1.5">
                          {turn.translation}
                        </p>
                      )}

                      {isUser && (
                        <div className="w-full h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                          <div
                            className="h-full bg-[var(--accent-jade)] transition-all"
                            style={{ width: `${ratioPct}%` }}
                          />
                        </div>
                      )}

                      {breakdown.length > 0 && (
                        <div className="pt-1.5 border-t border-[var(--border-subtle)] flex flex-wrap gap-1.5">
                          {breakdown.map((item) => (
                            <span
                              key={item.syllable}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--bg-subtle)] text-[11px] font-mono-num text-[var(--text-secondary)]"
                            >
                              <span className="font-hangul text-[var(--text-primary)] font-semibold">
                                {item.syllable}
                              </span>
                              <span>{item.parts}</span>
                            </span>
                          ))}
                        </div>
                      )}

                      {turn.grammarTips && turn.grammarTips.length > 0 && (
                        <div className="space-y-1.5 pt-1.5 border-t border-[var(--border-subtle)]">
                          {turn.grammarTips.map((tip, idx) => (
                            <div
                              key={idx}
                              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5 text-xs space-y-1"
                            >
                              <div className="flex flex-wrap items-center gap-1.5 font-hangul">
                                <span className="line-through text-[var(--accent-coral)]">
                                  {tip.original}
                                </span>
                                <span className="text-[var(--text-secondary)]">to</span>
                                <span className="font-semibold text-[var(--accent-jade)]">
                                  {tip.corrected}
                                </span>
                              </div>
                              <p className="text-[var(--text-secondary)]">{tip.explanation}</p>
                              {tip.speechLevelNote && (
                                <p className="text-[11px] text-[var(--accent-ochre)]">
                                  {tip.speechLevelNote}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {!turn.grammarTips?.length && turn.correction && (
                        <p className="text-xs text-[var(--accent-ochre)] pt-1 border-t border-[var(--border-subtle)]">
                          Tip: {turn.correction}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })
            )}

            {interimText && (
              <div className="flex justify-end">
                <p className="rounded-xl border border-dashed border-[var(--accent-indigo)] px-4 py-2 text-sm font-hangul text-[var(--text-secondary)]">
                  {interimText}
                </p>
              </div>
            )}
            <div ref={transcriptEndRef} />
          </div>

          {/* Suggested Replies */}
          {suggestedReplies.length > 0 && inActiveCall && (
            <div className="px-5 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/40 space-y-2">
              <p className="text-[11px] font-medium text-[var(--text-secondary)]">
                Suggested replies (click to send)
              </p>
              <div className="flex flex-wrap gap-2">
                {suggestedReplies.map((reply) => (
                  <button
                    key={reply.text}
                    type="button"
                    disabled={phase === 'thinking'}
                    onClick={() => void submitUserUtterance(reply.text)}
                    className="min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-indigo)] text-left transition disabled:opacity-50"
                  >
                    <span className="block font-hangul text-xs font-semibold text-[var(--text-primary)]">
                      {reply.text}
                    </span>
                    {config.showRomanization && (
                      <span className="block font-mono-num text-[10px] text-[var(--text-secondary)]">
                        {reply.romanization}
                      </span>
                    )}
                    {showTranslations && (
                      <span className="block text-[11px] text-[var(--text-secondary)]">
                        {reply.translation}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Korean IME-Safe Input Composer */}
          <div className="p-4 sm:p-5 border-t border-[var(--border-subtle)] space-y-3 bg-[var(--bg-surface)]">
            <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
              <label htmlFor="kokoa-manual-input" className="font-medium">
                Type a Korean reply
              </label>
              <div className="flex items-center gap-3">
                <span className="font-mono-num text-[11px]">
                  Hangul {Math.round(draftHangulRatio * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setShowVirtualKeyboard((prev) => !prev)}
                  aria-pressed={showVirtualKeyboard}
                  className="min-h-[36px] px-2.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[11px] font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 hover:border-[var(--border-strong)]"
                >
                  <Keyboard className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{showVirtualKeyboard ? 'Hide 두벌식' : '두벌식 Keys'}</span>
                </button>
              </div>
            </div>

            <div className="flex gap-2">
              <input
                id="kokoa-manual-input"
                type="text"
                value={manualText}
                disabled={!sessionId || phase === 'thinking'}
                placeholder={
                  sessionId
                    ? '예: 아이스 아메리카노 한 잔 주세요'
                    : 'Start the call above to reply'
                }
                onChange={(e) => setManualText(e.target.value)}
                onCompositionStart={() => {
                  composingRef.current = true;
                  setIsComposing(true);
                }}
                onCompositionUpdate={() => {
                  composingRef.current = true;
                }}
                onCompositionEnd={(e) => {
                  composingRef.current = false;
                  setIsComposing(false);
                  setManualText(e.currentTarget.value.normalize('NFC'));
                }}
                onKeyDown={(e) => {
                  if (
                    e.key === 'Enter' &&
                    !e.nativeEvent.isComposing &&
                    !composingRef.current &&
                    !isComposing
                  ) {
                    e.preventDefault();
                    handleSendManual();
                  }
                }}
                className="flex-1 min-w-0 min-h-[44px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 font-hangul text-sm text-[var(--text-primary)] disabled:opacity-55"
              />
              <button
                type="button"
                disabled={!sessionId || phase === 'thinking' || !manualText.trim()}
                onClick={handleSendManual}
                aria-label="Send reply to Kokoa"
                className="min-h-[44px] px-4 rounded-lg bg-[var(--accent-indigo)] text-white dark:text-[#121211] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-45"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </div>

            {showVirtualKeyboard && (
              <HangulKeyboard
                value={manualText}
                onChange={setManualText}
                onSubmit={handleSendManual}
                disabled={!sessionId || phase === 'thinking'}
              />
            )}
          </div>
        </section>

        {/* Right: Session Setup & Recent History Rail */}
        <aside className="space-y-4">
          <div className="editorial-card rounded-2xl p-5 space-y-4">
            <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
              Session setup
            </h2>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[var(--text-secondary)]">
                Speech level (존댓말)
              </span>
              <div className="grid gap-1.5">
                {KO_SPEECH_LEVELS.map((lvl) => {
                  const active = speechLevel === lvl;
                  const meta = SPEECH_LEVEL_META[lvl];
                  return (
                    <button
                      key={lvl}
                      type="button"
                      disabled={inActiveCall}
                      aria-pressed={active}
                      onClick={() => setSpeechLevel(lvl)}
                      className={`min-h-[44px] px-3 py-2 rounded-lg border text-left transition disabled:opacity-60 ${
                        active
                          ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-hangul text-sm font-semibold text-[var(--text-primary)]">
                          {meta.koLabel}
                        </span>
                        <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                          {meta.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                        {meta.note}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="kokoa-cefr"
                className="block text-xs font-medium text-[var(--text-secondary)]"
              >
                CEFR difficulty
              </label>
              <select
                id="kokoa-cefr"
                value={cefrLevel}
                disabled={inActiveCall}
                onChange={(e) => setCefrLevel(e.target.value as CefrLevel)}
                className="w-full min-h-[44px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm text-[var(--text-primary)] disabled:opacity-60"
              >
                <option value="A1">A1 Beginner</option>
                <option value="A2">A2 Elementary</option>
                <option value="B1">B1 Intermediate</option>
                <option value="B2">B2 Upper Intermediate</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[var(--text-secondary)]">
                Scenario
              </span>
              <div className="space-y-1.5">
                {(Object.keys(SCENARIO_META) as KokoaScenario[]).map((id) => {
                  const active = scenario === id;
                  const meta = SCENARIO_META[id];
                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={inActiveCall}
                      aria-pressed={active}
                      onClick={() => setScenario(id)}
                      className={`w-full min-h-[44px] px-3 py-2 rounded-lg border text-left transition disabled:opacity-60 ${
                        active
                          ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          {meta.title}
                        </span>
                        <span className="font-hangul text-[11px] text-[var(--text-secondary)]">
                          {meta.koLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                        {meta.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2 text-xs">
              <label
                htmlFor="kokoa-show-translations"
                className="flex items-center justify-between gap-2 min-h-[36px]"
              >
                <span className="text-[var(--text-primary)]">Show English gloss</span>
                <input
                  id="kokoa-show-translations"
                  type="checkbox"
                  checked={showTranslations}
                  onChange={(e) => setShowTranslations(e.target.checked)}
                  className="w-4 h-4 accent-[var(--accent-indigo)]"
                />
              </label>

              <label
                htmlFor="kokoa-auto-barge"
                className="flex items-center justify-between gap-2 min-h-[36px]"
              >
                <span className="text-[var(--text-primary)]">Auto voice barge-in</span>
                <input
                  id="kokoa-auto-barge"
                  type="checkbox"
                  checked={autoBargeIn}
                  onChange={(e) => setAutoBargeIn(e.target.checked)}
                  className="w-4 h-4 accent-[var(--accent-indigo)]"
                />
              </label>
            </div>
          </div>

          <div className="editorial-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[var(--text-secondary)]" aria-hidden="true" />
              <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
                Recent calls
              </h2>
            </div>

            {history.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">
                No completed Kokoa sessions yet. Finish a call to see your Hangul ratio and
                XP history here.
              </p>
            ) : (
              <ul className="space-y-2">
                {history.slice(0, 5).map((item) => (
                  <li
                    key={item.id}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2.5 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {SCENARIO_META[item.scenario]?.title ?? item.scenario}
                      </span>
                      <span className="font-mono-num text-[var(--accent-jade)]">
                        +{item.xpEarned} XP
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)] font-mono-num">
                      <span className="font-hangul">
                        {SPEECH_LEVEL_META[item.speechLevel]?.koLabel ?? item.speechLevel}
                      </span>
                      <span>{formatDuration(item.durationSeconds)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>

      {/* Session Summary Modal */}
      {summaryModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kokoa-summary-title"
        >
          <div className="editorial-card rounded-2xl max-w-md w-full p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2
                  className="w-5 h-5 text-[var(--accent-jade)] shrink-0"
                  aria-hidden="true"
                />
                <h2
                  id="kokoa-summary-title"
                  className="font-display text-lg font-bold text-[var(--text-primary)]"
                >
                  Korean call complete
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSummaryModal(null)}
                aria-label="Close summary dialog"
                className="min-h-[36px] min-w-[36px] rounded-md border border-[var(--border-subtle)] inline-flex items-center justify-center text-[var(--text-secondary)]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                <p className="text-[11px] text-[var(--text-secondary)]">XP earned</p>
                <p className="font-mono-num text-xl font-semibold text-[var(--accent-jade)]">
                  +{summaryModal.xpEarned}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                <p className="text-[11px] text-[var(--text-secondary)]">Duration</p>
                <p className="font-mono-num text-xl font-semibold text-[var(--text-primary)]">
                  {formatDuration(summaryModal.durationSeconds)}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                <p className="text-[11px] text-[var(--text-secondary)]">User turns</p>
                <p className="font-mono-num text-xl font-semibold text-[var(--text-primary)]">
                  {summaryModal.summary.userTurns}
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                <p className="text-[11px] text-[var(--text-secondary)]">Avg Hangul</p>
                <p className="font-mono-num text-xl font-semibold text-[var(--text-primary)]">
                  {Math.round(summaryModal.summary.avgHangulRatio * 100)}%
                </p>
              </div>
            </div>

            <p className="text-xs text-[var(--text-secondary)]">
              Speech level practiced:{' '}
              <span className="font-hangul font-semibold text-[var(--text-primary)]">
                {SPEECH_LEVEL_META[summaryModal.summary.speechLevelUsed]?.koLabel}
              </span>{' '}
              ({summaryModal.summary.grammarTipsCount} grammar tips noted).
            </p>

            <button
              type="button"
              onClick={() => setSummaryModal(null)}
              className="w-full min-h-[44px] rounded-lg bg-[var(--accent-indigo)] text-white dark:text-[#121211] text-sm font-semibold"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
