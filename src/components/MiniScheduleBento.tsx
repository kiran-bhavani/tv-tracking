"use client";

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useStore } from '@/store/useStore';
import { getUpcomingEpisodes } from '@/lib/tmdb-client';
import { cacheManager } from '@/lib/cache';
import { getLocalIsoDate, getMediaKey } from '@/lib/utils';

export default function MiniScheduleBento() {
  const watchlist = useStore((s) => s.watchlist);
  const libraryStatuses = useStore((s) => s.libraryStatuses);
  const language = useStore((s) => s.language);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const activeShowIds = useMemo(
    () =>
      Object.values(watchlist || {})
        .filter((s) => {
          if (!s || s.type !== 'tv') return false;
          const st = libraryStatuses[getMediaKey(s.id, 'tv')];
          return st !== 'on_hold' && st !== 'dropped';
        })
        .map((s) => s.id)
        .toSorted((a, b) => a - b),
    [watchlist, libraryStatuses]
  );

  const idsKey = activeShowIds.join(',');

  useEffect(() => {
    let active = true;
    if (!idsKey) {
      setItems([]);
      setLoading(false);
      return;
    }

    const cacheKey = `mini_schedule_bento_${idsKey}`;
    const cached = cacheManager.get<any[]>(cacheKey);
    if (cached) {
      setItems(cached);
      setLoading(false);
      return;
    }

    getUpcomingEpisodes(activeShowIds.slice(0, 20))
      .then((raw) => {
        if (!active) return;
        const todayIso = getLocalIsoDate();
        const nextList = (raw || [])
          .filter((item: any) => item?.next_episode_to_air?.air_date && item.next_episode_to_air.air_date.slice(0, 10) >= todayIso)
          .map((item: any) => ({
            showId: item.showId,
            showName: item.showName,
            season: item.next_episode_to_air.season_number,
            episode: item.next_episode_to_air.episode_number,
            airDate: item.next_episode_to_air.air_date,
          }))
          .toSorted((a: any, b: any) => a.airDate.localeCompare(b.airDate))
          .slice(0, 4);
        cacheManager.set(cacheKey, nextList, 1000 * 60 * 30);
        setItems(nextList);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [idsKey, activeShowIds]);

  return (
    <div className="hidden xl:flex flex-col justify-between h-full min-h-[340px] sm:min-h-[400px] rounded-2xl bg-[var(--md-sys-color-surface)] border border-[var(--bp-glass-border)] p-5 shadow-lg">
      <div>
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <span className="material-symbols-rounded text-[18px] text-[var(--md-sys-color-primary)]" aria-hidden="true">
              calendar_month
            </span>
            <h2 className="font-display text-base font-bold text-[var(--md-sys-color-on-surface)] tracking-tight">
              Airing Soon
            </h2>
          </div>
          <Link
            href="/calendar"
            className="text-xs font-bold text-[var(--md-sys-color-primary)] hover:underline flex items-center gap-0.5"
          >
            Schedule
            <span className="material-symbols-rounded text-[14px]" aria-hidden="true">arrow_forward</span>
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 rounded-xl bg-[var(--bp-track-bg)] animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="py-10 text-center flex flex-col items-center gap-2">
            <span className="material-symbols-rounded text-[28px] text-[var(--md-sys-color-on-surface-variant)]/50" aria-hidden="true">
              event_available
            </span>
            <p className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)] max-w-[200px]">
              No upcoming episodes in the next few weeks for your active shows.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--bp-glass-border)]">
            {items.map((ep) => (
              <Link
                key={`${ep.showId}_S${ep.season}E${ep.episode}`}
                href={`/show/${ep.showId}`}
                className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3 group"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                    {ep.showName}
                  </p>
                  <p className="font-mono-tech text-[11px] font-semibold text-[var(--md-sys-color-secondary)]">
                    S{String(ep.season).padStart(2, '0')} · E{String(ep.episode).padStart(2, '0')}
                  </p>
                </div>
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[var(--bp-glass-pill)] border border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface-variant)] shrink-0">
                  {new Date(`${ep.airDate.slice(0, 10)}T00:00:00`).toLocaleDateString(language || 'en-US', {
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>

      <Link
        href="/diary"
        className="mt-4 pt-3 border-t border-[var(--bp-glass-border)] flex items-center justify-between text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors"
      >
        <span className="flex items-center gap-1.5">
          <span className="material-symbols-rounded text-[16px] text-[var(--md-sys-color-primary)]" aria-hidden="true">history_edu</span>
          Open Watch Diary
        </span>
        <span className="material-symbols-rounded text-[16px]" aria-hidden="true">chevron_right</span>
      </Link>
    </div>
  );
}
