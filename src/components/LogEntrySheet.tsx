"use client";

import { useEffect, useState } from 'react';
import AccessibleModal from '@/components/ui/AccessibleModal';
import { triggerHaptic } from '@/lib/haptics';
import { getLocalIsoDate } from '@/lib/utils';

interface LogEntrySheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  initialRating?: number;
  initialNote?: string;
  initialRewatch?: boolean;
  initialDate?: string;
  onSave: (entry: { rating: number; note: string; isRewatch: boolean; watchedDate: string }) => void;
  headerExtra?: React.ReactNode;
}

export default function LogEntrySheet({
  open,
  onClose,
  title,
  subtitle,
  initialRating = 0,
  initialNote = '',
  initialRewatch = false,
  initialDate,
  onSave,
  headerExtra,
}: LogEntrySheetProps) {
  const [rating, setRating] = useState(initialRating);
  const [note, setNote] = useState(initialNote);
  const [isRewatch, setIsRewatch] = useState(initialRewatch);
  const [watchedDate, setWatchedDate] = useState(() => initialDate || getLocalIsoDate());

  useEffect(() => {
    if (open) {
      setRating(initialRating);
      setNote(initialNote);
      setIsRewatch(initialRewatch);
      setWatchedDate(initialDate || getLocalIsoDate());
    }
  }, [open, initialRating, initialNote, initialRewatch, initialDate]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    triggerHaptic('success');
    onSave({ rating, note: note.trim(), isRewatch, watchedDate });
    onClose();
  };

  return (
    <AccessibleModal open={open} onClose={onClose} labelledBy="log-entry-sheet-title" variant="sheet">
      <form onSubmit={handleSubmit} className="px-5 sm:px-6 pb-6 pt-3 space-y-5 overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--md-sys-color-primary)]">
              Log Entry &amp; Review
            </span>
            <h2 id="log-entry-sheet-title" className="text-[20px] font-bold text-[var(--md-sys-color-on-surface)] truncate mt-0.5">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-11 h-11 rounded-full liquid-glass-pill flex items-center justify-center text-[var(--md-sys-color-on-surface)] hover:bg-[var(--bp-surface-hover)] shrink-0"
          >
            <span className="material-symbols-rounded text-[18px]">close</span>
          </button>
        </div>

        {headerExtra}

        {/* 5-Star Amber Rating */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
              Your Rating
            </span>
            <span className="text-[13px] font-bold text-[var(--md-sys-color-primary)] tabular-nums">
              {rating > 0 ? `${rating}.0 / 5` : 'Tap to rate'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                aria-pressed={star <= rating}
                onClick={() => setRating(rating === star ? 0 : star)}
                aria-label={`Rate ${star} stars`}
                className={`w-11 h-11 rounded-full flex items-center justify-center liquid-spring ${
                  star <= rating
                    ? 'bg-[var(--md-sys-color-primary-container)]/20 text-[var(--md-sys-color-primary)] border border-[var(--md-sys-color-primary-container)]/40'
                    : 'liquid-glass-pill text-[var(--md-sys-color-on-surface-variant)]'
                }`}
              >
                <span
                  className="material-symbols-rounded text-[22px]"
                  style={{ fontVariationSettings: `'FILL' ${star <= rating ? 1 : 0}` }}
                >
                  star
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Date & Rewatch */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="log-entry-date" className="block text-[12px] font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
              Watch Date
            </label>
            <input
              id="log-entry-date"
              type="date"
              max={getLocalIsoDate()}
              value={watchedDate}
              onChange={(e) => setWatchedDate(e.target.value)}
              className="w-full rounded-full bg-[var(--bp-input-bg)] border border-[var(--bp-glass-border)] px-4 py-2.5 text-[13px] text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary-container)]"
            />
          </div>
          <div className="flex flex-col justify-end">
            <button
              type="button"
              aria-pressed={isRewatch}
              onClick={() => setIsRewatch((v) => !v)}
              className={`w-full rounded-full py-2.5 px-4 text-[13px] font-semibold flex items-center justify-center gap-2 liquid-spring ${
                isRewatch
                  ? 'bg-[var(--md-sys-color-primary-container)]/20 border border-[var(--md-sys-color-primary-container)]/50 text-[var(--md-sys-color-primary)]'
                  : 'liquid-glass-pill text-[var(--md-sys-color-on-surface-variant)]'
              }`}
            >
              <span className="material-symbols-rounded text-[18px]">replay</span>
              <span>Rewatch</span>
            </button>
          </div>
        </div>

        {/* Review / Note */}
        <div>
          <label htmlFor="log-entry-note" className="block text-[12px] font-semibold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
            Review or Notes
          </label>
          <textarea
            id="log-entry-note"
            rows={3}
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Write a quick thought or review..."
            className="w-full rounded-2xl bg-[var(--bp-input-bg)] border border-[var(--bp-glass-border)] p-3.5 text-[14px] text-[var(--md-sys-color-on-surface)] placeholder:text-[var(--md-sys-color-on-surface-variant)]/60 focus:outline-none focus:border-[var(--md-sys-color-primary-container)]"
          />
        </div>

        <button
          type="submit"
          className="w-full py-3.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)] text-[14px] font-bold hover:brightness-110 liquid-spring shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
        >
          Save Log Entry
        </button>
      </form>
    </AccessibleModal>
  );
}
