"use client";

import { useStore, WatchedEpisode, findWatchlistItem } from '@/store/useStore';
import { useEffect, useState } from 'react';
import { canonicalEpisodeId, findWatchedEpisode, getImageUrl } from '@/lib/utils';
import { logActivity } from '@/lib/activity';
import Image from 'next/image';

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
  const markPreviousAsWatched = useStore((state) => state.markPreviousAsWatched);

  useEffect(() => {
    setMounted(true);
  }, []);

  const showEpisodes = watchedEpisodes[showId];
  const isWatched = mounted
    ? Boolean(findWatchedEpisode(showEpisodes, seasonNumber, episodeNumber, episode.id))
    : false;
  const spoilerHidden = mounted && hideSpoilers && !isWatched;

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
      <div className="group rounded-[var(--radius-xl)] p-3 sm:p-4 flex gap-3 sm:gap-4 items-center transition-colors hover:bg-[var(--md-sys-color-surface-container-highest)] border border-transparent">
        <button
          type="button"
          onClick={onClick}
          className="flex-1 min-w-0 flex gap-3 sm:gap-4 items-center text-left focus-visible:outline-2 focus-visible:outline-[var(--md-sys-color-primary)] rounded-[var(--radius-lg)]"
        >
          {episode.still_path ? (
            <div className="w-24 sm:w-32 aspect-video relative rounded-[var(--radius-md)] overflow-hidden flex-shrink-0 bg-[var(--md-sys-color-surface-container-high)] shadow-sm">
              <Image
                src={getImageUrl(episode.still_path, 'w500')}
                alt={spoilerHidden ? `Episode ${episodeNumber} still hidden` : episode.name}
                fill
                sizes="(max-width: 640px) 96px, 128px"
                className={`object-cover transition-all duration-[var(--motion-duration-long2)] group-hover:scale-105 ${
                  spoilerHidden ? 'blur-md scale-110 opacity-60' : ''
                }`}
              />
            </div>
          ) : null}
          <div className="flex-1 min-w-0">
            <h4 className="font-medium text-[var(--md-sys-color-on-surface)] text-[15px] sm:text-[16px] truncate">
              {episodeNumber}. {spoilerHidden ? `Episode ${episodeNumber}` : episode.name}
            </h4>
            <div className="flex items-center gap-2 mt-1">
              <p className="text-[12px] text-[var(--md-sys-color-primary)] font-medium">
                {episode.air_date ? new Date(episode.air_date).toLocaleDateString() : 'TBA'}
              </p>
              {episode.runtime ? (
                <>
                  <span className="w-1 h-1 rounded-full bg-[var(--md-sys-color-outline-variant)]" />
                  <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                    {episode.runtime} min
                  </p>
                </>
              ) : null}
            </div>
            {episode.overview && !spoilerHidden && (
              <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] mt-1.5 line-clamp-2 leading-relaxed">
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

      {showPrompt && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-[var(--md-sys-color-surface-container)] rounded-[var(--radius-2xl)] p-6 max-w-sm w-full border border-[var(--md-sys-color-outline-variant)]/50 shadow-sm">
            <h3 className="text-[20px] font-medium text-[var(--md-sys-color-on-surface)] mb-2">Catch up?</h3>
            <p className="text-[var(--md-sys-color-on-surface-variant)] text-[14px] mb-6">
              You are about to mark episode {episodeNumber} as watched. Mark all previous episodes in this season as watched too?
            </p>
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={handleCatchUp}
                className="w-full py-3 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-medium rounded-[var(--radius-full)] text-[14px] hover:opacity-90 transition-colors"
              >
                Yes, mark all previous
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPrompt(false);
                  executeToggle();
                }}
                className="w-full py-3 bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] font-medium rounded-[var(--radius-full)] text-[14px] hover:opacity-90 transition-colors"
              >
                No, just this one
              </button>
              <button
                type="button"
                onClick={() => setShowPrompt(false)}
                className="w-full py-3 bg-transparent text-[var(--md-sys-color-on-surface)] font-medium rounded-[var(--radius-full)] text-[14px] hover:bg-[var(--md-sys-color-surface-container-highest)] transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
