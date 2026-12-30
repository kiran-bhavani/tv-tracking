"use client";

import { useState } from 'react';
import Image from 'next/image';
import { X, Share2, Sparkles, Tv, Film } from 'lucide-react';
import { useStore, findWatchlistItem } from '@/store/useStore';
import { dedupeWatchedEpisodes, getImageUrl } from '@/lib/utils';
import AccessibleModal from '@/components/ui/AccessibleModal';

interface WrappedModalProps {
  userName: string;
  onClose: () => void;
}

export default function WrappedModal({ userName, onClose }: WrappedModalProps) {
  const watchlist = useStore((state) => state.watchlist);
  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const watchedMovies = useStore((state) => state.watchedMovies);
  const [copied, setCopied] = useState(false);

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

  const currentYear = new Date().getFullYear();

  const handleShare = () => {
    if (navigator.share) {
      navigator
        .share({
          title: `${userName}'s BingePulse Wrapped`,
          text: `I spent ${days > 0 ? `${days}d ${hours}h` : `${hours}h`} watching ${totalEpisodesCount} episodes & ${watchedMovieIds.length} movies on BingePulse!`,
          url: window.location.href,
        })
        .catch(() => {});
    } else {
      try {
        navigator.clipboard?.writeText(window.location.href);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        // Ignore clipboard errors
      }
    }
  };

  const handleDownloadCard = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
    grad.addColorStop(0, '#1E242C');
    grad.addColorStop(0.5, '#12161C');
    grad.addColorStop(1, '#0C0E12');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1920);

    ctx.fillStyle = '#D7E0E6';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText(`BINGEPULSE WRAPPED · ${currentYear}`, 90, 180);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 120px sans-serif';
    ctx.fillText(days > 0 ? `${days}d ${hours}h` : `${hours} hrs`, 90, 620);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '44px sans-serif';
    ctx.fillText(`${userName}'s Total Watch Time`, 90, 695);

    ctx.fillStyle = '#D7E0E6';
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText(`${totalEpisodesCount} Episodes  ·  ${watchedMovieIds.length} Movies`, 90, 860);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `bingepulse-wrapped-${currentYear}.png`;
    a.click();
  };

  return (
    <AccessibleModal open={true} onClose={onClose} unstyled labelledBy="wrapped-modal-title" className="w-[min(94vw,24rem)]">
      <div className="w-full flex flex-col items-center gap-3 relative max-h-[92dvh] overflow-y-auto hide-scrollbar p-1">
        <div className="w-full flex items-center justify-between">
          <h2 id="wrapped-modal-title" className="sr-only">
            BingePulse Wrapped {currentYear}
          </h2>
          <div />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wrapped story"
            className="text-white/85 hover:text-white transition-colors p-2 rounded-full bg-black/70 border border-white/15"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="w-full rounded-[2rem] overflow-hidden relative border border-[var(--md-sys-color-primary-container)]/40 shadow-2xl flex flex-col justify-between gap-5 p-5 select-none bg-gradient-to-br from-[#1E242C] via-[#12161C] to-[#0C0E12]">
          <div className="flex items-center justify-between z-10">
            <div className="flex items-center gap-2 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/15">
              <Sparkles className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
              <span className="text-xs font-black text-white tracking-wider">BINGEPULSE WRAPPED</span>
            </div>
            <span className="text-[10px] font-bold text-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary)]/20 border border-[var(--md-sys-color-primary)]/30 px-2.5 py-1 rounded-full uppercase">
              {currentYear} Edition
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

        <div className="w-full grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownloadCard}
            className="bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface)] font-bold text-xs sm:text-sm py-3 rounded-full shadow-lg transition-all flex items-center justify-center gap-1.5"
          >
            <span className="material-symbols-rounded text-[18px]">download</span>
            Save PNG
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)] font-bold text-xs sm:text-sm py-3 rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] hover:brightness-110 transition-all flex items-center justify-center gap-1.5"
          >
            <Share2 className="w-4 h-4" />
            {copied ? 'Copied!' : 'Share'}
          </button>
        </div>
      </div>
    </AccessibleModal>
  );
}
