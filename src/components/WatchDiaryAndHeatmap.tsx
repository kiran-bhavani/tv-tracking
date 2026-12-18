"use client";

import { useMemo } from 'react';
import Link from 'next/link';
import { useStore, findWatchlistItem } from '@/store/useStore';
import { dedupeWatchedEpisodes, getLocalIsoDate, isWatchedNonSkipped } from '@/lib/utils';

interface DiaryEntry {
  key: string;
  id: number;
  mediaType: 'tv' | 'movie';
  title: string;
  subtitle: string;
  dateIso: string;
  timestamp: number;
  rating?: number;
  note?: string;
}

export default function WatchDiaryAndHeatmap() {
  const watchlist = useStore((s) => s.watchlist);
  const watchedEpisodes = useStore((s) => s.watchedEpisodes);
  const watchedMovies = useStore((s) => s.watchedMovies);
  const movieReviews = useStore((s) => s.movieReviews);

  const { dayCounts, diary, activeStreak } = useMemo(() => {
    const counts = new Map<string, number>();
    const entries: DiaryEntry[] = [];

    Object.entries(watchedEpisodes || {}).forEach(([idStr, rawEps]) => {
      const showId = Number(idStr);
      const show = findWatchlistItem(watchlist, showId, 'tv');
      const eps = dedupeWatchedEpisodes(rawEps).filter(isWatchedNonSkipped);
      for (const ep of eps) {
        if (!ep.watchedAt) continue;
        const ts = Date.parse(ep.watchedAt);
        if (Number.isNaN(ts)) continue;
        const iso = getLocalIsoDate(new Date(ts));
        counts.set(iso, (counts.get(iso) || 0) + 1);
        entries.push({
          key: `tv_${showId}_s${ep.season}e${ep.episode}`,
          id: showId,
          mediaType: 'tv',
          title: show?.name || `Show #${showId}`,
          subtitle: `S${ep.season} · E${ep.episode}`,
          dateIso: iso,
          timestamp: ts,
          rating: ep.rating,
          note: ep.note,
        });
      }
    });

    Object.entries(watchedMovies || {}).forEach(([idStr, entry]) => {
      const movieId = Number(idStr);
      if (!entry?.watchedAt) return;
      const ts = Date.parse(entry.watchedAt);
      if (Number.isNaN(ts)) return;
      const iso = getLocalIsoDate(new Date(ts));
      counts.set(iso, (counts.get(iso) || 0) + 1);
      const movie = findWatchlistItem(watchlist, movieId, 'movie');
      entries.push({
        key: `movie_${movieId}`,
        id: movieId,
        mediaType: 'movie',
        title: movie?.name || `Movie #${movieId}`,
        subtitle: 'Movie Watched',
        dateIso: iso,
        timestamp: ts,
        rating: movieReviews?.[movieId]?.rating,
      });
    });

    // Compute current daily streak up to today/yesterday
    let streak = 0;
    const cursor = new Date();
    for (let i = 0; i < 84; i++) {
      const iso = getLocalIsoDate(cursor);
      if ((counts.get(iso) || 0) > 0) {
        streak++;
      } else if (i > 0) {
        break;
      }
      cursor.setDate(cursor.getDate() - 1);
    }

    const sortedDiary = entries.toSorted((a, b) => b.timestamp - a.timestamp).slice(0, 12);
    return { dayCounts: counts, diary: sortedDiary, activeStreak: streak };
  }, [watchlist, watchedEpisodes, watchedMovies, movieReviews]);

  // Build 84-day grid (12 weeks x 7 days)
  const cells = useMemo(() => {
    const out: Array<{ iso: string; count: number }> = [];
    const today = new Date();
    for (let offset = 83; offset >= 0; offset--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
      const iso = getLocalIsoDate(d);
      out.push({ iso, count: dayCounts.get(iso) || 0 });
    }
    return out;
  }, [dayCounts]);

  if (diary.length === 0) {
    return (
      <div className="px-4 py-4">
        <div className="glass-panel rounded-[22px] p-5 text-center">
          <p className="text-sm font-semibold text-[var(--md-sys-color-on-surface)]">
            Your Watch Diary is empty
          </p>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1">
            Mark any episode or movie as watched to start your 12-week activity heatmap.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 py-4 space-y-6">
      {/* 12-Week Binge Streak Heatmap */}
      <div className="bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/40 rounded-xl p-4 shadow-sm max-w-xl">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
            <span className="material-symbols-rounded text-[18px] text-[var(--md-sys-color-primary)]" aria-hidden="true">
              local_fire_department
            </span>
            12-Week Activity Heatmap
          </h3>
          <span className="text-xs font-bold text-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)]/50 px-2.5 py-0.5 rounded-full">
            {activeStreak}d streak
          </span>
        </div>

        <div className="grid grid-flow-col grid-rows-7 gap-1.5 w-fit max-w-full overflow-x-auto pb-1">
          {cells.map((cell) => {
            const intensity =
              cell.count === 0
                ? 'bg-[var(--md-sys-color-surface-container-highest)]'
                : cell.count === 1
                ? 'bg-[var(--md-sys-color-primary)]/35'
                : cell.count <= 3
                ? 'bg-[var(--md-sys-color-primary)]/65'
                : 'bg-[var(--md-sys-color-primary)]';
            return (
              <div
                key={cell.iso}
                title={`${cell.iso}: ${cell.count} watched`}
                className={`w-3.5 h-3.5 rounded-[3px] ${intensity}`}
              />
            );
          })}
        </div>
      </div>

      {/* Watch Diary Timeline */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
            <span className="material-symbols-rounded text-[18px] text-[var(--md-sys-color-primary)]" aria-hidden="true">history</span>
            Recent Watch Diary
          </h3>
          <Link
            href="/diary"
            className="text-xs font-bold text-[var(--md-sys-color-primary)] hover:underline flex items-center gap-1"
          >
            <span>Full Watch Diary</span>
            <span className="material-symbols-rounded text-[15px]" aria-hidden="true">arrow_forward</span>
          </Link>
        </div>
        <div className="space-y-2">
          {diary.map((entry) => (
            <Link
              key={entry.key}
              href={entry.mediaType === 'movie' ? `/movie/${entry.id}` : `/show/${entry.id}`}
              className="flex items-center justify-between gap-3 p-3 rounded-[var(--radius-lg)] bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)]/30 transition-colors"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--md-sys-color-on-surface)] truncate">{entry.title}</p>
                <p className="text-xs text-[var(--md-sys-color-primary)] font-medium">
                  {entry.subtitle}
                  {entry.note ? ` · "${entry.note}"` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                {typeof entry.rating === 'number' && entry.rating > 0 && (
                  <span className="font-bold text-amber-600 dark:text-amber-400">★ {entry.rating}</span>
                )}
                <span>{entry.dateIso}</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
