import React, { useState } from 'react';
import { Sparkles, X, BookOpen } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import type { GrammarNoteDTO } from '@triolingo/shared';

interface GrammarPopoverProps {
  note: GrammarNoteDTO;
  label?: string;
}

export const GrammarPopover: React.FC<GrammarPopoverProps> = ({
  note,
  label = 'Why? Grammar Tip',
}) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70 dark:hover:bg-amber-900/60 transition cursor-pointer"
      >
        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
        <span>{label}</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="mt-2 p-4 rounded-2xl bg-white dark:bg-slate-800 border border-amber-200 dark:border-amber-700/60 shadow-xl text-left max-w-md z-30"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300">
                  <BookOpen className="w-4 h-4" />
                </span>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    CEFR {note.cefrLevel} Grammar Insight
                  </span>
                  <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                    {note.title}
                  </h4>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Close grammar tip"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="mt-2.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/40 px-2.5 py-1.5 rounded-lg">
              {note.summary}
            </p>

            <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {note.explanation}
            </p>

            {note.examples.length > 0 && (
              <div className="mt-3 space-y-2 border-t border-slate-100 dark:border-slate-700 pt-2.5">
                {note.examples.map((ex, i) => (
                  <div
                    key={i}
                    className="text-xs rounded-lg bg-slate-50 dark:bg-slate-900/60 px-3 py-2"
                  >
                    <p className="font-medium text-slate-900 dark:text-white">
                      {ex.highlight
                        ? ex.target.split(ex.highlight).map((part, idx, arr) => (
                            <React.Fragment key={idx}>
                              {part}
                              {idx < arr.length - 1 && (
                                <mark className="px-1 py-0.5 rounded bg-amber-200/80 dark:bg-amber-700/70 text-slate-900 dark:text-white font-semibold">
                                  {ex.highlight}
                                </mark>
                              )}
                            </React.Fragment>
                          ))
                        : ex.target}
                    </p>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5">{ex.translation}</p>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
