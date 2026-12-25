"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useStore, WatchlistShow, ShowPlaylist } from '@/store/useStore';
import { logActivity } from '@/lib/activity';
import { getSeasonDetails, getShowDetails } from '@/lib/tmdb-client';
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

interface EpisodeMeta {
  name?: string;
  still_path?: string | null;
  runtime?: number | null;
}

export default function UpNextDeck({
  onActiveHeroChange,
  embedded = false,
}: {
  onActiveHeroChange?: (showId: number | null) => void;
  embedded?: boolean;
}) {
  const watchlist = useStore((state) => state.watchlist);
  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const libraryStatuses = useStore((state) => state.libraryStatuses);
  const showPlaylists = useStore((state) => state.showPlaylists);
  const hideSpoilers = useStore((state) => state.hideSpoilers);
  const toggleEpisodeWatched = useStore((state) => state.toggleEpisodeWatched);
  const updatePlaylistProgress = useStore((state) => state.updatePlaylistProgress);
  const addToWatchlist = useStore((state) => state.addToWatchlist);

  const [heroIndex, setHeroIndex] = useState(0);
  const [episodeMeta, setEpisodeMeta] = useState<EpisodeMeta | null>(null);
  const [activeCut, setActiveCut] = useState<{ showId: number; playlist: ShowPlaylist } | null>(null);

  const sortedUpNext = useMemo(() => {
    const activeTvShows = Object.values(watchlist || {}).filter((show) => {
      if (!show || show.type !== 'tv') return false;
      const status = libraryStatuses[getMediaKey(show.id, 'tv')];
      return status !== 'on_hold' && status !== 'dropped' && status !== 'plan_to_watch' && status !== 'completed';
    });

    return activeTvShows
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
      .filter(Boolean)
      .toSorted((a, b) => (b!.show.updatedAt || 0) - (a!.show.updatedAt || 0)) as {
      show: WatchlistShow;
      season: number;
      episode: number;
      watchedCount: number;
      totalEps: number;
      remainingEps: number;
      primaryPlaylist: ShowPlaylist | null;
    }[];
  }, [watchlist, watchedEpisodes, libraryStatuses, showPlaylists]);

  const safeIndex = sortedUpNext.length > 0 ? Math.min(heroIndex, sortedUpNext.length - 1) : 0;
  const heroItem = sortedUpNext[safeIndex] || null;
  const heroShowId = heroItem?.show.id ?? null;
  const heroSeason = heroItem?.season ?? 1;
  const heroEpisode = heroItem?.episode ?? 1;
  const heroHasBackdrop = Boolean(heroItem?.show.backdrop_path || heroItem?.show.poster_path);
  const fetchedBackdropsRef = useRef<Set<number>>(new Set());

  const heroShowRef = useRef(heroItem?.show);
  useEffect(() => {
    heroShowRef.current = heroItem?.show;
  });

  useEffect(() => {
    onActiveHeroChange?.(heroShowId);
  }, [heroShowId, onActiveHeroChange]);

  // Lazy single-hero enrichment (12h L1 cached in tmdb-client; zero waste on queued shows)
  useEffect(() => {
    if (!heroShowId) {
      setEpisodeMeta(null);
      return;
    }

    let active = true;
    setEpisodeMeta(null);

    getSeasonDetails(heroShowId, heroSeason)
      .then((seasonData) => {
        if (!active || !seasonData?.episodes) return;
        const ep = seasonData.episodes.find((e: any) => e.episode_number === heroEpisode);
        if (ep) {
          setEpisodeMeta({
            name: ep.name,
            still_path: ep.still_path,
            runtime: ep.runtime,
          });
        }
      })
      .catch(() => {});

    if (!heroHasBackdrop && !fetchedBackdropsRef.current.has(heroShowId)) {
      fetchedBackdropsRef.current.add(heroShowId);
      getShowDetails(heroShowId)
        .then((details) => {
          const currentShow = heroShowRef.current;
          if (!active || !details?.id || !currentShow || currentShow.id !== heroShowId) return;
          if (!details.poster_path && !details.backdrop_path && !details.seasons) return;
          addToWatchlist({
            ...currentShow,
            poster_path: details.poster_path || currentShow.poster_path,
            backdrop_path: details.backdrop_path || currentShow.backdrop_path,
            number_of_seasons: details.number_of_seasons || currentShow.number_of_seasons,
            number_of_episodes: details.number_of_episodes || currentShow.number_of_episodes,
            seasons: details.seasons || currentShow.seasons,
          });
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [heroShowId, heroSeason, heroEpisode, heroHasBackdrop, addToWatchlist]);

  if (!heroItem) return null;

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
      episodeMeta?.name || `Episode ${item.episode}`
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

  const heroPct =
    heroItem.totalEps > 0
      ? Math.min(100, Math.round((heroItem.watchedCount / heroItem.totalEps) * 100))
      : 0;

  const stageImage =
    (!hideSpoilers && episodeMeta?.still_path) ||
    heroItem.show.backdrop_path ||
    heroItem.show.poster_path;
  const heroBackdrop = getImageUrl(stageImage, 'w780');
  const epCode = `S${String(heroItem.season).padStart(2, '0')} · E${String(heroItem.episode).padStart(2, '0')}`;

  return (
    <section className={embedded ? 'relative w-full h-full' : 'relative w-full max-w-7xl mx-auto px-4 pt-4'}>
      {/* Liquid Glass Up Next Hero Card */}
      <div className={`relative overflow-hidden min-h-[340px] flex flex-col justify-between rounded-[2rem] glass-tier-1 p-5 sm:p-6 ${embedded ? 'h-full' : ''}`}>
        <AnimatePresence mode="wait">
          <motion.div
            key={`${heroItem.show.id}-${stageImage || 'none'}`}
            initial={{ opacity: 0.25, scale: 1.03 }}
            animate={{ opacity: 0.28, scale: 1 }}
            exit={{ opacity: 0.15 }}
            transition={{ duration: 0.45 }}
            className="absolute inset-0 pointer-events-none"
          >
            <Image
              src={heroBackdrop}
              alt={heroItem.show.name}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 1200px"
              className={`object-cover object-[50%_25%] ${hideSpoilers && episodeMeta?.still_path ? 'blur-md scale-105' : ''}`}
            />
          </motion.div>
        </AnimatePresence>

        {/* Gradient Scrim */}
        <div className="absolute inset-0 bg-gradient-to-r from-[var(--md-sys-color-surface-container-lowest)]/95 via-[var(--md-sys-color-surface-container-lowest)]/75 to-transparent pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--md-sys-color-surface-container-lowest)]/90 via-transparent to-transparent pointer-events-none" />

        {/* Top Badges & Cycler */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-[var(--md-sys-color-primary-container)]/20 border border-[var(--md-sys-color-primary-container)]/40 text-[var(--md-sys-color-primary-container)] text-[11px] font-bold uppercase tracking-wider">
              Up Next
            </span>
            {heroItem.remainingEps > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-[var(--md-sys-color-secondary-container)]/20 text-[var(--md-sys-color-secondary)] text-[11px] font-semibold flex items-center gap-1.5 tabular-nums">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--md-sys-color-secondary)] animate-pulse" />
                {heroItem.remainingEps} left
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {heroItem.show.vote_average ? (
              <div className="flex items-center gap-1 px-3 py-1 rounded-full glass-tier-2 text-[12px] font-semibold text-[var(--md-sys-color-on-surface)] tabular-nums">
                <span className="text-[var(--md-sys-color-primary-container)]">★</span>
                <span>{heroItem.show.vote_average.toFixed(1)} TMDB</span>
              </div>
            ) : null}

            {sortedUpNext.length > 1 && (
              <div className="flex items-center gap-0.5 glass-tier-2 rounded-full p-0.5">
                <button
                  type="button"
                  data-focusable="true"
                  onClick={() => setHeroIndex((prev) => (prev - 1 + sortedUpNext.length) % sortedUpNext.length)}
                  aria-label="Previous Up Next show"
                  className="w-11 h-11 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface)] hover:bg-[var(--bp-surface-hover)] transition-colors"
                >
                  <span className="material-symbols-rounded text-[18px]">chevron_left</span>
                </button>
                <span className="font-mono-tech text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] px-1.5">
                  {safeIndex + 1}/{sortedUpNext.length}
                </span>
                <button
                  type="button"
                  data-focusable="true"
                  onClick={() => setHeroIndex((prev) => (prev + 1) % sortedUpNext.length)}
                  aria-label="Next Up Next show"
                  className="w-11 h-11 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface)] hover:bg-[var(--bp-surface-hover)] transition-colors"
                >
                  <span className="material-symbols-rounded text-[18px]">chevron_right</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Poster + Details + Progress + CTAs */}
        <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-end gap-5 mt-6">
          {heroItem.show.poster_path && (
            <Link
              href={`/show/${heroItem.show.id}`}
              className="hidden sm:block w-28 aspect-[2/3] rounded-[1rem] overflow-hidden border border-[var(--bp-divider)] shrink-0 shadow-xl"
            >
              <Image
                src={getImageUrl(heroItem.show.poster_path, 'w342')}
                alt={heroItem.show.name}
                width={112}
                height={168}
                className="w-full h-full object-cover"
              />
            </Link>
          )}

          <div className="flex-1 flex flex-col gap-3 w-full min-w-0">
            <div>
              <Link href={`/show/${heroItem.show.id}`} data-focusable="true" className="block group">
                <h2 className="text-2xl sm:text-3xl font-bold text-[var(--md-sys-color-on-surface)] tracking-tight leading-tight group-hover:text-[var(--md-sys-color-primary)] transition-colors truncate">
                  {heroItem.show.name}
                </h2>
              </Link>
              <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] mt-1 truncate">
                <span className="text-[var(--md-sys-color-primary)] font-semibold tabular-nums">{epCode}</span>
                {episodeMeta?.name && (
                  <>
                    {' · '}
                    <span>{hideSpoilers ? 'Spoiler Shield Active' : `“${episodeMeta.name}”`}</span>
                  </>
                )}
                {episodeMeta?.runtime ? ` · ${episodeMeta.runtime}m` : ''}
              </p>
            </div>

            {/* Progress Bar */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[12px] font-semibold text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                <span>Series Progress</span>
                <span className="text-[var(--md-sys-color-on-surface)]">
                  {heroItem.watchedCount}/{heroItem.totalEps || '?'} ({heroPct}%)
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[var(--bp-divider)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--md-sys-color-primary-container)] transition-all duration-500"
                  style={{ width: `${heroPct}%` }}
                />
              </div>
            </div>

            {/* CTAs */}
            <div className="pt-1 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                data-focusable="true"
                onClick={() => handleMarkWatched(heroItem)}
                className="px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] text-[14px] font-semibold flex items-center gap-2 hover:brightness-110 liquid-spring shadow-[inset_0_1px_0_0_rgba(255,255,255,0.35)]"
              >
                <span className="material-symbols-rounded text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">
                  check_circle
                </span>
                <span>Watched S{heroItem.season}E{heroItem.episode}</span>
              </button>

              {heroItem.primaryPlaylist && (
                <button
                  type="button"
                  data-focusable="true"
                  onClick={() => setActiveCut({ showId: heroItem.show.id, playlist: heroItem.primaryPlaylist! })}
                  className="px-4 py-2.5 rounded-full glass-tier-2 text-[var(--md-sys-color-on-surface)] text-[14px] font-semibold flex items-center gap-1.5 hover:bg-[var(--bp-surface-hover)] liquid-spring"
                >
                  <span className="material-symbols-rounded text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }} aria-hidden="true">
                    play_arrow
                  </span>
                  <span>Playlist</span>
                </button>
              )}

              <Link
                href={`/show/${heroItem.show.id}`}
                data-focusable="true"
                className="px-4 py-2.5 rounded-full glass-tier-2 text-[var(--md-sys-color-on-surface)] text-[14px] font-semibold hover:bg-[var(--bp-surface-hover)] liquid-spring"
              >
                Details
              </Link>
            </div>
          </div>
        </div>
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
    </section>
  );
}
