import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Award, Sparkles, X } from 'lucide-react';
import type { AccountLevelDTO } from '@triolingo/shared';

interface LevelUpModalProps {
  levelInfo: AccountLevelDTO | null;
  previousLevel: number | null;
  onClose: () => void;
}

export const LevelUpModal: React.FC<LevelUpModalProps> = ({
  levelInfo,
  previousLevel,
  onClose,
}) => {
  return (
    <AnimatePresence>
      {levelInfo && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
        >
          <motion.div
            initial={{ scale: 0.72, y: 30, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.85, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 20 }}
            className="relative w-full max-w-md rounded-3xl p-8 bg-white dark:bg-slate-900 border-2 border-amber-400/70 shadow-2xl text-center space-y-5 overflow-hidden"
          >
            <button
              type="button"
              onClick={onClose}
              className="absolute top-4 right-4 p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              aria-label="Close level up notification"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Animated burst particles */}
            <div className="relative mx-auto w-24 h-24 flex items-center justify-center">
              <motion.div
                initial={{ scale: 0.5, rotate: -20 }}
                animate={{ scale: [0.8, 1.25, 1], rotate: [0, 180, 360] }}
                transition={{ duration: 1.1, ease: 'easeOut' }}
                className="absolute inset-0 rounded-full bg-gradient-to-tr from-amber-400/30 via-[#FF6B4A]/30 to-indigo-500/30 blur-md"
              />
              <motion.div
                initial={{ scale: 0.6, rotate: -12 }}
                animate={{ scale: [0.6, 1.15, 1], rotate: 0 }}
                transition={{ type: 'spring', stiffness: 280, damping: 14 }}
                className="relative w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-400 via-[#FF6B4A] to-indigo-600 text-white flex items-center justify-center shadow-xl"
              >
                <Award className="w-10 h-10" />
              </motion.div>
            </div>

            <div className="space-y-1.5">
              <motion.span
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 text-xs font-extrabold uppercase tracking-wider"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Level Up!
              </motion.span>

              <h2 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">
                {previousLevel ? `Lv.${previousLevel} → ` : ''}Lv.{levelInfo.level}
              </h2>
              <p className="font-display text-lg font-bold text-indigo-600 dark:text-indigo-400">
                {levelInfo.title}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                You reached {levelInfo.totalXp} lifetime XP! (Informational milestone — all courses remain open.)
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full tactile-btn py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-display font-bold text-sm cursor-pointer"
            >
              Keep Going!
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
