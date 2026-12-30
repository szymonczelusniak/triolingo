import type { ChingoVoicePreset } from '@triolingo/shared';
import { resolveKoreanAudioUrlSync } from './speech';

export const VOICE_PRESETS: Record<
  ChingoVoicePreset,
  { label: string; desc: string; pitch: number; rate: number }
> = {
  warm: {
    label: 'Warm & Natural',
    desc: 'Relaxed 20yo friend tone',
    pitch: 0.96,
    rate: 0.98,
  },
  energetic: {
    label: 'Upbeat & Lively',
    desc: 'Bright café banter pace',
    pitch: 1.03,
    rate: 1.05,
  },
  deep: {
    label: 'Deep & Chill',
    desc: 'Calm, laid-back low timbre',
    pitch: 0.87,
    rate: 0.92,
  },
  tutor: {
    label: 'Clear Tutor',
    desc: 'Crisp, easy-to-follow articulation',
    pitch: 0.98,
    rate: 0.86,
  },
};

const NEURAL_QUALITY_HINTS = [
  'google',
  'natural',
  'neural',
  'online',
  'enhanced',
  'premium',
  'siri',
  'microsoft',
];

const ROBOTIC_BLACKLIST = [
  'albert',
  'bad news',
  'bahh',
  'bells',
  'boing',
  'bubbles',
  'cellos',
  'deranged',
  'eddy',
  'flo',
  'fred',
  'good news',
  'grandma',
  'grandpa',
  'hysterical',
  'jester',
  'junior',
  'organ',
  'ralph',
  'reed',
  'rocko',
  'sandy',
  'shelley',
  'superstar',
  'trinoids',
  'whisper',
  'wobble',
  'zarvox',
  'espeak',
];

const MALE_VOICE_HINTS = [
  'jorge',
  'diego',
  'pablo',
  'juan',
  'carlos',
  'alvaro',
  'enrique',
  'mateo',
  'raul',
  'marek',
  'krzysztof',
  'adam',
  'pawel',
  'piotr',
  'oskar',
  'erik',
  'albin',
  'henrik',
  'johan',
  'filip',
  'daniel',
  'alex',
  'thomas',
  'male',
  'guy',
  'man',
];

export interface RankedVoiceOption {
  voice: SpeechSynthesisVoice;
  name: string;
  lang: string;
  qualityTag: 'Neural / Natural' | 'Standard' | 'Legacy';
  score: number;
}

export function listRankedVoices(lang: string): RankedVoiceOption[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }

  const voices = window.speechSynthesis.getVoices();
  const prefix = lang.slice(0, 2).toLowerCase();

  const ranked = voices
    .filter((v) => v.lang.toLowerCase().startsWith(prefix))
    .map((voice) => {
      const lower = voice.name.toLowerCase();
      let score = 0;

      const isBlacklisted = ROBOTIC_BLACKLIST.some((b) => lower.includes(b));
      const isNeural = NEURAL_QUALITY_HINTS.some((h) => lower.includes(h));
      const isMale = MALE_VOICE_HINTS.some((m) => lower.includes(m));

      if (isBlacklisted) score -= 200;
      if (isNeural) score += 80;
      if (!voice.localService) score += 35; // Cloud / Google / Online neural voices sound way less robotic
      if (isMale) score += 25;
      if (voice.lang.toLowerCase() === lang.toLowerCase()) score += 15;

      const qualityTag: RankedVoiceOption['qualityTag'] = isBlacklisted
        ? 'Legacy'
        : isNeural || !voice.localService
          ? 'Neural / Natural'
          : 'Standard';

      return {
        voice,
        name: voice.name,
        lang: voice.lang,
        qualityTag,
        score,
      };
    })
    .sort((a, b) => b.score - a.score);

  return ranked;
}

export function selectBestVoice(
  lang: string,
  preferredVoiceName?: string
): SpeechSynthesisVoice | undefined {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return undefined;
  }

  const allVoices = window.speechSynthesis.getVoices();
  if (preferredVoiceName && preferredVoiceName !== 'auto') {
    const exact = allVoices.find((v) => v.name === preferredVoiceName);
    if (exact) return exact;
  }

  const ranked = listRankedVoices(lang);
  return ranked[0]?.voice;
}

export function playPhoneRingtone(): () => void {
  if (typeof window === 'undefined') return () => {};
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return () => {};

  let closed = false;
  const ctx = new AudioCtx();
  const gain = ctx.createGain();
  gain.gain.value = 0.04;
  gain.connect(ctx.destination);

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  osc1.frequency.value = 440;
  osc2.frequency.value = 480;
  osc1.connect(gain);
  osc2.connect(gain);
  osc1.start();
  osc2.start();

  const stopTimer = globalThis.setTimeout(() => {
    if (!closed) {
      closed = true;
      try {
        osc1.stop();
        osc2.stop();
        ctx.close();
      } catch {
        // ignore
      }
    }
  }, 650);

  return () => {
    globalThis.clearTimeout(stopTimer);
    if (!closed) {
      closed = true;
      try {
        osc1.stop();
        osc2.stop();
        ctx.close();
      } catch {
        // ignore
      }
    }
  };
}

export function playArcadeSfx(kind: 'hit' | 'miss' | 'freeze' | 'levelup') {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (kind === 'hit') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.11);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.14);
    } else if (kind === 'miss') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.22);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.24);
    } else if (kind === 'freeze') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.3);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.start(now);
      osc.stop(now + 0.32);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(660, now + 0.08);
      osc.frequency.setValueAtTime(880, now + 0.16);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.start(now);
      osc.stop(now + 0.34);
    }

    globalThis.setTimeout(() => ctx.close().catch(() => {}), 450);
  } catch {
    // ignore
  }
}

export interface ChingoSpeakHandle {
  cancel: () => { spokenText: string; wasInterrupted: boolean };
}

export interface ChingoSpeakOptions {
  rate?: number;
  pitch?: number;
  voiceName?: string;
}

export function speakAsChingo(
  text: string,
  lang: string,
  optionsOrRate: number | ChingoSpeakOptions,
  callbacks: {
    onStart?: () => void;
    onProgress?: (charIndex: number) => void;
    onComplete?: () => void;
  }
): ChingoSpeakHandle {
  const opts: ChingoSpeakOptions =
    typeof optionsOrRate === 'number'
      ? { rate: optionsOrRate, pitch: 0.96, voiceName: 'auto' }
      : optionsOrRate;

  const rate = opts.rate ?? 0.98;
  const pitch = opts.pitch ?? 0.96;

  let charIndex = 0;
  let completed = false;
  let cancelled = false;

  // Prefer pre-generated neural Korean MP3 when available (e.g. boss openings / common replies)
  if (lang.toLowerCase().startsWith('ko') && typeof Audio !== 'undefined') {
    const mp3Url = resolveKoreanAudioUrlSync(text);
    if (mp3Url) {
      const audio = new Audio(mp3Url);
      audio.playbackRate = Math.max(0.5, Math.min(1.5, rate));
      audio.onended = () => {
        if (!cancelled && !completed) {
          completed = true;
          callbacks.onComplete?.();
        }
      };
      callbacks.onStart?.();
      audio.play().catch(() => {
        if (!cancelled) {
          console.warn(`[Triolingo Audio] Neural MP3 failed in call-audio for "${text}"; falling back.`);
        }
      });
      return {
        cancel: () => {
          cancelled = true;
          audio.pause();
          return { spokenText: text, wasInterrupted: !completed };
        },
      };
    }
    console.warn(`[Triolingo Audio] Dynamic Korean reply not in MP3 manifest; using browser speechSynthesis.`);
  }

  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    callbacks.onStart?.();
    const timer = globalThis.setTimeout(() => {
      if (!cancelled) {
        completed = true;
        callbacks.onComplete?.();
      }
    }, Math.max(2200, text.length * 58));

    return {
      cancel: () => {
        cancelled = true;
        globalThis.clearTimeout(timer);
        const approxWords = text.split(' ');
        const partial = approxWords
          .slice(0, Math.max(2, Math.floor(approxWords.length * 0.45)))
          .join(' ');
        return {
          spokenText: `${partial}...`,
          wasInterrupted: !completed,
        };
      },
    };
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = rate;
  utterance.pitch = pitch;

  const voice = selectBestVoice(lang, opts.voiceName);
  if (voice) utterance.voice = voice;

  let fallbackTimer: ReturnType<typeof globalThis.setTimeout> | null = null;
  const startedAt = Date.now();

  const finish = () => {
    if (fallbackTimer) globalThis.clearTimeout(fallbackTimer);
    if (!completed && !cancelled) {
      completed = true;
      callbacks.onComplete?.();
    }
  };

  utterance.onstart = () => callbacks.onStart?.();
  utterance.onboundary = (e) => {
    charIndex = e.charIndex ?? charIndex;
    callbacks.onProgress?.(charIndex);
  };
  utterance.onend = () => {
    if (Date.now() - startedAt >= 200) {
      finish();
    }
  };
  utterance.onerror = () => {
    if (Date.now() - startedAt >= 200) {
      finish();
    }
  };

  callbacks.onStart?.();
  window.speechSynthesis.speak(utterance);

  const estimatedMs = Math.max(2600, Math.round((text.length * 65) / rate));
  fallbackTimer = globalThis.setTimeout(finish, estimatedMs);

  return {
    cancel: () => {
      const wasInterrupted = !completed;
      cancelled = true;
      if (fallbackTimer) globalThis.clearTimeout(fallbackTimer);
      window.speechSynthesis.cancel();

      let partial = text;
      if (wasInterrupted) {
        if (charIndex > 4 && charIndex < text.length - 3) {
          partial = `${text.slice(0, charIndex).trim()}...`;
        } else {
          const words = text.split(' ');
          partial =
            words.length > 4
              ? `${words.slice(0, Math.ceil(words.length * 0.5)).join(' ')}...`
              : `${text}...`;
        }
      }
      return { spokenText: partial, wasInterrupted };
    },
  };
}

export interface SpeechCaptureHandle {
  stop: () => void;
  supported: boolean;
}

interface SpeechRecCtor {
  new (): {
    lang: string;
    interimResults: boolean;
    continuous: boolean;
    maxAlternatives: number;
    onresult:
      | ((e: {
          resultIndex: number;
          results: ArrayLike<{
            isFinal: boolean;
            0: { transcript: string };
          }>;
        }) => void)
      | null;
    onerror: ((e: { error: string }) => void) | null;
    onend: (() => void) | null;
    start: () => void;
    stop: () => void;
  };
}

export function startLiveUtteranceCapture(
  lang: string,
  callbacks: {
    onInterim: (text: string) => void;
    onFinal: (text: string) => void;
    onError?: (err: string) => void;
    onEnd?: () => void;
  }
): SpeechCaptureHandle {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecCtor;
    webkitSpeechRecognition?: SpeechRecCtor;
  };
  const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;

  if (!Rec) {
    return {
      stop: () => {},
      supported: false,
    };
  }

  const rec = new Rec();
  rec.lang = lang;
  rec.interimResults = true;
  rec.continuous = false;
  rec.maxAlternatives = 1;

  let finalTranscript = '';
  let stopped = false;

  rec.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const res = event.results[i];
      const text = res[0]?.transcript ?? '';
      if (res.isFinal) {
        finalTranscript += ` ${text}`;
      } else {
        interim += text;
      }
    }
    const combined = `${finalTranscript} ${interim}`.trim();
    if (combined) callbacks.onInterim(combined);
    if (finalTranscript.trim()) {
      const committed = finalTranscript.trim();
      finalTranscript = '';
      stopped = true;
      try {
        rec.stop();
      } catch {
        // ignore
      }
      callbacks.onFinal(committed);
    }
  };

  rec.onerror = (e) => {
    if (!stopped && e.error !== 'aborted' && e.error !== 'no-speech') {
      callbacks.onError?.(e.error);
    }
  };

  rec.onend = () => {
    callbacks.onEnd?.();
  };

  try {
    rec.start();
  } catch {
    return { stop: () => {}, supported: false };
  }

  return {
    supported: true,
    stop: () => {
      stopped = true;
      try {
        rec.stop();
      } catch {
        // ignore
      }
    },
  };
}

export interface MicMonitorHandle {
  stop: () => void;
}

export async function startMicVadMonitor(callbacks: {
  onLevel: (level: number) => void;
  onVoiceActivity: () => void;
  shouldDetectBargeIn: () => boolean;
}): Promise<MicMonitorHandle | null> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices?.getUserMedia
  ) {
    return null;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();
    const source = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);

    const data = new Uint8Array(analyser.fftSize);
    let rafId = 0;
    let consecutiveHotFrames = 0;
    let stopped = false;

    const tick = () => {
      if (stopped) return;
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) {
        const norm = (data[i] - 128) / 128;
        sum += norm * norm;
      }
      const rms = Math.sqrt(sum / data.length);
      const level = Math.min(1, rms * 4.5);
      callbacks.onLevel(level);

      if (callbacks.shouldDetectBargeIn()) {
        if (rms > 0.085) {
          consecutiveHotFrames += 1;
          if (consecutiveHotFrames >= 8) {
            consecutiveHotFrames = 0;
            callbacks.onVoiceActivity();
          }
        } else {
          consecutiveHotFrames = Math.max(0, consecutiveHotFrames - 1);
        }
      } else {
        consecutiveHotFrames = 0;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return {
      stop: () => {
        stopped = true;
        window.cancelAnimationFrame(rafId);
        stream.getTracks().forEach((t) => t.stop());
        ctx.close().catch(() => {});
      },
    };
  } catch {
    return null;
  }
}
