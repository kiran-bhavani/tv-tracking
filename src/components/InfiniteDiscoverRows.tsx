"use client";

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useInView } from 'react-intersection-observer';
import { useSearchParams } from 'next/navigation';
import { getDiscoverByGenre } from '@/lib/tmdb-client';
import ShowCard from '@/components/ShowCard';
import { Loader2 } from 'lucide-react';
import { cacheManager } from '@/lib/cache';

interface Genre {
  id: number;
  name: string;
}

interface InfiniteDiscoverRowsProps {
  type: 'tv' | 'movie';
  genres: Genre[];
}

interface RowData {
  genre: Genre;
  results: any[];
}

export default function InfiniteDiscoverRows({ type, genres }: InfiniteDiscoverRowsProps) {
  const searchParams = useSearchParams();
  const requestedGenreId = Number(searchParams?.get('genre') || 0);

  const orderedGenres = useMemo(() => {
    if (!requestedGenreId || requestedGenreId <= 0) return genres;
    const target = genres.find((g) => g.id === requestedGenreId);
    if (!target) return genres;
    return [target, ...genres.filter((g) => g.id !== requestedGenreId)];
  }, [genres, requestedGenreId]);

  const [rows, setRows] = useState<RowData[]>([]);
  const [genreIndex, setGenreIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [minRating, setMinRating] = useState<number>(0);
  const [sortBy, setSortBy] = useState<string>('popularity.desc');

  const { ref, inView } = useInView({
    threshold: 0,
    rootMargin: '400px',
  });

  useEffect(() => {
    setRows([]);
    setGenreIndex(0);
  }, [type, minRating, sortBy, requestedGenreId]);

  const loadNextRow = useCallback(async () => {
    if (genreIndex >= orderedGenres.length || loading) return;
    setLoading(true);
    const genre = orderedGenres[genreIndex];
    try {
      const cacheKey = `discover_${type}_${genre.id}_1_${minRating}_${sortBy}`;
      const cached = cacheManager.get<any>(cacheKey);

      const data = cached || (await getDiscoverByGenre(type, genre.id, 1, minRating, sortBy));
      if (!cached && data) {
        cacheManager.set(cacheKey, data);
      }

      setRows((prev) => [...prev, { genre, results: data?.results || [] }]);
      setGenreIndex((prev) => prev + 1);
    } catch (err) {
      console.error('Failed to load row', err);
    } finally {
      setLoading(false);
    }
  }, [genreIndex, orderedGenres, type, minRating, sortBy, loading]);

  useEffect(() => {
    if ((inView || (requestedGenreId > 0 && genreIndex === 0)) && genreIndex < orderedGenres.length && !loading) {
      loadNextRow();
    }
  }, [inView, requestedGenreId, genreIndex, loading, orderedGenres.length, loadNextRow]);

  return (
    <div className="flex flex-col gap-6">
      <div className="px-4 flex flex-wrap gap-3 items-center justify-between bg-[var(--md-sys-color-surface-container)]/40 py-3 rounded-xl border border-border/50">
        <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar">
          <span className="text-[10px] font-black uppercase text-[var(--md-sys-color-on-surface-variant)] tracking-wider mr-1">
            Rating:
          </span>
          {[
            { val: 0, label: 'All' },
            { val: 7.5, label: '⭐ > 7.5' },
            { val: 8.0, label: '⭐ > 8.0' },
          ].map((r) => (
            <button
              type="button"
              key={r.val}
              onClick={() => setMinRating(r.val)}
              className={`text-xs font-bold px-3 py-1.5 rounded-full border transition-colors ${
                minRating === r.val
                  ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                  : 'bg-[var(--md-sys-color-surface-container-highest)]/50 border-border text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar">
          <span className="text-[10px] font-black uppercase text-[var(--md-sys-color-on-surface-variant)] tracking-wider mr-1">
            Sort:
          </span>
          {[
            { val: 'popularity.desc', label: 'Popular' },
            { val: 'vote_average.desc', label: 'Top Rated' },
          ].map((s) => (
            <button
              type="button"
              key={s.val}
              onClick={() => setSortBy(s.val)}
              className={`text-xs font-bold px-3 py-1.5 rounded-full border transition-colors ${
                sortBy === s.val
                  ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                  : 'bg-[var(--md-sys-color-surface-container-highest)]/50 border-border text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-8 pb-8">
        {rows.map((row) =>
          row.results.length > 0 ? (
            <section key={row.genre.id}>
              <div className="px-4 mb-3 flex justify-between items-end">
                <h2 className="text-xl font-bold text-[var(--md-sys-color-on-surface)] tracking-tight flex items-center gap-2">
                  {row.genre.name} {type === 'movie' ? 'Movies' : 'Shows'}
                  {requestedGenreId === row.genre.id && (
                    <span className="text-[10px] font-black uppercase bg-[var(--md-sys-color-primary)]/15 text-[var(--md-sys-color-primary)] px-2 py-0.5 rounded-full">
                      Selected Genre
                    </span>
                  )}
                </h2>
              </div>
              <div className="flex overflow-x-auto gap-4 px-4 pb-4 snap-x snap-mandatory hide-scrollbar">
                {row.results.map((item: any) => (
                  <ShowCard key={item.id} show={{ ...item, media_type: type }} />
                ))}
              </div>
            </section>
          ) : null
        )}

        {genreIndex < orderedGenres.length && (
          <div ref={ref} className="py-12 flex justify-center items-center">
            {loading && <Loader2 className="w-8 h-8 animate-spin text-[var(--md-sys-color-primary)]" />}
          </div>
        )}

        {genreIndex >= orderedGenres.length && rows.length > 0 && (
          <div className="py-12 flex justify-center items-center text-[var(--md-sys-color-on-surface-variant)] text-sm font-medium">
            You&apos;ve reached the end of the line!
          </div>
        )}
      </div>
    </div>
  );
}
