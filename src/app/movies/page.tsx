"use client";

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '@/store/useStore';
import TopNav from '@/components/TopNav';
import FilterSortSheet from '@/components/FilterSortSheet';
import { getImageUrl, getMediaKey } from '@/lib/utils';
import ForYouRecommendations from '@/components/ForYouRecommendations';
import SwipeableActionCard from '@/components/ui/SwipeableActionCard';
import LibraryOverflowMenu from '@/components/LibraryOverflowMenu';
import { showAppToast } from '@/components/ui/ToastProvider';
import { triggerHaptic } from '@/lib/haptics';

const MovieRouletteModal = dynamic(() => import('@/components/MovieRouletteModal'), { ssr: false });

const MOVIE_SORT_OPTIONS = [
  { id: 'default', label: 'Recently Added' },
  { id: 'alpha', label: 'A–Z' },
  { id: 'unwatched_first', label: 'Unwatched First' },
] as const;

export default function MoviesWatchlistPage() {
  const [mounted, setMounted] = useState(false);
  const [showRoulette, setShowRoulette] = useState(false);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  const activeTab = useStore((state) => state.moviesActiveTab || 'watchlist');
  const setActiveTab = useStore((state) => state.setMoviesActiveTab);
  const sortMode = useStore((state) => state.moviesSortMode || 'default');
  const setMoviesSortMode = useStore((state) => state.setMoviesSortMode);
  const viewMode = useStore((state) => state.viewMode || 'card');
  const setViewMode = useStore((state) => state.setViewMode);

  const watchlistMap = useStore((state) => state.watchlist);
  const watchedMovies = useStore((state) => state.watchedMovies);
  const libraryStatuses = useStore((state) => state.libraryStatuses);
  const removeFromWatchlist = useStore((state) => state.removeFromWatchlist);
  const setLibraryStatus = useStore((state) => state.setLibraryStatus);
  const markMovieWatched = useStore((state) => state.markMovieWatched);

  useEffect(() => {
    setMounted(true);
  }, []);

  const allMovies = Object.values(watchlistMap || {}).filter((show) => show?.type === 'movie');
  const isMovieWatched = (id: number) => Boolean((watchedMovies || {})[id]);

  const sortFn = (a: (typeof allMovies)[0], b: (typeof allMovies)[0]): number => {
    if (sortMode === 'alpha') return a.name.localeCompare(b.name);
    if (sortMode === 'unwatched_first') {
      const aW = isMovieWatched(a.id) ? 1 : 0;
      const bW = isMovieWatched(b.id) ? 1 : 0;
      return aW - bW || a.name.localeCompare(b.name);
    }
    return (b.updatedAt || 0) - (a.updatedAt || 0);
  };

  const sortedMovies = allMovies.toSorted(sortFn);
  const activeMovies = sortedMovies.filter((m) => {
    if (isMovieWatched(m.id)) return false;
    const st = libraryStatuses[getMediaKey(m.id, 'movie')];
    return st !== 'on_hold' && st !== 'dropped';
  });
  const finishedMovies = sortedMovies.filter((m) => isMovieWatched(m.id));

  const handleToggleWatched = (movie: (typeof allMovies)[0]) => {
    const wasWatched = isMovieWatched(movie.id);
    triggerHaptic('success');
    markMovieWatched(movie.id);
    showAppToast(
      wasWatched ? `Unmarked ${movie.name}` : `Watched ${movie.name}`,
      'success',
      false,
      {
        label: 'Undo',
        onClick: () => markMovieWatched(movie.id, wasWatched),
      }
    );
  };

  const sortLabel = MOVIE_SORT_OPTIONS.find((s) => s.id === sortMode)?.label || 'Recently Added';
  const badgeText = mounted ? `${activeMovies.length} Watchlist` : undefined;

  return (
    <div className="min-h-screen pb-nav">
      <TopNav
        title="Movies"
        badge={badgeText}
        onFilterClick={() => {
          triggerHaptic('light');
          setFilterSheetOpen(true);
        }}
      />

      <div className="w-full max-w-7xl mx-auto px-4 md:px-8 pt-6 flex flex-col gap-7">
        {/* Page Header + Controls */}
        <section className="flex flex-col gap-4">
          <div className="hidden md:flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <h1 className="text-[32px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
                Movies
              </h1>
              {mounted && (
                <span className="px-3.5 py-1 rounded-full glass-tier-1 text-[12px] font-semibold text-[var(--md-sys-color-primary)] border border-[var(--md-sys-color-primary-container)]/30 tabular-nums">
                  {activeMovies.length} Watchlist
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              {mounted && activeMovies.length > 1 && (
                <button
                  type="button"
                  data-focusable="true"
                  onClick={() => {
                    triggerHaptic('light');
                    setShowRoulette(true);
                  }}
                  className="px-4 py-2 rounded-full glass-tier-1 flex items-center gap-2 text-[13px] font-semibold text-[var(--md-sys-color-primary)] hover:bg-[var(--bp-surface-hover)] liquid-spring"
                >
                  <span className="material-symbols-rounded text-[18px]">casino</span>
                  <span>Roulette</span>
                </button>
              )}
              <button
                type="button"
                data-focusable="true"
                onClick={() => {
                  triggerHaptic('light');
                  setFilterSheetOpen(true);
                }}
                className="px-4 py-2 rounded-full glass-tier-1 flex items-center gap-2 text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] hover:bg-[var(--bp-surface-hover)] liquid-spring"
              >
                <span className="material-symbols-rounded text-[18px] text-[var(--md-sys-color-primary)]">sort</span>
                <span>Sort: {sortLabel}</span>
              </button>
            </div>
          </div>

          {/* Full-pill Filter Chips */}
          <div className="chip-scroll flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setFilterSheetOpen(true);
                }}
                className="md:hidden shrink-0 px-4 py-2 rounded-full glass-tier-1 flex items-center gap-1.5 text-[13px] font-semibold min-h-11"
              >
                <span className="material-symbols-rounded text-[18px]">tune</span>
                Filter
              </button>
              <button
                type="button"
                data-focusable="true"
                aria-pressed={mounted ? activeTab === 'watchlist' : undefined}
                onClick={() => setActiveTab('watchlist')}
                className={`px-4 py-2 rounded-full text-[13px] font-semibold liquid-spring tabular-nums ${
                  mounted && activeTab === 'watchlist'
                    ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]'
                    : 'glass-tier-1 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                Watchlist ({mounted ? activeMovies.length : 0})
              </button>
              <button
                type="button"
                data-focusable="true"
                aria-pressed={mounted ? activeTab === 'watched' : undefined}
                onClick={() => setActiveTab('watched')}
                className={`px-4 py-2 rounded-full text-[13px] font-semibold liquid-spring tabular-nums ${
                  mounted && activeTab === 'watched'
                    ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]'
                    : 'glass-tier-1 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                Watched ({mounted ? finishedMovies.length : 0})
              </button>
            </div>

            {mounted && activeMovies.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setShowRoulette(true);
                }}
                className="md:hidden px-3.5 py-2 rounded-full glass-tier-1 flex items-center gap-1.5 text-[12px] font-semibold text-[var(--md-sys-color-primary)] liquid-spring"
              >
                <span className="material-symbols-rounded text-[16px]">casino</span>
                <span>Spin Pick</span>
              </button>
            )}
          </div>
        </section>

        {!mounted ? (
          <div className="flex flex-col gap-5">
            <div className="h-[300px] rounded-[2rem] bg-[var(--bp-surface-subtle)] animate-pulse" />
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="aspect-[2/3] rounded-[2rem] bg-[var(--bp-surface-subtle)] animate-pulse" />
              ))}
            </div>
          </div>
        ) : (
          <>
            {(() => {
              const currentList = activeTab === 'watchlist' ? activeMovies : finishedMovies;
              if (currentList.length === 0) {
                return (
                  <div className="glass-tier-1 rounded-[2rem] p-8 my-4 text-center flex flex-col items-center gap-3">
                    <div className="w-16 h-16 rounded-full bg-[var(--md-sys-color-primary-container)]/15 border border-[var(--md-sys-color-primary-container)]/35 flex items-center justify-center text-[var(--md-sys-color-primary)] mb-1">
                      <span className="material-symbols-rounded text-[32px]">movie</span>
                    </div>
                    <h3 className="text-[20px] font-bold text-[var(--md-sys-color-on-surface)]">
                      {activeTab === 'watchlist' ? 'No Active Movies!' : 'No Watched Movies Yet!'}
                    </h3>
                    <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] max-w-xs leading-relaxed">
                      {activeTab === 'watchlist'
                        ? 'Start building your movie watchlist to keep track of films you want to watch.'
                        : 'Mark movies as watched to save them in your completed history.'}
                    </p>
                    <Link
                      href="/discover?type=movie"
                      data-focusable="true"
                      className="mt-2 px-6 py-2.5 bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] rounded-full font-bold text-[13px] hover:brightness-110 liquid-spring shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
                    >
                      + Discover Movies
                    </Link>
                  </div>
                );
              }

              const heroPick = activeTab === 'watchlist' ? currentList[0] : null;
              const remainingList = heroPick ? currentList.slice(1) : currentList;

              return (
                <div className="flex flex-col gap-7">
                  {/* Featured Spotlight Hero Glass Card */}
                  {heroPick && (
                    <section className="relative rounded-[2rem] overflow-hidden glass-tier-1 p-5 sm:p-8 flex flex-col lg:flex-row gap-6 lg:gap-8 items-center">
                      <div className="absolute inset-0 z-0 opacity-30 pointer-events-none">
                        <Image
                          src={getImageUrl(heroPick.backdrop_path || heroPick.poster_path, 'w780')}
                          alt={heroPick.name}
                          fill
                          priority
                          sizes="(max-width: 1280px) 100vw, 1200px"
                          className="object-cover object-[50%_20%]"
                        />
                        <div className="absolute inset-0 bg-gradient-to-r from-[var(--md-sys-color-surface-container-lowest)] via-[var(--md-sys-color-surface-container-lowest)]/80 to-transparent" />
                      </div>

                      {/* Poster */}
                      <Link
                        href={`/movie/${heroPick.id}`}
                        className="relative z-10 w-36 sm:w-48 shrink-0 rounded-[1rem] overflow-hidden shadow-2xl ring-1 ring-[var(--bp-divider)]"
                      >
                        <Image
                          src={getImageUrl(heroPick.poster_path, 'w500')}
                          alt={heroPick.name}
                          width={192}
                          height={288}
                          className="w-full aspect-[2/3] object-cover"
                        />
                      </Link>

                      {/* Details */}
                      <div className="relative z-10 flex flex-col gap-3.5 flex-1 min-w-0 w-full">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-3 py-1 rounded-full bg-[var(--md-sys-color-primary-container)]/20 border border-[var(--md-sys-color-primary-container)]/40 text-[var(--md-sys-color-primary)] text-[11px] font-bold uppercase tracking-wider">
                            Featured Spotlight
                          </span>
                          {heroPick.runtime ? (
                            <span className="px-3 py-1 rounded-full glass-tier-2 text-[11px] font-semibold text-[var(--md-sys-color-on-surface)] tabular-nums">
                              {Math.floor(heroPick.runtime / 60)}h {heroPick.runtime % 60}m
                            </span>
                          ) : null}
                        </div>

                        <Link href={`/movie/${heroPick.id}`} data-focusable="true">
                          <h2 className="text-2xl sm:text-4xl font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight leading-tight hover:text-[var(--md-sys-color-primary)] transition-colors">
                            {heroPick.name}
                          </h2>
                        </Link>

                        <div className="flex flex-wrap items-center gap-2.5 text-[14px] text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                          {heroPick.genres && heroPick.genres.length > 0 && (
                            <span>{heroPick.genres.slice(0, 3).map((g) => g.name).join(' · ')}</span>
                          )}
                          {heroPick.vote_average ? (
                            <>
                              <span>·</span>
                              <span className="flex items-center gap-1 text-[var(--md-sys-color-primary)] font-semibold">
                                <span>★</span>
                                <span>{heroPick.vote_average.toFixed(1)} TMDB</span>
                              </span>
                            </>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <button
                            type="button"
                            data-focusable="true"
                            onClick={() => handleToggleWatched(heroPick)}
                            className="px-6 py-3 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] text-[14px] font-semibold flex items-center gap-2 hover:brightness-110 liquid-spring shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
                          >
                            <span className="material-symbols-rounded text-[18px]">check_circle</span>
                            <span>Mark Watched</span>
                          </button>

                          <Link
                            href={`/movie/${heroPick.id}`}
                            data-focusable="true"
                            className="px-5 py-3 rounded-full glass-tier-2 text-[var(--md-sys-color-on-surface)] text-[14px] font-semibold flex items-center gap-2 hover:bg-[var(--bp-surface-hover)] liquid-spring"
                          >
                            <span className="material-symbols-rounded text-[18px]">info</span>
                            <span>Details</span>
                          </Link>
                        </div>
                      </div>
                    </section>
                  )}

                  {/* Movie Grid / List */}
                  {remainingList.length > 0 && (
                    <section className="flex flex-col gap-5">
                      <div className="flex items-center justify-between">
                        <h2 className="text-[20px] font-semibold text-[var(--md-sys-color-on-surface)] tracking-tight">
                          {activeTab === 'watchlist' ? 'Your Movie Watchlist' : 'Watched History'}
                        </h2>
                        <span className="text-[13px] font-semibold text-[var(--md-sys-color-primary)] tabular-nums">
                          {remainingList.length} {remainingList.length === 1 ? 'film' : 'films'}
                        </span>
                      </div>

                      {viewMode === 'grid' ? (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-5">
                          {remainingList.map((show) => (
                            <article
                              key={show.id}
                              className="glass-tier-1 rounded-[2rem] p-3 flex flex-col gap-3 group hover:bg-[var(--bp-surface-hover)] liquid-spring"
                            >
                              <Link
                                href={`/movie/${show.id}`}
                                data-focusable="true"
                                className="relative rounded-[1rem] overflow-hidden aspect-[2/3] bg-[var(--md-sys-color-surface-container-highest)]"
                              >
                                <Image
                                  src={getImageUrl(show.poster_path, 'w342')}
                                  alt={show.name}
                                  fill
                                  sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 250px"
                                  className="object-cover group-hover:scale-105 transition-transform duration-500"
                                />
                                {show.vote_average ? (
                                  <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full glass-tier-2 text-[12px] font-semibold text-[var(--md-sys-color-primary)] flex items-center gap-1 tabular-nums">
                                    <span>★</span>
                                    <span>{show.vote_average.toFixed(1)}</span>
                                  </div>
                                ) : null}
                              </Link>
                              <div className="px-1 flex items-center justify-between gap-2">
                                <Link href={`/movie/${show.id}`} className="min-w-0 flex-1">
                                  <h3 className="text-[15px] font-semibold text-[var(--md-sys-color-on-surface)] truncate group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                                    {show.name}
                                  </h3>
                                  <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                                    {show.genres?.[0]?.name || 'Movie'}
                                  </p>
                                </Link>
                                <div className="flex items-center gap-1 shrink-0">
                                  <LibraryOverflowMenu
                                    label={`Actions for ${show.name}`}
                                    actions={[
                                      {
                                        label: 'Hold',
                                        icon: 'pause_circle',
                                        tone: 'warning',
                                        onClick: () => {
                                          setLibraryStatus(show.id, 'movie', 'on_hold');
                                          showAppToast(`${show.name} moved to On Hold`, 'info');
                                        },
                                      },
                                      {
                                        label: 'Drop',
                                        icon: 'block',
                                        tone: 'danger',
                                        onClick: () => {
                                          setLibraryStatus(show.id, 'movie', 'dropped');
                                          showAppToast(`${show.name} moved to Dropped`, 'info');
                                        },
                                      },
                                      {
                                        label: 'Remove',
                                        icon: 'delete',
                                        tone: 'danger',
                                        onClick: () => removeFromWatchlist(show.id, 'movie'),
                                      },
                                    ]}
                                  />
                                  <button
                                    type="button"
                                    data-focusable="true"
                                    onClick={() => handleToggleWatched(show)}
                                    aria-label={isMovieWatched(show.id) ? `Unmark ${show.name}` : `Mark ${show.name} watched`}
                                    className={`w-11 h-11 rounded-full flex items-center justify-center liquid-spring shrink-0 ${
                                      isMovieWatched(show.id)
                                        ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)]'
                                        : 'glass-tier-2 text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-primary-container)] hover:text-[var(--md-sys-color-on-primary-fixed)]'
                                    }`}
                                  >
                                    <span className="material-symbols-rounded text-[18px]" aria-hidden="true">
                                      {isMovieWatched(show.id) ? 'check' : 'add'}
                                    </span>
                                  </button>
                                </div>
                              </div>
                            </article>
                          ))}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          <AnimatePresence>
                            {remainingList.map((show) => (
                              <motion.div
                                key={show.id}
                                layout
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.92 }}
                                transition={{ duration: 0.22 }}
                              >
                                <SwipeableActionCard
                                  roundedClassName="rounded-[1.5rem]"
                                  onSwipeRight={() => handleToggleWatched(show)}
                                  rightLabel={isMovieWatched(show.id) ? 'Unwatch' : 'Watched'}
                                  leftActions={[
                                    {
                                      label: 'Remove',
                                      icon: 'delete',
                                      tone: 'danger',
                                      onClick: () => removeFromWatchlist(show.id, 'movie'),
                                    },
                                  ]}
                                >
                                  <div className="glass-tier-1 rounded-[1.5rem] overflow-hidden flex group hover:bg-[var(--bp-surface-hover)] transition-colors">
                                    <Link
                                      href={`/movie/${show.id}`}
                                      data-focusable="true"
                                      className="w-24 sm:w-28 relative flex-shrink-0 bg-[var(--md-sys-color-surface-container-highest)]"
                                    >
                                      <Image
                                        src={getImageUrl(show.poster_path, 'w185')}
                                        alt={show.name}
                                        fill
                                        sizes="112px"
                                        className="object-cover group-hover:scale-105 transition-transform duration-300"
                                      />
                                    </Link>

                                    <div className="flex-1 flex items-center justify-between p-4 gap-3 min-w-0">
                                      <Link
                                        href={`/movie/${show.id}`}
                                        data-focusable="true"
                                        className="flex-1 min-w-0"
                                      >
                                        <h3 className="font-semibold text-[var(--md-sys-color-on-surface)] text-[16px] leading-tight truncate group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                                          {show.name}
                                        </h3>
                                        <p className="text-[12px] text-[var(--md-sys-color-primary)] font-semibold mt-1">
                                          {show.genres?.[0]?.name || 'Movie'}
                                          {show.runtime ? ` · ${show.runtime}m` : ''}
                                        </p>
                                        <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                                          {isMovieWatched(show.id) ? '✓ Watched' : 'Ready to watch'}
                                        </p>
                                      </Link>

                                      <div className="flex flex-col gap-2 shrink-0 items-end">
                                        <LibraryOverflowMenu
                                          label={`Actions for ${show.name}`}
                                          actions={[
                                            {
                                              label: 'Hold',
                                              icon: 'pause_circle',
                                              tone: 'warning',
                                              onClick: () => {
                                                setLibraryStatus(show.id, 'movie', 'on_hold');
                                                showAppToast(`${show.name} moved to On Hold`, 'info');
                                              },
                                            },
                                            {
                                              label: 'Drop',
                                              icon: 'block',
                                              tone: 'danger',
                                              onClick: () => {
                                                setLibraryStatus(show.id, 'movie', 'dropped');
                                                showAppToast(`${show.name} moved to Dropped`, 'info');
                                              },
                                            },
                                            {
                                              label: 'Remove',
                                              icon: 'delete',
                                              tone: 'danger',
                                              onClick: () => removeFromWatchlist(show.id, 'movie'),
                                            },
                                          ]}
                                        />
                                        <button
                                          type="button"
                                          data-focusable="true"
                                          onClick={() => handleToggleWatched(show)}
                                          aria-label={isMovieWatched(show.id) ? `Unmark ${show.name}` : `Mark ${show.name} watched`}
                                          className={`w-11 h-11 rounded-full flex justify-center items-center liquid-spring ${
                                            isMovieWatched(show.id)
                                              ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)]'
                                              : 'glass-tier-2 text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-primary-container)] hover:text-[var(--md-sys-color-on-primary-fixed)]'
                                          }`}
                                        >
                                          <span className="material-symbols-rounded text-[20px]" aria-hidden="true">
                                            {isMovieWatched(show.id) ? 'check' : 'add'}
                                          </span>
                                        </button>
                                        <button
                                          type="button"
                                          data-focusable="true"
                                          onClick={() => {
                                            removeFromWatchlist(show.id, 'movie');
                                            showAppToast(`Removed ${show.name} from watchlist`, 'info', false, {
                                              label: 'Undo',
                                              onClick: () => useStore.getState().addToWatchlist(show),
                                            });
                                          }}
                                          aria-label={`Remove ${show.name} from watchlist`}
                                          className="hidden sm:flex w-10 h-10 glass-tier-2 rounded-full justify-center items-center text-[var(--md-sys-color-on-surface-variant)] hover:bg-rose-500/80 hover:text-white transition-all"
                                        >
                                          <span className="material-symbols-rounded text-[18px]">close</span>
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                </SwipeableActionCard>
                              </motion.div>
                            ))}
                          </AnimatePresence>
                        </div>
                      )}
                    </section>
                  )}
                </div>
              );
            })()}
            <ForYouRecommendations type="movie" />
          </>
        )}
      </div>

      <FilterSortSheet
        open={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        title="Filter & Sort Movies"
        sortOptions={MOVIE_SORT_OPTIONS}
        sortValue={sortMode}
        onSortChange={(id) => setMoviesSortMode(id)}
        viewMode={viewMode}
        onViewModeChange={(mode) => setViewMode(mode)}
        onReset={() => {
          setMoviesSortMode('default');
          setViewMode('card');
        }}
      />

      {showRoulette && <MovieRouletteModal onClose={() => setShowRoulette(false)} />}
    </div>
  );
}
