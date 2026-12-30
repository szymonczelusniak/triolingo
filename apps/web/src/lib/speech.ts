import { evaluateTypedAnswer } from '@triolingo/shared';

interface AudioManifest {
  voice?: string;
  maleVoice?: string;
  entries?: Record<string, string>;
  carrierEntries?: Record<string, string>;
}

export type AudioPlaybackEngine = 'neural-mp3' | 'speech-synthesis';

type FallbackListener = (info: { text: string; reason: string }) => void;

const MEDIA_BASE = (import.meta.env.VITE_MEDIA_BASE_URL ?? '/media').replace(/\/+$/, '');
const MANIFEST_URL = `${MEDIA_BASE}/audio/ko/manifest.json`;

// Direct deterministic slug lookup for all 40 Hangul jamo so bare characters
// like "ㄴ" ALWAYS map straight to neural MP3s even if the manifest is still loading.
const JAMO_DIRECT_SLUGS: Record<string, { name: string; carrier?: string }> = {
  ㄱ: { name: 'giyeok', carrier: 'giyeok-syllable' },
  ㄴ: { name: 'nieun', carrier: 'nieun-syllable' },
  ㄷ: { name: 'digeut', carrier: 'digeut-syllable' },
  ㄹ: { name: 'rieul', carrier: 'rieul-syllable' },
  ㅁ: { name: 'mieum', carrier: 'mieum-syllable' },
  ㅂ: { name: 'bieup', carrier: 'bieup-syllable' },
  ㅅ: { name: 'siot', carrier: 'siot-syllable' },
  ㅇ: { name: 'ieung', carrier: 'ieung-syllable' },
  ㅈ: { name: 'jieut', carrier: 'jieut-syllable' },
  ㅎ: { name: 'hieut', carrier: 'hieut-syllable' },
  ㅊ: { name: 'chieut', carrier: 'chieut-syllable' },
  ㅋ: { name: 'kieuk', carrier: 'kieuk-syllable' },
  ㅌ: { name: 'tieut', carrier: 'tieut-syllable' },
  ㅍ: { name: 'pieup', carrier: 'pieup-syllable' },
  ㄲ: { name: 'ssang-giyeok', carrier: 'ssang-giyeok-syllable' },
  ㄸ: { name: 'ssang-digeut', carrier: 'ssang-digeut-syllable' },
  ㅃ: { name: 'ssang-bieup', carrier: 'ssang-bieup-syllable' },
  ㅆ: { name: 'ssang-siot', carrier: 'ssang-siot-syllable' },
  ㅉ: { name: 'ssang-jieut', carrier: 'ssang-jieut-syllable' },
  ㅏ: { name: 'a' }, ㅑ: { name: 'ya' }, ㅓ: { name: 'eo' }, ㅕ: { name: 'yeo' },
  ㅗ: { name: 'o' }, ㅛ: { name: 'yo' }, ㅜ: { name: 'u' }, ㅠ: { name: 'yu' },
  ㅡ: { name: 'eu' }, ㅣ: { name: 'i' }, ㅐ: { name: 'ae' }, ㅒ: { name: 'yae' },
  ㅔ: { name: 'e' }, ㅖ: { name: 'ye' }, ㅘ: { name: 'wa' }, ㅙ: { name: 'wae' },
  ㅚ: { name: 'oe' }, ㅝ: { name: 'wo' }, ㅞ: { name: 'we' }, ㅟ: { name: 'wi' },
  ㅢ: { name: 'ui' },
};

let manifestEntries: Record<string, string> | null = null;
let carrierEntries: Record<string, string> | null = null;
let manifestLoadPromise: Promise<Record<string, string>> | null = null;
let activeAudioEl: HTMLAudioElement | null = null;
let activeFallbackTimer: ReturnType<typeof globalThis.setTimeout> | null = null;
let activePlaybackId = 0;
let lastEngine: AudioPlaybackEngine | null = null;
const fallbackListeners = new Set<FallbackListener>();

export function onAudioFallback(listener: FallbackListener): () => void {
  fallbackListeners.add(listener);
  return () => fallbackListeners.delete(listener);
}

export function getLastAudioEngine(): AudioPlaybackEngine | null {
  return lastEngine;
}

function notifyFallback(text: string, reason: string) {
  lastEngine = 'speech-synthesis';
  console.warn(
    `[Triolingo Audio] Falling back to browser speechSynthesis for "${text}" (${reason}).`
  );
  for (const listener of fallbackListeners) {
    listener({ text, reason });
  }
}

function buildMediaUrl(relKey: string): string {
  const cleaned = relKey.replace(/^\/+/, '');
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) {
    return cleaned;
  }
  return `${MEDIA_BASE}/${cleaned}`;
}

export function loadKoreanAudioManifest(): Promise<Record<string, string>> {
  if (manifestEntries) return Promise.resolve(manifestEntries);
  if (typeof window === 'undefined' || typeof fetch === 'undefined') {
    return Promise.resolve({});
  }
  if (!manifestLoadPromise) {
    manifestLoadPromise = fetch(MANIFEST_URL, { cache: 'no-cache' })
      .then((res) => {
        if (!res.ok) {
          console.warn(`[Triolingo Audio] Manifest unavailable (${res.status}) at ${MANIFEST_URL}`);
          return null;
        }
        return res.json() as Promise<AudioManifest>;
      })
      .then((data) => {
        manifestEntries = data?.entries ?? {};
        carrierEntries = data?.carrierEntries ?? {};
        return manifestEntries;
      })
      .catch((err) => {
        console.warn('[Triolingo Audio] Failed to load Korean audio manifest:', err);
        manifestEntries = {};
        carrierEntries = {};
        return manifestEntries;
      });
  }
  return manifestLoadPromise;
}

if (typeof window !== 'undefined') {
  void loadKoreanAudioManifest();
}

export function resolveKoreanAudioUrlSync(
  text: string,
  variant: 'default' | 'syllable' = 'default'
): string | null {
  const trimmed = text.normalize('NFC').trim();
  if (!trimmed) return null;

  // Always resolve bare Hangul jamo immediately using deterministic slug table
  const direct = JAMO_DIRECT_SLUGS[trimmed];
  if (direct) {
    const slug = variant === 'syllable' && direct.carrier ? direct.carrier : direct.name;
    return buildMediaUrl(`audio/ko/jamo/${slug}.mp3`);
  }

  if (!manifestEntries) return null;
  if (variant === 'syllable' && carrierEntries?.[trimmed]) {
    return buildMediaUrl(carrierEntries[trimmed]);
  }
  const stripped = trimmed.replace(/[.,!?]+$/, '');
  const relKey = manifestEntries[trimmed] ?? manifestEntries[stripped] ?? null;
  return relKey ? buildMediaUrl(relKey) : null;
}

/**
 * Cancels ALL active playback (both HTMLAudioElement and browser speechSynthesis)
 * without clearing `audio.src = ''` (which erroneously triggers `onerror` in Chromium).
 */
export function stopAllAudioPlayback(): number {
  activePlaybackId += 1;

  if (activeFallbackTimer !== null) {
    globalThis.clearTimeout(activeFallbackTimer);
    activeFallbackTimer = null;
  }

  if (activeAudioEl) {
    const prev = activeAudioEl;
    activeAudioEl = null;
    prev.onplaying = null;
    prev.onended = null;
    prev.onerror = null;
    try {
      prev.pause();
    } catch {
      // ignore teardown errors
    }
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore teardown errors
    }
  }

  return activePlaybackId;
}

function speakWithBrowserTts(
  text: string,
  lang: string,
  rate: number,
  playbackId: number,
  onStart?: () => void,
  onEnd?: () => void
): void {
  if (playbackId !== activePlaybackId) return;
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onStart?.();
    activeFallbackTimer = globalThis.setTimeout(() => {
      if (playbackId === activePlaybackId) onEnd?.();
    }, 900);
    return;
  }

  const safeRate = Math.max(0.5, Math.min(1.5, rate));
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = safeRate;

  const voices = window.speechSynthesis.getVoices();
  const matching = voices.find((v) =>
    v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase())
  );
  if (matching) utterance.voice = matching;

  let finished = false;
  const finish = () => {
    if (!finished && playbackId === activePlaybackId) {
      finished = true;
      onEnd?.();
    }
  };

  utterance.onstart = () => {
    if (playbackId === activePlaybackId) onStart?.();
  };
  utterance.onend = finish;
  utterance.onerror = finish;

  onStart?.();
  window.speechSynthesis.speak(utterance);

  const fallbackMs = Math.max(1100, (text.length * 80) / safeRate);
  activeFallbackTimer = globalThis.setTimeout(finish, fallbackMs);
}

/**
 * Plays a single crisp neural Korean MP3 via HTMLAudioElement (`playbackRate`
 * wired directly to `rate`). Cancels any active audio or speechSynthesis first
 * so two voices can NEVER overlap, and guards callbacks with a monotonic token.
 */
export function playKoreanAudio(
  text: string,
  options?: {
    mediaUrl?: string | null;
    rate?: number;
    variant?: 'default' | 'syllable';
    onStart?: () => void;
    onEnd?: () => void;
    onEngine?: (engine: AudioPlaybackEngine) => void;
  }
): () => void {
  const rate = Math.max(0.5, Math.min(1.5, options?.rate ?? 1.0));
  const variant = options?.variant ?? 'default';
  const onStart = options?.onStart;
  const onEnd = options?.onEnd;

  const myId = stopAllAudioPlayback();

  if (typeof Audio === 'undefined') {
    notifyFallback(text, 'HTMLAudioElement unavailable');
    options?.onEngine?.('speech-synthesis');
    speakWithBrowserTts(text, 'ko-KR', rate, myId, onStart, onEnd);
    return () => {
      if (activePlaybackId === myId) stopAllAudioPlayback();
    };
  }

  const fallbackToSpeech = (reason: string) => {
    if (myId !== activePlaybackId) return;
    notifyFallback(text, reason);
    options?.onEngine?.('speech-synthesis');
    speakWithBrowserTts(text, 'ko-KR', rate, myId, onStart, onEnd);
  };

  const tryPlayUrl = (url: string) => {
    if (myId !== activePlaybackId) return;
    const audio = new Audio(url);
    audio.playbackRate = rate;
    activeAudioEl = audio;

    let failed = false;
    const handleFail = (reason: string) => {
      if (failed || myId !== activePlaybackId) return;
      failed = true;
      audio.onplaying = null;
      audio.onended = null;
      audio.onerror = null;
      if (activeAudioEl === audio) activeAudioEl = null;
      fallbackToSpeech(reason);
    };

    audio.onplaying = () => {
      if (myId !== activePlaybackId) return;
      lastEngine = 'neural-mp3';
      options?.onEngine?.('neural-mp3');
    };
    audio.onended = () => {
      if (activeAudioEl === audio) activeAudioEl = null;
      if (myId === activePlaybackId) onEnd?.();
    };
    audio.onerror = () => handleFail(`MP3 failed to load/decode (${url})`);

    onStart?.();
    audio.play().catch((err) => {
      if (myId !== activePlaybackId) return;
      // AbortError occurs normally when interrupted by another click — never fall back to TTS!
      if (err?.name === 'AbortError') return;
      handleFail(`playback rejected (${err?.message ?? url})`);
    });
  };

  // Check deterministic bare jamo table first (works instantly, zero wait)
  const immediateUrl = resolveKoreanAudioUrlSync(text, variant);
  if (immediateUrl) {
    tryPlayUrl(immediateUrl);
  } else if (manifestEntries) {
    fallbackToSpeech('no pre-generated MP3 found in manifest');
  } else {
    void loadKoreanAudioManifest().then(() => {
      if (myId !== activePlaybackId) return;
      const resolved = resolveKoreanAudioUrlSync(text, variant);
      if (resolved) {
        tryPlayUrl(resolved);
      } else {
        fallbackToSpeech('no pre-generated MP3 found in manifest');
      }
    });
  }

  return () => {
    if (activePlaybackId === myId) stopAllAudioPlayback();
  };
}

export function speakText(
  text: string,
  lang: string,
  rate = 1.0,
  onStart?: () => void,
  onEnd?: () => void
): () => void {
  if (lang.toLowerCase().startsWith('ko')) {
    return playKoreanAudio(text, { rate, onStart, onEnd });
  }
  const myId = stopAllAudioPlayback();
  speakWithBrowserTts(text, lang, rate, myId, onStart, onEnd);
  return () => {
    if (activePlaybackId === myId) stopAllAudioPlayback();
  };
}

export interface PronunciationResult {
  transcript: string;
  confidence: number;
  passed: boolean;
  simulated: boolean;
}

interface SpeechRecognitionCtor {
  new (): {
    lang: string;
    interimResults: boolean;
    maxAlternatives: number;
    onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string; confidence: number }>> }) => void) | null;
    onerror: ((e: { error: string }) => void) | null;
    onend: (() => void) | null;
    start: () => void;
    stop: () => void;
  };
}

export function startPronunciationCheck(
  expectedText: string,
  lang: string,
  onResult: (result: PronunciationResult) => void,
  onStatusChange?: (listening: boolean) => void
): () => void {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };

  const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;

  if (!Recognition) {
    onStatusChange?.(true);
    const timer = window.setTimeout(() => {
      onStatusChange?.(false);
      onResult({
        transcript: expectedText,
        confidence: 92,
        passed: true,
        simulated: true,
      });
    }, 1400);
    return () => {
      window.clearTimeout(timer);
      onStatusChange?.(false);
    };
  }

  const recognition = new Recognition();
  recognition.lang = lang;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  let settled = false;
  onStatusChange?.(true);

  recognition.onresult = (event) => {
    settled = true;
    onStatusChange?.(false);
    const alt = event.results?.[0]?.[0];
    const transcript = alt?.transcript ?? '';
    const rawConf = alt?.confidence ?? 0.85;
    const check = evaluateTypedAnswer(transcript, expectedText);
    const score = check.isExact
      ? Math.max(88, Math.round(rawConf * 100))
      : check.isCorrect
        ? Math.max(75, Math.round(rawConf * 90))
        : Math.max(35, Math.round(rawConf * 55));

    onResult({
      transcript,
      confidence: Math.min(99, score),
      passed: score >= 70,
      simulated: false,
    });
  };

  recognition.onerror = () => {
    if (!settled) {
      settled = true;
      onStatusChange?.(false);
      onResult({
        transcript: expectedText,
        confidence: 89,
        passed: true,
        simulated: true,
      });
    }
  };

  recognition.onend = () => {
    onStatusChange?.(false);
  };

  try {
    recognition.start();
  } catch {
    onStatusChange?.(false);
    onResult({
      transcript: expectedText,
      confidence: 89,
      passed: true,
      simulated: true,
    });
  }

  return () => {
    try {
      recognition.stop();
    } catch {
      // ignore
    }
    onStatusChange?.(false);
  };
}
