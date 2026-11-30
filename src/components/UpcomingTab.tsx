"use client";

import { useEffect, useState, useRef } from 'react';
import { getUpcomingEpisodes } from '@/lib/tmdb-client';
import Image from 'next/image';
import Link from 'next/link';
import { Calendar as CalendarIcon, Clock, ChevronRight, Tv } from 'lucide-react';
import { getImageUrl } from '@/lib/utils';
import { cacheManager } from '@/lib/cache';
import { format, formatDistanceToNow, parseISO } from 'date-fns';

interface UpcomingTabProps {
  showIds: number[];
}

export default function UpcomingTab({ showIds }: UpcomingTabProps) {
  const [upcoming, setUpcoming] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  // Stable ref so the effect only re-runs when the actual IDs change, not on every render
  const idsKey = showIds.toSorted((a, b) => a - b).join(',');
  const prevIdsKey = useRef('');

  useEffect(() => {
    if (idsKey === prevIdsKey.current) return;
    prevIdsKey.current = idsKey;

    let mounted = true;

    async function fetchUpcoming() {
      if (showIds.length === 0) {
        setUpcoming([]);
        setLoading(false);
        return;
      }

      // Check cache first — upcoming episodes are valid for 30 minutes
      const cacheKey = `upcoming_${idsKey}`;
      const cached = cacheManager.get<any[]>(cacheKey);
      if (cached) {
        if (mounted) { setUpcoming(cached); setLoading(false); }
        return;
      }

      try {
        // Batched in chunks of 6 inside tmdb-client with per-show caching
        const results = await getUpcomingEpisodes(showIds);

        const sorted = results.toSorted((a, b) =>
          String(a.next_episode_to_air?.air_date || '').localeCompare(
            String(b.next_episode_to_air?.air_date || '')
          )
        );

        // Cache for 30 minutes
        cacheManager.set(cacheKey, sorted, 30 * 60 * 1000);

        if (mounted) { setUpcoming(sorted); setLoading(false); }
      } catch (error) {
        console.error("Failed to fetch upcoming episodes", error);
        if (mounted) setLoading(false);
      }
    }

    fetchUpcoming();
    return () => { mounted = false; };
  }, [idsKey, showIds]);

  if (loading) {
    return (
      <div className="flex flex-col gap-3">
        {[1,2,3].map(i => (
          <div key={i} className="bg-[var(--md-sys-color-surface-container)]/40 rounded-xl overflow-hidden flex border border-border/30 animate-pulse">
            <div className="w-24 h-24 bg-[var(--md-sys-color-surface-container-highest)] flex-shrink-0" />
            <div className="flex-1 p-4 space-y-2">
              <div className="h-4 bg-[var(--md-sys-color-surface-container-highest)] rounded w-2/3" />
              <div className="h-3 bg-[var(--md-sys-color-surface-container-highest)] rounded w-1/2" />
              <div className="h-3 bg-[var(--md-sys-color-surface-container-highest)] rounded w-1/3 mt-4" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (upcoming.length === 0) {
    return (
      <div className="text-center text-[var(--md-sys-color-on-surface-variant)] py-16 flex flex-col items-center gap-4">
        <div className="w-20 h-20 bg-[var(--md-sys-color-surface-container-highest)] rounded-full flex items-center justify-center mb-2">
          <CalendarIcon className="w-8 h-8 text-[var(--md-sys-color-on-surface-variant)] opacity-50" />
        </div>
        <h3 className="text-lg font-bold text-[var(--md-sys-color-on-surface)]">No New Releases</h3>
        <p className="text-sm px-8 text-[var(--md-sys-color-on-surface-variant)]">
          None of your tracked shows have new episodes scheduled.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {upcoming.map((item) => {
        const episode = item.next_episode_to_air;
        const airDate = parseISO(episode.air_date);
        const isAiringToday = new Date().toDateString() === airDate.toDateString();

        return (
          <Link
            key={item.showId}
            href={`/show/${item.showId}`}
            className="bg-[var(--md-sys-color-surface-container)]/40 backdrop-blur-sm rounded-xl overflow-hidden flex shadow-lg border border-[var(--md-sys-color-outline-variant)] group hover:border-[var(--md-sys-color-primary)]/30 transition-colors"
          >
            <div className="w-24 relative flex-shrink-0 bg-[var(--md-sys-color-surface-container-highest)]">
              {item.poster_path ? (
                <Image src={getImageUrl(item.poster_path)} alt={item.showName} fill className="object-cover" sizes="96px" />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <Tv className="w-6 h-6 text-[var(--md-sys-color-on-surface-variant)] opacity-30" />
                </div>
              )}
            </div>

            <div className="flex-1 p-4 flex flex-col justify-center relative overflow-hidden">
              <h3 className="font-bold text-[var(--md-sys-color-on-surface)] text-base truncate pr-6">{item.showName}</h3>
              <p className="text-sm font-semibold text-[var(--md-sys-color-primary)] mt-1">
                S{String(episode.season_number).padStart(2, '0')} E{String(episode.episode_number).padStart(2, '0')}
                <span className="text-[var(--md-sys-color-on-surface-variant)] font-normal ml-1 truncate">— {episode.name}</span>
              </p>

              <div className="flex items-center gap-2 mt-2 text-xs font-bold">
                {isAiringToday ? (
                  <span className="px-2 py-1 bg-[var(--md-sys-color-primary)]/20 text-[var(--md-sys-color-primary)] rounded-md flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    Airing Today!
                  </span>
                ) : (
                  <span className="text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1">
                    <CalendarIcon className="w-3 h-3" />
                    {format(airDate, 'MMM d, yyyy')}
                    <span className="opacity-50 ml-1">({formatDistanceToNow(airDate, { addSuffix: true })})</span>
                  </span>
                )}
              </div>

              <ChevronRight className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)] absolute right-3 top-1/2 -translate-y-1/2 group-hover:text-[var(--md-sys-color-primary)] group-hover:translate-x-0.5 transition-all" />
            </div>
          </Link>
        );
      })}
    </div>
  );
}
