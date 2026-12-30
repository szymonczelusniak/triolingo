import React, { useEffect, useRef, useState } from 'react';
import { Bookmark, BookmarkCheck, X } from 'lucide-react';
import { api } from '../lib/api';

interface BookmarkPinButtonProps {
  itemType: 'vocab' | 'grammar' | 'phrase';
  itemKey: string;
  term: string;
  translation: string;
  romanization?: string;
  initialNote?: string;
  compact?: boolean;
  onSaved?: () => void;
  className?: string;
}

export const BookmarkPinButton: React.FC<BookmarkPinButtonProps> = ({
  itemType,
  itemKey,
  term,
  translation,
  romanization = '',
  initialNote = '',
  compact = false,
  onSaved,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(initialNote);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const composingRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 20);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !composingRef.current) {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        popoverRef.current &&
        target &&
        !popoverRef.current.contains(target) &&
        triggerRef.current &&
        !triggerRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open]);

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.saveBookmark({
        itemType,
        itemKey: itemKey.slice(0, 120),
        term: term.normalize('NFC').slice(0, 120),
        translation: translation.slice(0, 240),
        romanization: romanization.slice(0, 180),
        note: note.trim().slice(0, 600),
      });
      setSaved(true);
      setOpen(false);
      onSaved?.();
      triggerRef.current?.focus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to pin bookmark.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`relative inline-flex ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setError(null);
          setOpen((prev) => !prev);
        }}
        aria-expanded={open}
        aria-label={saved ? `Pinned ${term} to Saved Deck` : `Pin ${term} to Saved Deck`}
        title={saved ? 'Pinned to Saved Deck (click to edit note)' : 'Pin to Saved Deck'}
        className={`inline-flex items-center justify-center gap-1 rounded-md border text-xs font-medium transition ${
          compact ? 'min-h-[34px] min-w-[34px] px-2' : 'min-h-[40px] px-2.5'
        } ${
          saved
            ? 'border-[var(--accent-jade)] bg-[var(--accent-jade-soft)] text-[var(--accent-jade)]'
            : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)]'
        }`}
      >
        {saved ? (
          <BookmarkCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <Bookmark className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        )}
        {!compact && <span>{saved ? 'Pinned' : 'Pin'}</span>}
      </button>

      {open && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label={`Save mnemonic note for ${term}`}
          onClick={(e) => e.stopPropagation()}
          className="absolute right-0 top-full mt-2 z-50 w-72 max-w-[calc(100vw-2rem)] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3.5 space-y-2.5 text-left"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-hangul text-sm font-bold text-[var(--text-primary)] truncate">
                {term}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)] truncate">
                {translation}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                triggerRef.current?.focus();
              }}
              aria-label="Close pin popover"
              className="min-h-[28px] min-w-[28px] rounded border border-[var(--border-subtle)] inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={(e) => void handleSave(e)} className="space-y-2">
            <label className="block text-[11px] font-medium text-[var(--text-secondary)]">
              Mnemonic note (optional)
              <textarea
                ref={inputRef}
                rows={2}
                maxLength={600}
                value={note}
                placeholder="Memory hook, polite ending reminder, or example..."
                onChange={(e) => setNote(e.target.value)}
                onCompositionStart={() => {
                  composingRef.current = true;
                }}
                onCompositionEnd={(e) => {
                  composingRef.current = false;
                  setNote(e.currentTarget.value);
                }}
                className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-hangul text-xs text-[var(--text-primary)]"
              />
            </label>

            {error && (
              <p role="alert" className="text-[11px] text-[var(--accent-coral)]">
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
                className="min-h-[34px] px-2.5 rounded-md border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[34px] px-3 rounded-md bg-[var(--accent-indigo-fill)] text-white text-xs font-semibold disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Pin'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
