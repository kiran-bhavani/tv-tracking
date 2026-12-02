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
import { triggerHaptic } from '@/lib/haptics';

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
    triggerHaptic('success');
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

  const heroItem = sortedUpNext[0];
  const restItems = sortedUpNext.slice(1);
  const heroPct =
    heroItem.totalEps > 0
      ? Math.min(100, Math.round((heroItem.watchedCount / heroItem.totalEps) * 100))
      : 0;
  const heroBackdrop = getImageUrl(
    heroItem.show.backdrop_path || heroItem.show.poster_path,
    'w780'
  );
  const heroPoster = getImageUrl(heroItem.show.poster_path, 'w342');

  return (
    <section className="px-4 mt-4 mb-6 space-y-4">
      {/* Featured Cinema Spotlight Card (Top Active Show) */}
      <div className="relative overflow-hidden rounded-[28px] glass-panel specular-card shadow-2xl">
        <div className="absolute inset-0">
          <Image
            src={heroBackdrop}
            alt={heroItem.show.name}
            fill
            priority
            sizes="(max-width: 768px) 100vw, 1200px"
            className="object-cover opacity-45 scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#050507] via-[#050507]/75 to-[#050507]/30" />
          <div className="hidden md:block absolute inset-0 bg-gradient-to-r from-[#050507]/95 via-[#050507]/60 to-transparent" />
        </div>

        <div className="relative z-10 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex items-end gap-3.5 min-w-0">
            <Link
              href={`/show/${heroItem.show.id}`}
              data-focusable="true"
              className="relative w-16 h-24 sm:w-20 sm:h-28 rounded-2xl overflow-hidden border border-white/15 shadow-lg shrink-0 bg-black/40"
            >
              <Image
                src={heroPoster}
                alt={heroItem.show.name}
                fill
                sizes="80px"
                className="object-cover"
              />
            </Link>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[var(--md-sys-color-secondary)]/15 text-[var(--md-sys-color-secondary)] border border-[var(--md-sys-color-secondary)]/30">
                  <span className="material-symbols-rounded text-[13px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                    bolt
                  </span>
                  Up Next
                </span>
                {heroItem.remainingEps > 0 && (
                  <span className="text-[11px] font-semibold tabular-nums text-white/70">
                    {heroItem.remainingEps} eps left
                  </span>
                )}
              </div>

              <Link
                href={`/show/${heroItem.show.id}`}
                data-focusable="true"
                className="block text-lg sm:text-2xl font-bold text-white tracking-tight truncate hover:text-[var(--md-sys-color-primary)] transition-colors"
              >
                {heroItem.show.name}
              </Link>

              <p className="text-xs sm:text-sm font-semibold text-[var(--md-sys-color-primary)] mt-0.5 tabular-nums">
                Season {heroItem.season} · Episode {heroItem.episode}
              </p>

              <div className="mt-2.5 flex items-center gap-2.5 max-w-xs">
                <div className="flex-1 h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#FF5A36] via-[#FF8A3D] to-[#22D3EE] transition-all duration-500"
                    style={{ width: `${heroPct}%` }}
                  />
                </div>
                <span className="text-[11px] font-semibold tabular-nums text-white/75">
                  {heroPct}%
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:shrink-0">
            {heroItem.primaryPlaylist && (
              <button
                type="button"
                data-focusable="true"
                onClick={() => setActiveCut({ showId: heroItem.show.id, playlist: heroItem.primaryPlaylist! })}
                className="flex-1 sm:flex-initial min-h-11 px-4 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <span className="material-symbols-rounded text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                  play_arrow
                </span>
                Watch Playlist
              </button>
            )}
            <button
              type="button"
              data-focusable="true"
              onClick={() => handleMarkWatched(heroItem)}
              className="flex-1 sm:flex-initial min-h-11 px-5 rounded-full bg-gradient-to-r from-[#FF5A36] to-[#FF8A3D] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 shadow-lg shadow-[#FF5A36]/30 hover:brightness-110 active:scale-95 transition-all"
            >
              <span className="material-symbols-rounded text-[18px]">check_circle</span>
              <span>
                Watched S{heroItem.season}E{heroItem.episode}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Horizontal Continue Watching Rail */}
      {restItems.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
              More In Queue
            </h2>
            <span className="text-xs font-medium tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
              {restItems.length} {restItems.length === 1 ? 'show' : 'shows'}
            </span>
          </div>

          <div className="flex overflow-x-auto gap-3 pb-1 snap-x snap-mandatory hide-scrollbar">
            <AnimatePresence>
              {restItems.map((item) => {
                const { show, season, episode, watchedCount, totalEps, remainingEps, primaryPlaylist } = item;
                const poster = getImageUrl(show.poster_path, 'w185');
                const pct = totalEps > 0 ? Math.min(100, Math.round((watchedCount / totalEps) * 100)) : 0;

                return (
                  <motion.div
                    key={show.id}
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="flex-shrink-0 w-72 glass-panel specular-card rounded-[22px] p-3 flex gap-3 snap-start relative group"
                  >
                    <Link
                      href={`/show/${show.id}`}
                      data-focusable="true"
                      className="w-16 h-24 relative rounded-xl overflow-hidden flex-shrink-0 bg-[var(--md-sys-color-surface-container-highest)]"
                    >
                      <Image src={poster} alt={show.name} fill sizes="64px" className="object-cover" />
                    </Link>

                    <div className="flex-1 flex flex-col justify-between min-w-0">
                      <div>
                        <div className="flex items-start justify-between gap-1.5">
                          <Link
                            href={`/show/${show.id}`}
                            data-focusable="true"
                            className="font-semibold text-[14px] text-[var(--md-sys-color-on-surface)] truncate hover:text-[var(--md-sys-color-primary)] transition-colors"
                          >
                            {show.name}
                          </Link>
                          {remainingEps > 0 && (
                            <span className="text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded bg-white/10 text-[var(--md-sys-color-on-surface-variant)] whitespace-nowrap flex-shrink-0">
                              {remainingEps} left
                            </span>
                          )}
                        </div>
                        <p className="text-[12px] font-bold text-[var(--md-sys-color-primary)] mt-0.5 tabular-nums">
                          S{season} · E{episode}
                        </p>
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--md-sys-color-secondary)]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-[10px] font-semibold tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                            {pct}%
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-2">
                        {primaryPlaylist ? (
                          <button
                            type="button"
                            data-focusable="true"
                            onClick={() => setActiveCut({ showId: show.id, playlist: primaryPlaylist })}
                            className="flex-1 min-h-8 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-[var(--md-sys-color-on-surface)] text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors truncate"
                          >
                            <span className="material-symbols-rounded text-[15px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                              play_arrow
                            </span>
                            <span className="truncate">Watch Playlist</span>
                          </button>
                        ) : (
                          <span className="text-[11px] tabular-nums text-[var(--md-sys-color-on-surface-variant)] truncate">
                            {watchedCount}/{totalEps || '?'} eps
                          </span>
                        )}

                        <button
                          type="button"
                          data-focusable="true"
                          onClick={() => handleMarkWatched(item)}
                          aria-label={`Mark ${show.name} S${season} E${episode} watched`}
                          className="w-9 h-9 rounded-full bg-[var(--md-sys-color-primary)] text-white flex items-center justify-center hover:brightness-110 active:scale-90 transition-all shadow-sm flex-shrink-0"
                        >
                          <span className="material-symbols-rounded text-[18px]">check</span>
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      )}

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
    </section>
  );
}
