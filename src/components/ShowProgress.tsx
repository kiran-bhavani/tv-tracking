"use client";

import { useStore, findWatchlistItem, MediaType } from '@/store/useStore';
import { dedupeWatchedEpisodes } from '@/lib/utils';
import { useEffect, useState } from 'react';
import { showAppToast } from '@/components/ui/ToastProvider';

export default function ShowProgress({
  showId,
  totalEpisodes,
  mediaType = 'tv',
}: {
  showId: number;
  totalEpisodes: number;
  mediaType?: MediaType;
}) {
  const [mounted, setMounted] = useState(false);
  const watchlist = useStore((state) => state.watchlist);
  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const watchedMovies = useStore((state) => state.watchedMovies);
  const rewatchCounts = useStore((state) => state.rewatchCounts);
  const startShowRewatch = useStore((state) => state.startShowRewatch);

  useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  const watchlistItem = findWatchlistItem(watchlist, showId, mediaType);
  const isInWatchlist = Boolean(watchlistItem);
  if (!isInWatchlist) return null;

  const totalWatched =
    mediaType === 'movie'
      ? watchedMovies[showId]
        ? 1
        : 0
      : dedupeWatchedEpisodes(watchedEpisodes[showId]).length;

  const progressPercent =
    totalEpisodes > 0 ? Math.min(100, Math.round((totalWatched / totalEpisodes) * 100)) : 0;

  const remainingEpisodes = Math.max(0, totalEpisodes - totalWatched);
  const remainingMins = remainingEpisodes * (watchlistItem?.runtime || 45);
  const remHours = Math.floor(remainingMins / 60);
  const remLabel =
    remainingEpisodes === 0
      ? 'Caught up'
      : remHours >= 24
        ? `${Math.floor(remHours / 24)}d ${remHours % 24}h left`
        : remHours > 0
          ? `${remHours}h left`
          : `${remainingMins}m left`;

  const rewatchPass = (rewatchCounts[showId] || 0) + 1;
  const isFinishedTv = mediaType === 'tv' && totalEpisodes > 0 && totalWatched >= totalEpisodes;

  const handleStartRewatch = () => {
    startShowRewatch(showId);
    showAppToast(`Started Rewatch #${rewatchPass + 1}! Previous watch run archived.`, 'success');
  };

  return (
    <div className="mt-4 px-4 space-y-2">
      <div className="flex justify-between items-center text-sm font-bold">
        <div className="flex items-center gap-2">
          <span className="text-[var(--md-sys-color-on-surface)]">Progress</span>
          {rewatchPass > 1 && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
              Rewatch #{rewatchPass}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {mediaType === 'tv' && totalEpisodes > 0 && (
            <span className="font-mono-tech text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
              {remLabel}
            </span>
          )}
          <span className="text-[var(--md-sys-color-primary)]">
            {totalWatched}{' '}
            <span className="text-[var(--md-sys-color-on-surface-variant)] font-normal">/ {totalEpisodes}</span>
          </span>
        </div>
      </div>
      <div className="w-full h-2 bg-[var(--md-sys-color-surface-container-highest)] rounded-full overflow-hidden">
        <div
          className="bg-[var(--md-sys-color-primary)] h-full transition-all duration-[var(--motion-duration-long2)]"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {isFinishedTv && (
        <button
          type="button"
          onClick={handleStartRewatch}
          className="w-full mt-2 py-2 px-3 rounded-xl bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-primary-container)]/40 border border-[var(--md-sys-color-outline-variant)]/50 text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center justify-center gap-1.5 transition-colors"
        >
          <span className="material-symbols-rounded text-[16px] text-[var(--md-sys-color-primary)]">replay</span>
          Start Rewatch #{rewatchPass + 1}
        </button>
      )}
    </div>
  );
}
