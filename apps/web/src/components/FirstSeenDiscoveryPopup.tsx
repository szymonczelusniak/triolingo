import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles, Volume2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { VocabularyItemDTO } from '@triolingo/shared';
import { AudioWaveform } from './AudioWaveform';

interface FirstSeenDiscoveryPopupProps {
  items: VocabularyItemDTO[];
  speechLocale: string;
  onReplaySfx: () => void;
  onDismiss: () => void;
}

/**
 * Custom discovery toast popup displayed whenever first-time (`unseen`) words or
 * sentences appear on screen, accompanied by a celebratory Web Audio chime.
 */
export const FirstSeenDiscoveryPopup: React.FC<FirstSeenDiscoveryPopupProps> = ({
  items,
  speechLocale,
  onReplaySfx,
  onDismiss,
}) => {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    setIdx(0);
  }, [items]);

  if (items.length === 0) return null;
  const active = items[Math.min(idx, items.length - 1)];

  return (
    <AnimatePresence>
      <motion.div
        key={items.map((i) => i.id).join(',')}
        initial={{ opacity: 0, y: 24, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 280, damping: 22 }}
        className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 w-[min(92vw,380px)] rounded-3xl bg-white dark:bg-slate-900 border-2 border-amber-400/90 dark:border-amber-500/80 shadow-2xl overflow-hidden"
        role="status"
        aria-live="polite"
      >
        {/* Shimmering Discovery Header */}
        <div className="px-4 py-2.5 bg-gradient-to-r from-amber-500 via-[#FF6B4A] to-indigo-600 text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>
              First Time Seen! {items.length > 1 ? `(${idx + 1}/${items.length})` : ''}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onReplaySfx}
              title="Replay discovery chime"
              className="p-1 rounded-lg hover:bg-white/20 transition cursor-pointer"
              aria-label="Replay discovery sound effect"
            >
              <Volume2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onDismiss}
              title="Dismiss popup"
              className="p-1 rounded-lg hover:bg-white/20 transition cursor-pointer"
              aria-label="Dismiss first-time discovery popup"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Discovery Body */}
        <div className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                  {active.term}
                </h4>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300">
                  {active.partOfSpeech}
                </span>
              </div>
              <p className="font-phonetic text-xs text-indigo-600 dark:text-indigo-400">
                {active.phonetic}
              </p>
            </div>
            <AudioWaveform
              text={active.term}
              lang={speechLocale}
              compact
              showSpeedToggle={false}
            />
          </div>

          <div className="p-2.5 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              Meaning
            </p>
            <p className="font-display font-bold text-sm text-emerald-950 dark:text-emerald-100">
              {active.translation}
            </p>
          </div>

          <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 space-y-1 text-xs">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              First-Time Context Sentence
            </p>
            <p className="font-semibold text-slate-900 dark:text-white">
              “{active.exampleSentence}”
            </p>
            <p className="text-slate-600 dark:text-slate-300">
              {active.exampleTranslation}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            {items.length > 1 ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIdx((p) => (p - 1 + items.length) % items.length)}
                  className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="Previous new word"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIdx((p) => (p + 1) % items.length)}
                  className="p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  aria-label="Next new word"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <span className="text-[11px] text-slate-400">
                Hover highlighted words anytime!
              </span>
            )}

            <button
              type="button"
              onClick={onDismiss}
              className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
            >
              Got it! ✨
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
