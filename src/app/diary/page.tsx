"use client";

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import TopNav from '@/components/TopNav';
import { useStore, findWatchlistItem } from '@/store/useStore';
import { getImageUrl } from '@/lib/utils';

type DiaryFilter = 'all' | 'tv' | 'movie' | 'rewatch' | 'skipped';

interface DiaryItem {
  id: string;
  mediaId: number;
  mediaType: 'tv' | 'movie';
  title: string;
  subtitle: string;
  posterPath: string | null;
  watchedAt: string;
  rating?: number;
  note?: string;
  isRewatch?: boolean;
  isSkipped?: boolean;
}

export default function DiaryPage() {
  const [mounted, setMounted] = useState(false);
  const [filter, setFilter] = useState<DiaryFilter>('all');

  const watchlist = useStore((s) => s.watchlist);
  const watchedEpisodes = useStore((s) => s.watchedEpisodes);
  const watchedMovies = useStore((s) => s.watchedMovies);
  const movieReviews = useStore((s) => s.movieReviews);
  const movieWatchLogs = useStore((s) => s.movieWatchLogs);

  useEffect(() => setMounted(true), []);

  const entries = useMemo(() => {
    if (!mounted) return [];
    const list: DiaryItem[] = [];

    // TV Episodes
    Object.entries(watchedEpisodes || {}).forEach(([showIdStr, eps]) => {
      const showId = Number(showIdStr);
      const show = findWatchlistItem(watchlist, showId, 'tv');
      const title = show?.name || `Show #${showId}`;
      const posterPath = show?.poster_path || null;

      (eps || []).forEach((ep) => {
        if (!ep.watchedAt) return;
        list.push({
          id: `tv_${showId}_S${ep.season}E${ep.episode}`,
          mediaId: showId,
          mediaType: 'tv',
          title,
          subtitle: `S${String(ep.season).padStart(2, '0')} · E${String(ep.episode).padStart(2, '0')}`,
          posterPath,
          watchedAt: ep.watchedAt,
          rating: ep.rating,
          note: ep.note,
          isSkipped: ep.skipped,
        });
      });
    });

    // Movies (prefer movieWatchLogs if present, otherwise watchedMovies + movieReviews)
    const loggedMovieIds = new Set<number>();
    Object.entries(movieWatchLogs || {}).forEach(([movieIdStr, logs]) => {
      const movieId = Number(movieIdStr);
      loggedMovieIds.add(movieId);
      const movie = findWatchlistItem(watchlist, movieId, 'movie');
      const title = movie?.name || `Movie #${movieId}`;
      const posterPath = movie?.poster_path || null;

      (logs || []).forEach((log, idx) => {
        list.push({
          id: `movie_log_${movieId}_${idx}`,
          mediaId: movieId,
          mediaType: 'movie',
          title,
          subtitle: log.isRewatch ? 'Movie Rewatch' : 'Movie',
          posterPath,
          watchedAt: log.watchedDate,
          rating: log.rating,
          note: log.review,
          isRewatch: log.isRewatch,
        });
      });
    });

    Object.entries(watchedMovies || {}).forEach(([movieIdStr, entry]) => {
      const movieId = Number(movieIdStr);
      if (loggedMovieIds.has(movieId)) return;
      const movie = findWatchlistItem(watchlist, movieId, 'movie');
      const rev = movieReviews?.[movieId];
      list.push({
        id: `movie_${movieId}`,
        mediaId: movieId,
        mediaType: 'movie',
        title: movie?.name || `Movie #${movieId}`,
        subtitle: entry.rewatchCount && entry.rewatchCount > 0 ? `Movie (Rewatch #${entry.rewatchCount + 1})` : 'Movie',
        posterPath: movie?.poster_path || null,
        watchedAt: rev?.watchedDate || entry.watchedAt,
        rating: rev?.rating,
        note: rev?.review,
        isRewatch: Boolean(rev?.isRewatch || (entry.rewatchCount && entry.rewatchCount > 0)),
      });
    });

    return list.toSorted((a, b) => Date.parse(b.watchedAt) - Date.parse(a.watchedAt));
  }, [mounted, watchlist, watchedEpisodes, watchedMovies, movieReviews, movieWatchLogs]);

  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      if (filter === 'tv') return entry.mediaType === 'tv';
      if (filter === 'movie') return entry.mediaType === 'movie';
      if (filter === 'rewatch') return Boolean(entry.isRewatch);
      if (filter === 'skipped') return Boolean(entry.isSkipped);
      return true;
    });
  }, [entries, filter]);

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-background)] pb-36 md:pb-12">
      <TopNav title="Watch Diary" />

      <div className="max-w-5xl mx-auto px-4 pt-5 flex flex-col gap-5">
        {/* Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto hide-scrollbar pb-1">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'tv', label: 'TV Episodes' },
              { id: 'movie', label: 'Movies' },
              { id: 'rewatch', label: 'Rewatches' },
              { id: 'skipped', label: 'Skipped' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors ${
                filter === tab.id
                  ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-sm'
                  : 'bg-[var(--bp-glass-pill)] text-[var(--md-sys-color-on-surface-variant)] border border-[var(--bp-glass-border)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {!mounted ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 rounded-2xl bg-[var(--md-sys-color-surface-container)] animate-pulse" />
            ))}
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="glass-panel specular-card rounded-2xl p-8 text-center flex flex-col items-center gap-3">
            <span className="material-symbols-rounded text-[36px] text-[var(--md-sys-color-primary)]">history_edu</span>
            <h2 className="font-display text-lg font-bold text-[var(--md-sys-color-on-surface)]">
              No Diary Entries Yet
            </h2>
            <p className="text-sm text-[var(--md-sys-color-on-surface-variant)] max-w-sm">
              Episodes and movies you mark watched, rate, or review will appear here in chronological order.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {filteredEntries.map((entry) => (
              <Link
                key={entry.id}
                href={entry.mediaType === 'movie' ? `/movie/${entry.mediaId}` : `/show/${entry.mediaId}`}
                className="glass-panel rounded-2xl p-3 flex items-center gap-3.5 hover:border-[var(--md-sys-color-primary)]/40 transition-colors"
              >
                <div className="w-11 h-16 relative rounded-lg overflow-hidden bg-[var(--md-sys-color-surface-container-highest)] shrink-0 border border-[var(--bp-glass-border)]">
                  <Image
                    src={getImageUrl(entry.posterPath, 'w185')}
                    alt={entry.title}
                    fill
                    sizes="44px"
                    className="object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-sm text-[var(--md-sys-color-on-surface)] truncate">
                      {entry.title}
                    </h3>
                    {entry.isSkipped && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--bp-glass-pill)] text-[var(--md-sys-color-on-surface-variant)]">
                        Skipped
                      </span>
                    )}
                    {entry.isRewatch && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--md-sys-color-primary)]/15 text-[var(--md-sys-color-primary)]">
                        Rewatch
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-semibold text-[var(--md-sys-color-primary)] mt-0.5">
                    {entry.subtitle}
                  </p>
                  {entry.note && (
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] italic truncate mt-1">
                      &ldquo;{entry.note}&rdquo;
                    </p>
                  )}
                </div>

                <div className="flex flex-col items-end gap-1 shrink-0">
                  {typeof entry.rating === 'number' && entry.rating > 0 && (
                    <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                      ★ {entry.rating}
                    </span>
                  )}
                  <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                    {new Date(entry.watchedAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
