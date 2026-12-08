import React, { useEffect, useRef, useState } from 'react';
import { Volume2, Gauge } from 'lucide-react';
import { motion } from 'framer-motion';
import { speakText } from '../lib/speech';

interface AudioWaveformProps {
  text: string;
  lang: string;
  compact?: boolean;
  showSpeedToggle?: boolean;
  label?: string;
}

export const AudioWaveform: React.FC<AudioWaveformProps> = ({
  text,
  lang,
  compact = false,
  showSpeedToggle = true,
  label,
}) => {
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState<1.0 | 0.75>(1.0);
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      stopRef.current?.();
    };
  }, []);

  const handlePlay = (overrideRate?: 1.0 | 0.75) => {
    stopRef.current?.();
    const activeRate = overrideRate ?? rate;
    stopRef.current = speakText(
      text,
      lang,
      activeRate,
      () => setPlaying(true),
      () => setPlaying(false)
    );
  };

  const bars = [0.45, 0.85, 0.6, 1.0, 0.7, 0.9, 0.5];

  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => handlePlay()}
        className={`inline-flex items-center gap-2.5 rounded-xl font-medium transition cursor-pointer ${
          compact
            ? 'px-3 py-1.5 text-xs bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/60'
            : 'px-4 py-2.5 text-sm bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm'
        }`}
        aria-label={`Play audio: ${text}`}
      >
        <Volume2 className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
        {label && <span>{label}</span>}

        {/* Audio Waveform Visualizer */}
        <span className="inline-flex items-center gap-[3px] h-4" aria-hidden="true">
          {bars.map((heightFactor, idx) => (
            <motion.span
              key={idx}
              className={`w-[3px] rounded-full ${
                compact ? 'bg-indigo-600 dark:bg-indigo-300' : 'bg-white'
              }`}
              animate={
                playing
                  ? {
                      height: [
                        `${Math.round(heightFactor * 6)}px`,
                        `${Math.round(heightFactor * 16)}px`,
                        `${Math.round(heightFactor * 8)}px`,
                      ],
                    }
                  : { height: `${Math.round(heightFactor * 10)}px` }
              }
              transition={
                playing
                  ? {
                      repeat: Infinity,
                      duration: 0.55,
                      delay: idx * 0.06,
                      ease: 'easeInOut',
                    }
                  : { duration: 0.2 }
              }
            />
          ))}
        </span>
      </button>

      {showSpeedToggle && (
        <button
          type="button"
          onClick={() => {
            const next = rate === 1.0 ? 0.75 : 1.0;
            setRate(next);
            if (playing) handlePlay(next);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-400 transition cursor-pointer"
          title="Toggle playback speed (1.0x / 0.75x)"
        >
          <Gauge className="w-3.5 h-3.5 text-indigo-500" />
          <span className="font-phonetic">{rate === 1.0 ? '1.0x' : '0.75x'}</span>
        </button>
      )}
    </div>
  );
};
