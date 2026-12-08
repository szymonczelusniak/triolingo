import React, { useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sparkles, BookOpen } from 'lucide-react';
import {
  findLexiconSegments,
  type GrammarNoteDTO,
  type VocabularyItemDTO,
} from '@triolingo/shared';

interface LexiconAnnotatedTextProps {
  text: string;
  vocabulary: VocabularyItemDTO[];
  grammarNotes?: GrammarNoteDTO[];
  className?: string;
}

interface HoveredWordState {
  vocab: VocabularyItemDTO;
  grammarTip?: string;
  left: number;
  top: number;
  placeBelow: boolean;
}

/**
 * Renders text with inline decorations:
 * - `unseen` (first-time): sparkle gold/violet decoration + rich hover card (meaning + info)
 * - `learning` (seen before, still learning): subtle sky-dotted decoration only
 * - `known`: plain text
 */
export const LexiconAnnotatedText: React.FC<LexiconAnnotatedTextProps> = ({
  text,
  vocabulary,
  grammarNotes = [],
  className,
}) => {
  const segments = useMemo(
    () => findLexiconSegments(text, vocabulary),
    [text, vocabulary]
  );
  const [hovered, setHovered] = useState<HoveredWordState | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  const openHoverCard = (el: HTMLElement, vocab: VocabularyItemDTO) => {
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    const rect = el.getBoundingClientRect();
    const cardWidth = 288;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const centeredLeft = rect.left + rect.width / 2 - cardWidth / 2;
    const clampedLeft = Math.max(12, Math.min(vw - cardWidth - 12, centeredLeft));
    const placeBelow = rect.top < 200;
    const top = placeBelow ? rect.bottom + 8 : rect.top - 8;

    const termLower = vocab.term.toLowerCase();
    const matchedNote = grammarNotes.find(
      (n) =>
        n.explanation.toLowerCase().includes(termLower) ||
        n.examples.some((ex) => ex.target.toLowerCase().includes(termLower))
    );

    setHovered({
      vocab,
      grammarTip: matchedNote?.summary,
      left: clampedLeft,
      top,
      placeBelow,
    });
  };

  const closeHoverCard = () => {
    hideTimerRef.current = window.setTimeout(() => {
      setHovered(null);
    }, 60);
  };

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (!seg.vocab) {
          return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
        }

        const status = seg.vocab.knownStatus ?? 'unseen';

        if (status === 'unseen') {
          const vocab = seg.vocab;
          return (
            <span
              key={`${vocab.id}-${idx}`}
              tabIndex={0}
              onMouseEnter={(e) => openHoverCard(e.currentTarget, vocab)}
              onMouseLeave={closeHoverCard}
              onFocus={(e) => openHoverCard(e.currentTarget, vocab)}
              onBlur={closeHoverCard}
              className="inline-flex items-baseline gap-0.5 px-1 py-0.5 mx-0.5 rounded-md bg-gradient-to-r from-amber-100 via-yellow-100 to-violet-100 dark:from-amber-900/55 dark:via-amber-800/45 dark:to-violet-900/55 border-b-2 border-amber-500 dark:border-amber-400 text-amber-950 dark:text-amber-100 font-bold shadow-[0_0_10px_rgba(245,158,11,0.2)] cursor-help transition hover:brightness-105 focus:outline-none focus:ring-2 focus:ring-amber-400"
              data-lexicon-status="unseen"
              aria-label={`${seg.text} — first time seen (${vocab.translation})`}
            >
              <Sparkles className="w-3 h-3 text-amber-600 dark:text-amber-300 shrink-0 self-center" />
              <span>{seg.text}</span>
            </span>
          );
        }

        if (status === 'learning') {
          return (
            <span
              key={`${seg.vocab.id}-${idx}`}
              title={`Still learning • ${seg.vocab.term}`}
              data-lexicon-status="learning"
              className="px-0.5 rounded border-b-2 border-dotted border-sky-500 dark:border-sky-400 bg-sky-50/80 dark:bg-sky-950/35 text-sky-900 dark:text-sky-100 font-semibold"
            >
              {seg.text}
            </span>
          );
        }

        return <React.Fragment key={`${seg.vocab.id}-${idx}`}>{seg.text}</React.Fragment>;
      })}

      {hovered &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="tooltip"
            style={{
              position: 'fixed',
              left: hovered.left,
              top: hovered.top,
              transform: hovered.placeBelow ? 'none' : 'translateY(-100%)',
              width: 288,
            }}
            className="pointer-events-none z-[90] rounded-2xl p-3.5 bg-white dark:bg-slate-900 border-2 border-amber-400/85 dark:border-amber-500/75 shadow-2xl space-y-2 text-left"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300">
                <Sparkles className="w-3 h-3" />
                First Time Seen
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {hovered.vocab.partOfSpeech}
              </span>
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-display font-extrabold text-sm text-slate-900 dark:text-white">
                  {hovered.vocab.term}
                </span>
                <span className="font-phonetic text-[11px] text-indigo-600 dark:text-indigo-400">
                  {hovered.vocab.phonetic}
                </span>
              </div>
              <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
                Meaning: {hovered.vocab.translation}
              </p>
            </div>

            <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
              <p className="italic">
                “{hovered.vocab.exampleSentence}”
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                {hovered.vocab.exampleTranslation}
              </p>
              {hovered.grammarTip && (
                <p className="flex items-start gap-1 text-indigo-700 dark:text-indigo-300 font-medium pt-0.5">
                  <BookOpen className="w-3 h-3 shrink-0 mt-0.5" />
                  <span>{hovered.grammarTip}</span>
                </p>
              )}
            </div>
          </div>,
          document.body
        )}
    </span>
  );
};
