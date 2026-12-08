import React from 'react';
import { motion } from 'framer-motion';
import type { ChingoConfigDTO } from '@triolingo/shared';

export type CallPhase =
  | 'idle'
  | 'ringing'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'ended';

interface ChingoAvatarProps {
  phase: CallPhase;
  micLevel?: number;
  config?: Partial<ChingoConfigDTO>;
}

export const ChingoAvatar: React.FC<ChingoAvatarProps> = ({
  phase,
  micLevel = 0,
  config,
}) => {
  const hoodieColor = config?.hoodieColor ?? '#FF6B4A';
  const headphonesColor = config?.headphonesColor ?? '#10B981';
  const hairColor = config?.hairColor ?? '#1E1B4B';
  const skinColor = config?.skinColor ?? '#F6D0B1';

  const isSpeaking = phase === 'speaking';
  const isListening = phase === 'listening';
  const isRinging = phase === 'ringing';

  const ringScale = isSpeaking
    ? [1, 1.18, 1.05, 1.22, 1]
    : isListening
      ? 1 + Math.min(0.22, micLevel * 0.25)
      : isRinging
        ? [1, 1.14, 1]
        : 1;

  const ringColor = isSpeaking
    ? 'border-[#FF6B4A]/60 bg-[#FF6B4A]/10'
    : isListening
      ? 'border-emerald-500/60 bg-emerald-500/10'
      : isRinging
        ? 'border-indigo-500/60 bg-indigo-500/10'
        : 'border-slate-300/60 dark:border-slate-700/60 bg-transparent';

  return (
    <div className="relative w-32 h-32 flex items-center justify-center shrink-0">
      <motion.div
        className={`absolute inset-0 rounded-full border-4 ${ringColor}`}
        animate={{ scale: ringScale }}
        transition={
          isSpeaking
            ? { repeat: Infinity, duration: 0.9, ease: 'easeInOut' }
            : isRinging
              ? { repeat: Infinity, duration: 1.1, ease: 'easeInOut' }
              : { duration: 0.12 }
        }
      />

      {/* Customizable SVG Portrait of Chingo */}
      <svg
        viewBox="0 0 120 120"
        className="w-24 h-24 rounded-full shadow-lg relative z-10"
        aria-label={`${config?.nickname ?? 'Chingo'} avatar`}
      >
        <defs>
          <linearGradient id="chingo-bg" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4F46E5" />
            <stop offset="100%" stopColor="#1E293B" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r="60" fill="url(#chingo-bg)" />

        {/* Hoodie / Shoulders */}
        <path
          d="M24 114C28 92 42 84 60 84C78 84 92 92 96 114H24Z"
          fill={hoodieColor}
        />
        <path
          d="M52 84H68V96C68 100 64 103 60 103C56 103 52 100 52 96V84Z"
          fill={skinColor}
        />

        {/* Headphones Band */}
        <path
          d="M27 58C27 36 41 22 60 22C79 22 93 36 93 58"
          stroke="#0F172A"
          strokeWidth="6"
          strokeLinecap="round"
          fill="none"
        />

        {/* Face */}
        <circle cx="60" cy="56" r="24" fill={skinColor} />

        {/* Short Styled Hair */}
        <path
          d="M35 50C36 33 48 25 62 25C76 25 85 34 85 48C81 40 72 37 60 38C48 39 40 43 35 50Z"
          fill={hairColor}
        />

        {/* Eyes & Eyebrows */}
        <circle cx="51" cy="54" r="2.6" fill="#0F172A" />
        <circle cx="69" cy="54" r="2.6" fill="#0F172A" />
        <path d="M46 48C49 46.5 53 46.5 55 48" stroke={hairColor} strokeWidth="2" strokeLinecap="round" />
        <path d="M65 48C67 46.5 71 46.5 74 48" stroke={hairColor} strokeWidth="2" strokeLinecap="round" />

        {/* Mouth animates when speaking */}
        {isSpeaking ? (
          <ellipse cx="60" cy="67" rx="5.5" ry="4" fill="#7C2D12" />
        ) : (
          <path
            d="M52 66C55 70 65 70 68 66"
            stroke="#7C2D12"
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
          />
        )}

        {/* Headphone Cups */}
        <rect x="24" y="48" width="11" height="20" rx="5" fill={headphonesColor} />
        <rect x="85" y="48" width="11" height="20" rx="5" fill={headphonesColor} />
      </svg>
    </div>
  );
};
