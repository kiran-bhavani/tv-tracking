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
      {/* Framed Cinema Stage Hero */}
      <div className={`relative overflow-hidden min-h-[340px] sm:min-h-[400px] flex items-end rounded-2xl bg-[#050507] border border-[var(--bp-glass-border)] shadow-xl ${embedded ? 'h-full' : ''}`}>
        <AnimatePresence mode="wait">
          <motion.div
            key={`${heroItem.show.id}-${stageImage || 'none'}`}
            initial={{ opacity: 0.35, scale: 1.03 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0.25 }}
            transition={{ duration: 0.45 }}
            className="absolute inset-0"
          >
            <Image
              src={heroBackdrop}
              alt={heroItem.show.name}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 1400px"
              className={`object-cover object-[50%_25%] ${hideSpoilers && episodeMeta?.still_path ? 'blur-md scale-105' : ''}`}
            />
          </motion.div>
        </AnimatePresence>

        {/* Cinematic Gradient Vignette + Subtle Film Grain */}
        <div className="absolute inset-0 cinema-grain pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050507] via-[#050507]/70 to-[#050507]/35" />
        <div className="hidden md:block absolute inset-0 bg-gradient-to-r from-[#050507]/90 via-[#050507]/45 to-transparent" />

        {/* Stage Content */}
        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-20 pb-6 flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div className="min-w-0 max-w-2xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-mono-tech text-[10px] font-bold uppercase tracking-wider bg-black/55 backdrop-blur-md text-[var(--md-sys-color-secondary)] border border-white/15">
                <span className="material-symbols-rounded text-[13px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                  bolt
                </span>
                Up Next
              </span>
              <span className="px-2.5 py-1 rounded-full font-mono-tech text-[11px] font-bold bg-black/55 backdrop-blur-md text-white border border-white/15">
                {epCode}
              </span>
              {episodeMeta?.runtime ? (
                <span className="font-mono-tech text-[11px] font-semibold text-white/75">
                  {episodeMeta.runtime}m
                </span>
              ) : null}
              {heroItem.remainingEps > 0 && (
                <span className="font-mono-tech text-[11px] font-semibold text-white/75">
                  · {heroItem.remainingEps} left
                </span>
              )}
            </div>

            <Link href={`/show/${heroItem.show.id}`} data-focusable="true" className="block group">
              <h2 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-[1.06] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                {heroItem.show.name}
              </h2>
            </Link>

            {episodeMeta?.name && (
              <p className="text-sm sm:text-base font-medium text-white/85 truncate">
                {hideSpoilers ? 'Episode title hidden by Spoiler Shield' : `“${episodeMeta.name}”`}
              </p>
            )}

            {/* Slim Progress Telemetry */}
            <div className="pt-1 flex items-center gap-3 max-w-xs">
              <div className="flex-1 h-1.5 rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#F43F5E] via-[#FB7185] to-[#38BDF8] transition-all duration-500"
                  style={{ width: `${heroPct}%` }}
                />
              </div>
              <span className="font-mono-tech text-[11px] font-bold text-white/85">{heroPct}%</span>
            </div>
          </div>

          {/* Split Action Pill + Hero Cycler */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              data-focusable="true"
              onClick={() => handleMarkWatched(heroItem)}
              className="h-11 px-5 rounded-full bg-[#E11D48] hover:bg-[#BE123C] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 shadow-lg shadow-[#E11D48]/35 active:scale-95 transition-all"
            >
              <span className="material-symbols-rounded text-[18px]" aria-hidden="true">check_circle</span>
              <span>
                Watched S{heroItem.season}E{heroItem.episode}
              </span>
            </button>

            {heroItem.primaryPlaylist && (
              <button
                type="button"
                data-focusable="true"
                onClick={() => setActiveCut({ showId: heroItem.show.id, playlist: heroItem.primaryPlaylist! })}
                className="h-11 px-4 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md border border-white/20 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors"
              >
                <span className="material-symbols-rounded text-[18px]" aria-hidden="true" style={{ fontVariationSettings: "'FILL' 1" }}>
                  play_arrow
                </span>
                Playlist
              </button>
            )}

            <Link
              href={`/show/${heroItem.show.id}`}
              data-focusable="true"
              className="h-11 px-4 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md border border-white/20 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>Details</span>
              <span className="material-symbols-rounded text-[16px]" aria-hidden="true">arrow_forward</span>
            </Link>

            {sortedUpNext.length > 1 && (
              <div className="flex items-center gap-1 bg-black/55 backdrop-blur-md border border-white/20 rounded-full p-1 ml-auto sm:ml-0">
                <button
                  type="button"
                  data-focusable="true"
                  onClick={() => setHeroIndex((prev) => (prev - 1 + sortedUpNext.length) % sortedUpNext.length)}
                  aria-label="Previous Up Next show"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white hover:bg-white/15 transition-colors"
                >
                  <span className="material-symbols-rounded text-[18px]">chevron_left</span>
                </button>
                <span className="font-mono-tech text-[10px] font-bold text-white/80 px-1">
                  {safeIndex + 1}/{sortedUpNext.length}
                </span>
                <button
                  type="button"
                  data-focusable="true"
                  onClick={() => setHeroIndex((prev) => (prev + 1) % sortedUpNext.length)}
                  aria-label="Next Up Next show"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-white hover:bg-white/15 transition-colors"
                >
                  <span className="material-symbols-rounded text-[18px]">chevron_right</span>
                </button>
              </div>
            )}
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
