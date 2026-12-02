"use client";

import { useEffect, useState } from 'react';
import { Check, CheckCircle2 } from 'lucide-react';
import { useStore } from '@/store/useStore';
import { showAppToast } from '@/components/ui/ToastProvider';
import { triggerHaptic } from '@/lib/haptics';

export default function MarkMovieWatchedButton({
  movieId,
  movieTitle,
}: {
  movieId: number;
  movieTitle: string;
}) {
  const [mounted, setMounted] = useState(false);
  const watchedMovies = useStore((s) => s.watchedMovies);
  const markMovieWatched = useStore((s) => s.markMovieWatched);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isWatched = mounted && Boolean(watchedMovies?.[movieId]);

  const handleToggle = () => {
    const nextState = !isWatched;
    triggerHaptic('success');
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
      className={`h-14 px-5 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-95 border ${
        isWatched
          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40 hover:bg-emerald-500/25'
          : 'bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] border-border hover:bg-emerald-500/15 hover:text-emerald-400 hover:border-emerald-500/40'
      }`}
    >
      {isWatched ? <Check className="w-5 h-5 stroke-[2.5]" /> : <CheckCircle2 className="w-5 h-5" />}
      <span>{isWatched ? 'Watched' : 'Mark Watched'}</span>
    </button>
  );
}
