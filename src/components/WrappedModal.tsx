"use client";

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import Image from 'next/image';
import { X, Share2, Sparkles, Tv, Film } from 'lucide-react';
import { useStore, findWatchlistItem } from '@/store/useStore';
import { dedupeWatchedEpisodes, getImageUrl } from '@/lib/utils';

interface WrappedModalProps {
  userName: string;
  onClose: () => void;
}

export default function WrappedModal({ userName, onClose }: WrappedModalProps) {
  const watchlist = useStore((state) => state.watchlist);
  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const watchedMovies = useStore((state) => state.watchedMovies);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  let totalTvMins = 0;
  let totalEpisodesCount = 0;

  const showStats = Object.entries(watchedEpisodes)
    .map(([showIdStr, epList]) => {
      const showId = Number(showIdStr);
      const validEps = dedupeWatchedEpisodes(epList);
      totalEpisodesCount += validEps.length;

      const show = findWatchlistItem(watchlist, showId, 'tv');
      const runtime = show?.runtime || 45;
      totalTvMins += validEps.length * runtime;

      return {
        show,
        watchedCount: validEps.length,
      };
    })
    .filter((item) => item.show && item.watchedCount > 0)
    .toSorted((a, b) => b.watchedCount - a.watchedCount);

  const topShows = showStats.slice(0, 4);

  const watchedMovieIds = Object.keys(watchedMovies || {}).map(Number);
  let totalMovieMins = 0;
  watchedMovieIds.forEach((id) => {
    const movie = findWatchlistItem(watchlist, id, 'movie');
    totalMovieMins += movie?.runtime || 120;
  });

  const grandTotalMins = totalTvMins + totalMovieMins;
  const days = Math.floor(grandTotalMins / (24 * 60));
  const hours = Math.floor((grandTotalMins % (24 * 60)) / 60);

  const handleShare = () => {
    if (navigator.share) {
      navigator
        .share({
          title: `${userName}'s BingePulse Wrapped`,
          text: `I spent ${days > 0 ? `${days}d ${hours}h` : `${hours}h`} watching TV & Movies on BingePulse!`,
          url: window.location.href,
        })
        .catch(() => {});
    } else {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 overflow-y-auto"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="w-full max-w-sm flex flex-col items-center gap-3 relative my-auto max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-full flex justify-end">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wrapped story"
            className="text-white/80 hover:text-white transition-colors p-2 rounded-full bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="w-full aspect-[9/15] max-h-[70dvh] rounded-3xl overflow-hidden relative border border-[var(--md-sys-color-primary)]/40 shadow-2xl flex flex-col justify-between p-5 select-none bg-gradient-to-br from-purple-950 via-[#111116] to-black">
          <div className="flex items-center justify-between z-10">
            <div className="flex items-center gap-2 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/15">
              <Sparkles className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
              <span className="text-xs font-black text-white tracking-wider">BINGEPULSE WRAPPED</span>
            </div>
            <span className="text-[10px] font-bold text-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary)]/20 border border-[var(--md-sys-color-primary)]/30 px-2.5 py-1 rounded-full uppercase">
              2026 Edition
            </span>
          </div>

          <div className="z-10 flex flex-col items-center text-center gap-2 my-auto">
            <span className="text-xs font-bold text-[var(--md-sys-color-primary)] uppercase tracking-widest">
              {userName}&apos;s Total Binge Time
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-white leading-none drop-shadow-xl">
              {days > 0 ? `${days} Days, ${hours} Hours` : `${hours} Hours`}
            </h2>

            <div className="flex gap-4 mt-2 bg-black/50 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/15 text-xs font-bold">
              <span className="text-white flex items-center gap-1">
                <Tv className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" /> {totalEpisodesCount} Episodes
              </span>
              <span className="text-white/40">•</span>
              <span className="text-white flex items-center gap-1">
                <Film className="w-3.5 h-3.5 text-[var(--md-sys-color-primary)]" /> {watchedMovieIds.length} Movies
              </span>
            </div>
          </div>

          {topShows.length > 0 && (
            <div className="z-10 flex flex-col gap-2">
              <span className="text-[10px] font-black text-white/70 uppercase tracking-widest text-center">
                Top Binge Shows
              </span>
              <div className="grid grid-cols-4 gap-2">
                {topShows.map(({ show }) =>
                  show ? (
                    <div key={show.id} className="flex flex-col items-center gap-1">
                      <div className="w-full aspect-[2/3] relative rounded-xl overflow-hidden border border-white/15 shadow-md bg-zinc-900">
                        <Image
                          src={getImageUrl(show.poster_path, 'w185')}
                          alt={show.name}
                          fill
                          sizes="80px"
                          className="object-cover"
                        />
                      </div>
                      <span className="text-[9px] font-bold text-white truncate max-w-full">
                        {show.name}
                      </span>
                    </div>
                  ) : null
                )}
              </div>
            </div>
          )}

          <div className="z-10 flex items-center justify-center bg-black/60 backdrop-blur-md border border-white/15 rounded-2xl py-2.5 px-4 text-center mt-3">
            <span className="text-[11px] font-bold text-white/80">
              Tracked with BingePulse
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleShare}
          className="w-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold text-sm py-3 rounded-2xl shadow-xl hover:opacity-90 transition-all flex items-center justify-center gap-2"
        >
          <Share2 className="w-4 h-4" />
          {copied ? 'Link Copied!' : 'Share Wrapped Story'}
        </button>
      </motion.div>
    </motion.div>
  );
}
