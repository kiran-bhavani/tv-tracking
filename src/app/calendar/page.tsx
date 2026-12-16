"use client";

import { useEffect, useMemo, useState } from 'react';
import TopNav from '@/components/TopNav';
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

const CALENDAR_CACHE_KEY = 'calendar_schedule_v2';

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
  const [viewMode, setViewMode] = useState<'list' | 'month'>('list');
  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  useEffect(() => {
    setMounted(true);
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
              daysOffset,
            };
          })
          .filter(Boolean)
          .sort((a: any, b: any) => a.daysOffset - b.daysOffset);

        cacheManager.set(`${CALENDAR_CACHE_KEY}_${activeShowIdsKey}`, parsed, 1000 * 60 * 30);

        if (isMounted) {
          setScheduleItems(parsed);
          setLoading(false);
        }
      } catch (err) {
        console.error("Failed to load release calendar schedule:", err);
        if (isMounted) setLoading(false);
      }
    }

    loadSchedule();
    return () => {
      isMounted = false;
    };
  }, [mounted, activeShowIdsKey, activeTvShows]);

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

  const renderSection = (title: string, items: any[]) => {
    if (items.length === 0) return null;

    return (
      <div className="flex flex-col gap-3">
        <h3 className="text-[12px] font-bold uppercase tracking-wider text-[var(--md-sys-color-primary)] flex items-center gap-1.5 px-4">
          <span className="material-symbols-rounded text-[14px]">calendar_month</span> {title} ({items.length})
        </h3>

        <div className="flex flex-col gap-3 px-4">
          {items.map((item) => {
            const thumb = getImageUrl(
              item.next_episode_to_air?.still_path || item.backdrop_path || item.poster_path,
              'w500'
            );

            return (
              <div
                key={`${item.showId}_S${item.season}E${item.episode}`}
                className="glass-panel specular-card rounded-xl p-3.5 sm:p-4 flex items-center justify-between gap-4 group hover:border-[var(--md-sys-color-primary)]/35 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <Link
                    href={`/show/${item.showId}`}
                    data-focusable="true"
                    className="w-24 sm:w-32 aspect-video relative rounded-xl overflow-hidden bg-[var(--md-sys-color-surface-container-highest)] flex-shrink-0 border border-[var(--bp-glass-border)]"
                  >
                    <Image src={thumb} alt={item.showName} fill sizes="128px" className="object-cover group-hover:scale-105 transition-transform duration-300" />
                  </Link>

                  <div className="flex flex-col min-w-0">
                    <Link
                      href={`/show/${item.showId}`}
                      className="font-bold text-[var(--md-sys-color-on-surface)] text-sm sm:text-base leading-snug truncate group-hover:text-[var(--md-sys-color-primary)] transition-colors"
                    >
                      {item.showName}
                    </Link>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="font-mono-tech text-[11px] font-bold text-[var(--md-sys-color-primary)]">
                        S{String(item.season).padStart(2, '0')} · E{String(item.episode).padStart(2, '0')}
                      </span>
                    </div>
                    <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-1 truncate">
                      {item.episodeName || 'Upcoming Episode'} •{' '}
                      {new Date(`${item.airDate}T00:00:00`).toLocaleDateString(language || 'en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleMarkWatched(item)}
                  aria-label={`Mark ${item.showName} S${item.season} E${item.episode} as watched`}
                  className="bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-medium text-[12px] px-3.5 py-2.5 rounded-full transition-transform active:scale-95 flex items-center gap-1.5 flex-shrink-0 shadow-sm"
                  title="Mark this episode as watched"
                >
                  <span className="material-symbols-rounded text-[18px]">check</span>
                  <span className="hidden sm:inline">Watched</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-background)] pb-32">
      <TopNav title="Schedule" />

      <div className="max-w-5xl mx-auto pt-6 flex flex-col gap-6">
        {mounted && activeShowIdsKey && (
          <div className="px-4">
            <div className="glass-panel rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-[var(--md-sys-color-on-surface)]">
                  Add to Your Personal Calendar
                </p>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  Export upcoming episode air dates for Google, Apple, or Outlook Calendar
                </p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <div className="flex items-center bg-[var(--bp-track-bg)] p-1 rounded-full border border-[var(--bp-glass-border)]">
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-colors ${
                      viewMode === 'list'
                        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                        : 'text-[var(--md-sys-color-on-surface-variant)]'
                    }`}
                  >
                    List
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('month')}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-colors ${
                      viewMode === 'month'
                        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                        : 'text-[var(--md-sys-color-on-surface-variant)]'
                    }`}
                  >
                    Month
                  </button>
                </div>
                <a
                  href={`/api/calendar/ics?shows=${encodeURIComponent(activeShowIdsKey)}&alarm=30`}
                  download="bingepulse-schedule.ics"
                  className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-bold hover:opacity-90 transition-opacity"
                >
                  Export .ics
                </a>
              </div>
            </div>
          </div>
        )}
        {loading || !mounted ? (
          <div className="text-center text-[var(--md-sys-color-on-surface-variant)] py-16 px-6">
            <div className="w-10 h-10 border-2 border-[var(--md-sys-color-primary)] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-sm font-medium">Loading release schedule...</p>
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="px-4">
            <div className="glass-panel specular-card rounded-2xl p-8 my-2 text-center flex flex-col items-center gap-3">
              <div className="w-16 h-16 rounded-full bg-[var(--md-sys-color-primary)]/15 border border-[var(--md-sys-color-primary)]/30 flex items-center justify-center text-[var(--md-sys-color-primary)] mb-1">
                <span className="material-symbols-rounded text-[32px]">calendar_month</span>
              </div>
              <h3 className="text-xl font-bold text-[var(--md-sys-color-on-surface)]">No Upcoming Episodes</h3>
              <p className="text-sm leading-relaxed max-w-sm mx-auto text-[var(--md-sys-color-on-surface-variant)]">
                Air dates for your active shows will appear here automatically. Add trending shows to track their release schedule!
              </p>
              <Link
                href="/discover"
                className="mt-2 px-6 py-2.5 bg-gradient-to-r from-[#F43F5E] to-[#FB7185] text-white rounded-full font-bold text-sm shadow-lg shadow-[#F43F5E]/25 hover:brightness-110 active:scale-95 transition-all"
              >
                + Discover Shows
              </Link>
            </div>
          </div>
        ) : viewMode === 'month' ? (
          <div className="px-4">
            <div className="glass-panel rounded-2xl p-4">
              <div className="flex items-center justify-between mb-4">
                <button
                  type="button"
                  onClick={() => setMonthCursor((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))}
                  className="w-9 h-9 rounded-full bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] flex items-center justify-center"
                  aria-label="Previous month"
                >
                  <span className="material-symbols-rounded text-[18px]">chevron_left</span>
                </button>
                <h2 className="font-display font-bold text-base text-[var(--md-sys-color-on-surface)]">
                  {monthCursor.toLocaleDateString(language || 'en-US', { month: 'long', year: 'numeric' })}
                </h2>
                <button
                  type="button"
                  onClick={() => setMonthCursor((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))}
                  className="w-9 h-9 rounded-full bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] flex items-center justify-center"
                  aria-label="Next month"
                >
                  <span className="material-symbols-rounded text-[18px]">chevron_right</span>
                </button>
              </div>
              <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-bold uppercase text-[var(--md-sys-color-on-surface-variant)] mb-2">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                  <div key={day}>{day}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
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
                      return <div key={`empty-${idx}`} className="min-h-[72px] rounded-xl bg-transparent" />;
                    }
                    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                    const dayItems = visibleItems.filter((it) => it.airDate.slice(0, 10) === iso);
                    const isToday = iso === todayIso;
                    return (
                      <div
                        key={iso}
                        className={`min-h-[72px] rounded-xl p-1.5 border flex flex-col gap-1 ${
                          isToday
                            ? 'border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary)]/10'
                            : 'border-[var(--bp-glass-border)] bg-[var(--md-sys-color-surface-container)]/60'
                        }`}
                      >
                        <span className={`text-[11px] font-bold ${isToday ? 'text-[var(--md-sys-color-primary)]' : 'text-[var(--md-sys-color-on-surface-variant)]'}`}>
                          {day}
                        </span>
                        {dayItems.slice(0, 2).map((item) => (
                          <Link
                            key={`${item.showId}_S${item.season}E${item.episode}`}
                            href={`/show/${item.showId}`}
                            className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[var(--md-sys-color-primary)]/15 text-[var(--md-sys-color-primary)] truncate hover:bg-[var(--md-sys-color-primary)]/25"
                            title={`${item.showName} S${item.season}E${item.episode}`}
                          >
                            {item.showName}
                          </Link>
                        ))}
                        {dayItems.length > 2 && (
                          <span className="text-[9px] text-[var(--md-sys-color-on-surface-variant)] font-bold px-1">
                            +{dayItems.length - 2} more
                          </span>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          </div>
        ) : (
          <>
            {renderSection("Airing Today", todayItems)}
            {renderSection("This Week", thisWeekItems)}
            {renderSection("Next Week", nextWeekItems)}
            {renderSection("Later This Month & Next", laterItems)}
          </>
        )}
      </div>
    </div>
  );
}
