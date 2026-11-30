"use client";

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useStore, WatchlistShow, ShowPlaylist } from '@/store/useStore';
import { logActivity } from '@/lib/activity';
import Image from 'next/image';
import Link from 'next/link';
import {
  canonicalEpisodeId,
  computeNextEpisode,
  dedupeWatchedEpisodes,
  getImageUrl,
  getMediaKey,
} from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { showAppToast } from '@/components/ui/ToastProvider';

const YouTubeTheaterModal = dynamic(() => import('@/components/YouTubeTheaterModal'), { ssr: false });

export default function UpNextDeck() {
  const watchlist = useStore((state) => state.watchlist);
  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const libraryStatuses = useStore((state) => state.libraryStatuses);
  const showPlaylists = useStore((state) => state.showPlaylists);
  const toggleEpisodeWatched = useStore((state) => state.toggleEpisodeWatched);
  const updatePlaylistProgress = useStore((state) => state.updatePlaylistProgress);

  const [activeCut, setActiveCut] = useState<{ showId: number; playlist: ShowPlaylist } | null>(null);

  const activeTvShows = Object.values(watchlist || {}).filter((show) => {
    if (!show || show.type !== 'tv') return false;
    const status = libraryStatuses[getMediaKey(show.id, 'tv')];
    return status !== 'on_hold' && status !== 'dropped' && status !== 'plan_to_watch' && status !== 'completed';
  });

  const upNextList = activeTvShows
    .map((show) => {
      const watchedEps = dedupeWatchedEpisodes((watchedEpisodes || {})[show.id]);
      const totalEps = show.number_of_episodes || 0;
      const next = computeNextEpisode(show.seasons, watchedEps);

      if (next.isCaughtUp || (totalEps > 0 && watchedEps.length >= totalEps)) {
        return null;
      }

      const playlists = showPlaylists[show.id] || [];
      return {
        show,
        season: next.season,
        episode: next.episode,
        watchedCount: watchedEps.length,
        totalEps,
        remainingEps: Math.max(0, totalEps - watchedEps.length),
        primaryPlaylist: playlists[0] || null,
      };
    })
    .filter(Boolean) as {
    show: WatchlistShow;
    season: number;
    episode: number;
    watchedCount: number;
    totalEps: number;
    remainingEps: number;
    primaryPlaylist: ShowPlaylist | null;
  }[];

  const sortedUpNext = upNextList.toSorted(
    (a, b) => (b.show.updatedAt || 0) - (a.show.updatedAt || 0)
  );

  if (sortedUpNext.length === 0) return null;

  const handleMarkWatched = (item: (typeof sortedUpNext)[0]) => {
    const epObj = {
      id: canonicalEpisodeId(item.season, item.episode),
      season: item.season,
      episode: item.episode,
    };
    logActivity(
      item.show.id,
      item.show.name,
      item.season,
      item.episode,
      `Episode ${item.episode}`
    );
    toggleEpisodeWatched(item.show.id, epObj);
    showAppToast(
      `Watched ${item.show.name} S${item.season}E${item.episode}`,
      'success',
      false,
      {
        label: 'Undo',
        onClick: () => toggleEpisodeWatched(item.show.id, epObj),
      }
    );
  };

  return (
    <div className="px-4 mt-4 mb-6">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-medium text-[var(--md-sys-color-on-surface)] text-[16px] flex items-center gap-1.5">
          <span
            className="material-symbols-rounded text-[18px] text-[var(--md-sys-color-primary)]"
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            bolt
          </span>
          Continue Watching
        </h3>
        <span className="text-[12px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
          {sortedUpNext.length} {sortedUpNext.length === 1 ? 'show' : 'shows'}
        </span>
      </div>

      <div className="flex overflow-x-auto gap-3 pb-2 snap-x snap-mandatory hide-scrollbar">
        <AnimatePresence>
          {sortedUpNext.map((item) => {
            const { show, season, episode, watchedCount, totalEps, remainingEps, primaryPlaylist } = item;
            const poster = getImageUrl(show.poster_path);
            const pct = totalEps > 0 ? Math.min(100, Math.round((watchedCount / totalEps) * 100)) : 0;

            return (
              <motion.div
                key={show.id}
                layout
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="flex-shrink-0 w-76 bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/40 rounded-[var(--radius-lg)] p-3 shadow-md flex gap-3 snap-start relative group"
              >
                <Link
                  href={`/show/${show.id}`}
                  className="w-16 h-24 relative rounded-[var(--radius-md)] overflow-hidden flex-shrink-0 bg-[var(--md-sys-color-surface-container-highest)]"
                >
                  <Image src={poster} alt={show.name} fill sizes="64px" className="object-cover" />
                </Link>

                <div className="flex-1 flex flex-col justify-between min-w-0">
                  <div>
                    <div className="flex items-start justify-between gap-1.5">
                      <Link
                        href={`/show/${show.id}`}
                        className="font-semibold text-[14px] text-[var(--md-sys-color-on-surface)] truncate hover:text-[var(--md-sys-color-primary)] transition-colors"
                      >
                        {show.name}
                      </Link>
                      {remainingEps > 0 && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface-variant)] whitespace-nowrap flex-shrink-0">
                          {remainingEps} left
                        </span>
                      )}
                    </div>
                    <p className="text-[12px] font-bold text-[var(--md-sys-color-primary)] mt-0.5">
                      Up Next: S{season} · E{episode}
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                      <progress
                        value={watchedCount}
                        max={Math.max(1, totalEps)}
                        aria-label={`${show.name} progress`}
                        className="w-full h-1.5 rounded-full overflow-hidden accent-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-surface-container-highest)]"
                      />
                      <span className="text-[10px] font-semibold text-[var(--md-sys-color-on-surface-variant)] whitespace-nowrap">
                        {pct}%
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-2">
                    {primaryPlaylist ? (
                      <button
                        type="button"
                        onClick={() => setActiveCut({ showId: show.id, playlist: primaryPlaylist })}
                        className="flex-1 min-h-9 px-2.5 py-1 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-[11px] font-bold flex items-center justify-center gap-1 hover:opacity-90 transition-opacity truncate"
                        title={`Resume ${primaryPlaylist.name}`}
                      >
                        <span className="material-symbols-rounded text-[15px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                          play_arrow
                        </span>
                        <span className="truncate">Resume Cut</span>
                      </button>
                    ) : (
                      <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                        {watchedCount}/{totalEps || '?'} eps
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => handleMarkWatched(item)}
                      aria-label={`Mark ${show.name} S${season} E${episode} watched`}
                      title="Mark next episode watched"
                      className="w-10 h-10 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] flex items-center justify-center hover:opacity-90 active:scale-90 transition-all shadow-sm flex-shrink-0"
                    >
                      <span className="material-symbols-rounded text-[20px]">check</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {activeCut && (
        <YouTubeTheaterModal
          playlistId={activeCut.playlist.playlistId}
          startPlaylistIndex={activeCut.playlist.lastWatchedIndex}
          startSeconds={activeCut.playlist.lastWatchedSeconds || 0}
          onClose={() => setActiveCut(null)}
          onAutoTrack={(idx, secs) => {
            if (idx !== undefined) {
              updatePlaylistProgress(activeCut.showId, activeCut.playlist.id, idx, secs);
            }
          }}
        />
      )}
    </div>
  );
}
