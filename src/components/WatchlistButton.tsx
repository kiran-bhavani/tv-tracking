"use client";

import { useStore, WatchlistShow, findWatchlistItem, LibraryStatus } from '@/store/useStore';
import { getMediaKey } from '@/lib/utils';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

const STATUS_OPTIONS: Array<{ value: LibraryStatus; label: string }> = [
  { value: 'watching', label: 'Watching' },
  { value: 'caught_up', label: 'Caught Up' },
  { value: 'plan_to_watch', label: 'Plan to Watch' },
  { value: 'on_hold', label: 'On Hold' },
  { value: 'dropped', label: 'Dropped' },
  { value: 'completed', label: 'Completed' },
];

export default function WatchlistButton({ show }: { show: WatchlistShow }) {
  const [mounted, setMounted] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const watchlist = useStore((state) => state.watchlist);
  const libraryStatuses = useStore((state) => state.libraryStatuses);
  const addToWatchlist = useStore((state) => state.addToWatchlist);
  const removeFromWatchlist = useStore((state) => state.removeFromWatchlist);
  const setLibraryStatus = useStore((state) => state.setLibraryStatus);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="flex-1 min-w-[180px] h-[56px] rounded-[16px] bg-[var(--md-sys-color-surface-variant)] animate-pulse" />
    );
  }

  const isInWatchlist = Boolean(findWatchlistItem(watchlist, show.id, show.type));
  const currentStatus =
    libraryStatuses[getMediaKey(show.id, show.type)] ||
    (show.type === 'movie' ? 'plan_to_watch' : 'watching');

  const toggleWatchlist = () => {
    if (isInWatchlist) {
      removeFromWatchlist(show.id, show.type);
    } else {
      addToWatchlist(show);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[200px]">
      <motion.button
        type="button"
        onClick={toggleWatchlist}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        whileTap={{ scale: 0.96 }}
        transition={{ type: "spring", stiffness: 400, damping: 25 }}
        className={`flex-1 min-w-[160px] h-[56px] px-4 rounded-[16px] font-medium text-[15px] flex justify-center items-center gap-2 transition-colors shadow-md ${
          isInWatchlist
            ? isHovered
              ? 'bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)]'
              : 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
            : 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:opacity-90'
        }`}
        title={isInWatchlist ? "Click to remove from Watchlist" : "Click to add to Watchlist"}
      >
        {isInWatchlist ? (
          isHovered ? (
            <>
              <span className="material-symbols-rounded">bookmark_remove</span>
              <span>Remove</span>
            </>
          ) : (
            <>
              <span className="material-symbols-rounded" style={{ fontVariationSettings: "'FILL' 1" }}>
                bookmark_added
              </span>
              <span>In Watchlist</span>
            </>
          )
        ) : (
          <>
            <span className="material-symbols-rounded">bookmark_add</span>
            <span>Add to Watchlist</span>
          </>
        )}
      </motion.button>

      {isInWatchlist && (
        <div className="relative h-[56px]">
          <select
            aria-label="Library status"
            value={currentStatus}
            onChange={(e) => setLibraryStatus(show.id, show.type, e.target.value as LibraryStatus)}
            className="h-full pl-3.5 pr-8 rounded-[16px] bg-[var(--md-sys-color-surface-container-highest)] border border-[var(--md-sys-color-outline-variant)]/60 text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] appearance-none outline-none focus:ring-2 focus:ring-[var(--md-sys-color-primary)] cursor-pointer"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <span className="material-symbols-rounded text-[18px] text-[var(--md-sys-color-on-surface-variant)] pointer-events-none absolute right-2 top-1/2 -translate-y-1/2">
            expand_more
          </span>
        </div>
      )}
    </div>
  );
}
