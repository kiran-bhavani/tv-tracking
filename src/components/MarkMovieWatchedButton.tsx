"use client";

import { useEffect, useState } from 'react';
import { useStore, WatchlistShow } from '@/store/useStore';
import { showAppToast } from '@/components/ui/ToastProvider';
import { triggerHaptic } from '@/lib/haptics';
import { getMediaKey } from '@/lib/utils';

export default function MarkMovieWatchedButton({
  movieId,
  movieTitle,
  movieData,
}: {
  movieId: number;
  movieTitle: string;
  movieData?: WatchlistShow;
}) {
  const [mounted, setMounted] = useState(false);
  const watchedMovies = useStore((s) => s.watchedMovies);
  const watchlist = useStore((s) => s.watchlist);
  const addToWatchlist = useStore((s) => s.addToWatchlist);
  const setLibraryStatus = useStore((s) => s.setLibraryStatus);
  const markMovieWatched = useStore((s) => s.markMovieWatched);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isWatched = mounted && Boolean(watchedMovies?.[movieId]);

  const handleToggle = () => {
    const nextState = !isWatched;
    triggerHaptic('success');
    if (nextState && movieData && !watchlist?.[getMediaKey(movieId, 'movie')]) {
      addToWatchlist(movieData);
      setLibraryStatus(movieId, 'movie', 'completed');
    }
    markMovieWatched(movieId, nextState);
    showAppToast(
      nextState ? `Marked ${movieTitle} as watched` : `Removed ${movieTitle} from watched`,
      'success',
      false,
      {
        label: 'Undo',
        onClick: () => markMovieWatched(movieId, !nextState),
      }
    );
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={isWatched}
      className={`h-11 px-5 rounded-full font-bold text-[13px] flex items-center justify-center gap-2 transition-all active:scale-95 border ${
        isWatched
          ? 'bg-[var(--md-sys-color-secondary)]/15 text-[var(--md-sys-color-secondary)] border-[var(--md-sys-color-secondary)]/40 hover:bg-[var(--md-sys-color-secondary)]/25'
          : 'glass-panel text-[var(--md-sys-color-on-surface)] hover:border-[var(--md-sys-color-primary)]/40 hover:text-[var(--md-sys-color-primary)]'
      }`}
    >
      <span
        className="material-symbols-rounded text-[20px]"
        style={isWatched ? { fontVariationSettings: "'FILL' 1" } : {}}
      >
        {isWatched ? 'check_circle' : 'task_alt'}
      </span>
      <span>{isWatched ? 'Watched' : 'Mark Watched'}</span>
    </button>
  );
}
