"use client";

import { useState } from 'react';
import { useStore, WatchlistShow, MovieReview } from '@/store/useStore';
import { AnimatePresence } from 'framer-motion';
import MovieRatingModal from './MovieRatingModal';
import { useStoreHydrated } from '@/hooks/useStoreHydrated';

const EMPTY_WATCH_LOGS: MovieReview[] = [];

interface MovieReviewSectionProps {
  movieId: number;
  movieTitle: string;
  movieData?: WatchlistShow;
}

export default function MovieReviewSection({ movieId, movieTitle, movieData }: MovieReviewSectionProps) {
  const hydrated = useStoreHydrated();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [rewatchMode, setRewatchMode] = useState(false);
  const storedReview = useStore((state) => state.movieReviews[movieId]);
  const storedLogs = useStore((state) => state.movieWatchLogs?.[movieId] ?? EMPTY_WATCH_LOGS);
  const review = hydrated ? storedReview : undefined;
  const watchLogs = hydrated ? storedLogs : EMPTY_WATCH_LOGS;

  return (
    <div className="px-4 mt-6">
      <div className="glass-panel specular-card rounded-[22px] p-5 shadow-md relative">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="font-bold text-[var(--md-sys-color-on-surface)] text-lg flex items-center gap-2">
            Your Movie Log
          </h3>
          <div className="flex items-center gap-2">
            {review && (
              <button
                type="button"
                onClick={() => {
                  setRewatchMode(true);
                  setIsModalOpen(true);
                }}
                className="text-xs font-bold text-[var(--md-sys-color-secondary)] bg-[var(--md-sys-color-secondary)]/15 hover:bg-[var(--md-sys-color-secondary)]/25 border border-[var(--md-sys-color-secondary)]/30 px-3 py-1.5 rounded-full transition-colors flex items-center gap-1"
              >
                <span className="material-symbols-rounded text-[15px]" aria-hidden="true">replay</span>
                + Log Rewatch
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setRewatchMode(false);
                setIsModalOpen(true);
              }}
              className="text-xs font-bold text-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary)]/15 hover:bg-[var(--md-sys-color-primary)]/25 border border-[var(--md-sys-color-primary)]/30 px-3.5 py-1.5 rounded-full transition-colors flex items-center gap-1.5"
            >
              <span className="material-symbols-rounded text-[15px]" aria-hidden="true">{review ? 'edit' : 'add'}</span>
              {review ? 'Edit Review' : 'Add Review'}
            </button>
          </div>
        </div>

        {review ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between bg-[var(--bp-glass-pill)] p-3 rounded-xl border border-[var(--bp-glass-border)]">
              {/* Star Rating Display */}
              <div className="flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((star) => {
                  const isFull = review.rating >= star;
                  const isHalf = !isFull && review.rating >= star - 0.5;
                  return (
                    <span
                      key={star}
                      className={`material-symbols-rounded text-[18px] ${
                        isFull || isHalf
                          ? 'text-amber-500 icon-filled'
                          : 'text-[var(--md-sys-color-on-surface-variant)]/35'
                      }`}
                    >
                      {isHalf ? 'star_half' : 'star'}
                    </span>
                  );
                })}
                <span className="text-xs font-black text-[var(--md-sys-color-on-surface)] ml-1.5 tabular-nums">
                  {review.rating}/5
                </span>
              </div>

              {/* Badges */}
              <div className="flex items-center gap-2">
                {review.isRewatch && (
                  <span className="text-[10px] uppercase font-bold text-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary)]/15 px-2 py-0.5 rounded-full flex items-center gap-1">
                    <span className="material-symbols-rounded text-[13px]">replay</span> Rewatch
                  </span>
                )}
                <span className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]">
                  {new Date(review.watchedDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                </span>
              </div>
            </div>

            {/* Review text */}
            {review.review && (
              <div className="relative pl-4 border-l-2 border-[var(--md-sys-color-primary)] py-1">
                <p className="text-sm text-[var(--md-sys-color-on-surface)] leading-relaxed italic">
                  &ldquo;{review.review}&rdquo;
                </p>
              </div>
            )}

            {/* Multi-Watch Viewing History */}
            {(watchLogs.length > 1 || (watchLogs.length === 1 && watchLogs[0]?.isRewatch)) && (
              <div className="pt-2 border-t border-[var(--bp-glass-border)]">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)] mb-2">
                  Viewing History ({watchLogs.length} Logs)
                </p>
                <div className="flex flex-col gap-1.5">
                  {watchLogs.toReversed().map((log, idx) => (
                    <div
                      key={`${log.watchedDate}-${idx}`}
                      className="flex items-center justify-between gap-2 text-xs px-3 py-2 rounded-xl bg-[var(--md-sys-color-surface-container)] border border-[var(--bp-glass-border)]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-bold text-amber-600 dark:text-amber-400">★ {log.rating}</span>
                        {log.isRewatch && (
                          <span className="text-[10px] font-bold text-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary)]/15 px-1.5 py-0.5 rounded-full">
                            Rewatch
                          </span>
                        )}
                        {log.review && (
                          <span className="text-[var(--md-sys-color-on-surface-variant)] truncate">&ldquo;{log.review}&rdquo;</span>
                        )}
                      </div>
                      <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] shrink-0">
                        {new Date(log.watchedDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-4 bg-[var(--md-sys-color-surface-container-highest)]/20 border border-dashed border-border/60 rounded-xl flex flex-col items-center gap-2">
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium">Have you watched this movie? Log your rating and review.</p>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="text-xs font-bold text-[var(--md-sys-color-on-surface)] bg-[var(--md-sys-color-surface-container-highest)] hover:bg-[var(--md-sys-color-surface-container-highest)]/80 px-4 py-2 rounded-xl transition-colors"
            >
              Rate & Review Film
            </button>
          </div>
        )}
      </div>

      <AnimatePresence>
        {isModalOpen && (
          <MovieRatingModal
            movieId={movieId}
            movieTitle={movieTitle}
            movieData={movieData}
            defaultRewatch={rewatchMode}
            onClose={() => {
              setIsModalOpen(false);
              setRewatchMode(false);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
