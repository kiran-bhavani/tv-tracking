"use client";

import { useStore, WatchlistShow, findWatchlistItem, LibraryStatus } from '@/store/useStore';
import { getMediaKey } from '@/lib/utils';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { showAppToast } from '@/components/ui/ToastProvider';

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
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);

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
      <div className="flex-1 min-w-[180px] h-[52px] rounded-full bg-[var(--md-sys-color-surface-variant)] animate-pulse" />
    );
  }

  const isInWatchlist = Boolean(findWatchlistItem(watchlist, show.id, show.type));
  const currentStatus =
    libraryStatuses[getMediaKey(show.id, show.type)] ||
    (show.type === 'movie' ? 'plan_to_watch' : 'watching');
  const currentStatusLabel =
    STATUS_OPTIONS.find((opt) => opt.value === currentStatus)?.label || 'Watching';

  const toggleWatchlist = () => {
    if (isInWatchlist) {
      setStatusMenuOpen(false);
      removeFromWatchlist(show.id, show.type);
      showAppToast(`Removed ${show.name} from watchlist`, 'info', false, {
        label: 'Undo',
        onClick: () => addToWatchlist(show),
      });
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
        className={`flex-1 min-w-[150px] h-11 px-5 rounded-full font-bold text-[13px] flex justify-center items-center gap-2 transition-all shadow-md ${
          isInWatchlist
            ? isHovered
              ? 'bg-[var(--md-sys-color-error-container)]/40 text-[var(--md-sys-color-error)] border border-[var(--md-sys-color-error)]/40'
              : 'glass-tier-2 text-[var(--md-sys-color-on-surface)]'
            : 'bg-[var(--md-sys-color-primary-container)] hover:brightness-110 text-[var(--bp-on-amber)] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]'
        }`}
        title={isInWatchlist ? "Click to remove from Watchlist" : "Click to add to Watchlist"}
      >
        {isInWatchlist ? (
          isHovered ? (
            <>
              <span className="material-symbols-rounded text-[19px]">bookmark_remove</span>
              <span>Remove</span>
            </>
          ) : (
            <>
              <span className="material-symbols-rounded text-[19px] text-[var(--md-sys-color-primary)] filled">
                bookmark_added
              </span>
              <span>In Watchlist</span>
            </>
          )
        ) : (
          <>
            <span className="material-symbols-rounded text-[19px]">bookmark_add</span>
            <span>Add to Watchlist</span>
          </>
        )}
      </motion.button>

      {isInWatchlist && (
        <div className="relative">
          <button
            type="button"
            data-focusable="true"
            aria-label="Library status"
            aria-haspopup="menu"
            aria-expanded={statusMenuOpen}
            onClick={() => setStatusMenuOpen((prev) => !prev)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setStatusMenuOpen(false);
            }}
            className="h-11 pl-4 pr-3 rounded-full glass-tier-2 hover:bg-[var(--bp-surface-hover)] text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>{currentStatusLabel}</span>
            <span className={`material-symbols-rounded text-[18px] text-[var(--md-sys-color-on-surface-variant)] transition-transform ${statusMenuOpen ? 'rotate-180' : ''}`}>
              expand_more
            </span>
          </button>

          {statusMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setStatusMenuOpen(false)}
              />
              <div
                role="menu"
                aria-label="Select library status"
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setStatusMenuOpen(false);
                }}
                className="absolute right-0 mt-2 w-44 rounded-2xl glass-tier-2 shadow-2xl p-1.5 z-[60]"
              >
                {STATUS_OPTIONS.map((opt) => {
                  const active = opt.value === currentStatus;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => {
                        setLibraryStatus(show.id, show.type, opt.value);
                        setStatusMenuOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors ${
                        active
                          ? 'bg-[var(--md-sys-color-primary-container)]/20 text-[var(--md-sys-color-primary)]'
                          : 'text-[var(--md-sys-color-on-surface)] hover:bg-[var(--bp-surface-hover)]'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {active && <span className="material-symbols-rounded text-[15px]">check</span>}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
