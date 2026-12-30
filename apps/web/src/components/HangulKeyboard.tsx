import React, { useState } from 'react';
import { CornerDownLeft, Delete, Space } from 'lucide-react';
import {
  DUBEOLSIK_ROWS,
  appendDubeolsikJamo,
  backspaceDubeolsik,
} from '../lib/hangul-keyboard';

interface HangulKeyboardProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit?: () => void;
  disabled?: boolean;
  showLatinHints?: boolean;
  className?: string;
}

export const HangulKeyboard: React.FC<HangulKeyboardProps> = ({
  value,
  onChange,
  onSubmit,
  disabled = false,
  showLatinHints = true,
  className = '',
}) => {
  const [shifted, setShifted] = useState(false);

  const handleJamo = (jamo: string) => {
    if (disabled) return;
    onChange(appendDubeolsikJamo(value, jamo));
    if (shifted) setShifted(false);
  };

  const handleBackspace = () => {
    if (disabled) return;
    onChange(backspaceDubeolsik(value));
  };

  const handleSpace = () => {
    if (disabled) return;
    onChange(`${value} `);
  };

  return (
    <div
      className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5 sm:p-3 space-y-1.5 select-none ${className}`}
      role="group"
      aria-label="2-Set Dubeolsik Hangul virtual keyboard"
    >
      <div className="flex items-center justify-between px-1 pb-1 text-xs text-[var(--text-secondary)]">
        <span className="font-hangul font-medium">두벌식 2-Set Keyboard</span>
        <span className="font-mono-num text-[11px]">
          {shifted ? 'Shift active (쌍자음 / 이중모음)' : 'Tap keys to compose Hangul'}
        </span>
      </div>

      {DUBEOLSIK_ROWS.map((row, rowIdx) => (
        <div
          key={rowIdx}
          className="flex items-center justify-center gap-1 sm:gap-1.5"
        >
          {rowIdx === 2 && (
            <button
              type="button"
              onClick={() => setShifted((prev) => !prev)}
              disabled={disabled}
              aria-pressed={shifted}
              aria-label="Toggle Shift for double consonants and vowels"
              className={`min-h-[44px] px-2.5 sm:px-3.5 rounded-lg border text-xs font-medium transition ${
                shifted
                  ? 'bg-[var(--accent-indigo)] border-[var(--accent-indigo)] text-white dark:text-[#121211]'
                  : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
              }`}
            >
              Shift
            </button>
          )}

          {row.map((key) => {
            const glyph = shifted && key.shiftJamo ? key.shiftJamo : key.jamo;
            return (
              <button
                key={key.latin}
                type="button"
                disabled={disabled}
                onClick={() => handleJamo(glyph)}
                aria-label={`Insert Hangul ${glyph}`}
                className="relative flex-1 min-w-[28px] max-w-[52px] min-h-[44px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-indigo)] active:bg-[var(--accent-indigo-soft)] text-[var(--text-primary)] flex flex-col items-center justify-center transition disabled:opacity-50"
              >
                <span className="font-hangul text-base font-semibold leading-none">
                  {glyph}
                </span>
                {showLatinHints && (
                  <span className="font-mono-num text-[10px] text-[var(--text-secondary)] leading-none mt-1">
                    {key.latin}
                  </span>
                )}
              </button>
            );
          })}

          {rowIdx === 2 && (
            <button
              type="button"
              onClick={handleBackspace}
              disabled={disabled || !value}
              aria-label="Backspace one Jamo"
              className="min-h-[44px] px-2.5 sm:px-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-coral)] text-[var(--text-primary)] inline-flex items-center justify-center transition disabled:opacity-45"
            >
              <Delete className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      ))}

      <div className="flex items-center justify-center gap-1.5 pt-0.5">
        <button
          type="button"
          onClick={handleSpace}
          disabled={disabled}
          aria-label="Insert space"
          className="flex-1 max-w-[260px] min-h-[44px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--text-secondary)] inline-flex items-center justify-center gap-1.5 transition disabled:opacity-50"
        >
          <Space className="w-4 h-4" aria-hidden="true" />
          <span>Space</span>
        </button>

        {onSubmit && (
          <button
            type="button"
            onClick={onSubmit}
            disabled={disabled || !value.trim()}
            aria-label="Submit Hangul input"
            className="min-h-[44px] px-4 rounded-lg bg-[var(--accent-indigo)] text-white dark:text-[#121211] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition disabled:opacity-45"
          >
            <CornerDownLeft className="w-4 h-4" aria-hidden="true" />
            <span>Send</span>
          </button>
        )}
      </div>
    </div>
  );
};
