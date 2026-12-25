"use client";

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useStore } from '@/store/useStore';
import TopNav from '@/components/TopNav';
import ForYouRecommendations from '@/components/ForYouRecommendations';
import SmartShelves from '@/components/SmartShelves';
import UpNextDeck from '@/components/UpNextDeck';
import MiniScheduleBento from '@/components/MiniScheduleBento';
import FilterSortSheet from '@/components/FilterSortSheet';
import SwipeableActionCard from '@/components/ui/SwipeableActionCard';
import LibraryOverflowMenu from '@/components/LibraryOverflowMenu';
import { showAppToast } from '@/components/ui/ToastProvider';
import { triggerHaptic } from '@/lib/haptics';
import { logActivity } from '@/lib/activity';
import {
  canonicalEpisodeId,
  computeNextEpisode,
  dedupeWatchedEpisodes,
  getImageUrl,
  getMediaKey,
  isWatchedNonSkipped,
} from '@/lib/utils';

const STATUS_OPTIONS = [
  { id: 'active', label: 'Watching' },
  { id: 'plan_to_watch', label: 'Plan to Watch' },
  { id: 'on_hold', label: 'On Hold' },
  { id: 'dropped', label: 'Dropped' },
  { id: 'completed', label: 'Completed' },
  { id: 'all', label: 'All' },
] as const;

const SORT_OPTIONS = [
  { id: 'default', label: 'Recently Watched' },
  { id: 'alpha', label: 'A–Z' },
  { id: 'progress', label: 'Progress' },
] as const;

export default function WatchlistPage() {
  const [mounted, setMounted] = useState(false);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [activeHeroId, setActiveHeroId] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<
    'active' | 'all' | 'plan_to_watch' | 'on_hold' | 'dropped' | 'completed'
  >('active');

  const sortMode = useStore((state) => state.showsSortMode || 'default');
  const setSortMode = useStore((state) => state.setShowsSortMode);
  const viewMode = useStore((state) => state.viewMode || 'card');
  const setViewMode = useStore((state) => state.setViewMode);
  const watchlistMap = useStore((state) => state.watchlist);
  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const libraryStatuses = useStore((state) => state.libraryStatuses);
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
    if (status === 'on_hold' || status === 'dropped' || status === 'plan_to_watch' || status === 'completed') return false;
    const w = dedupeWatchedEpisodes(watchedEpisodes[show.id]);
    const next = computeNextEpisode(show.seasons, w);
    return (
      !next.isCaughtUp &&
      !(show.number_of_episodes && show.number_of_episodes > 0 && w.length >= show.number_of_episodes)
    );
  });

  const rawFinished = allTvShows.filter((show) => {
    const status = libraryStatuses[getMediaKey(show.id, 'tv')];
    if (status === 'on_hold' || status === 'dropped') return false;
    const w = dedupeWatchedEpisodes(watchedEpisodes[show.id]);
    const next = computeNextEpisode(show.seasons, w);
    const watchedCount = w.filter(isWatchedNonSkipped).length;
    return (
      next.isCaughtUp ||
      Boolean(show.number_of_episodes && show.number_of_episodes > 0 && watchedCount >= show.number_of_episodes)
    );
  });

  const activeShows = sortShows(rawActive);
  const queueShows =
    statusFilter === 'active' && activeHeroId
      ? activeShows.filter((s) => s.id !== activeHeroId)
      : activeShows;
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

  const statusCountLabel =
    STATUS_OPTIONS.find((s) => s.id === statusFilter)?.label || 'Watching';
  const badgeText = mounted ? `${activeShows.length} ${statusCountLabel}` : undefined;
  const sortLabel = SORT_OPTIONS.find((s) => s.id === sortMode)?.label || 'Recently Watched';

  return (
    <div className="min-h-screen pb-nav">
      <TopNav
        title="Shows"
        badge={badgeText}
        onFilterClick={() => {
          triggerHaptic('light');
          setFilterSheetOpen(true);
        }}
      />

      <div className="w-full max-w-7xl mx-auto px-4 md:px-8 pt-6 flex flex-col gap-7">
        {/* Desktop Page Header + Controls */}
        <section className="flex flex-col gap-4">
          <div className="hidden md:flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <h1 className="text-[32px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
                Shows
              </h1>
              {mounted && (
                <span className="px-3.5 py-1 rounded-full glass-tier-1 text-[12px] font-semibold text-[var(--md-sys-color-primary)] border border-[var(--md-sys-color-primary-container)]/30 tabular-nums">
                  {activeShows.length} {statusCountLabel}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                data-focusable="true"
                onClick={() => {
                  triggerHaptic('light');
                  setFilterSheetOpen(true);
                }}
                className="px-4 py-2 rounded-full glass-tier-1 flex items-center gap-2 text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] hover:bg-[var(--bp-surface-hover)] liquid-spring"
              >
                <span className="material-symbols-rounded text-[18px]">filter_list</span>
                <span>Filter</span>
              </button>
              <button
                type="button"
                data-focusable="true"
                onClick={() => {
                  triggerHaptic('light');
                  setFilterSheetOpen(true);
                }}
                className="px-4 py-2 rounded-full glass-tier-1 flex items-center gap-2 text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] hover:bg-[var(--bp-surface-hover)] liquid-spring"
              >
                <span className="material-symbols-rounded text-[18px]">sort</span>
                <span>Sort: {sortLabel}</span>
              </button>
            </div>
          </div>

          {/* Full-pill Filter Chips */}
          {mounted && (
            <div className="chip-scroll flex items-center gap-2 py-1">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setFilterSheetOpen(true);
                }}
                className="md:hidden shrink-0 px-4 py-2 rounded-full glass-tier-1 flex items-center gap-1.5 text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] min-h-11"
              >
                <span className="material-symbols-rounded text-[18px]">tune</span>
                Filter
              </button>
              {STATUS_OPTIONS.map((chip) => {
                const isActive = statusFilter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setStatusFilter(chip.id)}
                    aria-pressed={isActive}
                    className={`shrink-0 px-4 py-2 rounded-full text-[13px] font-semibold liquid-spring ${
                      isActive
                        ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]'
                        : 'glass-tier-1 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* 2-Column Top Grid: Up Next Hero + Airing This Week */}
        {mounted && statusFilter === 'active' && activeShows.length > 0 && (
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
            <div className="xl:col-span-7">
              <UpNextDeck embedded onActiveHeroChange={setActiveHeroId} />
            </div>
            <div className="xl:col-span-5">
              <MiniScheduleBento />
            </div>
          </section>
        )}

        {/* Active Queue Section */}
        {!mounted ? (
          <div className="space-y-6">
            <div className="h-[340px] rounded-[2rem] bg-[var(--bp-surface-subtle)] animate-pulse" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-52 rounded-[2rem] bg-[var(--bp-surface-subtle)] animate-pulse" />
              ))}
            </div>
          </div>
        ) : (
          <>
            {queueShows.length > 0 && (
              <section className="flex flex-col gap-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-[20px] font-semibold text-[var(--md-sys-color-on-surface)] tracking-tight">
                    {statusFilter === 'active'
                      ? 'Your Active Queue'
                      : STATUS_OPTIONS.find((s) => s.id === statusFilter)?.label || 'My Shows'}
                  </h2>
                  <span className="text-[13px] font-semibold text-[var(--md-sys-color-primary)] tabular-nums">
                    {queueShows.length} {queueShows.length === 1 ? 'show' : 'shows'}
                  </span>
                </div>

                {viewMode === 'grid' ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                    {queueShows.map((show) => {
                      const showWatched = dedupeWatchedEpisodes(watchedEpisodes[show.id]);
                      const totalWatched = showWatched.length;
                      const totalEpisodes = show.number_of_episodes || 0;
                      const progressPercent =
                        totalEpisodes > 0 ? Math.min(100, Math.round((totalWatched / totalEpisodes) * 100)) : 0;
                      const next = computeNextEpisode(show.seasons, showWatched);

                      return (
                        <article
                          key={show.id}
                          className="group glass-tier-1 rounded-[1.5rem] p-2.5 flex flex-col gap-2.5 hover:bg-[var(--bp-surface-hover)] liquid-spring"
                        >
                          <div className="aspect-[2/3] relative w-full rounded-[1rem] bg-[var(--md-sys-color-surface-container-highest)] overflow-visible">
                            <Link
                              href={`/show/${show.id}`}
                              data-focusable="true"
                              className="block relative w-full h-full overflow-hidden rounded-[1rem]"
                            >
                              <Image
                                src={getImageUrl(show.poster_path, 'w342')}
                                alt={show.name}
                                fill
                                sizes="(max-width: 640px) 45vw, (max-width: 1024px) 25vw, 200px"
                                className="object-cover group-hover:scale-105 transition-transform duration-500"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                            </Link>
                            <div className="absolute top-2 right-2 z-10 flex items-center gap-1">
                              <LibraryOverflowMenu
                                label={`Actions for ${show.name}`}
                                actions={[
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
                                    tone: 'danger',
                                    onClick: () => removeFromWatchlist(show.id, 'tv'),
                                  },
                                ]}
                              />
                              <button
                                type="button"
                                data-focusable="true"
                                onClick={() => handleQuickWatchNext(show)}
                                aria-label={`Mark ${show.name} S${String(next.season).padStart(2, '0')}E${String(next.episode).padStart(2, '0')} watched`}
                                className="w-11 h-11 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] flex items-center justify-center shadow-lg hover:scale-110 active:scale-95 transition-all"
                              >
                                <span className="material-symbols-rounded text-[18px]" aria-hidden="true">add</span>
                              </button>
                            </div>
                            <div className="absolute bottom-2.5 left-2.5 z-10 pointer-events-none">
                              <span className="font-mono-tech text-[11px] font-bold text-white bg-black/65 backdrop-blur-md px-2 py-0.5 rounded-full">
                                S{String(next.season).padStart(2, '0')}E{String(next.episode).padStart(2, '0')}
                              </span>
                            </div>
                          </div>

                          <div className="px-1 flex flex-col gap-1.5">
                            <Link
                              href={`/show/${show.id}`}
                              className="text-[14px] font-semibold text-[var(--md-sys-color-on-surface)] truncate group-hover:text-[var(--md-sys-color-primary)] transition-colors"
                            >
                              {show.name}
                            </Link>
                            {totalEpisodes > 0 && (
                              <div className="w-full bg-[var(--bp-divider)] h-1.5 rounded-full overflow-hidden">
                                <div
                                  className="bg-[var(--md-sys-color-primary-container)] h-full transition-all"
                                  style={{ width: `${progressPercent}%` }}
                                />
                              </div>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    <AnimatePresence>
                      {queueShows.map((show) => {
                        const showWatched = dedupeWatchedEpisodes(watchedEpisodes[show.id]);
                        const totalWatched = showWatched.length;
                        const totalEpisodes = show.number_of_episodes || 0;
                        const progressPercent =
                          totalEpisodes > 0 ? Math.min(100, Math.round((totalWatched / totalEpisodes) * 100)) : 0;
                        const next = computeNextEpisode(show.seasons, showWatched);
                        const nextCode = `S${String(next.season).padStart(2, '0')}E${String(next.episode).padStart(2, '0')}`;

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
                              roundedClassName="rounded-[2rem]"
                              onSwipeRight={() => handleQuickWatchNext(show)}
                              rightLabel={nextCode}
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
                              <article className="glass-tier-1 rounded-[2rem] p-4 flex flex-col gap-3.5 group hover:bg-[var(--bp-surface-hover)] liquid-spring">
                                <Link
                                  href={`/show/${show.id}`}
                                  data-focusable="true"
                                  className="relative overflow-hidden rounded-[1rem] aspect-[16/10] bg-[var(--md-sys-color-surface-container-highest)]"
                                >
                                  <Image
                                    src={getImageUrl(show.backdrop_path || show.poster_path, 'w780')}
                                    alt={show.name}
                                    fill
                                    sizes="(max-width: 640px) 95vw, (max-width: 1024px) 45vw, 320px"
                                    className="object-cover group-hover:scale-105 transition-transform duration-500"
                                  />
                                  {show.vote_average ? (
                                    <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full glass-tier-2 text-[11px] font-semibold text-[var(--md-sys-color-on-surface)] tabular-nums flex items-center gap-1">
                                      <span className="text-[var(--md-sys-color-primary)]">★</span>
                                      <span>{show.vote_average.toFixed(1)}</span>
                                    </div>
                                  ) : null}
                                </Link>

                                <div className="flex items-start justify-between gap-2">
                                  <Link href={`/show/${show.id}`} className="min-w-0 flex-1">
                                    <h3 className="text-[16px] font-semibold text-[var(--md-sys-color-on-surface)] truncate group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                                      {show.name}
                                    </h3>
                                    <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] tabular-nums mt-0.5">
                                      <span className="text-[var(--md-sys-color-primary)] font-semibold">{nextCode}</span>
                                      {' · '}
                                      {totalWatched}
                                      {totalEpisodes > 0 ? `/${totalEpisodes}` : ''} eps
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
                                          tone: 'danger',
                                          onClick: () => removeFromWatchlist(show.id, 'tv'),
                                        },
                                      ]}
                                    />
                                    <button
                                      type="button"
                                      data-focusable="true"
                                      onClick={(e) => {
                                        e.preventDefault();
                                        handleQuickWatchNext(show);
                                      }}
                                      aria-label={`Log next episode of ${show.name}`}
                                      className="w-11 h-11 rounded-full bg-[var(--md-sys-color-primary-container)]/15 border border-[var(--md-sys-color-primary-container)]/40 text-[var(--md-sys-color-primary)] flex items-center justify-center hover:bg-[var(--md-sys-color-primary-container)] hover:text-[var(--md-sys-color-on-primary-fixed)] liquid-spring shrink-0"
                                    >
                                      <span className="material-symbols-rounded text-[18px]" aria-hidden="true">add</span>
                                    </button>
                                  </div>
                                </div>

                                <div className="w-full h-1.5 rounded-full bg-[var(--bp-divider)] overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-[var(--md-sys-color-primary-container)] transition-all duration-300"
                                    style={{ width: `${progressPercent}%` }}
                                  />
                                </div>
                              </article>
                            </SwipeableActionCard>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>
                )}
              </section>
            )}

            {activeShows.length === 0 && (
              <div className="glass-tier-1 rounded-[2rem] p-8 my-4 text-center flex flex-col items-center gap-3">
                <div className="w-16 h-16 rounded-full bg-[var(--md-sys-color-primary-container)]/15 border border-[var(--md-sys-color-primary-container)]/35 flex items-center justify-center text-[var(--md-sys-color-primary)] mb-1">
                  <span className="material-symbols-rounded text-[32px]">tv</span>
                </div>
                <h3 className="text-[20px] font-bold text-[var(--md-sys-color-on-surface)]">
                  {allTvShows.length === 0
                    ? 'Your Watchlist is Empty'
                    : statusFilter === 'active'
                      ? "You're All Caught Up!"
                      : 'No Shows in This Filter'}
                </h3>
                <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] max-w-xs leading-relaxed">
                  {allTvShows.length === 0
                    ? 'Add TV shows to track episodes, get air-date reminders, and pick up right where you left off.'
                    : statusFilter === 'active'
                      ? 'You have watched all available episodes in your active shows.'
                      : 'Switch filters or discover something new to binge.'}
                </p>
                <div className="flex gap-2.5 mt-2">
                  {statusFilter !== 'active' && (
                    <button
                      type="button"
                      onClick={() => {
                        setStatusFilter('active');
                        setSortMode('default');
                      }}
                      className="px-5 py-2.5 rounded-full glass-tier-2 text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] liquid-spring"
                    >
                      Reset Filter
                    </button>
                  )}
                  <Link
                    href="/discover"
                    data-focusable="true"
                    className="px-6 py-2.5 bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] rounded-full font-bold text-[13px] hover:brightness-110 liquid-spring shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
                  >
                    + Discover Shows
                  </Link>
                </div>
              </div>
            )}

            {finishedShows.length > 0 && statusFilter === 'active' && (
              <section className="mt-4 flex flex-col gap-5">
                <div className="flex items-center gap-4">
                  <div className="h-px bg-[var(--bp-divider)] flex-1" />
                  <h2 className="font-mono-tech text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] uppercase tracking-widest">
                    Finished / Caught Up
                  </h2>
                  <div className="h-px bg-[var(--bp-divider)] flex-1" />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {finishedShows.map((show) => {
                    const totalWatched = dedupeWatchedEpisodes(watchedEpisodes[show.id]).length;

                    return (
                      <div
                        key={show.id}
                        className="glass-tier-1 rounded-[1.5rem] overflow-hidden flex group opacity-85 hover:opacity-100 transition-opacity"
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
                              <h3 className="font-semibold text-[var(--md-sys-color-on-surface)] text-[15px] leading-tight truncate">
                                {show.name}
                              </h3>
                              <p className="font-mono-tech text-[12px] text-[var(--md-sys-color-on-surface-variant)] truncate mt-1">
                                {totalWatched} Episodes · Caught Up
                              </p>
                            </Link>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.preventDefault();
                                removeFromWatchlist(show.id, 'tv');
                              }}
                              aria-label={`Remove ${show.name} from watchlist`}
                              className="w-11 h-11 glass-tier-2 rounded-full flex justify-center items-center flex-shrink-0 text-[var(--md-sys-color-on-surface-variant)] hover:bg-rose-500/80 hover:text-white transition-all"
                            >
                              <span className="material-symbols-rounded text-[18px]">close</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            <ForYouRecommendations type="tv" />
            <SmartShelves />
          </>
        )}
      </div>

      <FilterSortSheet
        open={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        title="Filter & Sort Shows"
        statusOptions={STATUS_OPTIONS}
        statusValue={statusFilter}
        onStatusChange={(id) => setStatusFilter(id)}
        sortOptions={SORT_OPTIONS}
        sortValue={sortMode}
        onSortChange={(id) => setSortMode(id)}
        viewMode={viewMode}
        onViewModeChange={(mode) => setViewMode(mode)}
        onReset={() => {
          setStatusFilter('active');
          setSortMode('default');
          setViewMode('card');
        }}
      />
    </div>
  );
}
