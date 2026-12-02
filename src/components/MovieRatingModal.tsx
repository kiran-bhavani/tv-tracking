"use client";

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useStore, WatchlistShow } from '@/store/useStore';
import { getMediaKey } from '@/lib/utils';

interface MovieRatingModalProps {
  movieId: number;
  movieTitle: string;
  movieData?: WatchlistShow;
  onClose: () => void;
}

export default function MovieRatingModal({ movieId, movieTitle, movieData, onClose }: MovieRatingModalProps) {
  const existingReview = useStore((state) => state.movieReviews[movieId]);
  const watchlist = useStore((state) => state.watchlist);
  const addToWatchlist = useStore((state) => state.addToWatchlist);
  const setLibraryStatus = useStore((state) => state.setLibraryStatus);
  const saveMovieReview = useStore((state) => state.saveMovieReview);
  const deleteMovieReview = useStore((state) => state.deleteMovieReview);

  const [rating, setRating] = useState<number>(existingReview?.rating || 4);
  const [hoverRating, setHoverRating] = useState<number | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);
  const [reviewText, setReviewText] = useState<string>(existingReview?.review || '');
  const [isRewatch, setIsRewatch] = useState<boolean>(existingReview?.isRewatch || false);

  const handleSave = () => {
    if (movieData && !watchlist?.[getMediaKey(movieId, 'movie')]) {
      addToWatchlist(movieData);
      setLibraryStatus(movieId, 'movie', 'completed');
    }
    saveMovieReview(movieId, {
      rating,
      review: reviewText.trim() || undefined,
      watchedDate: existingReview?.watchedDate || new Date().toISOString(),
      isRewatch
    });
    onClose();
  };

  const handleDelete = () => {
    deleteMovieReview(movieId);
    onClose();
  };

  const activeDisplayRating = hoverRating !== null ? hoverRating : rating;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="w-full max-w-md bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)]/50 rounded-[var(--radius-xl)] p-6 shadow-sm relative flex flex-col gap-5"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors p-1"
        >
          <span className="material-symbols-rounded text-[20px]">close</span>
        </button>

        <div className="flex flex-col gap-1">
          <h3 className="text-xl font-medium text-[var(--md-sys-color-on-surface)]">Log & Review</h3>
          <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] font-medium truncate">{movieTitle}</p>
        </div>

        {/* Star Rating Picker */}
        <div className="flex flex-col items-center gap-2 py-2 bg-[var(--md-sys-color-surface-container-high)] rounded-[var(--radius-lg)] border border-[var(--md-sys-color-outline-variant)]/40 p-4">
          <span className="text-[12px] font-bold text-[var(--md-sys-color-primary)] uppercase tracking-wider">
            {activeDisplayRating} / 5 Stars
          </span>
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onMouseEnter={() => setHoverRating(star)}
                onMouseLeave={() => setHoverRating(null)}
                onClick={() => setRating(star)}
                className="p-1 transition-transform hover:scale-125 focus:outline-none"
              >
                <span 
                  className={`material-symbols-rounded text-[32px] transition-colors ${
                    star <= activeDisplayRating
                      ? 'text-[#F5B400] icon-filled'
                      : 'text-[var(--md-sys-color-outline-variant)]/50'
                  }`}
                >
                  star
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Review Text */}
        <div className="flex flex-col gap-1.5">
          <label className="text-[12px] font-bold text-[var(--md-sys-color-on-surface)]">Your Thoughts (Optional)</label>
          <textarea
            value={reviewText}
            onChange={(e) => setReviewText(e.target.value)}
            placeholder="What did you think of the film?"
            rows={3}
            maxLength={500}
            className="w-full bg-[var(--md-sys-color-surface-container-highest)] border border-[var(--md-sys-color-outline-variant)]/50 rounded-[var(--radius-lg)] p-3 text-[14px] text-[var(--md-sys-color-on-surface)] placeholder-[var(--md-sys-color-on-surface-variant)] outline-none focus:border-[var(--md-sys-color-primary)] transition-colors resize-none"
          />
        </div>

        {/* Rewatch Toggle */}
        <label className="flex items-center justify-between p-3 bg-[var(--md-sys-color-surface-container-high)] rounded-[var(--radius-lg)] border border-[var(--md-sys-color-outline-variant)]/40 cursor-pointer group select-none">
          <div className="flex items-center gap-2">
            <span className={`material-symbols-rounded text-[16px] transition-colors ${isRewatch ? 'text-[var(--md-sys-color-primary)]' : 'text-[var(--md-sys-color-on-surface-variant)]'}`}>history</span>
            <span className="text-[12px] font-medium text-[var(--md-sys-color-on-surface)]">I&apos;ve watched this film before (Rewatch)</span>
          </div>
          <div className={`w-5 h-5 rounded-[var(--radius-sm)] border flex items-center justify-center transition-colors ${isRewatch ? 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]' : 'border-[var(--md-sys-color-outline)] bg-transparent'}`}>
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
        <div className="flex gap-2 pt-2">
          {existingReview && (
            <button
              type="button"
              onClick={handleDelete}
              className="px-4 py-2.5 rounded-[var(--radius-full)] border border-[var(--md-sys-color-error)]/30 text-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-error-container)] text-[12px] font-medium transition-colors"
            >
              Remove
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 py-2.5 rounded-[var(--radius-full)] bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:opacity-90 text-[12px] font-medium transition-colors"
          >
            {existingReview ? 'Update Log' : 'Save Log'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
