"use client";

import { useEffect, useState, useRef, useMemo } from "react";
import { useStore, findWatchlistItem } from "@/store/useStore";
import { dedupeWatchedEpisodes } from "@/lib/utils";
import { getShowRecommendations, getMovieRecommendations } from "@/lib/tmdb-client";
import { cacheManager } from "@/lib/cache";
import ShowCard from "./ShowCard";

interface ForYouRecommendationsProps {
  type: "tv" | "movie";
}

export default function ForYouRecommendations({ type }: ForYouRecommendationsProps) {
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const watchlist = useStore((state) => state.watchlist);
  const movieReviews = useStore((state) => state.movieReviews);

  const seedIds = useMemo(() => {
    if (type === 'tv') {
      const tvIds = [
        ...new Set([
          ...Object.keys(watchedEpisodes).map(Number),
          ...Object.values(watchlist).filter((i) => i?.type === 'tv').map((i) => i.id),
        ]),
      ];
      return tvIds
        .filter((id) => Boolean(findWatchlistItem(watchlist, id, 'tv') || watchedEpisodes[id]?.length))
        .toSorted((a, b) => {
          const aW = dedupeWatchedEpisodes(watchedEpisodes[a]).length;
          const bW = dedupeWatchedEpisodes(watchedEpisodes[b]).length;
          return bW - aW;
        })
        .slice(0, 5);
    }

    const movieIds = Object.values(watchlist)
      .filter((i) => i?.type === 'movie')
      .map((i) => i.id);
    return movieIds
      .toSorted((a, b) => (movieReviews[b]?.rating ?? 0) - (movieReviews[a]?.rating ?? 0))
      .slice(0, 5);
  }, [type, watchedEpisodes, watchlist, movieReviews]);

  const cacheKey = `recs_${type}_${seedIds.toSorted((a, b) => a - b).join(',')}`;
  const prevCacheKey = useRef('');

  useEffect(() => {
    if (seedIds.length === 0) {
      setLoading(false);
      return;
    }
    if (cacheKey === prevCacheKey.current) return;
    prevCacheKey.current = cacheKey;

    const cached = cacheManager.get<any[]>(cacheKey);
    if (cached) {
      setRecommendations(cached);
      setLoading(false);
      return;
    }

    let mounted = true;
    setLoading(true);

    async function fetchRecommendations() {
      try {
        const itemsToAvoid = new Set<number>(seedIds);
        const picks = seedIds.slice(0, 2);

        const fetchFn = type === "tv" ? getShowRecommendations : getMovieRecommendations;
        const results = await Promise.all(
          picks.map((id) => fetchFn(id).catch(() => ({ results: [] })))
        );

        const scoreMap = new Map<number, { item: any; score: number }>();
        results.forEach((res) => {
          if (res?.results) {
            res.results.forEach((item: any) => {
              if (itemsToAvoid.has(item.id)) return;
              const existing = scoreMap.get(item.id);
              if (existing) {
                existing.score += 1;
              } else {
                scoreMap.set(item.id, { item, score: 1 });
              }
            });
          }
        });

        const final = Array.from(scoreMap.values())
          .toSorted((a, b) => b.score - a.score || (b.item.popularity ?? 0) - (a.item.popularity ?? 0))
          .map((e) => ({ ...e.item, media_type: type }))
          .slice(0, 10);

        cacheManager.set(cacheKey, final);
        if (mounted) {
          setRecommendations(final);
          setLoading(false);
        }
      } catch {
        if (mounted) setLoading(false);
      }
    }

    fetchRecommendations();
    return () => {
      mounted = false;
    };
  }, [cacheKey, seedIds, type]);

  if (loading) {
    return (
      <section className="mt-6 mb-4">
        <div className="h-5 w-44 rounded-lg bg-[var(--bp-track-bg)] animate-pulse mb-3" />
        <div className="flex gap-3 overflow-hidden -mx-4 px-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="w-[144px] sm:w-[164px] shrink-0 space-y-2">
              <div className="aspect-[2/3] rounded-[18px] bg-[var(--bp-track-bg)] animate-pulse" />
              <div className="h-3.5 w-3/4 rounded bg-[var(--bp-track-bg)] animate-pulse" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (recommendations.length === 0) return null;

  return (
    <section className="mt-6 mb-4">
      <div className="flex items-baseline justify-between mb-3">
        <h2 className="font-display text-lg font-bold text-[var(--md-sys-color-on-surface)] tracking-tight">
          Recommended For You
        </h2>
        <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
          Based on your taste
        </span>
      </div>
      <div className="flex overflow-x-auto gap-3.5 pb-2 snap-x snap-mandatory hide-scrollbar -mx-4 px-4">
        {recommendations.map((item) => (
          <ShowCard key={item.id} show={item} />
        ))}
      </div>
    </section>
  );
}
