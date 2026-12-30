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

let manifestEntries: Record<string, string> | null = null;
let carrierEntries: Record<string, string> | null = null;
let manifestLoadPromise: Promise<Record<string, string>> | null = null;
let activeAudioEl: HTMLAudioElement | null = null;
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
    manifestLoadPromise = fetch(MANIFEST_URL)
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
  if (!trimmed || !manifestEntries) return null;
  if (variant === 'syllable' && carrierEntries?.[trimmed]) {
    return buildMediaUrl(carrierEntries[trimmed]);
  }
  const stripped = trimmed.replace(/[.,!?]+$/, '');
  const relKey = manifestEntries[trimmed] ?? manifestEntries[stripped] ?? null;
  return relKey ? buildMediaUrl(relKey) : null;
}

function stopActiveAudioElement() {
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.src = '';
    } catch {
      // ignore teardown errors
    }
    activeAudioEl = null;
  }
}

function speakWithBrowserTts(
  text: string,
  lang: string,
  rate: number,
  onStart?: () => void,
  onEnd?: () => void
): () => void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onStart?.();
    const timer = globalThis.setTimeout(() => onEnd?.(), 900);
    return () => globalThis.clearTimeout(timer);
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
    if (!finished) {
      finished = true;
      onEnd?.();
    }
  };

  utterance.onstart = () => onStart?.();
  utterance.onend = finish;
  utterance.onerror = finish;

  onStart?.();
  window.speechSynthesis.speak(utterance);

  const fallbackMs = Math.max(1100, (text.length * 80) / safeRate);
  const timer = window.setTimeout(finish, fallbackMs);

  return () => {
    window.clearTimeout(timer);
    window.speechSynthesis.cancel();
    finish();
  };
}

/**
 * Plays pre-generated neural Korean MP3 via HTMLAudioElement (`playbackRate`
 * wired directly to `rate`). Emits a clear console warning & fallback event if
 * it ever has to drop down to browser `speechSynthesis`.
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

  if (typeof Audio === 'undefined') {
    notifyFallback(text, 'HTMLAudioElement unavailable');
    options?.onEngine?.('speech-synthesis');
    return speakWithBrowserTts(text, 'ko-KR', rate, onStart, onEnd);
  }

  let cancelled = false;
  let stopFallback: (() => void) | null = null;
  stopActiveAudioElement();

  const tryPlayUrl = (url: string, onFail: (reason: string) => void) => {
    const audio = new Audio(url);
    audio.playbackRate = rate;
    activeAudioEl = audio;

    let failed = false;
    const handleFail = (reason: string) => {
      if (failed || cancelled) return;
      failed = true;
      if (activeAudioEl === audio) activeAudioEl = null;
      onFail(reason);
    };

    audio.onplaying = () => {
      lastEngine = 'neural-mp3';
      options?.onEngine?.('neural-mp3');
    };
    audio.onended = () => {
      if (activeAudioEl === audio) activeAudioEl = null;
      if (!cancelled) onEnd?.();
    };
    audio.onerror = () => handleFail(`MP3 failed to load/decode (${url})`);

    onStart?.();
    audio.play().catch((err) => handleFail(`playback rejected (${err?.message ?? url})`));
  };

  const fallbackToSpeech = (reason: string) => {
    if (cancelled) return;
    notifyFallback(text, reason);
    options?.onEngine?.('speech-synthesis');
    stopFallback = speakWithBrowserTts(text, 'ko-KR', rate, onStart, onEnd);
  };

  const attemptWithManifest = () => {
    if (cancelled) return;
    const manifestUrl = resolveKoreanAudioUrlSync(text, variant);
    if (manifestUrl) {
      tryPlayUrl(manifestUrl, (reason) => fallbackToSpeech(reason));
    } else {
      fallbackToSpeech('no pre-generated MP3 found in manifest');
    }
  };

  if (manifestEntries) {
    attemptWithManifest();
  } else {
    void loadKoreanAudioManifest().then(attemptWithManifest);
  }

  return () => {
    cancelled = true;
    stopActiveAudioElement();
    stopFallback?.();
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
  return speakWithBrowserTts(text, lang, rate, onStart, onEnd);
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
