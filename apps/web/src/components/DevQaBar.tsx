import React from 'react';
import { CheckCircle2, FlaskConical, FastForward, XCircle } from 'lucide-react';

interface DevQaBarProps {
  visible: boolean;
  onAutoCorrect?: () => void;
  onAutoIncorrect?: () => void;
  onSkipPass?: () => void;
  onSkipFail?: () => void;
  correctLabel?: string;
  incorrectLabel?: string;
  skipPassLabel?: string;
  skipFailLabel?: string;
}

export const DevQaBar: React.FC<DevQaBarProps> = ({
  visible,
  onAutoCorrect,
  onAutoIncorrect,
  onSkipPass,
  onSkipFail,
  correctLabel = 'Auto-Test Correct',
  incorrectLabel = 'Auto-Test Incorrect',
  skipPassLabel = 'Skip & Pass (100%)',
  skipFailLabel = 'Skip & Fail (20%)',
}) => {
  if (!visible) return null;

  return (
    <div className="mt-6 p-3.5 rounded-2xl border-2 border-dashed border-indigo-400/70 bg-indigo-50/70 dark:bg-indigo-950/40 flex flex-wrap items-center justify-between gap-3">
      <div className="inline-flex items-center gap-2 text-xs font-bold text-indigo-800 dark:text-indigo-200">
        <FlaskConical className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
        <span>Dev QA Quick-Test Controls</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {onAutoCorrect && (
          <button
            type="button"
            onClick={onAutoCorrect}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{correctLabel}</span>
          </button>
        )}

        {onAutoIncorrect && (
          <button
            type="button"
            onClick={onAutoIncorrect}
            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <XCircle className="w-3.5 h-3.5" />
            <span>{incorrectLabel}</span>
          </button>
        )}

        {onSkipPass && (
          <button
            type="button"
            onClick={onSkipPass}
            className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>{skipPassLabel}</span>
          </button>
        )}

        {onSkipFail && (
          <button
            type="button"
            onClick={onSkipFail}
            className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <XCircle className="w-3.5 h-3.5" />
            <span>{skipFailLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
};
