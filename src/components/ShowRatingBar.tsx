"use client";

import { useEffect, useState } from 'react';
import { useStore } from '@/store/useStore';
import { triggerHaptic } from '@/lib/haptics';

export default function ShowRatingBar({ showId }: { showId: number }) {
  const [mounted, setMounted] = useState(false);
  const key = `show:${showId}`;
  const currentRating = useStore((s) => s.showRatings?.[key]?.rating || 0);
  const rateShowOrSeason = useStore((s) => s.rateShowOrSeason);

  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return (
      <div className="px-4 mt-4">
        <div className="h-[62px] rounded-2xl bg-[var(--bp-track-bg)] animate-pulse" />
      </div>
    );
  }

  return (
    <div className="px-4 mt-4">
      <div className="glass-panel rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex flex-col">
          <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">Your Show Rating</span>
          <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
            {currentRating > 0 ? `Rated ${currentRating} / 5 stars` : 'Tap a star to rate'}
          </span>
        </div>
        <div className="flex items-center gap-1" role="group" aria-label="Rate this show">
          {[1, 2, 3, 4, 5].map((star) => {
            const active = currentRating >= star;
            return (
              <button
                key={star}
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  rateShowOrSeason(key, currentRating === star ? 0 : star);
                }}
                aria-label={`Rate ${star} out of 5 stars`}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--bp-glass-pill-hover)] transition-colors active:scale-90"
              >
                <span
                  className={`material-symbols-rounded text-[20px] ${
                    active ? 'text-amber-500 icon-filled' : 'text-[var(--md-sys-color-on-surface-variant)]/40'
                  }`}
                >
                  star
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
