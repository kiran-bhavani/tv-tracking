"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useInView } from 'react-intersection-observer';
import { useSearchParams } from 'next/navigation';
import { getDiscoverByGenre } from '@/lib/tmdb-client';
import ShowCard from '@/components/ShowCard';
import { Loader2 } from 'lucide-react';
import { cacheManager } from '@/lib/cache';
import { useStore } from '@/store/useStore';
import { getMediaKey } from '@/lib/utils';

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
  const [maxRuntime, setMaxRuntime] = useState<number>(0);
  const [origLang, setOrigLang] = useState<string>('');
  const [era, setEra] = useState<string>('');
  const [hideInLibrary, setHideInLibrary] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<boolean>(false);
  const requestSeqRef = useRef(0);
  const watchlist = useStore((s) => s.watchlist);

  const eraDates = useMemo(() => {
    if (era === '2020s') return { dateGte: '2020-01-01' };
    if (era === '2010s') return { dateGte: '2010-01-01', dateLte: '2019-12-31' };
    if (era === '2000s') return { dateGte: '2000-01-01', dateLte: '2009-12-31' };
    if (era === 'classic') return { dateLte: '1999-12-31' };
    return {};
  }, [era]);

  const { ref, inView } = useInView({
    threshold: 0,
    rootMargin: '400px',
  });

  useEffect(() => {
    requestSeqRef.current += 1;
    setRows([]);
    setGenreIndex(0);
    setLoadError(false);
    setLoading(false);
  }, [type, minRating, sortBy, maxRuntime, origLang, era, requestedGenreId]);

  const loadNextRow = useCallback(async () => {
    if (genreIndex >= orderedGenres.length || loading || loadError) return;
    const seq = requestSeqRef.current;
    setLoading(true);
    const genre = orderedGenres[genreIndex];
    try {
      const cacheKey = `discover_${type}_${genre.id}_1_${minRating}_${sortBy}_${maxRuntime}_${origLang}_${era}`;
      const cached = cacheManager.get<any>(cacheKey);

      const data =
        cached ||
        (await getDiscoverByGenre(
          type,
          genre.id,
          1,
          minRating,
          sortBy,
          undefined,
          undefined,
          undefined,
          {
            ...(maxRuntime > 0 ? { maxRuntime } : {}),
            ...(origLang ? { language: origLang } : {}),
            ...eraDates,
          }
        ));
      if (requestSeqRef.current !== seq) return;

      if (!cached && data) {
        cacheManager.set(cacheKey, data);
      }

      setRows((prev) => [...prev, { genre, results: data?.results || [] }]);
      setGenreIndex((prev) => prev + 1);
    } catch (err) {
      if (requestSeqRef.current !== seq) return;
      console.error('Failed to load row', err);
      setLoadError(true);
    } finally {
      if (requestSeqRef.current === seq) {
        setLoading(false);
      }
    }
  }, [genreIndex, orderedGenres, type, minRating, sortBy, maxRuntime, origLang, era, eraDates, loading, loadError]);

  useEffect(() => {
    if ((inView || (requestedGenreId > 0 && genreIndex === 0)) && genreIndex < orderedGenres.length && !loading && !loadError) {
      loadNextRow();
    }
  }, [inView, requestedGenreId, genreIndex, loading, loadError, orderedGenres.length, loadNextRow]);

  return (
    <div className="flex flex-col gap-6">
      <div className="px-4 flex flex-col gap-3 bg-[var(--md-sys-color-surface-container)]/40 py-3 rounded-xl border border-border/50 mx-4">
        <div className="flex flex-wrap gap-3 items-center justify-between">
          <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar">
            <span className="text-[10px] font-black uppercase text-[var(--md-sys-color-on-surface-variant)] tracking-wider mr-1">
              Rating:
            </span>
            {[
              { val: 0, label: 'All' },
              { val: 7.5, label: '★ > 7.5' },
              { val: 8.0, label: '★ > 8.0' },
            ].map((r) => (
              <button
                type="button"
                key={r.val}
                onClick={() => setMinRating(r.val)}
                className={`text-xs font-bold px-3 py-1.5 rounded-full border transition-colors ${
                  minRating === r.val
                    ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                    : 'bg-[var(--bp-glass-pill)] border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setHideInLibrary((prev) => !prev)}
            className={`text-xs font-bold px-3 py-1.5 rounded-full border transition-colors ${
              hideInLibrary
                ? 'bg-[var(--md-sys-color-secondary)]/15 text-[var(--md-sys-color-secondary)] border-[var(--md-sys-color-secondary)]/40'
                : 'bg-[var(--bp-glass-pill)] border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface-variant)]'
            }`}
          >
            {hideInLibrary ? '✓ Hiding Watchlist' : 'Hide Watchlist'}
          </button>
        </div>

        <div className="flex flex-wrap gap-2 items-center overflow-x-auto hide-scrollbar">
          <select
            aria-label="Runtime filter"
            value={maxRuntime}
            onChange={(e) => setMaxRuntime(Number(e.target.value))}
            className="text-xs font-semibold px-3 py-1.5 rounded-full bg-[var(--bp-glass-pill)] border border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface)] outline-none"
          >
            <option value={0}>Any Runtime</option>
            <option value={30}>Quick (≤ 30m)</option>
            <option value={60}>Standard (≤ 60m)</option>
            <option value={100}>Under 100m</option>
          </select>

          <select
            aria-label="Language filter"
            value={origLang}
            onChange={(e) => setOrigLang(e.target.value)}
            className="text-xs font-semibold px-3 py-1.5 rounded-full bg-[var(--bp-glass-pill)] border border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface)] outline-none"
          >
            <option value="">All Languages</option>
            <option value="en">English</option>
            <option value="ja">Japanese</option>
            <option value="ko">Korean</option>
            <option value="es">Spanish</option>
            <option value="fr">French</option>
            <option value="hi">Hindi</option>
          </select>

          <select
            aria-label="Decade filter"
            value={era}
            onChange={(e) => setEra(e.target.value)}
            className="text-xs font-semibold px-3 py-1.5 rounded-full bg-[var(--bp-glass-pill)] border border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface)] outline-none"
          >
            <option value="">All Eras</option>
            <option value="2020s">2020s</option>
            <option value="2010s">2010s</option>
            <option value="2000s">2000s</option>
            <option value="classic">Classic (pre-2000)</option>
          </select>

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
                  : 'bg-[var(--bp-glass-pill)] border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface-variant)]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-8 pb-8">
        {rows.map((row) => {
          const visibleItems = hideInLibrary
            ? row.results.filter((item: any) => !watchlist[getMediaKey(item.id, type)])
            : row.results;
          return visibleItems.length > 0 ? (
            <section key={row.genre.id}>
              <div className="px-4 mb-3 flex justify-between items-end">
                <h2 className="font-display text-xl font-bold text-[var(--md-sys-color-on-surface)] tracking-tight flex items-center gap-2">
                  {row.genre.name} {type === 'movie' ? 'Movies' : 'Shows'}
                  {requestedGenreId === row.genre.id && (
                    <span className="text-[10px] font-black uppercase bg-[var(--md-sys-color-primary)]/15 text-[var(--md-sys-color-primary)] px-2 py-0.5 rounded-full">
                      Selected Genre
                    </span>
                  )}
                </h2>
              </div>
              <div className="flex overflow-x-auto gap-4 px-4 pb-4 snap-x snap-mandatory hide-scrollbar">
                {visibleItems.map((item: any) => (
                  <ShowCard key={item.id} show={{ ...item, media_type: type }} />
                ))}
              </div>
            </section>
          ) : null;
        })}

        {genreIndex < orderedGenres.length && (
          <div ref={ref} className="py-12 flex justify-center items-center">
            {loading && <Loader2 className="w-8 h-8 animate-spin text-[var(--md-sys-color-primary)]" />}
            {loadError && !loading && (
              <button
                type="button"
                onClick={() => {
                  setLoadError(false);
                  loadNextRow();
                }}
                className="px-5 py-2 rounded-full bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] text-xs font-semibold text-[var(--md-sys-color-on-surface)]"
              >
                Retry loading rows
              </button>
            )}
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
