"use client";

import { useStore, findWatchlistItem, MediaType } from '@/store/useStore';
import { dedupeWatchedEpisodes, isWatchedNonSkipped } from '@/lib/utils';
import { useEffect, useState } from 'react';
import { showAppToast } from '@/components/ui/ToastProvider';
import AccessibleModal from '@/components/ui/AccessibleModal';
import { useStoreHydrated } from '@/hooks/useStoreHydrated';

export default function ShowProgress({
  showId,
  totalEpisodes,
  mediaType = 'tv',
  nextEpisodeAirDate,
}: {
  showId: number;
  totalEpisodes: number;
  mediaType?: MediaType;
  nextEpisodeAirDate?: string;
}) {
  const hydrated = useStoreHydrated();
  const [nowMs, setNowMs] = useState(0);
  const [showRuns, setShowRuns] = useState(false);
  const [confirmRewatchOpen, setConfirmRewatchOpen] = useState(false);
  const watchlist = useStore((state) => state.watchlist);
  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const watchedMovies = useStore((state) => state.watchedMovies);
  const rewatchCounts = useStore((state) => state.rewatchCounts);
  const watchHistory = useStore((state) => state.watchHistory);
  const startShowRewatch = useStore((state) => state.startShowRewatch);

  useEffect(() => {
    setNowMs(Date.now());
  }, []);

  if (!hydrated) return null;

  const watchlistItem = findWatchlistItem(watchlist, showId, mediaType);
  const isInWatchlist = Boolean(watchlistItem);
  if (!isInWatchlist) return null;

  const allResolved = dedupeWatchedEpisodes(watchedEpisodes[showId]);
  const totalWatched =
    mediaType === 'movie'
      ? watchedMovies[showId]
        ? 1
        : 0
      : allResolved.filter(isWatchedNonSkipped).length;
  const totalResolved = mediaType === 'movie' ? totalWatched : allResolved.length;

  const progressPercent =
    totalEpisodes > 0 ? Math.min(100, Math.round((totalResolved / totalEpisodes) * 100)) : 0;

  const remainingEpisodes = Math.max(0, totalEpisodes - totalResolved);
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
  const pastRuns = watchHistory?.[showId] || [];

  // Finish-Before-Premiere Binge Pacer
  let pacerLabel: string | null = null;
  if (mediaType === 'tv' && remainingEpisodes > 0 && nextEpisodeAirDate && nowMs > 0) {
    const airMs = Date.parse(nextEpisodeAirDate.slice(0, 10));
    const daysLeft = Math.ceil((airMs - nowMs) / (1000 * 60 * 60 * 24));
    if (Number.isFinite(daysLeft) && daysLeft > 0) {
      const epsPerDay = remainingEpisodes / daysLeft;
      pacerLabel =
        epsPerDay >= 1
          ? `${epsPerDay.toFixed(1)} eps/day to catch up in ${daysLeft}d`
          : `1 ep every ${Math.max(1, Math.round(1 / epsPerDay))}d to catch up`;
    }
  }

  const handleConfirmRewatch = () => {
    setConfirmRewatchOpen(false);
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

      {pacerLabel && (
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--md-sys-color-secondary)] bg-[var(--md-sys-color-secondary)]/10 border border-[var(--md-sys-color-secondary)]/20 rounded-xl px-3 py-1.5">
          <span className="material-symbols-rounded text-[15px]">speed</span>
          <span>Binge Pacer: {pacerLabel}</span>
        </div>
      )}

      {isFinishedTv && (
        <button
          type="button"
          onClick={() => setConfirmRewatchOpen(true)}
          className="w-full mt-2 py-2 px-3 rounded-xl bg-[var(--md-sys-color-surface-container-high)] hover:bg-[var(--md-sys-color-primary-container)]/40 border border-[var(--md-sys-color-outline-variant)]/50 text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center justify-center gap-1.5 transition-colors"
        >
          <span className="material-symbols-rounded text-[16px] text-[var(--md-sys-color-primary)]" aria-hidden="true">replay</span>
          Start Rewatch #{rewatchPass + 1}
        </button>
      )}

      <AccessibleModal
        open={confirmRewatchOpen}
        onClose={() => setConfirmRewatchOpen(false)}
        labelledBy={`confirm-rewatch-${showId}`}
        variant="dialog"
        className="!max-w-sm"
      >
        <div className="p-6">
          <h3 id={`confirm-rewatch-${showId}`} className="font-display text-lg font-bold text-[var(--md-sys-color-on-surface)] mb-2">
            Start Rewatch #{rewatchPass + 1}?
          </h3>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed mb-5">
            Your current completed watch run will be archived in Watch Runs, and episodes will reset to unwatched for your new pass.
          </p>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setConfirmRewatchOpen(false)}
              className="flex-1 py-2.5 rounded-xl bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] text-xs font-bold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmRewatch}
              className="flex-1 py-2.5 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-bold"
            >
              Start Rewatch
            </button>
          </div>
        </div>
      </AccessibleModal>

      {pastRuns.length > 0 && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowRuns((prev) => !prev)}
            className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] flex items-center gap-1 transition-colors"
          >
            <span className="material-symbols-rounded text-[15px]">history</span>
            <span>{pastRuns.length} Completed Watch {pastRuns.length === 1 ? 'Run' : 'Runs'}</span>
            <span className="material-symbols-rounded text-[15px]">{showRuns ? 'expand_less' : 'expand_more'}</span>
          </button>
          {showRuns && (
            <div className="mt-2 flex flex-col gap-1.5">
              {pastRuns.map((run, idx) => (
                <div
                  key={run.id || `${idx}-${run.completedAt}`}
                  className="flex items-center justify-between text-[11px] px-3 py-1.5 rounded-lg bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/30"
                >
                  <span className="font-bold text-[var(--md-sys-color-on-surface)]">Run #{idx + 1}</span>
                  <span className="text-[var(--md-sys-color-on-surface-variant)]">
                    {run.episodesCount} eps · {new Date(run.completedAt).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
