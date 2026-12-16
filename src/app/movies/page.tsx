"use client";

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '@/store/useStore';
import { getImageUrl } from '@/lib/utils';
import ForYouRecommendations from '@/components/ForYouRecommendations';
import AccessibleModal from '@/components/ui/AccessibleModal';
import SwipeableActionCard from '@/components/ui/SwipeableActionCard';
import { showAppToast } from '@/components/ui/ToastProvider';
import { triggerHaptic } from '@/lib/haptics';

const MovieRouletteModal = dynamic(() => import('@/components/MovieRouletteModal'), { ssr: false });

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
  const removeFromWatchlist = useStore((state) => state.removeFromWatchlist);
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
  const activeMovies = sortedMovies.filter((m) => !isMovieWatched(m.id));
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

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-background)] pb-32 md:pb-12">
      {/* Single Clean 2027 Glass Header */}
      <header className="sticky top-0 z-40 bg-[var(--bp-header-scrim)] backdrop-blur-2xl border-b border-[var(--bp-glass-border)] pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto px-4 py-3 flex justify-between items-center gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--md-sys-color-on-surface)] truncate">
              Movies
            </h1>
            {mounted && (
              <span className="whitespace-nowrap text-[11px] font-bold tabular-nums bg-[var(--md-sys-color-secondary)]/15 text-[var(--md-sys-color-secondary)] border border-[var(--md-sys-color-secondary)]/25 px-2.5 py-0.5 rounded-full">
                {activeMovies.length} To Watch
              </span>
            )}
          </div>

          <div className="hidden md:flex items-center bg-[var(--bp-track-bg)] p-1 rounded-full border border-[var(--bp-glass-border)]">
            <button
              type="button"
              data-focusable="true"
              onClick={() => setActiveTab('watchlist')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                activeTab === 'watchlist'
                  ? 'bg-[var(--md-sys-color-primary)] text-white shadow-sm'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              To Watch ({mounted ? activeMovies.length : 0})
            </button>
            <button
              type="button"
              data-focusable="true"
              onClick={() => setActiveTab('watched')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all tabular-nums ${
                activeTab === 'watched'
                  ? 'bg-[var(--md-sys-color-primary)] text-white shadow-sm'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              Watched ({mounted ? finishedMovies.length : 0})
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {mounted && activeMovies.length > 0 && (
              <button
                type="button"
                data-focusable="true"
                onClick={() => {
                  triggerHaptic('light');
                  setShowRoulette(true);
                }}
                aria-label="Spin Movie Roulette"
                title="Pick a random movie to watch"
                className="w-10 h-10 rounded-full bg-[var(--md-sys-color-primary)]/15 border border-[var(--md-sys-color-primary)]/35 text-[var(--md-sys-color-primary)] flex items-center justify-center hover:bg-[var(--md-sys-color-primary)] hover:text-white transition-all active:scale-95"
              >
                <span className="material-symbols-rounded text-[19px]">casino</span>
              </button>
            )}

            <Link
              href="/community"
              data-focusable="true"
              aria-label="Community"
              className="w-9 h-9 rounded-full flex items-center justify-center bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface-variant)] transition-colors md:hidden"
            >
              <span className="material-symbols-rounded text-[18px]">forum</span>
            </Link>

            <Link
              href="/notifications"
              data-focusable="true"
              aria-label="Notifications"
              className="w-9 h-9 rounded-full flex items-center justify-center bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface-variant)] transition-colors md:hidden"
            >
              <span className="material-symbols-rounded text-[18px]">notifications</span>
            </Link>

            <Link
              href="/settings"
              data-focusable="true"
              aria-label="Settings"
              className="w-9 h-9 rounded-full flex items-center justify-center bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface-variant)] transition-colors md:hidden"
            >
              <span className="material-symbols-rounded text-[18px]">settings</span>
            </Link>

            <button
              type="button"
              data-focusable="true"
              onClick={() => {
                triggerHaptic('light');
                window.dispatchEvent(new CustomEvent('bp:open-search'));
              }}
              aria-label="Quick Search"
              className="hidden sm:flex items-center gap-1.5 h-10 px-3 rounded-full bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] transition-colors"
            >
              <span className="material-symbols-rounded text-[18px]">search</span>
              <span>Search...</span>
            </button>

            <button
              type="button"
              data-focusable="true"
              onClick={() => {
                triggerHaptic('light');
                setFilterSheetOpen(true);
              }}
              aria-label="Filter & View options"
              className="relative h-10 px-3 rounded-full flex items-center gap-1.5 bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors"
            >
              <span className="material-symbols-rounded text-[18px]">tune</span>
              <span className="hidden sm:inline">Filter</span>
              {sortMode !== 'default' && (
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--md-sys-color-primary)]" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Always-Visible To Watch | Watched Tabs */}
        <div className="md:hidden px-4 pb-2.5">
          <div className="grid grid-cols-2 bg-[var(--bp-track-bg)] p-1 rounded-full border border-[var(--bp-glass-border)]">
            <button
              type="button"
              onClick={() => setActiveTab('watchlist')}
              className={`py-1.5 px-3 rounded-full text-xs font-semibold transition-all tabular-nums ${
                activeTab === 'watchlist'
                  ? 'bg-[var(--md-sys-color-primary)] text-white shadow-sm'
                  : 'text-[var(--md-sys-color-on-surface-variant)]'
              }`}
            >
              To Watch ({mounted ? activeMovies.length : 0})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('watched')}
              className={`py-1.5 px-3 rounded-full text-xs font-semibold transition-all tabular-nums ${
                activeTab === 'watched'
                  ? 'bg-[var(--md-sys-color-primary)] text-white shadow-sm'
                  : 'text-[var(--md-sys-color-on-surface-variant)]'
              }`}
            >
              Watched ({mounted ? finishedMovies.length : 0})
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col gap-5">
        {!mounted ? (
          <div className="flex flex-col gap-5 py-2">
            <div className="h-[260px] sm:h-[320px] rounded-2xl bg-[var(--md-sys-color-surface-container)] animate-pulse" />
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  className="aspect-[2/3] rounded-xl bg-[var(--md-sys-color-surface-container)] animate-pulse"
                />
              ))}
            </div>
          </div>
        ) : (
          <>
            {(() => {
              const currentList = activeTab === 'watchlist' ? activeMovies : finishedMovies;
              if (currentList.length === 0) {
                return (
                  <div className="glass-panel specular-card rounded-2xl p-8 my-4 text-center flex flex-col items-center gap-3">
                    <div className="w-16 h-16 rounded-full bg-[var(--md-sys-color-primary)]/15 border border-[var(--md-sys-color-primary)]/30 flex items-center justify-center text-[var(--md-sys-color-primary)] mb-1">
                      <span className="material-symbols-rounded text-[32px]">movie</span>
                    </div>
                    <h3 className="text-xl font-bold text-[var(--md-sys-color-on-surface)]">
                      {activeTab === 'watchlist' ? 'No Active Movies!' : 'No Watched Movies Yet!'}
                    </h3>
                    <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-xs leading-relaxed">
                      {activeTab === 'watchlist'
                        ? 'Start building your movie watchlist to keep track of films you want to watch.'
                        : 'Mark movies as watched to save them in your completed history.'}
                    </p>
                    <Link
                      href="/discover?type=movie"
                      data-focusable="true"
                      className="mt-2 px-6 py-2.5 bg-gradient-to-r from-[#F43F5E] to-[#FB7185] text-white rounded-full font-bold text-sm shadow-lg shadow-[#F43F5E]/25 hover:brightness-110 active:scale-95 transition-all"
                    >
                      + Discover Movies
                    </Link>
                  </div>
                );
              }

              const heroPick = activeTab === 'watchlist' ? currentList[0] : null;
              const remainingList = heroPick ? currentList.slice(1) : currentList;

              return (
                <div className="flex flex-col gap-6">
                  {heroPick && (
                    <section className="relative rounded-2xl overflow-hidden border border-[var(--bp-glass-border)] shadow-2xl min-h-[270px] sm:min-h-[330px] flex flex-col justify-end group">
                      <Image
                        src={getImageUrl(heroPick.backdrop_path || heroPick.poster_path, 'original')}
                        alt={heroPick.name}
                        fill
                        priority
                        sizes="(max-width: 1280px) 100vw, 1200px"
                        className="object-cover object-[50%_20%] group-hover:scale-[1.03] transition-transform duration-700"
                      />
                      <div className="cinema-grain" />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#050507] via-[#050507]/60 to-[#050507]/20" />

                      <div className="relative z-10 p-5 sm:p-7 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                        <div className="flex flex-col gap-2 max-w-xl">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gradient-to-r from-[#F43F5E]/25 to-[#FB7185]/25 border border-[#FB7185]/40 text-[#FB7185] text-[10px] font-extrabold uppercase tracking-wider backdrop-blur-md">
                              <span className="material-symbols-rounded text-[13px] filled">movie</span>
                              Tonight&apos;s Pick
                            </span>
                            {heroPick.runtime ? (
                              <span className="font-mono-tech text-[11px] font-bold text-white/75">
                                {heroPick.runtime}m
                              </span>
                            ) : null}
                          </div>
                          <Link href={`/movie/${heroPick.id}`} data-focusable="true">
                            <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-white tracking-tight leading-[1.05] hover:text-[#FB7185] transition-colors">
                              {heroPick.name}
                            </h2>
                          </Link>
                          {heroPick.genres && heroPick.genres.length > 0 && (
                            <p className="text-xs sm:text-sm text-white/75 line-clamp-1 leading-relaxed">
                              {heroPick.genres.slice(0, 3).map((g) => g.name).join(' · ')}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <button
                            type="button"
                            data-focusable="true"
                            onClick={() => handleToggleWatched(heroPick)}
                            className="flex items-center gap-2 px-5 py-3 rounded-full bg-gradient-to-r from-[#F43F5E] to-[#FB7185] text-white font-bold text-xs sm:text-sm shadow-lg shadow-[#F43F5E]/30 hover:brightness-110 active:scale-95 transition-all"
                          >
                            <span className="material-symbols-rounded text-[18px]">check_circle</span>
                            Mark Watched
                          </button>
                          {activeMovies.length > 1 && (
                            <button
                              type="button"
                              data-focusable="true"
                              onClick={() => {
                                triggerHaptic('light');
                                setShowRoulette(true);
                              }}
                              className="flex items-center gap-1.5 px-4 py-3 rounded-full bg-black/50 hover:bg-black/70 border border-white/20 text-white font-semibold text-xs sm:text-sm backdrop-blur-md active:scale-95 transition-all"
                            >
                              <span className="material-symbols-rounded text-[18px]">casino</span>
                              Spin Pick
                            </button>
                          )}
                        </div>
                      </div>
                    </section>
                  )}

                  {remainingList.length > 0 && (
                    viewMode === 'grid' ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 2xl:grid-cols-7 gap-3">
                  {remainingList.map((show) => (
                    <div
                      key={show.id}
                      className="group relative flex flex-col rounded-xl overflow-hidden glass-panel specular-card shadow-lg"
                    >
                      <Link
                        href={`/movie/${show.id}`}
                        data-focusable="true"
                        className="aspect-[2/3] relative w-full bg-[var(--md-sys-color-surface-container-highest)] overflow-hidden"
                      >
                        <Image
                          src={getImageUrl(show.poster_path, 'w342')}
                          alt={show.name}
                          fill
                          sizes="(max-width: 640px) 33vw, (max-width: 1024px) 20vw, 180px"
                          className="object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />

                        <button
                          type="button"
                          data-focusable="true"
                          onClick={(e) => {
                            e.preventDefault();
                            handleToggleWatched(show);
                          }}
                          aria-label={isMovieWatched(show.id) ? `Unmark ${show.name} as watched` : `Mark ${show.name} as watched`}
                          className={`absolute top-2 right-2 w-8 h-8 rounded-full flex items-center justify-center shadow-lg transition-all ${
                            isMovieWatched(show.id)
                              ? 'bg-[var(--md-sys-color-secondary)]/20 border border-[var(--md-sys-color-secondary)]/45 text-[var(--md-sys-color-secondary)]'
                              : 'bg-gradient-to-tr from-[#F43F5E] to-[#FB7185] text-white shadow-[#F43F5E]/30 hover:scale-110 active:scale-95'
                          }`}
                        >
                          <span className="material-symbols-rounded text-[18px]">
                            {isMovieWatched(show.id) ? 'check' : 'add'}
                          </span>
                        </button>
                      </Link>

                      <div className="p-2 flex flex-col justify-between flex-1">
                        <Link
                          href={`/movie/${show.id}`}
                          className="font-semibold text-[var(--md-sys-color-on-surface)] text-xs leading-tight line-clamp-1 group-hover:text-[var(--md-sys-color-primary)] transition-colors"
                        >
                          {show.name}
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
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
                          <div className="glass-panel specular-card rounded-xl overflow-hidden flex group">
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

                            <div className="flex-1 flex flex-col min-w-0">
                              <div className="p-3.5 sm:p-4 flex gap-3 h-full">
                                <Link
                                  href={`/movie/${show.id}`}
                                  data-focusable="true"
                                  className="flex-1 min-w-0 flex flex-col justify-center"
                                >
                                  <h3 className="font-bold text-[var(--md-sys-color-on-surface)] text-base leading-tight truncate group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                                    {show.name}
                                  </h3>
                                  <p className="text-[11px] tracking-wide uppercase text-[var(--md-sys-color-primary)] font-bold mt-1.5">
                                    Movie
                                  </p>
                                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium truncate mt-0.5">
                                    {isMovieWatched(show.id) ? '✓ Completed' : 'Ready to watch'}
                                  </p>
                                </Link>

                                <div className="flex flex-col gap-2 flex-shrink-0 self-center">
                                  <button
                                    type="button"
                                    data-focusable="true"
                                    onClick={() => handleToggleWatched(show)}
                                    aria-label={isMovieWatched(show.id) ? `Unmark ${show.name} as watched` : `Mark ${show.name} as watched`}
                                    className={`w-10 h-10 rounded-full flex justify-center items-center border transition-all active:scale-95 ${
                                      isMovieWatched(show.id)
                                        ? 'bg-[var(--md-sys-color-primary)]/15 border-[var(--md-sys-color-primary)]/35 text-[var(--md-sys-color-primary)]'
                                        : 'bg-[var(--bp-glass-pill)] border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface)] hover:bg-emerald-500/15 hover:border-emerald-500/45 hover:text-emerald-600 dark:hover:text-emerald-400'
                                    }`}
                                  >
                                    <span className="material-symbols-rounded text-[20px]">
                                      {isMovieWatched(show.id) ? 'check' : 'add'}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    data-focusable="true"
                                    onClick={() => removeFromWatchlist(show.id, 'movie')}
                                    aria-label={`Remove ${show.name} from watchlist`}
                                    title="Remove from watchlist"
                                    className="hidden sm:flex w-10 h-10 bg-[var(--bp-glass-pill)] rounded-full justify-center items-center border border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-rose-500/80 hover:text-white hover:border-rose-500 transition-all"
                                  >
                                    <span className="material-symbols-rounded text-[18px]">close</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </SwipeableActionCard>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
                  ))}
                </div>
              );
            })()}
            <ForYouRecommendations type="movie" />
          </>
        )}
      </div>

      {/* Filter & View Pull-Down Sheet */}
      <AccessibleModal
        open={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        labelledBy="movies-filter-sheet-title"
        variant="sheet"
      >
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto">
          <div className="flex items-center justify-between">
            <h2 id="movies-filter-sheet-title" className="text-lg font-bold text-[var(--md-sys-color-on-surface)]">
              Movies Filter & View
            </h2>
            <button
              type="button"
              onClick={() => setFilterSheetOpen(false)}
              aria-label="Close"
              className="w-9 h-9 rounded-full bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] flex items-center justify-center text-[var(--md-sys-color-on-surface)]"
            >
              <span className="material-symbols-rounded text-[18px]">close</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] mb-2">
                Sort Order
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { id: 'default', label: 'Recent' },
                  { id: 'alpha', label: 'A–Z' },
                  { id: 'unwatched_first', label: 'Unwatched' },
                ] as const).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setMoviesSortMode(mode.id)}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold border ${
                      sortMode === mode.id
                        ? 'bg-[var(--md-sys-color-secondary)]/15 text-[var(--md-sys-color-secondary)] border-[var(--md-sys-color-secondary)]/40'
                        : 'bg-[var(--bp-glass-pill)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--bp-glass-border)]'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] mb-2">
                Layout
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setViewMode('card')}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 ${
                    viewMode === 'card'
                      ? 'bg-[var(--md-sys-color-secondary)]/15 text-[var(--md-sys-color-secondary)] border-[var(--md-sys-color-secondary)]/40'
                      : 'bg-[var(--bp-glass-pill)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--bp-glass-border)]'
                  }`}
                >
                  <span className="material-symbols-rounded text-[16px]">view_list</span>
                  Cards
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 ${
                    viewMode === 'grid'
                      ? 'bg-[var(--md-sys-color-secondary)]/15 text-[var(--md-sys-color-secondary)] border-[var(--md-sys-color-secondary)]/40'
                      : 'bg-[var(--bp-glass-pill)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--bp-glass-border)]'
                  }`}
                >
                  <span className="material-symbols-rounded text-[16px]">grid_view</span>
                  Grid
                </button>
              </div>
            </div>
          </div>
        </div>
      </AccessibleModal>

      <AnimatePresence>
        {showRoulette && <MovieRouletteModal onClose={() => setShowRoulette(false)} />}
      </AnimatePresence>
    </div>
  );
}
