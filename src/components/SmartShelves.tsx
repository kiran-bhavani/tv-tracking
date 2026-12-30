"use client";

import { useMemo } from 'react';
import { useStore } from '@/store/useStore';
import { getMediaKey, dedupeWatchedEpisodes } from '@/lib/utils';
import ShowCard from './ShowCard';

export default function SmartShelves() {
  const watchlist = useStore((s) => s.watchlist);
  const watchedEpisodes = useStore((s) => s.watchedEpisodes);
  const libraryStatuses = useStore((s) => s.libraryStatuses);

  const shelves = useMemo(() => {
    const items = Object.values(watchlist || {}).filter(Boolean);
    if (items.length === 0) return [];

    const quickComfort = items
      .filter((s) => s.type === 'tv' && s.runtime && s.runtime <= 32)
      .slice(0, 10);

    const miniseries = items
      .filter((s) => {
        if (s.type !== 'tv' || s.number_of_seasons !== 1) return false;
        // Require a real episode count from TMDB; imported/onboarding stubs default number_of_seasons to 1 without episodes.
        if (typeof s.number_of_episodes !== 'number' || s.number_of_episodes < 2 || s.number_of_episodes > 12) {
          return false;
        }
        if (Array.isArray(s.seasons) && s.seasons.length > 0) {
          const regularSeasons = s.seasons.filter((sn) => sn.season_number > 0);
          if (regularSeasons.length !== 1) return false;
        }
        return true;
      })
      .slice(0, 10);

    const readyToRewatch = items
      .filter((s) => {
        if (s.type !== 'tv') return false;
        const st = libraryStatuses[getMediaKey(s.id, 'tv')];
        const eps = dedupeWatchedEpisodes(watchedEpisodes[s.id]);
        return st === 'completed' || (s.number_of_episodes && eps.length >= s.number_of_episodes);
      })
      .slice(0, 10);

    return [
      { id: 'quick', title: 'Quick Comfort (≤ 30m)', items: quickComfort },
      { id: 'mini', title: 'One-Season Miniseries', items: miniseries },
      { id: 'rewatch', title: 'Ready to Rewatch', items: readyToRewatch },
    ].filter((shelf) => shelf.items.length >= 2);
  }, [watchlist, watchedEpisodes, libraryStatuses]);

  if (shelves.length === 0) return null;

  return (
    <div className="flex flex-col gap-7 mt-2">
      {shelves.map((shelf) => (
        <section key={shelf.id}>
          <div className="flex items-center justify-between mb-3 px-1">
            <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--md-sys-color-on-surface)] tracking-tight">
              {shelf.title}
            </h2>
            <span className="font-mono-tech text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
              {shelf.items.length} titles
            </span>
          </div>
          <div className="flex overflow-x-auto gap-3.5 -mx-4 px-4 pb-2 snap-x snap-mandatory hide-scrollbar">
            {shelf.items.map((show) => (
              <ShowCard
                key={`shelf_${shelf.id}_${show.type}_${show.id}`}
                show={{
                  id: show.id,
                  name: show.name,
                  poster_path: show.poster_path,
                  media_type: show.type,
                }}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
