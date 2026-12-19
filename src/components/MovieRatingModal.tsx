"use client";

import { useState } from 'react';
import { useStore, WatchlistShow } from '@/store/useStore';
import { getLocalIsoDate, getMediaKey } from '@/lib/utils';
import AccessibleModal from './ui/AccessibleModal';

interface MovieRatingModalProps {
  movieId: number;
  movieTitle: string;
  movieData?: WatchlistShow;
  defaultRewatch?: boolean;
  onClose: () => void;
}

export default function MovieRatingModal({ movieId, movieTitle, movieData, defaultRewatch = false, onClose }: MovieRatingModalProps) {
  const existingReview = useStore((state) => state.movieReviews[movieId]);
  const watchlist = useStore((state) => state.watchlist);
  const addToWatchlist = useStore((state) => state.addToWatchlist);
  const setLibraryStatus = useStore((state) => state.setLibraryStatus);
  const saveMovieReview = useStore((state) => state.saveMovieReview);
  const deleteMovieReview = useStore((state) => state.deleteMovieReview);

  const [rating, setRating] = useState<number>(defaultRewatch ? 4 : (existingReview?.rating || 4));
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [reviewText, setReviewText] = useState<string>(defaultRewatch ? '' : (existingReview?.review || ''));
  const [isRewatch, setIsRewatch] = useState<boolean>(defaultRewatch || existingReview?.isRewatch || false);
  const [watchedDate, setWatchedDate] = useState<string>(
    !defaultRewatch && existingReview?.watchedDate
      ? existingReview.watchedDate.slice(0, 10)
      : getLocalIsoDate()
  );

  const handleSave = () => {
    if (movieData && !watchlist?.[getMediaKey(movieId, 'movie')]) {
      addToWatchlist(movieData);
      setLibraryStatus(movieId, 'movie', 'completed');
    }
    const isoDate = watchedDate ? `${watchedDate}T12:00:00.000Z` : new Date().toISOString();
    saveMovieReview(movieId, {
      rating,
      review: reviewText.trim() || undefined,
      watchedDate: isoDate,
      isRewatch,
    });
    onClose();
  };

  const handleDelete = () => {
    deleteMovieReview(movieId);
    onClose();
  };

  const activeDisplayRating = hoverRating !== null ? hoverRating : rating;

  return (
    <AccessibleModal open={true} onClose={onClose} unstyled labelledBy="movie-rating-title" className="w-[min(94vw,28rem)]">
      <div className="w-full glass-tier-2 rounded-[2rem] border border-[var(--bp-divider)] p-6 shadow-2xl relative flex flex-col gap-5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close review modal"
          className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--bp-glass-pill-hover)] transition-colors"
        >
          <span className="material-symbols-rounded text-[20px]">close</span>
        </button>

        <div className="flex flex-col gap-1 pr-8">
          <h3 id="movie-rating-title" className="font-display text-xl font-bold text-[var(--md-sys-color-on-surface)]">
            Log &amp; Review
          </h3>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium truncate">{movieTitle}</p>
        </div>

        {/* Half-Star Rating Picker */}
        <div className="flex flex-col items-center gap-2 bg-[var(--bp-track-bg)] rounded-xl border border-[var(--bp-glass-border)] p-4">
          <span className="font-mono-tech text-xs font-bold text-[var(--md-sys-color-primary)] uppercase tracking-wider">
            {activeDisplayRating} / 5 Stars
          </span>
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((star) => {
              const nextRating =
                rating === star ? star - 0.5 : rating === star - 0.5 ? 0 : star;
              const isHalf = activeDisplayRating >= star - 0.5 && activeDisplayRating < star;
              const isFull = activeDisplayRating >= star;
              return (
                <button
                  key={star}
                  type="button"
                  aria-label={`Rate ${star} stars (tap again for half-star, or zero to clear)`}
                  onMouseEnter={() => setHoverRating(star)}
                  onMouseLeave={() => setHoverRating(null)}
                  onClick={() => setRating(nextRating)}
                  className="p-1.5 rounded-full transition-transform hover:scale-115 focus-visible:outline-2 focus-visible:outline-[var(--md-sys-color-primary)]"
                >
                  <span
                    className={`material-symbols-rounded text-[32px] transition-colors ${
                      isFull || isHalf
                        ? 'text-[var(--md-sys-color-primary-container)] icon-filled'
                        : 'text-[var(--md-sys-color-on-surface-variant)]/35'
                    }`}
                  >
                    {isHalf ? 'star_half' : 'star'}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]">
            Tap a star again for half-star precision
          </p>
        </div>

        {/* Watched Date */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="movie-watched-date" className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
            Watched Date
          </label>
          <input
            id="movie-watched-date"
            type="date"
            value={watchedDate}
            max={getLocalIsoDate()}
            onChange={(e) => setWatchedDate(e.target.value)}
            className="w-full bg-[var(--bp-track-bg)] border border-[var(--bp-glass-border)] rounded-xl px-3 py-2 text-sm text-[var(--md-sys-color-on-surface)] outline-none focus:border-[var(--md-sys-color-primary)]"
          />
        </div>

        {/* Review Text */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="movie-review-textarea" className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
            Your Thoughts (Optional)
          </label>
          <textarea
            id="movie-review-textarea"
            value={reviewText}
            onChange={(e) => setReviewText(e.target.value)}
            placeholder="What did you think of the film?"
            rows={3}
            maxLength={500}
            className="w-full bg-[var(--bp-track-bg)] border border-[var(--bp-glass-border)] rounded-xl p-3 text-sm text-[var(--md-sys-color-on-surface)] placeholder-[var(--md-sys-color-on-surface-variant)] outline-none focus:border-[var(--md-sys-color-primary)] transition-colors resize-none"
          />
        </div>

        {/* Rewatch Toggle */}
        <label className="flex items-center justify-between p-3 bg-[var(--bp-track-bg)] rounded-xl border border-[var(--bp-glass-border)] cursor-pointer group select-none">
          <div className="flex items-center gap-2">
            <span className={`material-symbols-rounded text-[18px] transition-colors ${isRewatch ? 'text-[var(--md-sys-color-primary)]' : 'text-[var(--md-sys-color-on-surface-variant)]'}`}>history</span>
            <span className="text-xs font-medium text-[var(--md-sys-color-on-surface)]">I&apos;ve watched this film before (Rewatch)</span>
          </div>
          <div className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${isRewatch ? 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]' : 'border-[var(--md-sys-color-outline)] bg-transparent'}`}>
            {isRewatch && <span className="material-symbols-rounded text-[14px]">check</span>}
          </div>
          <input
            type="checkbox"
            checked={isRewatch}
            onChange={(e) => setIsRewatch(e.target.checked)}
            className="sr-only"
          />
        </label>

        {/* Action Buttons */}
        <div className="flex gap-2 pt-1">
          {existingReview && (
            <button
              type="button"
              onClick={handleDelete}
              className="px-4 py-2.5 rounded-full border border-[var(--md-sys-color-error)]/30 text-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error-container)] text-xs font-bold transition-colors"
            >
              Remove
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 py-2.5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] hover:brightness-110 text-xs font-bold transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
          >
            {existingReview ? 'Update Log' : 'Save Log'}
          </button>
        </div>
      </div>
    </AccessibleModal>
  );
}
