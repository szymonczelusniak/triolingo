import { evaluateTypedAnswer } from '@triolingo/shared';

export function speakText(
  text: string,
  lang: string,
  rate = 1.0,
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
 * Attempts to play a pre-generated/R2 audio URL first; falls back automatically
 * to browser Web Speech API (`ko-KR`) when unavailable or blocked.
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
  const rate = options?.rate ?? 1.0;
  const onStart = options?.onStart;
  const onEnd = options?.onEnd;

  if (!options?.mediaUrl || typeof Audio === 'undefined') {
    return speakText(text, 'ko-KR', rate, onStart, onEnd);
  }

  let cancelled = false;
  let stopFallback: (() => void) | null = null;
  const audio = new Audio(options.mediaUrl);
  audio.playbackRate = Math.max(0.5, Math.min(1.5, rate));

  const fallback = () => {
    if (cancelled) return;
    stopFallback = speakText(text, 'ko-KR', rate, onStart, onEnd);
  };

  audio.onended = () => {
    if (!cancelled) onEnd?.();
  };
  audio.onerror = fallback;

  onStart?.();
  audio.play().catch(fallback);

  return () => {
    cancelled = true;
    audio.pause();
    stopFallback?.();
  };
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
    // Graceful simulated pronunciation studio for browsers without SpeechRecognition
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
      // Graceful fallback if mic permission is unavailable in sandbox/local demo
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
