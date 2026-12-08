import React from 'react';

interface TriolingoLogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}

export const TriolingoLogo: React.FC<TriolingoLogoProps> = ({
  size = 36,
  showWordmark = true,
  className = '',
}) => {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-sm"
      >
        <defs>
          <linearGradient id="logo-indigo" x1="8" y1="8" x2="44" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6366F1" />
            <stop offset="100%" stopColor="#3B4CCA" />
          </linearGradient>
          <linearGradient id="logo-coral" x1="26" y1="12" x2="54" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FF6B4A" />
            <stop offset="100%" stopColor="#F59E0B" />
          </linearGradient>
          <linearGradient id="logo-emerald" x1="22" y1="26" x2="42" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
        </defs>
        {/* Left Indigo Speech Bubble */}
        <path
          d="M10 16C10 11.5817 13.5817 8 18 8H38C42.4183 8 46 11.5817 46 16V24C46 28.4183 42.4183 32 38 32H21L12 39V30.5C10.75 29 10 26.8 10 24V16Z"
          fill="url(#logo-indigo)"
        />
        {/* Right Coral Speech Bubble */}
        <path
          d="M25 18C25 13.5817 28.5817 10 33 10H49C53.4183 10 57 13.5817 57 18V26C57 30.4183 53.4183 34 49 34H47L53 41L42.5 34H33C28.5817 34 25 30.4183 25 26V18Z"
          fill="url(#logo-coral)"
          fillOpacity="0.92"
        />
        {/* Central Emerald Pillar forming the stylized 'T' */}
        <rect
          x="24"
          y="25"
          width="16"
          height="30"
          rx="8"
          fill="url(#logo-emerald)"
          fillOpacity="0.95"
        />
        <circle cx="32" cy="40" r="3.2" fill="#FFFFFF" />
      </svg>

      {showWordmark && (
        <div className="flex flex-col leading-none">
          <span className="font-display text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Trio<span className="text-indigo-600 dark:text-indigo-400">lingo</span>
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
            CEFR • SRS • Speech
          </span>
        </div>
      )}
    </div>
  );
};
