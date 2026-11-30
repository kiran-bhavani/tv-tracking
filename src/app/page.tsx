"use client";

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { X, Tv, CheckCircle2, Plus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '@/store/useStore';
import ForYouRecommendations from '@/components/ForYouRecommendations';
import UpcomingTab from '@/components/UpcomingTab';
import UpNextDeck from '@/components/UpNextDeck';
import AccessibleModal from '@/components/ui/AccessibleModal';
import SwipeableActionCard from '@/components/ui/SwipeableActionCard';
import { showAppToast } from '@/components/ui/ToastProvider';
import { triggerHaptic } from '@/lib/haptics';
import { logActivity } from '@/lib/activity';
import {
  canonicalEpisodeId,
  computeNextEpisode,
  dedupeWatchedEpisodes,
  getImageUrl,
  getMediaKey,
} from '@/lib/utils';

const CommandPaletteModal = dynamic(() => import('@/components/CommandPaletteModal'), { ssr: false });

const STATUS_OPTIONS = [
  { id: 'active', label: 'Watching' },
  { id: 'plan_to_watch', label: 'Plan to Watch' },
  { id: 'on_hold', label: 'On Hold' },
  { id: 'dropped', label: 'Dropped' },
  { id: 'completed', label: 'Completed' },
  { id: 'all', label: 'All Shows' },
] as const;

export default function WatchlistPage() {
  const [mounted, setMounted] = useState(false);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<
    'active' | 'all' | 'plan_to_watch' | 'on_hold' | 'dropped' | 'completed'
  >('active');

  const activeTab = useStore((state) => state.showsActiveTab || 'watchlist');
  const setActiveTab = useStore((state) => state.setShowsActiveTab);
  const sortMode = useStore((state) => state.showsSortMode || 'default');
  const setSortMode = useStore((state) => state.setShowsSortMode);
  const viewMode = useStore((state) => state.viewMode || 'card');
  const setViewMode = useStore((state) => state.setViewMode);
  const watchlistMap = useStore((state) => state.watchlist);
  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const libraryStatuses = useStore((state) => state.libraryStatuses);
  const unreadCount = useStore((state) => state.notifications.filter((n) => !n.read).length);
  const removeFromWatchlist = useStore((state) => state.removeFromWatchlist);
  const setLibraryStatus = useStore((state) => state.setLibraryStatus);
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
    if (
      statusFilter === 'plan_to_watch' ||
      statusFilter === 'on_hold' ||
      statusFilter === 'dropped' ||
      statusFilter === 'completed'
    ) {
      return status === statusFilter;
    }
    if (status === 'on_hold' || status === 'dropped' || status === 'plan_to_watch') return false;
    const w = dedupeWatchedEpisodes(watchedEpisodes[show.id]);
    const next = computeNextEpisode(show.seasons, w);
    return (
      !next.isCaughtUp &&
      !(show.number_of_episodes && show.number_of_episodes > 0 && w.length >= show.number_of_episodes)
    );
  });

  const rawFinished = allTvShows.filter((show) => {
    const w = dedupeWatchedEpisodes(watchedEpisodes[show.id]);
    const next = computeNextEpisode(show.seasons, w);
    return (
      next.isCaughtUp ||
      Boolean(show.number_of_episodes && show.number_of_episodes > 0 && w.length >= show.number_of_episodes)
    );
  });

  const activeShows = sortShows(rawActive);
  const finishedShows = sortShows(rawFinished);

  const handleQuickWatchNext = (show: (typeof activeShows)[0]) => {
    const showWatched = dedupeWatchedEpisodes(watchedEpisodes[show.id]);
    const next = computeNextEpisode(show.seasons, showWatched);
    const epObj = {
      id: canonicalEpisodeId(next.season, next.episode),
      season: next.season,
      episode: next.episode,
    };
    triggerHaptic('success');
    logActivity(show.id, show.name, next.season, next.episode, `Episode ${next.episode}`);
    toggleEpisodeWatched(show.id, epObj);
    showAppToast(
      `Watched ${show.name} S${next.season}E${next.episode}`,
      'success',
      false,
      {
        label: 'Undo',
        onClick: () => toggleEpisodeWatched(show.id, epObj),
      }
    );
  };

  const hasNonDefaultFilters = statusFilter !== 'active' || sortMode !== 'default' || activeTab !== 'watchlist';

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-background)] pb-32 md:pb-12">
      {/* Single Clean 2027 Sticky Glass Header */}
      <header className="sticky top-0 z-40 glass-panel border-x-0 border-t-0 pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)] truncate">
              Shows
            </h1>
            {mounted && (
              <span className="whitespace-nowrap text-[11px] font-bold tabular-nums bg-[var(--md-sys-color-secondary)]/15 text-[var(--md-sys-color-secondary)] border border-[var(--md-sys-color-secondary)]/25 px-2.5 py-0.5 rounded-full">
                {activeShows.length} Active
              </span>
            )}
          </div>

          {/* Desktop Segmented Mode Pill */}
          <div className="hidden md:flex items-center bg-white/[0.04] p-1 rounded-full border border-white/10">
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
              Watchlist
            </button>
            <button
              type="button"
              data-focusable="true"
              onClick={() => setActiveTab('upcoming')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                activeTab === 'upcoming'
                  ? 'bg-[var(--md-sys-color-primary)] text-white shadow-sm'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              New Releases
            </button>
          </div>

          {/* Right Action Cluster (1-Tap Search Pill + Alerts + Filter Sheet) */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-focusable="true"
              onClick={() => {
                triggerHaptic('light');
                setCmdOpen(true);
              }}
              aria-label="Search shows and movies"
              className="flex items-center gap-1.5 h-10 px-3 rounded-full bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] transition-colors"
            >
              <span className="material-symbols-rounded text-[18px]">search</span>
              <span className="hidden sm:inline">Search...</span>
            </button>

            <Link
              href="/notifications"
              data-focusable="true"
              aria-label="Notifications"
              className="relative w-10 h-10 rounded-full flex items-center justify-center bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-[var(--md-sys-color-on-surface-variant)] transition-colors md:hidden"
            >
              <span className="material-symbols-rounded text-[19px]">notifications</span>
              {unreadCount > 0 && (
                <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[var(--md-sys-color-primary)]" />
              )}
            </Link>

            <button
              type="button"
              data-focusable="true"
              onClick={() => {
                triggerHaptic('light');
                setFilterSheetOpen(true);
              }}
              aria-label="Filter & View options"
              className="relative h-10 px-3 rounded-full flex items-center gap-1.5 bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors"
            >
              <span className="material-symbols-rounded text-[18px]">tune</span>
              <span className="hidden sm:inline">Filter</span>
              {hasNonDefaultFilters && (
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--md-sys-color-primary)]" />
              )}
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto">
        {activeTab === 'watchlist' && mounted && <UpNextDeck />}

        <div className="px-4 py-2 flex flex-col gap-4">
          {!mounted ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 py-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-32 rounded-[22px] bg-[var(--md-sys-color-surface-container)] animate-pulse"
                />
              ))}
            </div>
          ) : (
            <>
              {activeTab === 'upcoming' ? (
                <UpcomingTab showIds={allTvShows.map((s) => s.id)} />
              ) : viewMode === 'grid' ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 2xl:grid-cols-7 gap-3">
                  {activeShows.map((show) => {
                    const showWatched = dedupeWatchedEpisodes(watchedEpisodes[show.id]);
                    const totalWatched = showWatched.length;
                    const totalEpisodes = show.number_of_episodes || 0;
                    const progressPercent =
                      totalEpisodes > 0
                        ? Math.min(100, Math.round((totalWatched / totalEpisodes) * 100))
                        : 0;
                    const next = computeNextEpisode(show.seasons, showWatched);

                    return (
                      <div
                        key={show.id}
                        className="group relative flex flex-col rounded-2xl overflow-hidden glass-panel specular-card shadow-lg"
                      >
                        <Link
                          href={`/show/${show.id}`}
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
                          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent" />

                          <button
                            type="button"
                            data-focusable="true"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              handleQuickWatchNext(show);
                            }}
                            aria-label={`Mark ${show.name} S${String(next.season).padStart(2, '0')}E${String(next.episode).padStart(2, '0')} watched`}
                            className="absolute top-2 right-2 w-8 h-8 rounded-full bg-emerald-500 text-black flex items-center justify-center shadow-lg shadow-emerald-500/30 hover:scale-110 active:scale-95 transition-all"
                          >
                            <Plus className="w-4 h-4 stroke-[3]" />
                          </button>

                          <div className="absolute bottom-2 left-2 right-2">
                            <span className="text-[10px] font-black text-[var(--md-sys-color-primary)] uppercase tracking-wider block truncate tabular-nums">
                              S{String(next.season).padStart(2, '0')}E{String(next.episode).padStart(2, '0')}
                            </span>
                          </div>
                        </Link>

                        <div className="p-2 flex flex-col justify-between flex-1">
                          <Link
                            href={`/show/${show.id}`}
                            className="font-semibold text-[var(--md-sys-color-on-surface)] text-xs leading-tight line-clamp-1 group-hover:text-[var(--md-sys-color-primary)] transition-colors"
                          >
                            {show.name}
                          </Link>
                          {totalEpisodes > 0 && (
                            <div className="w-full bg-white/10 h-1 rounded-full overflow-hidden mt-1.5">
                              <div
                                className="bg-[var(--md-sys-color-secondary)] h-full transition-all"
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
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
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
                      const nextEpisodeStr = `Next: S${String(next.season).padStart(2, '0')}E${String(next.episode).padStart(2, '0')}`;

                      return (
                        <motion.div
                          key={show.id}
                          layout
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.92 }}
                          transition={{ duration: 0.22 }}
                        >
                          <SwipeableActionCard
                            onSwipeRight={() => handleQuickWatchNext(show)}
                            rightLabel={`S${next.season}E${next.episode}`}
                            leftActions={[
                              {
                                label: 'Hold',
                                icon: 'pause_circle',
                                tone: 'warning',
                                onClick: () => {
                                  setLibraryStatus(show.id, 'tv', 'on_hold');
                                  showAppToast(`${show.name} moved to On Hold`, 'info');
                                },
                              },
                              {
                                label: 'Drop',
                                icon: 'block',
                                tone: 'danger',
                                onClick: () => {
                                  setLibraryStatus(show.id, 'tv', 'dropped');
                                  showAppToast(`${show.name} moved to Dropped`, 'info');
                                },
                              },
                              {
                                label: 'Remove',
                                icon: 'delete',
                                tone: 'neutral',
                                onClick: () => removeFromWatchlist(show.id, 'tv'),
                              },
                            ]}
                          >
                            <div className="glass-panel specular-card rounded-[22px] overflow-hidden flex group">
                              <Link
                                href={`/show/${show.id}`}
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
                                    href={`/show/${show.id}`}
                                    data-focusable="true"
                                    className="flex-1 min-w-0 flex flex-col justify-center"
                                  >
                                    <h3 className="font-bold text-[var(--md-sys-color-on-surface)] text-base leading-tight truncate">
                                      {show.name}
                                    </h3>
                                    <p className="text-[11px] tracking-wide uppercase text-[var(--md-sys-color-primary)] font-bold mt-1.5 tabular-nums">
                                      {nextEpisodeStr}
                                    </p>
                                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium truncate mt-0.5 tabular-nums">
                                      {totalWatched}
                                      {totalEpisodes > 0 ? ` / ${totalEpisodes}` : ''} Episodes
                                    </p>
                                  </Link>

                                  <div className="flex flex-col gap-2 flex-shrink-0 self-center">
                                    <button
                                      type="button"
                                      data-focusable="true"
                                      onClick={(e) => {
                                        e.preventDefault();
                                        handleQuickWatchNext(show);
                                      }}
                                      aria-label={`Mark ${show.name} S${String(next.season).padStart(2, '0')}E${String(next.episode).padStart(2, '0')} watched`}
                                      className="w-10 h-10 bg-[var(--md-sys-color-primary)]/15 rounded-full flex justify-center items-center border border-[var(--md-sys-color-primary)]/35 text-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] hover:text-white transition-all"
                                    >
                                      <CheckCircle2 className="w-5 h-5" />
                                    </button>
                                  </div>
                                </div>

                                <div className="w-full bg-white/10 h-1 mt-auto">
                                  <div
                                    className="bg-gradient-to-r from-[#FF5A36] to-[#22D3EE] h-full transition-all duration-300"
                                    style={{ width: `${progressPercent}%` }}
                                  />
                                </div>
                              </div>
                            </div>
                          </SwipeableActionCard>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}

              {activeTab === 'watchlist' && activeShows.length === 0 && (
                <div className="glass-panel specular-card rounded-[28px] p-8 my-4 text-center flex flex-col items-center gap-3">
                  <div className="w-16 h-16 rounded-full bg-[var(--md-sys-color-primary)]/15 border border-[var(--md-sys-color-primary)]/30 flex items-center justify-center text-[var(--md-sys-color-primary)] mb-1">
                    <Tv className="w-8 h-8" />
                  </div>
                  <h3 className="text-xl font-bold text-[var(--md-sys-color-on-surface)]">
                    {statusFilter === 'active' ? "You're All Caught Up!" : 'No Shows in This Filter'}
                  </h3>
                  <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-xs leading-relaxed">
                    {statusFilter === 'active'
                      ? 'You have completed all active shows in your watchlist.'
                      : 'Switch filters or discover something new to binge.'}
                  </p>
                  <div className="flex gap-2.5 mt-2">
                    {statusFilter !== 'active' && (
                      <button
                        type="button"
                        onClick={() => setStatusFilter('active')}
                        className="px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/15 text-sm font-semibold text-[var(--md-sys-color-on-surface)]"
                      >
                        Reset Filter
                      </button>
                    )}
                    <Link
                      href="/discover"
                      data-focusable="true"
                      className="px-6 py-2.5 bg-gradient-to-r from-[#FF5A36] to-[#FF8A3D] text-white rounded-full font-bold text-sm shadow-lg shadow-[#FF5A36]/25 hover:brightness-110 active:scale-95 transition-all"
                    >
                      + Discover Shows
                    </Link>
                  </div>
                </div>
              )}

              {activeTab === 'watchlist' && finishedShows.length > 0 && (
                <div className="mt-8">
                  <div className="flex items-center gap-4 mb-5">
                    <div className="h-px bg-white/10 flex-1" />
                    <h2 className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-widest">
                      Finished / Caught Up
                    </h2>
                    <div className="h-px bg-white/10 flex-1" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {finishedShows.map((show) => {
                      const totalWatched = dedupeWatchedEpisodes(watchedEpisodes[show.id]).length;

                      return (
                        <div
                          key={show.id}
                          className="glass-panel rounded-[22px] overflow-hidden flex group opacity-80 hover:opacity-100 transition-opacity"
                        >
                          <Link
                            href={`/show/${show.id}`}
                            data-focusable="true"
                            className="w-20 relative flex-shrink-0 bg-[var(--md-sys-color-surface-container-highest)] grayscale group-hover:grayscale-0 transition-all duration-300"
                          >
                            <Image
                              src={getImageUrl(show.poster_path, 'w185')}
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
                                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium truncate mt-1 tabular-nums">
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
                                className="w-9 h-9 bg-white/10 rounded-full flex justify-center items-center flex-shrink-0 text-[var(--md-sys-color-on-surface-variant)] hover:bg-rose-500/80 hover:text-white transition-all"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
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

      {/* Unified Filter & View Morphing Bottom Sheet */}
      <AccessibleModal
        open={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        labelledBy="home-filter-sheet-title"
        variant="sheet"
      >
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto">
          <div className="flex items-center justify-between">
            <h2 id="home-filter-sheet-title" className="text-lg font-bold text-[var(--md-sys-color-on-surface)]">
              Filter & View
            </h2>
            <button
              type="button"
              onClick={() => setFilterSheetOpen(false)}
              aria-label="Close"
              className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center text-[var(--md-sys-color-on-surface)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Mobile Section Mode */}
          <div className="md:hidden">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] mb-2">
              Section
            </p>
            <div className="grid grid-cols-2 gap-2">
              {([
                { id: 'watchlist', label: 'Watchlist' },
                { id: 'upcoming', label: 'New Releases' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-2.5 px-3 rounded-2xl text-sm font-semibold border transition-colors ${
                    activeTab === tab.id
                      ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)]/40'
                      : 'bg-white/[0.04] text-[var(--md-sys-color-on-surface-variant)] border-white/10'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Watch Status Chips */}
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] mb-2">
              Status
            </p>
            <div className="flex flex-wrap gap-2">
              {STATUS_OPTIONS.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setStatusFilter(chip.id)}
                  className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors ${
                    statusFilter === chip.id
                      ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)]/40'
                      : 'bg-white/[0.04] text-[var(--md-sys-color-on-surface-variant)] border-white/10'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {/* Sort & Layout */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] mb-2">
                Sort Order
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { id: 'default', label: 'Recent' },
                  { id: 'alpha', label: 'A–Z' },
                  { id: 'progress', label: 'Progress' },
                ] as const).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setSortMode(mode.id)}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold border transition-colors ${
                      sortMode === mode.id
                        ? 'bg-[var(--md-sys-color-secondary)]/15 text-[var(--md-sys-color-secondary)] border-[var(--md-sys-color-secondary)]/40'
                        : 'bg-white/[0.04] text-[var(--md-sys-color-on-surface-variant)] border-white/10'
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
                      : 'bg-white/[0.04] text-[var(--md-sys-color-on-surface-variant)] border-white/10'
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
                      : 'bg-white/[0.04] text-[var(--md-sys-color-on-surface-variant)] border-white/10'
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

      {cmdOpen && <CommandPaletteModal open={cmdOpen} onClose={() => setCmdOpen(false)} />}
    </div>
  );
}
