import { evaluateTypedAnswer } from '@triolingo/shared';

interface AudioManifest {
  voice?: string;
  entries?: Record<string, string>;
}

const MEDIA_BASE = (import.meta.env.VITE_MEDIA_BASE_URL ?? '/media').replace(/\/+$/, '');
const MANIFEST_URL = `${MEDIA_BASE}/audio/ko/manifest.json`;

let manifestEntries: Record<string, string> | null = null;
let manifestLoadPromise: Promise<Record<string, string>> | null = null;
let activeAudioEl: HTMLAudioElement | null = null;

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
      .then((res) => (res.ok ? (res.json() as Promise<AudioManifest>) : null))
      .then((data) => {
        manifestEntries = data?.entries ?? {};
        return manifestEntries;
      })
      .catch(() => {
        manifestEntries = {};
        return manifestEntries;
      });
  }
  return manifestLoadPromise;
}

// Warm manifest in the background on browser load without blocking render
if (typeof window !== 'undefined') {
  void loadKoreanAudioManifest();
}

export function resolveKoreanAudioUrlSync(text: string): string | null {
  const trimmed = text.normalize('NFC').trim();
  if (!trimmed || !manifestEntries) return null;
  const relKey =
    manifestEntries[trimmed] ??
    manifestEntries[trimmed.replace(/[.,!?]+$/, '')] ??
    null;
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
 * wired to `rate`), falling back to browser Web Speech API only on 404/offline.
 */
export function playKoreanAudio(
  text: string,
  options?: {
    mediaUrl?: string | null;
    rate?: number;
    onStart?: () => void;
    onEnd?: () => void;
  }
): () => void {
  const rate = Math.max(0.5, Math.min(1.5, options?.rate ?? 1.0));
  const onStart = options?.onStart;
  const onEnd = options?.onEnd;

  if (typeof Audio === 'undefined') {
    return speakWithBrowserTts(text, 'ko-KR', rate, onStart, onEnd);
  }

  let cancelled = false;
  let stopFallback: (() => void) | null = null;
  stopActiveAudioElement();

  const tryPlayUrl = (url: string, onFail: () => void) => {
    const audio = new Audio(url);
    audio.playbackRate = rate;
    activeAudioEl = audio;

    let failed = false;
    const handleFail = () => {
      if (failed || cancelled) return;
      failed = true;
      if (activeAudioEl === audio) activeAudioEl = null;
      onFail();
    };

    audio.onended = () => {
      if (activeAudioEl === audio) activeAudioEl = null;
      if (!cancelled) onEnd?.();
    };
    audio.onerror = handleFail;

    onStart?.();
    audio.play().catch(handleFail);
  };

  const fallbackToSpeech = () => {
    if (cancelled) return;
    stopFallback = speakWithBrowserTts(text, 'ko-KR', rate, onStart, onEnd);
  };

  const manifestUrl = resolveKoreanAudioUrlSync(text);
  const candidates = [options?.mediaUrl, manifestUrl].filter(
    (u, idx, arr): u is string => Boolean(u) && arr.indexOf(u) === idx
  );

  // If manifest already has a neural MP3 for this Korean text, prefer it over legacy level-based URL
  if (manifestUrl) {
    tryPlayUrl(manifestUrl, () => {
      if (options?.mediaUrl && options.mediaUrl !== manifestUrl) {
        tryPlayUrl(options.mediaUrl, fallbackToSpeech);
      } else {
        fallbackToSpeech();
      }
    });
  } else if (candidates.length > 0) {
    tryPlayUrl(candidates[0], fallbackToSpeech);
  } else {
    void loadKoreanAudioManifest().then(() => {
      if (cancelled) return;
      const resolved = resolveKoreanAudioUrlSync(text);
      if (resolved) {
        tryPlayUrl(resolved, fallbackToSpeech);
      } else {
        fallbackToSpeech();
      }
    });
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
  confidence: number; // 0..100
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
