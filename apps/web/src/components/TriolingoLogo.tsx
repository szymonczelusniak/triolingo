import React from 'react';

interface TriolingoLogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}

export const TriolingoLogo: React.FC<TriolingoLogoProps> = ({
  size = 32,
  showWordmark = true,
  className = '',
}) => {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1"
          y="1"
          width="34"
          height="34"
          rx="7"
          fill="var(--accent-indigo-fill)"
        />
        <rect x="8" y="9" width="20" height="4" rx="1" fill="#F7F6F2" />
        <rect x="16" y="13" width="4" height="14" rx="1" fill="#F7F6F2" />
        <rect x="8" y="21" width="5" height="6" rx="1" fill="#E05A47" />
        <rect x="23" y="21" width="5" height="6" rx="1" fill="#1F8A70" />
      </svg>

      {showWordmark && (
        <div className="flex flex-col leading-none">
          <span className="font-display text-lg font-bold tracking-tight text-[var(--text-primary)]">
            Triolingo
          </span>
          <span className="font-hangul text-[11px] font-medium text-[var(--text-secondary)]">
            한국어 에디션
          </span>
        </div>
      )}
    </div>
  );
};
