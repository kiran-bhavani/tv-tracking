"use client";

import { useEffect, useMemo, useState } from 'react';
import TopNav from '@/components/TopNav';
import { handleTabListKeyDown } from '@/lib/a11y';
import { useStore } from '@/store/useStore';
import Image from 'next/image';
import Link from 'next/link';
import {
  canonicalEpisodeId,
  findWatchedEpisode,
  getImageUrl,
  getLocalIsoDate,
  getMediaKey,
} from '@/lib/utils';
import { logActivity } from '@/lib/activity';
import { getUpcomingEpisodes } from '@/lib/tmdb-client';
import { cacheManager } from '@/lib/cache';

const CALENDAR_CACHE_KEY = 'calendar_schedule_v3';

function parseDayOffset(airDateStr: string, todayIso: string): number {
  const [y1, m1, d1] = todayIso.split('-').map(Number);
  const [y2, m2, d2] = airDateStr.slice(0, 10).split('-').map(Number);
  const utcToday = Date.UTC(y1, m1 - 1, d1);
  const utcAir = Date.UTC(y2, m2 - 1, d2);
  return Math.round((utcAir - utcToday) / (1000 * 60 * 60 * 24));
}

export default function ReleaseCalendarPage() {
  const [mounted, setMounted] = useState(false);
  const watchlist = useStore((state) => state.watchlist);
  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const libraryStatuses = useStore((state) => state.libraryStatuses);
  const toggleEpisodeWatched = useStore((state) => state.toggleEpisodeWatched);
  const language = useStore((state) => state.language);

  const [scheduleItems, setScheduleItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [viewMode, setViewMode] = useState<'list' | 'month'>('list');
  const [selectedDayIso, setSelectedDayIso] = useState<string>(() => getLocalIsoDate());
  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches) {
      setViewMode('month');
    }
  }, []);

  const activeTvShows = useMemo(
    () =>
      Object.values(watchlist || {}).filter((show) => {
        if (!show || show.type !== 'tv') return false;
        const status = libraryStatuses[getMediaKey(show.id, 'tv')];
        return status !== 'on_hold' && status !== 'dropped';
      }),
    [watchlist, libraryStatuses]
  );

  const activeShowIdsKey = useMemo(
    () => activeTvShows.map((s) => s.id).toSorted((a, b) => a - b).join(','),
    [activeTvShows]
  );

  useEffect(() => {
    if (!mounted) return;
    let isMounted = true;

    async function loadSchedule() {
      if (activeTvShows.length === 0) {
        setScheduleItems([]);
        setLoading(false);
        return;
      }

      const cached = cacheManager.get<any[]>(`${CALENDAR_CACHE_KEY}_${activeShowIdsKey}`);
      if (cached) {
        setScheduleItems(cached);
        setLoading(false);
        return;
      }

      try {
        const rawSchedule = await getUpcomingEpisodes(activeTvShows.map((s) => s.id));
        const todayIso = getLocalIsoDate();

        const parsed = (rawSchedule || [])
          .filter((item) => item?.next_episode_to_air?.air_date)
          .map((item: any) => {
            const ep = item.next_episode_to_air;
            const daysOffset = parseDayOffset(ep.air_date, todayIso);
            if (daysOffset < 0 || daysOffset > 60) return null;

            return {
              showId: item.showId,
              showName: item.showName,
              poster_path: item.poster_path,
              backdrop_path: item.backdrop_path || null,
              next_episode_to_air: {
                still_path: ep.still_path || null,
              },
              season: ep.season_number ?? 1,
              episode: ep.episode_number ?? 1,
              episodeId: ep.id,
              episodeName: ep.name || `Episode ${ep.episode_number}`,
              airDate: ep.air_date,
              airTime: ep.air_time || null,
              daysOffset,
            };
          })
          .filter(Boolean)
          .sort((a: any, b: any) => a.daysOffset - b.daysOffset);

        cacheManager.set(`${CALENDAR_CACHE_KEY}_${activeShowIdsKey}`, parsed, 1000 * 60 * 30);

        if (isMounted) {
          setFetchError(false);
          setScheduleItems(parsed);
          setLoading(false);
        }
      } catch (err) {
        console.error("Failed to load release calendar schedule:", err);
        if (isMounted) {
          setFetchError(true);
          setLoading(false);
        }
      }
    }

    loadSchedule();
    return () => {
      isMounted = false;
    };
  }, [mounted, activeShowIdsKey, activeTvShows, reloadNonce]);

  const visibleItems = useMemo(
    () =>
      scheduleItems.filter(
        (item) => !findWatchedEpisode(watchedEpisodes[item.showId], item.season, item.episode, item.episodeId)
      ),
    [scheduleItems, watchedEpisodes]
  );

  const todayItems = visibleItems.filter((i) => i.daysOffset === 0);
  const thisWeekItems = visibleItems.filter((i) => i.daysOffset > 0 && i.daysOffset <= 7);
  const nextWeekItems = visibleItems.filter((i) => i.daysOffset > 7 && i.daysOffset <= 14);
  const laterItems = visibleItems.filter((i) => i.daysOffset > 14);

  const handleMarkWatched = (item: any) => {
    const epId = canonicalEpisodeId(item.season, item.episode, item.episodeId);
    logActivity(item.showId, item.showName, item.season, item.episode, item.episodeName);
    toggleEpisodeWatched(item.showId, {
      id: epId,
      season: item.season,
      episode: item.episode,
    });
  };

  const renderSection = (title: string, items: any[], isToday = false) => {
    if (items.length === 0) return null;

    return (
      <section className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between">
          <h3 className="text-[13px] font-bold uppercase tracking-wider text-[var(--md-sys-color-primary-container)] flex items-center gap-2">
            <span className="material-symbols-rounded text-[16px]">calendar_month</span>
            <span>{title}</span>
          </h3>
          <span className="px-2.5 py-0.5 rounded-full glass-tier-1 text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
            {items.length}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item) => {
            const thumb = getImageUrl(
              item.next_episode_to_air?.still_path || item.backdrop_path || item.poster_path,
              'w500'
            );

            return (
              <div
                key={`${item.showId}_S${item.season}E${item.episode}`}
                className={`glass-tier-1 rounded-[1.5rem] p-4 flex items-center justify-between gap-4 group hover:bg-[var(--bp-surface-hover)] liquid-spring ${
                  isToday ? 'border border-[var(--md-sys-color-primary-container)]/60 ring-1 ring-[var(--md-sys-color-primary-container)]/25' : ''
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <Link
                    href={`/show/${item.showId}`}
                    data-focusable="true"
                    className="w-24 sm:w-28 aspect-video relative rounded-[0.875rem] overflow-hidden bg-[var(--md-sys-color-surface-container-highest)] flex-shrink-0 border border-[var(--bp-divider)]"
                  >
                    <Image
                      src={thumb}
                      alt={item.showName}
                      fill
                      sizes="112px"
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </Link>

                  <div className="flex flex-col min-w-0">
                    <Link
                      href={`/show/${item.showId}`}
                      className="font-semibold text-[var(--md-sys-color-on-surface)] text-[15px] leading-snug truncate group-hover:text-[var(--md-sys-color-primary)] transition-colors"
                    >
                      {item.showName}
                    </Link>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="font-mono-tech text-[12px] font-semibold text-[var(--md-sys-color-primary)]">
                        S{String(item.season).padStart(2, '0')}E{String(item.episode).padStart(2, '0')}
                      </span>
                      {isToday && (
                        <span className="px-2 py-0.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] text-[10px] font-bold">
                          TODAY
                        </span>
                      )}
                    </div>
                    <span className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] mt-1 truncate">
                      {item.episodeName || 'Upcoming Episode'} ·{' '}
                      {new Date(`${item.airDate}T00:00:00`).toLocaleDateString(language || 'en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                      })}
                      {item.airTime ? ` · ${item.airTime}` : ''}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleMarkWatched(item)}
                  aria-label={`Mark ${item.showName} S${item.season} E${item.episode} as watched`}
                  className="bg-[var(--md-sys-color-primary-container)] hover:brightness-110 text-[var(--md-sys-color-on-primary-fixed)] font-semibold text-[12px] px-4 py-2.5 rounded-full liquid-spring flex items-center gap-1.5 flex-shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
                  title="Mark this episode as watched"
                >
                  <span className="material-symbols-rounded text-[18px]">check</span>
                  <span className="hidden sm:inline">Watched</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  const upcomingCount = todayItems.length + thisWeekItems.length;

  return (
    <div className="min-h-screen pb-nav">
      <TopNav
        title="Schedule"
        badge={mounted && upcomingCount > 0 ? `${upcomingCount} Airing` : undefined}
      />

      <div className="max-w-7xl mx-auto px-4 md:px-8 pt-6 flex flex-col gap-7">
        {mounted && (
          <section className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <h1 className="hidden md:block text-[32px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
                Schedule
              </h1>
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--md-sys-color-primary-container)]/15 border border-[var(--md-sys-color-primary-container)]/35 text-[var(--md-sys-color-primary)] text-[12px] font-semibold tabular-nums">
                <span className="w-2 h-2 rounded-full bg-[var(--md-sys-color-primary-container)] animate-pulse" />
                {upcomingCount} Airing This Week
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div
                className="inline-flex items-center p-1 rounded-full glass-tier-1"
                role="tablist"
                aria-label="Schedule view"
                onKeyDown={handleTabListKeyDown}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'list'}
                  tabIndex={viewMode === 'list' ? 0 : -1}
                  onClick={() => setViewMode('list')}
                  className={`px-4 py-1.5 rounded-full text-[13px] font-semibold liquid-spring ${
                    viewMode === 'list'
                      ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)]'
                      : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                  }`}
                >
                  List
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'month'}
                  tabIndex={viewMode === 'month' ? 0 : -1}
                  onClick={() => setViewMode('month')}
                  className={`px-4 py-1.5 rounded-full text-[13px] font-semibold liquid-spring ${
                    viewMode === 'month'
                      ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)]'
                      : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                  }`}
                >
                  Month
                </button>
              </div>

              {activeShowIdsKey && (
                <a
                  href={`/api/calendar/ics?shows=${encodeURIComponent(activeShowIdsKey)}&alarm=30`}
                  download="bingepulse-schedule.ics"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] text-[13px] font-semibold hover:brightness-110 liquid-spring shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
                >
                  <span className="material-symbols-rounded text-[18px]">calendar_add_on</span>
                  <span>Sync Calendar (.ics)</span>
                </a>
              )}
            </div>
          </section>
        )}

        {loading || !mounted ? (
          <div className="text-center text-[var(--md-sys-color-on-surface-variant)] py-16 px-6">
            <div className="w-10 h-10 border-2 border-[var(--md-sys-color-primary-container)] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-sm font-medium">Loading release schedule...</p>
          </div>
        ) : fetchError ? (
          <div className="glass-tier-1 rounded-[2rem] p-8 text-center flex flex-col items-center gap-3">
            <span className="material-symbols-rounded text-[32px] text-[var(--md-sys-color-error)]" aria-hidden="true">error</span>
            <h3 className="text-lg font-bold text-[var(--md-sys-color-on-surface)]">Unable to Load Schedule</h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] max-w-xs">
              Check your connection and try again.
            </p>
            <button
              type="button"
              onClick={() => {
                setFetchError(false);
                setLoading(true);
                setReloadNonce((n) => n + 1);
              }}
              className="px-5 py-2.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] text-xs font-bold hover:brightness-110"
            >
              Retry
            </button>
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="glass-tier-1 rounded-[2rem] p-8 text-center flex flex-col items-center gap-3">
            <div className="w-16 h-16 rounded-full bg-[var(--md-sys-color-primary-container)]/15 border border-[var(--md-sys-color-primary-container)]/35 flex items-center justify-center text-[var(--md-sys-color-primary-container)] mb-1">
              <span className="material-symbols-rounded text-[32px]">calendar_month</span>
            </div>
            <h3 className="text-xl font-bold text-[var(--md-sys-color-on-surface)]">No Upcoming Episodes</h3>
            <p className="text-sm leading-relaxed max-w-sm mx-auto text-[var(--md-sys-color-on-surface-variant)]">
              Air dates for your active shows will appear here automatically. Add trending shows to track their release schedule!
            </p>
            <Link
              href="/discover"
              className="mt-2 px-6 py-2.5 bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] rounded-full font-bold text-sm hover:brightness-110 liquid-spring"
            >
              + Discover Shows
            </Link>
          </div>
        ) : viewMode === 'month' ? (
          <div className="glass-tier-1 rounded-[2rem] p-5 sm:p-6">
            <div className="flex items-center justify-between mb-5">
              <button
                type="button"
                onClick={() => setMonthCursor((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))}
                className="w-10 h-10 rounded-full glass-tier-2 hover:bg-[var(--bp-surface-hover)] flex items-center justify-center liquid-spring"
                aria-label="Previous month"
              >
                <span className="material-symbols-rounded text-[20px]">chevron_left</span>
              </button>
              <h2 className="font-bold text-lg text-[var(--md-sys-color-on-surface)]">
                {monthCursor.toLocaleDateString(language || 'en-US', { month: 'long', year: 'numeric' })}
              </h2>
              <button
                type="button"
                onClick={() => setMonthCursor((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))}
                className="w-10 h-10 rounded-full glass-tier-2 hover:bg-[var(--bp-surface-hover)] flex items-center justify-center liquid-spring"
                aria-label="Next month"
              >
                <span className="material-symbols-rounded text-[20px]">chevron_right</span>
              </button>
            </div>
            <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-bold uppercase text-[var(--md-sys-color-on-surface-variant)] mb-2">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                <div key={day}>{day}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-2">
              {(() => {
                const year = monthCursor.getFullYear();
                const month = monthCursor.getMonth();
                const firstDay = new Date(year, month, 1).getDay();
                const daysInMonth = new Date(year, month + 1, 0).getDate();
                const cells: Array<number | null> = [
                  ...Array(firstDay).fill(null),
                  ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
                ];
                const todayIso = getLocalIsoDate();
                return cells.map((day, idx) => {
                  if (day === null) {
                    return <div key={`empty-${idx}`} className="min-h-[72px] rounded-2xl bg-transparent" />;
                  }
                  const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                  const dayItems = visibleItems.filter((it) => it.airDate.slice(0, 10) === iso);
                  const isToday = iso === todayIso;
                  const isSelected = iso === selectedDayIso;
                  return (
                    <button
                      key={iso}
                      type="button"
                      onClick={() => setSelectedDayIso(iso)}
                      className={`min-h-[60px] sm:min-h-[76px] rounded-2xl p-2 border flex flex-col gap-1 text-left transition-colors ${
                        isSelected
                          ? 'border-[var(--md-sys-color-primary-container)] bg-[var(--md-sys-color-primary-container)]/15'
                          : isToday
                            ? 'border-[var(--md-sys-color-primary)]/50 bg-[var(--md-sys-color-primary)]/10'
                            : 'border-[var(--bp-divider)] bg-[var(--bp-surface-subtle)] hover:bg-[var(--bp-surface-hover)]'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className={`text-[12px] font-bold tabular-nums ${isToday || isSelected ? 'text-[var(--md-sys-color-primary)]' : 'text-[var(--md-sys-color-on-surface-variant)]'}`}>
                          {day}
                        </span>
                        {dayItems.length > 0 && (
                          <span className="sm:hidden w-1.5 h-1.5 rounded-full bg-[var(--md-sys-color-primary-container)]" />
                        )}
                      </div>
                      <div className="hidden sm:flex flex-col gap-1 w-full">
                        {dayItems.slice(0, 2).map((item) => (
                          <span
                            key={`${item.showId}_S${item.season}E${item.episode}`}
                            className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-[var(--md-sys-color-primary-container)]/20 text-[var(--md-sys-color-primary)] truncate"
                          >
                            {item.showName}
                          </span>
                        ))}
                        {dayItems.length > 2 && (
                          <span className="text-[10px] text-[var(--md-sys-color-on-surface-variant)] font-bold px-1">
                            +{dayItems.length - 2} more
                          </span>
                        )}
                      </div>
                    </button>
                  );
                });
              })()}
            </div>

            {/* Selected Day Agenda */}
            <div className="mt-5 pt-5 border-t border-[var(--bp-divider)]">
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--md-sys-color-primary)] mb-3">
                {new Date(`${selectedDayIso}T00:00:00`).toLocaleDateString(language || 'en-US', {
                  weekday: 'long',
                  month: 'short',
                  day: 'numeric',
                })}
              </p>
              {(() => {
                const selectedItems = visibleItems.filter((it) => it.airDate.slice(0, 10) === selectedDayIso);
                if (selectedItems.length === 0) {
                  return (
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                      No episodes airing on this date.
                    </p>
                  );
                }
                return (
                  <div className="flex flex-col gap-2.5">
                    {selectedItems.map((item) => (
                      <div
                        key={`${item.showId}_S${item.season}E${item.episode}`}
                        className="flex items-center justify-between gap-3 p-3 rounded-2xl glass-tier-2"
                      >
                        <Link href={`/show/${item.showId}`} className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate hover:text-[var(--md-sys-color-primary)]">
                            {item.showName}
                          </p>
                          <p className="text-xs text-[var(--md-sys-color-primary)] font-mono-tech font-semibold">
                            S{String(item.season).padStart(2, '0')}E{String(item.episode).padStart(2, '0')} · {item.episodeName || 'Upcoming'}
                          </p>
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleMarkWatched(item)}
                          className="px-4 py-1.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] text-xs font-bold shrink-0"
                        >
                          Watched
                        </button>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-7">
            {renderSection("Airing Today", todayItems, true)}
            {renderSection("This Week", thisWeekItems)}
            {renderSection("Next Week", nextWeekItems)}
            {renderSection("Later This Month & Next", laterItems)}
          </div>
        )}
      </div>
    </div>
  );
}
