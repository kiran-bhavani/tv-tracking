"use client";

import { useStore, WatchedEpisode, findWatchlistItem } from '@/store/useStore';
import { useEffect, useState } from 'react';
import { canonicalEpisodeId, findWatchedEpisode, getImageUrl } from '@/lib/utils';
import { logActivity } from '@/lib/activity';
import Image from 'next/image';
import AccessibleModal from './ui/AccessibleModal';

interface EpisodeRowProps {
  showId: number;
  episode: any;
  allEpisodes: any[];
  onClick: () => void;
}

export default function EpisodeRow({ showId, episode, allEpisodes, onClick }: EpisodeRowProps) {
  const [mounted, setMounted] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);

  const seasonNumber = episode.season_number ?? 1;
  const episodeNumber = episode.episode_number ?? 1;

  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const watchlist = useStore((state) => state.watchlist);
  const hideSpoilers = useStore((state) => state.hideSpoilers);
  const toggleEpisodeWatched = useStore((state) => state.toggleEpisodeWatched);
  const toggleEpisodeSkipped = useStore((state) => state.toggleEpisodeSkipped);
  const markPreviousAsWatched = useStore((state) => state.markPreviousAsWatched);

  useEffect(() => {
    setMounted(true);
  }, []);

  const showEpisodes = watchedEpisodes[showId];
  const matchedEpisode = mounted
    ? findWatchedEpisode(showEpisodes, seasonNumber, episodeNumber, episode.id)
    : undefined;
  const isSkipped = Boolean((matchedEpisode as WatchedEpisode | undefined)?.skipped);
  const isWatched = Boolean(matchedEpisode) && !isSkipped;
  const spoilerHidden = mounted && hideSpoilers && !isWatched && !isSkipped;

  const handleToggle = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();

    if (!isWatched && episodeNumber > 1) {
      const previousEpisodesWatched = allEpisodes
        .filter((ep) => ep.episode_number < episodeNumber)
        .every((ep) =>
          Boolean(findWatchedEpisode(showEpisodes, ep.season_number ?? seasonNumber, ep.episode_number, ep.id))
        );

      if (!previousEpisodesWatched) {
        setShowPrompt(true);
        return;
      }
    }

    executeToggle();
  };

  const executeToggle = () => {
    if (!isWatched) {
      const showName = findWatchlistItem(watchlist, showId, 'tv')?.name || 'Unknown Show';
      logActivity(showId, showName, seasonNumber, episodeNumber, episode.name);
    }

    toggleEpisodeWatched(showId, {
      id: canonicalEpisodeId(seasonNumber, episodeNumber, episode.id),
      season: seasonNumber,
      episode: episodeNumber,
    });
  };

  const handleCatchUp = () => {
    const formattedEpisodes: WatchedEpisode[] = allEpisodes.map((ep) => ({
      id: canonicalEpisodeId(ep.season_number ?? seasonNumber, ep.episode_number, ep.id),
      season: ep.season_number ?? seasonNumber,
      episode: ep.episode_number,
    }));

    markPreviousAsWatched(showId, seasonNumber, episodeNumber, formattedEpisodes);
    setShowPrompt(false);
  };

  return (
    <>
      <div className="group rounded-2xl p-2.5 sm:p-3 flex gap-3 sm:gap-4 items-center transition-colors hover:bg-[var(--bp-glass-pill)] border border-transparent hover:border-[var(--bp-glass-border)]">
        <button
          type="button"
          onClick={onClick}
          className="flex-1 min-w-0 flex gap-2.5 sm:gap-4 items-center text-left focus-visible:outline-2 focus-visible:outline-[var(--md-sys-color-primary)] rounded-xl"
        >
          <div className="w-20 sm:w-28 aspect-video relative rounded-xl overflow-hidden flex-shrink-0 bg-[var(--md-sys-color-surface-container-highest)] border border-[var(--bp-glass-border)] shadow-sm">
            {episode.still_path ? (
              <Image
                src={getImageUrl(episode.still_path, 'w500')}
                alt={spoilerHidden ? `Episode ${episodeNumber} still hidden` : episode.name}
                fill
                sizes="(max-width: 640px) 112px, 144px"
                className={`object-cover transition-all duration-500 group-hover:scale-105 ${
                  spoilerHidden ? 'blur-md scale-110 opacity-60' : ''
                }`}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)]/40">
                <span className="material-symbols-rounded text-[24px]">movie</span>
              </div>
            )}
            <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/70 backdrop-blur-md text-[10px] font-bold font-mono-tech text-white border border-white/10">
              S{String(seasonNumber).padStart(2, '0')}·E{String(episodeNumber).padStart(2, '0')}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="font-semibold text-[var(--md-sys-color-on-surface)] text-[14px] sm:text-[15px] truncate group-hover:text-[var(--md-sys-color-primary)] transition-colors">
              {spoilerHidden ? `Episode ${episodeNumber}` : episode.name}
            </h4>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1">
              <p className="text-[12px] text-[var(--md-sys-color-primary)] font-medium">
                {episode.air_date ? new Date(`${episode.air_date}T00:00:00`).toLocaleDateString() : 'TBA'}
              </p>
              {episode.runtime ? (
                <>
                  <span className="w-1 h-1 rounded-full bg-[var(--md-sys-color-outline-variant)]" />
                  <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] font-mono-tech truncate">
                    {episode.runtime}m
                  </p>
                </>
              ) : null}
              {matchedEpisode?.rating ? (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 font-mono-tech text-[10px] font-bold">
                  ★ {matchedEpisode.rating}
                </span>
              ) : null}
              {isSkipped && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[var(--bp-glass-pill)] text-[var(--md-sys-color-on-surface-variant)] border border-[var(--bp-glass-border)] text-[10px] font-bold">
                  Skipped
                </span>
              )}
              {matchedEpisode?.note ? (
                <span
                  title="Has private note"
                  className="material-symbols-rounded text-[13px] text-[var(--md-sys-color-secondary)]"
                >
                  sticky_note_2
                </span>
              ) : null}
            </div>
            {episode.overview && !spoilerHidden && (
              <p className="text-[12px] sm:text-[13px] text-[var(--md-sys-color-on-surface-variant)] mt-1.5 line-clamp-2 leading-relaxed">
                {episode.overview}
              </p>
            )}
            {spoilerHidden && (
              <p className="text-[12px] italic text-[var(--md-sys-color-on-surface-variant)] mt-1">
                Spoiler shielded — mark watched or tap for details
              </p>
            )}
          </div>
        </button>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleEpisodeSkipped(showId, {
                id: canonicalEpisodeId(seasonNumber, episodeNumber, episode.id),
                season: seasonNumber,
                episode: episodeNumber,
              });
            }}
            aria-label={isSkipped ? `Unskip ${episode.name}` : `Skip ${episode.name}`}
            title={isSkipped ? 'Skipped (Click to unskip)' : 'Skip episode'}
            className={`w-9 h-9 rounded-full flex justify-center items-center transition-all active:scale-90 ${
              isSkipped
                ? 'bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] border border-[var(--bp-glass-border)]'
                : 'bg-transparent text-[var(--md-sys-color-on-surface-variant)]/60 hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--bp-glass-pill)]'
            }`}
          >
            <span className="material-symbols-rounded text-[18px]">skip_next</span>
          </button>

          <button
            type="button"
            onClick={handleToggle}
            aria-label={isWatched ? `Unmark ${episode.name} as watched` : `Mark ${episode.name} as watched`}
            title={isWatched ? 'Watched (Click to unmark)' : 'Mark episode as watched'}
            className={`w-11 h-11 rounded-full flex justify-center items-center flex-shrink-0 transition-all active:scale-90 ${
              !mounted
                ? 'bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)]'
                : isWatched
                ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-sm'
                : 'bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface-variant)] border border-transparent hover:border-[var(--md-sys-color-primary)] hover:text-[var(--md-sys-color-primary)]'
            }`}
          >
            {isWatched ? (
              <span className="material-symbols-rounded text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                check
              </span>
            ) : (
              <span className="material-symbols-rounded text-[20px]">add</span>
            )}
          </button>
        </div>
      </div>

      <AccessibleModal
        open={showPrompt}
        onClose={() => setShowPrompt(false)}
        unstyled
        labelledBy={`catchup-title-${showId}-${seasonNumber}-${episodeNumber}`}
        variant="dialog"
      >
        <div className="glass-tier-2 rounded-[2rem] p-6 max-w-sm w-full border border-[var(--bp-divider)] shadow-2xl">
          <h3
            id={`catchup-title-${showId}-${seasonNumber}-${episodeNumber}`}
            className="font-display text-xl font-bold text-[var(--md-sys-color-on-surface)] mb-2"
          >
            Catch up?
          </h3>
          <p className="text-[var(--md-sys-color-on-surface-variant)] text-sm mb-6 leading-relaxed">
            You are about to mark episode {episodeNumber} as watched. Mark all previous episodes in this season as watched too?
          </p>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleCatchUp}
              className="w-full py-3 bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)] font-bold rounded-full text-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] hover:brightness-110 transition-all"
            >
              Yes, mark all previous
            </button>
            <button
              type="button"
              onClick={() => {
                setShowPrompt(false);
                executeToggle();
              }}
              className="w-full py-3 bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface)] font-semibold rounded-full text-sm transition-colors"
            >
              No, just this one
            </button>
            <button
              type="button"
              onClick={() => setShowPrompt(false)}
              className="w-full py-2.5 bg-transparent text-[var(--md-sys-color-on-surface-variant)] font-medium rounded-full text-sm hover:text-[var(--md-sys-color-on-surface)] transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      </AccessibleModal>
    </>
  );
}
