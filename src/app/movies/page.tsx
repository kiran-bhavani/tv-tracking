"use client";

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { X, Check, Dices, ArrowUpDown, Film, LayoutGrid, List, Plus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '@/store/useStore';
import ForYouRecommendations from '@/components/ForYouRecommendations';
import MovieRouletteModal from '@/components/MovieRouletteModal';

const getImageUrl = (path: string | null, size: string = 'w500') => 
  path ? `https://image.tmdb.org/t/p/${size}${path}` : '/placeholder.png';

type SortMode = 'default' | 'alpha' | 'unwatched_first';

export default function MoviesWatchlistPage() {
  const [mounted, setMounted] = useState(() => typeof window !== 'undefined');
  const [showRoulette, setShowRoulette] = useState(false);
  const activeTab = useStore((state) => state.moviesActiveTab || 'watchlist');
  const setActiveTab = useStore((state) => state.setMoviesActiveTab);
  const sortMode = useStore((state) => state.moviesSortMode || 'default');
  const setMoviesSortMode = useStore((state) => state.setMoviesSortMode);
  const viewMode = useStore((state) => state.viewMode || 'card');
  const setViewMode = useStore((state) => state.setViewMode);

  const watchlistMap = useStore((state) => state.watchlist);
  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const removeFromWatchlist = useStore((state) => state.removeFromWatchlist);
  const markMovieWatched = useStore((state) => state.markMovieWatched);

  useEffect(() => { setMounted(true); }, []);

  const allMovies = Object.values(watchlistMap || {}).filter(show => show?.type === 'movie');

  const isMovieWatched = (id: number) => {
    const epData = (watchedEpisodes || {})[id];
    return (Array.isArray(epData) ? epData : []).filter(e => typeof e === 'object' && e !== null).length > 0;
  };

  const sortFn = (a: typeof allMovies[0], b: typeof allMovies[0]): number => {
    if (sortMode === 'alpha') return a.name.localeCompare(b.name);
    if (sortMode === 'unwatched_first') {
      const aW = isMovieWatched(a.id) ? 1 : 0;
      const bW = isMovieWatched(b.id) ? 1 : 0;
      return aW - bW || a.name.localeCompare(b.name);
    }
    // Default mode: Last Interacted (updatedAt)
    return (b.updatedAt || 0) - (a.updatedAt || 0);
  };

  const sortedMovies = [...allMovies].sort(sortFn);
  const activeMovies = sortedMovies.filter(m => !isMovieWatched(m.id));
  const finishedMovies = sortedMovies.filter(m => isMovieWatched(m.id));

  const sortLabels: Record<SortMode, string> = {
    default: 'Recent',
    alpha: 'A–Z',
    unwatched_first: 'Unwatched',
  };

  const cycleSort = () => {
    const modes: SortMode[] = ['default', 'alpha', 'unwatched_first'];
    const currentIndex = modes.indexOf(sortMode as SortMode);
    const nextMode = modes[(currentIndex + 1) % modes.length];
    setMoviesSortMode(nextMode);
  };

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-background)] pb-32">
      {/* Top Header */}
      <div className="sticky top-0 z-40 bg-[var(--md-sys-color-surface)]/90 backdrop-blur-md pt-[env(safe-area-inset-top)] shadow-sm border-b border-[var(--md-sys-color-outline-variant)]">
        <div className="px-4 py-3 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-medium text-[var(--md-sys-color-on-surface)]">Movies</h1>
            {mounted && (
              <span className="text-[12px] font-medium bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] px-2 py-0.5 rounded-[8px]">
                {activeMovies.length} Active
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* View Mode Toggle (Card vs Grid) */}
            <div className="bg-[var(--md-sys-color-surface-container-high)] p-0.5 rounded-full flex gap-0.5">
              <button
                onClick={() => setViewMode('card')}
                className={`p-1.5 rounded-full transition-all flex items-center justify-center ${viewMode === 'card' ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]' : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-highest)]'}`}
                title="Detailed Cards View"
              >
                <span className="material-symbols-rounded text-[18px]">view_list</span>
              </button>
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-full transition-all flex items-center justify-center ${viewMode === 'grid' ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]' : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-highest)]'}`}
                title="Compact Poster Grid View"
              >
                <span className="material-symbols-rounded text-[18px]">grid_view</span>
              </button>
            </div>

            {/* Sort Toggle */}
            <button
              onClick={cycleSort}
              className="flex items-center gap-1 bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] text-[12px] font-medium px-3 py-1.5 rounded-full transition-colors border border-[var(--md-sys-color-outline-variant)]"
              title="Change sort order"
            >
              <span className="material-symbols-rounded text-[16px]">swap_vert</span>
              {sortLabels[sortMode]}
            </button>
          </div>
        </div>
        
        {/* M3 Segmented Pill Control for Watchlist vs Watched */}
        <div className="px-4 pb-3 flex justify-center items-center gap-2.5">
          <div className="bg-[var(--md-sys-color-surface-container-high)] p-1 rounded-full flex gap-1 w-full max-w-xs relative border border-[var(--md-sys-color-outline-variant)]/50">
            <button
              onClick={() => setActiveTab('watchlist')}
              className={`flex-1 py-1.5 rounded-full text-[14px] font-medium transition-colors relative z-10 text-center ${
                activeTab === 'watchlist' ? 'text-[var(--md-sys-color-on-primary)]' : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              Watchlist
              {activeTab === 'watchlist' && (
                <motion.div
                  layoutId="movies-tab-pill"
                  className="absolute inset-0 bg-[var(--md-sys-color-primary)] rounded-full -z-10 shadow-sm"
                  transition={{ type: "spring", stiffness: 400, damping: 28 }}
                />
              )}
            </button>
            <button
              onClick={() => setActiveTab('watched')}
              className={`flex-1 py-1.5 rounded-full text-[14px] font-medium transition-colors relative z-10 text-center ${
                activeTab === 'watched' ? 'text-[var(--md-sys-color-on-primary)]' : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              Watched ({finishedMovies.length})
              {activeTab === 'watched' && (
                <motion.div
                  layoutId="movies-tab-pill"
                  className="absolute inset-0 bg-[var(--md-sys-color-primary)] rounded-full -z-10 shadow-sm"
                  transition={{ type: "spring", stiffness: 400, damping: 28 }}
                />
              )}
            </button>
          </div>

          {/* Premium Roulette Action Button */}
          <button
            onClick={() => setShowRoulette(true)}
            className="w-9 h-9 rounded-full bg-[var(--md-sys-color-primary)]/20 border border-[var(--md-sys-color-primary)]/40 text-[var(--md-sys-color-primary)] flex items-center justify-center transition-all active:scale-95 shadow-sm shadow-[var(--md-sys-color-primary)]/10 hover:bg-[var(--md-sys-color-primary)] hover:text-black flex-shrink-0"
            title="Spin Movie Roulette"
            aria-label="Spin Movie Roulette"
          >
            <Dices className="w-4.5 h-4.5" />
          </button>
        </div>
      </div>
      
      <div className="px-4 py-4 flex flex-col gap-4">
        {!mounted ? (
          <div className="text-center text-[var(--md-sys-color-on-surface-variant)] py-10">Loading...</div>
        ) : (
          <>
            {(() => {
              const currentList = activeTab === 'watchlist' ? activeMovies : finishedMovies;
              if (currentList.length === 0) {
                return (
                  <div className="ios-glass rounded-3xl p-8 my-6 text-center flex flex-col items-center gap-3 border border-[var(--md-sys-color-outline-variant)] shadow-2xl">
                    <div className="w-16 h-16 rounded-full bg-[var(--md-sys-color-primary)]/15 border border-[var(--md-sys-color-primary)]/30 flex items-center justify-center text-[var(--md-sys-color-primary)] mb-1 shadow-lg shadow-[var(--md-sys-color-primary)]/10">
                      <Film className="w-8 h-8" />
                    </div>
                    <h3 className="text-xl font-black text-[var(--md-sys-color-on-surface)]">
                      {activeTab === 'watchlist' ? 'No Active Movies!' : 'No Watched Movies Yet!'}
                    </h3>
                    <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-xs leading-relaxed">
                      {activeTab === 'watchlist'
                        ? 'Start building your movie watchlist to keep track of films you want to watch.'
                        : 'Mark movies as watched to save them in your completed history.'}
                    </p>
                    <Link href="/discover?type=movie" className="mt-3 px-6 py-3 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-primary)]-foreground rounded-full font-black text-sm transition-all shadow-lg shadow-[var(--md-sys-color-primary)]/20 hover:bg-[var(--md-sys-color-primary)]/90 active:scale-95">
                      + Discover Movies
                    </Link>
                  </div>
                );
              }

              return viewMode === 'grid' ? (
                /* Poster Grid View */
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                  {currentList.map(show => (
                    <div key={show.id} className="group relative flex flex-col rounded-xl overflow-hidden bg-[var(--md-sys-color-surface-container)] border border-border shadow-md">
                      <Link href={`/movie/${show.id}`} className="aspect-[2/3] relative w-full bg-[var(--md-sys-color-surface-container-highest)] overflow-hidden">
                        <Image src={getImageUrl(show.poster_path)} alt={show.name} fill className="object-cover group-hover:scale-105 transition-transform duration-[var(--motion-duration-medium2)]" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                        
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            markMovieWatched(show.id);
                          }}
                          title={isMovieWatched(show.id) ? "Mark as unwatched" : "Mark movie as watched"}
                          className={`absolute top-2 right-2 w-8 h-8 rounded-full flex items-center justify-center shadow-lg transition-all ${
                            isMovieWatched(show.id)
                              ? 'bg-[var(--md-sys-color-primary)]/20 border border-[var(--md-sys-color-primary)]/40 text-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] hover:text-black'
                              : 'bg-emerald-500 text-black shadow-emerald-500/30 opacity-95 hover:scale-110 active:scale-95'
                          }`}
                        >
                          {isMovieWatched(show.id) ? <Check className="w-4 h-4" /> : <Plus className="w-4.5 h-4.5 stroke-[3]" />}
                        </button>
                      </Link>

                      <div className="p-2 flex flex-col justify-between flex-1">
                        <Link href={`/movie/${show.id}`} className="font-bold text-[var(--md-sys-color-on-surface)] text-xs leading-tight line-clamp-1 group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                          {show.name}
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                /* Detailed Cards View */
                <AnimatePresence>
                  {currentList.map(show => (
                    <motion.div
                      key={show.id}
                      layout
                      initial={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9, x: -100 }}
                      transition={{ duration: 0.3 }}
                      className="bg-[var(--md-sys-color-surface-container)]/40 backdrop-blur-md rounded-2xl overflow-hidden flex shadow-xl border border-[var(--md-sys-color-outline-variant)] group"
                    >
                      <Link href={`/movie/${show.id}`} className="w-28 relative flex-shrink-0 bg-[var(--md-sys-color-surface-container-highest)]">
                        <Image src={getImageUrl(show.poster_path)} alt={show.name} fill className="object-cover group-hover:scale-105 transition-transform duration-[var(--motion-duration-long2)]" />
                      </Link>
                      
                      <div className="flex-1 flex flex-col min-w-0">
                        <div className="p-4 flex gap-3 h-full">
                          <Link href={`/movie/${show.id}`} className="flex-1 min-w-0 flex flex-col justify-center">
                            <h3 className="font-bold text-[var(--md-sys-color-on-surface)] text-base leading-tight truncate group-hover:text-[var(--md-sys-color-primary)] transition-colors">{show.name}</h3>
                            <p className="text-[11px] tracking-wide uppercase text-[var(--md-sys-color-primary)] font-semibold mt-1.5">Movie</p>
                            <p className="text-xs text-[var(--md-sys-color-on-surface)]/50 font-medium truncate mt-0.5">
                              {isMovieWatched(show.id) ? '✓ Completed' : 'Ready to watch'}
                            </p>
                          </Link>

                          <div className="flex flex-col gap-2 flex-shrink-0 self-center">
                            {/* Mark Watched Toggle */}
                            <button 
                              onClick={() => markMovieWatched(show.id)}
                              title={isMovieWatched(show.id) ? "Mark as unwatched" : "Mark movie as watched"}
                              className={`w-10 h-10 rounded-full flex justify-center items-center border transition-all active:scale-95 shadow-sm ${
                                isMovieWatched(show.id)
                                  ? 'bg-[var(--md-sys-color-primary)]/15 border-[var(--md-sys-color-primary)]/30 text-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-surface-container-highest)] hover:text-[var(--md-sys-color-on-surface)]'
                                  : 'bg-[var(--md-sys-color-surface-container-highest)] border-border text-[var(--md-sys-color-on-surface)] hover:bg-emerald-500/20 hover:border-emerald-500/50 hover:text-emerald-400'
                              }`}
                            >
                              {isMovieWatched(show.id) ? <Check className="w-5 h-5 stroke-[2.5]" /> : <Plus className="w-5 h-5 stroke-[2.5]" />}
                            </button>
                            {/* Remove from watchlist */}
                            <button 
                              onClick={() => removeFromWatchlist(show.id)}
                              title="Remove from watchlist"
                              className="w-10 h-10 bg-[var(--md-sys-color-surface-container-highest)] rounded-full flex justify-center items-center border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]/50 hover:bg-red-500/80 hover:text-[var(--md-sys-color-on-surface)] hover:border-red-500 transition-all"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              );
            })()}
            <ForYouRecommendations type="movie" />
          </>
        )}
      </div>
      <AnimatePresence>
        {showRoulette && (
          <MovieRouletteModal onClose={() => setShowRoulette(false)} />
        )}
      </AnimatePresence>
    </div>
  );
}
