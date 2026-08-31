"use client";

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { X, Tv, ArrowUpDown, CheckCircle2, LayoutGrid, List, Plus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '@/store/useStore';
import ForYouRecommendations from '@/components/ForYouRecommendations';
import UpcomingTab from '@/components/UpcomingTab';
import UpNextDeck from '@/components/UpNextDeck';

import { getSyntheticEpisodeId, getImageUrl } from '@/lib/utils';



export default function WatchlistPage() {
  const [mounted, setMounted] = useState(() => typeof window !== 'undefined');
  const activeTab = useStore((state) => state.showsActiveTab || 'watchlist');
  const setActiveTab = useStore((state) => state.setShowsActiveTab);
  const sortMode = useStore((state) => state.showsSortMode || 'default');
  const setSortMode = useStore((state) => state.setShowsSortMode);
  const viewMode = useStore((state) => state.viewMode || 'card');
  const setViewMode = useStore((state) => state.setViewMode);
  const watchlistMap = useStore((state) => state.watchlist);
  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const removeFromWatchlist = useStore((state) => state.removeFromWatchlist);
  const toggleEpisodeWatched = useStore((state) => state.toggleEpisodeWatched);

  useEffect(() => {
    setMounted(true);
  }, []);

  const allTvShows = Object.values(watchlistMap || {}).filter(show => show?.type === 'tv');

  const getWatched = (id: number) =>
    (Array.isArray((watchedEpisodes || {})[id]) ? (watchedEpisodes || {})[id] : [])
      .filter((e: any) => typeof e === 'object' && e !== null) as any[];

  const sortShows = (shows: typeof allTvShows) => {
    if (sortMode === 'alpha') return [...shows].sort((a, b) => a.name.localeCompare(b.name));
    if (sortMode === 'progress') return [...shows].sort((a, b) => {
      const aPct = a.number_of_episodes ? getWatched(a.id).length / a.number_of_episodes : 0;
      const bPct = b.number_of_episodes ? getWatched(b.id).length / b.number_of_episodes : 0;
      return bPct - aPct; // most progressed first
    });
    // Default mode: Last Interacted (updatedAt)
    return [...shows].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  };

  const rawActive = allTvShows.filter(show => {
    const w = getWatched(show.id);
    return !(show.number_of_episodes && show.number_of_episodes > 0 && w.length >= show.number_of_episodes);
  });
  const rawFinished = allTvShows.filter(show => {
    const w = getWatched(show.id);
    return (show.number_of_episodes && show.number_of_episodes > 0 && w.length >= show.number_of_episodes);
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
      {/* Top Header */}
      <div className="sticky top-0 z-40 bg-[var(--md-sys-color-surface)]/90 backdrop-blur-md pt-[env(safe-area-inset-top)] shadow-sm border-b border-[var(--md-sys-color-outline-variant)]">
        <div className="px-4 py-3 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-medium text-[var(--md-sys-color-on-surface)]">Shows</h1>
            {mounted && (
              <span className="text-[12px] font-medium bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] px-2 py-0.5 rounded-[8px]">
                {activeShows.length} Active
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
        
        {/* M3 Segmented Pill Control for Watchlist vs Upcoming */}
        <div className="px-4 pb-3 flex justify-center">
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
                  layoutId="shows-tab-pill"
                  className="absolute inset-0 bg-[var(--md-sys-color-primary)] rounded-full -z-10 shadow-sm"
                  transition={{ type: "spring", stiffness: 400, damping: 28 }}
                />
              )}
            </button>
            <button
              onClick={() => setActiveTab('upcoming')}
              className={`flex-1 py-1.5 rounded-full text-[14px] font-medium transition-colors relative z-10 text-center ${
                activeTab === 'upcoming' ? 'text-[var(--md-sys-color-on-primary)]' : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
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
        </div>
      </div>
      
      {/* Up Next Carousel (Only on TV Watchlist tab) */}
      {activeTab === 'watchlist' && mounted && <UpNextDeck />}
      
      <div className="px-4 py-4 flex flex-col gap-4">
        {!mounted ? (
          <div className="text-center text-[var(--md-sys-color-on-surface-variant)] py-10">Loading...</div>
        ) : (
          <>
            {activeTab === 'upcoming' ? (
              <UpcomingTab showIds={allTvShows.map(s => s.id)} />
            ) : viewMode === 'grid' ? (
              /* Compact Poster Grid View */
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                {activeShows.map(show => {
                  const epData = (watchedEpisodes || {})[show.id];
                  const showWatched = (Array.isArray(epData) ? epData : []).filter(e => typeof e === 'object' && e !== null) as any[];
                  const totalWatched = showWatched.length;
                  const totalEpisodes = show.number_of_episodes || 0;
                  const progressPercent = totalEpisodes > 0 ? Math.min(100, Math.round((totalWatched / totalEpisodes) * 100)) : 0;

                  const sorted = [...showWatched].sort((a, b) => {
                    const s = (a.season ?? 1) - (b.season ?? 1);
                    return s !== 0 ? s : (a.episode ?? 0) - (b.episode ?? 0);
                  });
                  const last = sorted[sorted.length - 1];
                  const nextSeason = last?.season ?? 1;
                  const nextEp = (last?.episode ?? 0) + 1;
                  const nextId = getSyntheticEpisodeId(show.id, nextSeason, nextEp);

                  return (
                    <div key={show.id} className="group relative flex flex-col rounded-xl overflow-hidden bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] shadow-md">
                      <Link href={`/show/${show.id}`} className="aspect-[2/3] relative w-full bg-[var(--md-sys-color-surface-container-highest)] overflow-hidden">
                        <Image src={getImageUrl(show.poster_path)} alt={show.name} fill className="object-cover group-hover:scale-105 transition-transform duration-[var(--motion-duration-medium2)]" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                        
                        {/* Quick Mark Watched Overlay Button */}
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            toggleEpisodeWatched(show.id, { id: nextId, season: nextSeason, episode: nextEp });
                          }}
                          title={`Mark S${String(nextSeason).padStart(2,'0')}E${String(nextEp).padStart(2,'0')} watched`}
                          className="absolute top-2 right-2 w-8 h-8 rounded-full bg-emerald-500 text-black flex items-center justify-center shadow-lg shadow-emerald-500/30 opacity-95 hover:scale-110 active:scale-95 transition-all"
                        >
                          <Plus className="w-4.5 h-4.5 stroke-[3]" />
                        </button>

                        <div className="absolute bottom-2 left-2 right-2">
                          <span className="text-[10px] font-black text-[var(--md-sys-color-primary)] uppercase tracking-wider block truncate">
                            S{String(nextSeason).padStart(2,'0')}E{String(nextEp).padStart(2,'0')}
                          </span>
                        </div>
                      </Link>

                      <div className="p-2 flex flex-col justify-between flex-1">
                        <Link href={`/show/${show.id}`} className="font-bold text-[var(--md-sys-color-on-surface)] text-xs leading-tight line-clamp-1 group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                          {show.name}
                        </Link>
                        {totalEpisodes > 0 && (
                          <div className="w-full bg-[var(--md-sys-color-surface-container-highest)] h-1 rounded-full overflow-hidden mt-1.5">
                            <div className="bg-[var(--md-sys-color-primary)] h-full transition-all" style={{ width: `${progressPercent}%` }} />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Detailed Cards View */
              <AnimatePresence>
                {activeShows.map(show => {
                const epData = (watchedEpisodes || {})[show.id];
                const showWatched = (Array.isArray(epData) ? epData : []).filter(e => typeof e === 'object' && e !== null) as any[];
                const totalWatched = showWatched.length;
                const totalEpisodes = show.number_of_episodes || 0;
                const progressPercent = totalEpisodes > 0 ? Math.min(100, Math.round((totalWatched / totalEpisodes) * 100)) : 0;
                
                let nextEpisodeStr = '';
                if (totalWatched > 0) {
                  // Sort by season then episode to derive the correct next episode
                  const sorted = [...showWatched].sort((a, b) => {
                    const sSeason = (a.season ?? 1) - (b.season ?? 1);
                    return sSeason !== 0 ? sSeason : (a.episode ?? 0) - (b.episode ?? 0);
                  });
                  const last = sorted[sorted.length - 1];
                  const nextSeason = last.season ?? 1;
                  const nextEp = (last.episode ?? 0) + 1;
                  nextEpisodeStr = `Next: S${String(nextSeason).padStart(2, '0')}E${String(nextEp).padStart(2, '0')}`;
                } else if (show.type === 'tv') {
                  nextEpisodeStr = 'Next: S01E01';
                }
                
                return (
                  <motion.div
                    key={show.id}
                    layout
                    initial={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9, x: -100 }}
                    transition={{ duration: 0.3 }}
                    className="bg-[var(--md-sys-color-surface-container)]/40 backdrop-blur-md rounded-2xl overflow-hidden flex shadow-xl border border-[var(--md-sys-color-outline-variant)] group"
                  >
                    {/* Poster */}
                    <Link href={`/${show.type === 'movie' ? 'movie' : 'show'}/${show.id}`} className="w-28 relative flex-shrink-0 bg-[var(--md-sys-color-surface-container-highest)]">
                      <Image src={getImageUrl(show.poster_path)} alt={show.name} fill className="object-cover group-hover:scale-105 transition-transform duration-[var(--motion-duration-long2)]" />
                    </Link>
                    
                    {/* Content */}
                    <div className="flex-1 flex flex-col">
                      <div className="p-4 flex gap-3 h-full">
                        <Link href={`/${show.type === 'movie' ? 'movie' : 'show'}/${show.id}`} className="flex-1 min-w-0 flex flex-col justify-center">
                          <h3 className="font-bold text-[var(--md-sys-color-on-surface)] text-base leading-tight truncate">{show.name}</h3>
                          <p className="text-[11px] tracking-wide uppercase text-[var(--md-sys-color-primary)] font-semibold mt-1.5">
                            {show.type === 'movie' ? 'Movie' : (nextEpisodeStr || 'Up Next')}
                          </p>
                          <p className="text-xs text-[var(--md-sys-color-on-surface)]/50 font-medium truncate mt-0.5">
                            {show.type === 'movie' ? 'Ready to watch' : `${totalWatched} Episodes Watched`}
                          </p>
                        </Link>

                        <div className="flex flex-col gap-2 flex-shrink-0 self-center">
                          {/* Quick mark next episode watched */}
                          {show.type === 'tv' && (() => {
                            const sorted = [...showWatched].sort((a, b) => {
                              const s = (a.season ?? 1) - (b.season ?? 1);
                              return s !== 0 ? s : (a.episode ?? 0) - (b.episode ?? 0);
                            });
                            const last = sorted[sorted.length - 1];
                            const nextSeason = last?.season ?? 1;
                            const nextEp = (last?.episode ?? 0) + 1;
                            const nextId = nextSeason * 10000 + nextEp; // synthetic id
                            return (
                              <button
                                onClick={(e) => {
                                  e.preventDefault();
                                  toggleEpisodeWatched(show.id, { id: nextId, season: nextSeason, episode: nextEp });
                                }}
                                title={`Mark S${String(nextSeason).padStart(2,'0')}E${String(nextEp).padStart(2,'0')} watched`}
                                className="w-10 h-10 bg-[var(--md-sys-color-primary)]/15 rounded-full flex justify-center items-center border border-[var(--md-sys-color-primary)]/30 text-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] hover:text-[var(--md-sys-color-primary)]-foreground transition-all"
                              >
                                <CheckCircle2 className="w-5 h-5" />
                              </button>
                            );
                          })()}
                          {/* Remove */}
                          <button 
                            onClick={(e) => { e.preventDefault(); removeFromWatchlist(show.id); }}
                            className="w-10 h-10 bg-[var(--md-sys-color-surface-container-highest)] rounded-full flex justify-center items-center border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]/50 hover:bg-red-500/80 hover:text-[var(--md-sys-color-on-surface)] hover:border-red-500 transition-all duration-[var(--motion-duration-medium2)]"
                            title="Remove from watchlist"
                          >
                            <X className="w-5 h-5" />
                          </button>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      {show.type === 'tv' && (
                        <div className="w-full bg-[var(--md-sys-color-surface-container-highest)] h-1 mt-auto">
                          <div 
                            className="bg-[var(--md-sys-color-primary)] h-full shadow-[0_0_10px_rgba(251,191,36,0.5)] transition-all duration-[var(--motion-duration-long2)]" 
                            style={{ width: `${progressPercent}%` }}
                          />
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
              </AnimatePresence>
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
                <Link href="/discover" className="mt-3 px-6 py-3 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-primary)]-foreground rounded-full font-black text-sm transition-all shadow-lg shadow-[var(--md-sys-color-primary)]/20 hover:bg-[var(--md-sys-color-primary)]/90 active:scale-95">
                  + Discover Trending Shows
                </Link>
              </div>
            )}

            {activeTab === 'watchlist' && finishedShows.length > 0 && (
              <div className="mt-8">
                <div className="flex items-center gap-4 mb-6">
                  <div className="h-px bg-[var(--md-sys-color-surface-container-highest)] flex-1" />
                  <h2 className="text-sm font-bold text-[var(--md-sys-color-on-surface)]/50 uppercase tracking-widest">Finished Shows</h2>
                  <div className="h-px bg-[var(--md-sys-color-surface-container-highest)] flex-1" />
                </div>
                <div className="flex flex-col gap-4">
                  {finishedShows.map(show => {
                    const epData = (watchedEpisodes || {})[show.id];
                    const showWatched = (Array.isArray(epData) ? epData : []).filter(e => typeof e === 'object' && e !== null) as any[];
                    const totalWatched = showWatched.length;
                    
                    return (
                      <motion.div
                        key={show.id}
                        layout
                        initial={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9, x: -100 }}
                        transition={{ duration: 0.3 }}
                        className="bg-[var(--md-sys-color-surface-container)]/20 backdrop-blur-md rounded-2xl overflow-hidden flex border border-[var(--md-sys-color-outline-variant)] group opacity-80 hover:opacity-100 transition-opacity"
                      >
                        <Link href={`/show/${show.id}`} className="w-20 relative flex-shrink-0 bg-[var(--md-sys-color-surface-container-highest)] grayscale group-hover:grayscale-0 transition-all duration-[var(--motion-duration-long2)]">
                          <Image src={getImageUrl(show.poster_path)} alt={show.name} fill className="object-cover" />
                        </Link>
                        
                        <div className="flex-1 flex flex-col justify-center p-4">
                          <div className="flex justify-between items-center">
                            <Link href={`/show/${show.id}`} className="flex-1 min-w-0">
                              <h3 className="font-bold text-[var(--md-sys-color-on-surface)] text-base leading-tight truncate">{show.name}</h3>
                              <p className="text-xs text-[var(--md-sys-color-on-surface)]/50 font-medium truncate mt-1">
                                {totalWatched} Episodes • Completed
                              </p>
                            </Link>
                            <button 
                              onClick={(e) => { e.preventDefault(); removeFromWatchlist(show.id); }}
                              className="w-8 h-8 bg-[var(--md-sys-color-surface-container-highest)] rounded-full flex justify-center items-center flex-shrink-0 border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]/50 hover:bg-red-500/80 hover:text-[var(--md-sys-color-on-surface)] hover:border-red-500 transition-all duration-[var(--motion-duration-medium2)] ml-4"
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

            {/* Fast-Watch Up Next Deck */}
            <UpNextDeck />

            {/* Recommended For You Engine */}
            <ForYouRecommendations type="tv" />
          </>
        )}
      </div>
    </div>
  );
}
