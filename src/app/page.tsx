"use client";

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { X, Tv, CheckCircle2, Plus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '@/store/useStore';
import ForYouRecommendations from '@/components/ForYouRecommendations';
import UpcomingTab from '@/components/UpcomingTab';
import UpNextDeck from '@/components/UpNextDeck';
import {
  canonicalEpisodeId,
  computeNextEpisode,
  dedupeWatchedEpisodes,
  getImageUrl,
  getMediaKey,
} from '@/lib/utils';

export default function WatchlistPage() {
  const [mounted, setMounted] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'active' | 'all' | 'plan_to_watch' | 'on_hold' | 'dropped' | 'completed'>('active');
  const activeTab = useStore((state) => state.showsActiveTab || 'watchlist');
  const setActiveTab = useStore((state) => state.setShowsActiveTab);
  const sortMode = useStore((state) => state.showsSortMode || 'default');
  const setSortMode = useStore((state) => state.setShowsSortMode);
  const viewMode = useStore((state) => state.viewMode || 'card');
  const setViewMode = useStore((state) => state.setViewMode);
  const watchlistMap = useStore((state) => state.watchlist);
  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const libraryStatuses = useStore((state) => state.libraryStatuses);
  const removeFromWatchlist = useStore((state) => state.removeFromWatchlist);
  const toggleEpisodeWatched = useStore((state) => state.toggleEpisodeWatched);

  useEffect(() => {
    setMounted(true);
  }, []);

  const allTvShows = Object.values(watchlistMap || {}).filter((show) => show?.type === 'tv');

  const sortShows = (shows: typeof allTvShows) => {
    if (sortMode === 'alpha') {
      return shows.toSorted((a, b) => a.name.localeCompare(b.name));
    }
    if (sortMode === 'progress') {
      return shows.toSorted((a, b) => {
        const aPct = a.number_of_episodes
          ? dedupeWatchedEpisodes(watchedEpisodes[a.id]).length / a.number_of_episodes
          : 0;
        const bPct = b.number_of_episodes
          ? dedupeWatchedEpisodes(watchedEpisodes[b.id]).length / b.number_of_episodes
          : 0;
        return bPct - aPct;
      });
    }
    return shows.toSorted((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  };

  const rawActive = allTvShows.filter((show) => {
    const status = libraryStatuses[getMediaKey(show.id, 'tv')];
    if (statusFilter === 'all') return true;
    if (statusFilter === 'plan_to_watch' || statusFilter === 'on_hold' || statusFilter === 'dropped' || statusFilter === 'completed') {
      return status === statusFilter;
    }
    if (status === 'on_hold' || status === 'dropped' || status === 'plan_to_watch') return false;
    const w = dedupeWatchedEpisodes(watchedEpisodes[show.id]);
    const next = computeNextEpisode(show.seasons, w);
    return !next.isCaughtUp && !(show.number_of_episodes && show.number_of_episodes > 0 && w.length >= show.number_of_episodes);
  });

  const rawFinished = allTvShows.filter((show) => {
    const w = dedupeWatchedEpisodes(watchedEpisodes[show.id]);
    const next = computeNextEpisode(show.seasons, w);
    return next.isCaughtUp || Boolean(show.number_of_episodes && show.number_of_episodes > 0 && w.length >= show.number_of_episodes);
  });

  const activeShows = sortShows(rawActive);
  const finishedShows = sortShows(rawFinished);

  const sortLabels = { default: 'Recent', alpha: 'A–Z', progress: 'Progress' };
  const cycleSort = () => {
    const modes = ['default', 'alpha', 'progress'] as const;
    const currentIndex = modes.indexOf(sortMode as any);
    const nextMode = modes[(currentIndex + 1) % modes.length];
    setSortMode(nextMode);
  };

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-background)] pb-32">
      <div className="sticky top-0 z-40 bg-[var(--md-sys-color-surface)]/90 backdrop-blur-md pt-[env(safe-area-inset-top)] shadow-sm border-b border-[var(--md-sys-color-outline-variant)]">
        <div className="max-w-7xl mx-auto px-4 pt-3 pb-2 flex justify-between items-center gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-xl sm:text-2xl font-medium text-[var(--md-sys-color-on-surface)] truncate">Shows</h1>
            {mounted && (
              <span className="whitespace-nowrap text-[11px] sm:text-[12px] font-medium bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] px-2 py-0.5 rounded-[8px]">
                {activeShows.length} Active
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
            <div className="flex md:hidden items-center">
              <Link
                href="/search"
                aria-label="Search"
                className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)]"
              >
                <span className="material-symbols-rounded text-[20px]">search</span>
              </Link>
              <Link
                href="/notifications"
                aria-label="Notifications"
                className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)]"
              >
                <span className="material-symbols-rounded text-[20px]">notifications</span>
              </Link>
              <Link
                href="/settings"
                aria-label="Settings"
                className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-high)]"
              >
                <span className="material-symbols-rounded text-[20px]">settings</span>
              </Link>
            </div>
            <div className="hidden md:flex items-center gap-2">
              <div className="bg-[var(--md-sys-color-surface-container-high)] p-0.5 rounded-full flex gap-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('card')}
                  aria-label="Detailed Cards View"
                  className={`p-2 rounded-full transition-all flex items-center justify-center ${
                    viewMode === 'card'
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                      : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-highest)]'
                  }`}
                  title="Detailed Cards View"
                >
                  <span className="material-symbols-rounded text-[18px]">view_list</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="Compact Poster Grid View"
                  className={`p-2 rounded-full transition-all flex items-center justify-center ${
                    viewMode === 'grid'
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                      : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-highest)]'
                  }`}
                  title="Compact Poster Grid View"
                >
                  <span className="material-symbols-rounded text-[18px]">grid_view</span>
                </button>
              </div>

              <button
                type="button"
                onClick={cycleSort}
                className="flex items-center gap-1 bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] text-[12px] font-medium px-3 py-2 rounded-full transition-colors border border-[var(--md-sys-color-outline-variant)] whitespace-nowrap"
                title="Change sort order"
              >
                <span className="material-symbols-rounded text-[16px]">swap_vert</span>
                {sortLabels[sortMode]}
              </button>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 pb-3 flex items-center justify-between md:justify-center gap-2">
          <div className="bg-[var(--md-sys-color-surface-container-high)] p-1 rounded-full flex gap-1 flex-1 md:flex-none md:w-80 relative border border-[var(--md-sys-color-outline-variant)]/50 min-w-0">
            <button
              type="button"
              onClick={() => setActiveTab('watchlist')}
              className={`flex-1 py-1.5 px-2 rounded-full text-[12px] sm:text-[14px] font-medium transition-colors relative z-10 text-center whitespace-nowrap ${
                activeTab === 'watchlist'
                  ? 'text-[var(--md-sys-color-on-primary)]'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              Watchlist
              {activeTab === 'watchlist' && (
                <motion.div
                  layoutId="shows-tab-pill"
                  className="absolute inset-0 bg-[var(--md-sys-color-primary)] rounded-full -z-10 shadow-sm"
                  transition={{ type: "spring", stiffness: 400, damping: 28 }}
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('upcoming')}
              className={`flex-1 py-1.5 px-2 rounded-full text-[12px] sm:text-[14px] font-medium transition-colors relative z-10 text-center whitespace-nowrap ${
                activeTab === 'upcoming'
                  ? 'text-[var(--md-sys-color-on-primary)]'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              New Releases
              {activeTab === 'upcoming' && (
                <motion.div
                  layoutId="shows-tab-pill"
                  className="absolute inset-0 bg-[var(--md-sys-color-primary)] rounded-full shadow-md -z-10"
                  transition={{ type: "spring", stiffness: 400, damping: 28 }}
                />
              )}
            </button>
          </div>

          <div className="flex md:hidden items-center gap-1.5 flex-shrink-0">
            <div className="bg-[var(--md-sys-color-surface-container-high)] p-0.5 rounded-full flex gap-0.5">
              <button
                type="button"
                onClick={() => setViewMode('card')}
                aria-label="Detailed Cards View"
                className={`p-1.5 rounded-full transition-all flex items-center justify-center ${
                  viewMode === 'card'
                    ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                    : 'text-[var(--md-sys-color-on-surface-variant)]'
                }`}
              >
                <span className="material-symbols-rounded text-[16px]">view_list</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                aria-label="Compact Poster Grid View"
                className={`p-1.5 rounded-full transition-all flex items-center justify-center ${
                  viewMode === 'grid'
                    ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                    : 'text-[var(--md-sys-color-on-surface-variant)]'
                }`}
              >
                <span className="material-symbols-rounded text-[16px]">grid_view</span>
              </button>
            </div>

            <button
              type="button"
              onClick={cycleSort}
              aria-label="Change sort order"
              className="flex items-center gap-1 bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] text-[11px] font-medium px-2.5 py-1.5 rounded-full border border-[var(--md-sys-color-outline-variant)] whitespace-nowrap"
            >
              <span className="material-symbols-rounded text-[15px]">swap_vert</span>
              {sortLabels[sortMode]}
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto">
        {activeTab === 'watchlist' && mounted && <UpNextDeck />}

        {activeTab === 'watchlist' && mounted && allTvShows.length > 0 && (
          <div className="px-4 pt-1 flex gap-2 overflow-x-auto hide-scrollbar">
            {([
              { id: 'active', label: 'Watching' },
              { id: 'plan_to_watch', label: 'Plan to Watch' },
              { id: 'on_hold', label: 'On Hold' },
              { id: 'dropped', label: 'Dropped' },
              { id: 'completed', label: 'Completed' },
              { id: 'all', label: 'All Shows' },
            ] as const).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setStatusFilter(chip.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors ${
                  statusFilter === chip.id
                    ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] border-[var(--md-sys-color-primary)]/40'
                    : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)]/40 hover:text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        )}

        <div className="px-4 py-4 flex flex-col gap-4">
          {!mounted ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 py-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-32 rounded-2xl bg-[var(--md-sys-color-surface-container)] animate-pulse"
                />
              ))}
            </div>
          ) : (
            <>
              {activeTab === 'upcoming' ? (
                <UpcomingTab showIds={allTvShows.map((s) => s.id)} />
              ) : viewMode === 'grid' ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
                  {activeShows.map((show) => {
                    const showWatched = dedupeWatchedEpisodes(watchedEpisodes[show.id]);
                    const totalWatched = showWatched.length;
                    const totalEpisodes = show.number_of_episodes || 0;
                    const progressPercent =
                      totalEpisodes > 0
                        ? Math.min(100, Math.round((totalWatched / totalEpisodes) * 100))
                        : 0;
                    const next = computeNextEpisode(show.seasons, showWatched);
                    const nextId = canonicalEpisodeId(next.season, next.episode);

                    return (
                      <div
                        key={show.id}
                        className="group relative flex flex-col rounded-xl overflow-hidden bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] shadow-md"
                      >
                        <Link
                          href={`/show/${show.id}`}
                          className="aspect-[2/3] relative w-full bg-[var(--md-sys-color-surface-container-highest)] overflow-hidden"
                        >
                          <Image
                            src={getImageUrl(show.poster_path)}
                            alt={show.name}
                            fill
                            sizes="(max-width: 640px) 33vw, (max-width: 1024px) 20vw, 180px"
                            className="object-cover group-hover:scale-105 transition-transform duration-[var(--motion-duration-medium2)]"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />

                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              toggleEpisodeWatched(show.id, {
                                id: nextId,
                                season: next.season,
                                episode: next.episode,
                              });
                            }}
                            aria-label={`Mark ${show.name} S${String(next.season).padStart(2, '0')}E${String(next.episode).padStart(2, '0')} watched`}
                            title={`Mark S${String(next.season).padStart(2, '0')}E${String(next.episode).padStart(2, '0')} watched`}
                            className="absolute top-2 right-2 w-9 h-9 rounded-full bg-emerald-500 text-black flex items-center justify-center shadow-lg shadow-emerald-500/30 opacity-95 hover:scale-110 active:scale-95 transition-all"
                          >
                            <Plus className="w-4 h-4 stroke-[3]" />
                          </button>

                          <div className="absolute bottom-2 left-2 right-2">
                            <span className="text-[10px] font-black text-[var(--md-sys-color-primary)] uppercase tracking-wider block truncate">
                              S{String(next.season).padStart(2, '0')}E{String(next.episode).padStart(2, '0')}
                            </span>
                          </div>
                        </Link>

                        <div className="p-2 flex flex-col justify-between flex-1">
                          <Link
                            href={`/show/${show.id}`}
                            className="font-bold text-[var(--md-sys-color-on-surface)] text-xs leading-tight line-clamp-1 group-hover:text-[var(--md-sys-color-primary)] transition-colors"
                          >
                            {show.name}
                          </Link>
                          {totalEpisodes > 0 && (
                            <div className="w-full bg-[var(--md-sys-color-surface-container-highest)] h-1 rounded-full overflow-hidden mt-1.5">
                              <div
                                className="bg-[var(--md-sys-color-primary)] h-full transition-all"
                                style={{ width: `${progressPercent}%` }}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <AnimatePresence>
                    {activeShows.map((show) => {
                      const showWatched = dedupeWatchedEpisodes(watchedEpisodes[show.id]);
                      const totalWatched = showWatched.length;
                      const totalEpisodes = show.number_of_episodes || 0;
                      const progressPercent =
                        totalEpisodes > 0
                          ? Math.min(100, Math.round((totalWatched / totalEpisodes) * 100))
                          : 0;

                      const next = computeNextEpisode(show.seasons, showWatched);
                      const nextId = canonicalEpisodeId(next.season, next.episode);
                      const nextEpisodeStr = `Next: S${String(next.season).padStart(2, '0')}E${String(next.episode).padStart(2, '0')}`;

                      return (
                        <motion.div
                          key={show.id}
                          layout
                          initial={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.9, x: -100 }}
                          transition={{ duration: 0.3 }}
                          className="bg-[var(--md-sys-color-surface-container)]/60 backdrop-blur-md rounded-2xl overflow-hidden flex shadow-xl border border-[var(--md-sys-color-outline-variant)] group"
                        >
                          <Link
                            href={`/show/${show.id}`}
                            className="w-28 relative flex-shrink-0 bg-[var(--md-sys-color-surface-container-highest)]"
                          >
                            <Image
                              src={getImageUrl(show.poster_path)}
                              alt={show.name}
                              fill
                              sizes="112px"
                              className="object-cover group-hover:scale-105 transition-transform duration-[var(--motion-duration-long2)]"
                            />
                          </Link>

                          <div className="flex-1 flex flex-col min-w-0">
                            <div className="p-4 flex gap-3 h-full">
                              <Link
                                href={`/show/${show.id}`}
                                className="flex-1 min-w-0 flex flex-col justify-center"
                              >
                                <h3 className="font-bold text-[var(--md-sys-color-on-surface)] text-base leading-tight truncate">
                                  {show.name}
                                </h3>
                                <p className="text-[11px] tracking-wide uppercase text-[var(--md-sys-color-primary)] font-semibold mt-1.5">
                                  {nextEpisodeStr}
                                </p>
                                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium truncate mt-0.5">
                                  {totalWatched} Episodes Watched
                                </p>
                              </Link>

                              <div className="flex flex-col gap-2 flex-shrink-0 self-center">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    toggleEpisodeWatched(show.id, {
                                      id: nextId,
                                      season: next.season,
                                      episode: next.episode,
                                    });
                                  }}
                                  aria-label={`Mark ${show.name} S${String(next.season).padStart(2, '0')}E${String(next.episode).padStart(2, '0')} watched`}
                                  title={`Mark S${String(next.season).padStart(2, '0')}E${String(next.episode).padStart(2, '0')} watched`}
                                  className="w-11 h-11 bg-[var(--md-sys-color-primary)]/15 rounded-full flex justify-center items-center border border-[var(--md-sys-color-primary)]/30 text-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] hover:text-[var(--md-sys-color-on-primary)] transition-all"
                                >
                                  <CheckCircle2 className="w-5 h-5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    removeFromWatchlist(show.id, 'tv');
                                  }}
                                  aria-label={`Remove ${show.name} from watchlist`}
                                  className="w-11 h-11 bg-[var(--md-sys-color-surface-container-highest)] rounded-full flex justify-center items-center border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-red-500/80 hover:text-white hover:border-red-500 transition-all duration-[var(--motion-duration-medium2)]"
                                  title="Remove from watchlist"
                                >
                                  <X className="w-5 h-5" />
                                </button>
                              </div>
                            </div>

                            <div className="w-full bg-[var(--md-sys-color-surface-container-highest)] h-1 mt-auto">
                              <div
                                className="bg-[var(--md-sys-color-primary)] h-full transition-all duration-[var(--motion-duration-long2)]"
                                style={{ width: `${progressPercent}%` }}
                              />
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}

              {activeTab === 'watchlist' && activeShows.length === 0 && (
                <div className="ios-glass rounded-3xl p-8 my-6 text-center flex flex-col items-center gap-3 border border-[var(--md-sys-color-outline-variant)] shadow-2xl">
                  <div className="w-16 h-16 rounded-full bg-[var(--md-sys-color-primary)]/15 border border-[var(--md-sys-color-primary)]/30 flex items-center justify-center text-[var(--md-sys-color-primary)] mb-1 shadow-lg shadow-[var(--md-sys-color-primary)]/10">
                    <Tv className="w-8 h-8" />
                  </div>
                  <h3 className="text-xl font-black text-[var(--md-sys-color-on-surface)]">
                    You&apos;re All Caught Up!
                  </h3>
                  <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-xs leading-relaxed">
                    You have completed all active shows in your watchlist.
                  </p>
                  <Link
                    href="/discover"
                    className="mt-3 px-6 py-3 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] rounded-full font-black text-sm transition-all shadow-lg shadow-[var(--md-sys-color-primary)]/20 hover:opacity-90 active:scale-95"
                  >
                    + Discover Trending Shows
                  </Link>
                </div>
              )}

              {activeTab === 'watchlist' && finishedShows.length > 0 && (
                <div className="mt-8">
                  <div className="flex items-center gap-4 mb-6">
                    <div className="h-px bg-[var(--md-sys-color-surface-container-highest)] flex-1" />
                    <h2 className="text-sm font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-widest">
                      Finished / Caught Up
                    </h2>
                    <div className="h-px bg-[var(--md-sys-color-surface-container-highest)] flex-1" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {finishedShows.map((show) => {
                      const totalWatched = dedupeWatchedEpisodes(watchedEpisodes[show.id]).length;

                      return (
                        <motion.div
                          key={show.id}
                          layout
                          initial={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.9, x: -100 }}
                          transition={{ duration: 0.3 }}
                          className="bg-[var(--md-sys-color-surface-container)]/40 backdrop-blur-md rounded-2xl overflow-hidden flex border border-[var(--md-sys-color-outline-variant)] group opacity-85 hover:opacity-100 transition-opacity"
                        >
                          <Link
                            href={`/show/${show.id}`}
                            className="w-20 relative flex-shrink-0 bg-[var(--md-sys-color-surface-container-highest)] grayscale group-hover:grayscale-0 transition-all duration-[var(--motion-duration-long2)]"
                          >
                            <Image
                              src={getImageUrl(show.poster_path)}
                              alt={show.name}
                              fill
                              sizes="80px"
                              className="object-cover"
                            />
                          </Link>

                          <div className="flex-1 flex flex-col justify-center p-4 min-w-0">
                            <div className="flex justify-between items-center gap-2">
                              <Link href={`/show/${show.id}`} className="flex-1 min-w-0">
                                <h3 className="font-bold text-[var(--md-sys-color-on-surface)] text-base leading-tight truncate">
                                  {show.name}
                                </h3>
                                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium truncate mt-1">
                                  {totalWatched} Episodes • Completed
                                </p>
                              </Link>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  removeFromWatchlist(show.id, 'tv');
                                }}
                                aria-label={`Remove ${show.name} from watchlist`}
                                className="w-10 h-10 bg-[var(--md-sys-color-surface-container-highest)] rounded-full flex justify-center items-center flex-shrink-0 border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-red-500/80 hover:text-white hover:border-red-500 transition-all duration-[var(--motion-duration-medium2)]"
                                title="Remove from watchlist"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              )}

              <ForYouRecommendations type="tv" />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
