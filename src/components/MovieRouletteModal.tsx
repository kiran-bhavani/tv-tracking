"use client";

import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import Image from 'next/image';
import Link from 'next/link';
import { getDiscoverByGenre, getPopularMovies } from '@/lib/tmdb-client';
import { getImageUrl, getMediaKey } from '@/lib/utils';
import { useStore } from '@/store/useStore';
import AccessibleModal from '@/components/ui/AccessibleModal';
import { showAppToast } from './ui/ToastProvider';

const VIBES = [
  { id: 'any', label: 'Any Vibe', genreId: 0 },
  { id: 'adrenaline', label: 'Adrenaline', genreId: 28 },
  { id: 'mind', label: 'Mind-Bending', genreId: 878 },
  { id: 'cozy', label: 'Cozy Comedy', genreId: 35 },
  { id: 'drama', label: 'Prestige Drama', genreId: 18 },
  { id: 'thriller', label: 'Thriller', genreId: 53 },
  { id: 'animated', label: 'Animated', genreId: 16 },
];

interface MovieRouletteModalProps {
  onClose: () => void;
}

export default function MovieRouletteModal({ onClose }: MovieRouletteModalProps) {
  const watchlist = useStore((s) => s.watchlist);
  const watchedMovies = useStore((s) => s.watchedMovies);
  const myProviders = useStore((s) => s.myProviders);
  const countryCode = useStore((s) => s.countryCode);

  const [mediaType, setMediaType] = useState<'movie' | 'tv'>('movie');
  const [selectedVibe, setSelectedVibe] = useState<string>('any');
  const [maxRuntime, setMaxRuntime] = useState<number>(0);
  const [sourceMode, setSourceMode] = useState<'discover' | 'watchlist'>('discover');
  const [onlyMyProviders, setOnlyMyProviders] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const [selectedPick, setSelectedPick] = useState<any>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleSpin = async () => {
    setIsSpinning(true);
    setSelectedPick(null);
    const vibe = VIBES.find((v) => v.id === selectedVibe);
    const genreId = vibe?.genreId || 0;

    try {
      let pool: any[] = [];

      if (sourceMode === 'watchlist') {
        pool = Object.values(watchlist || {}).filter((item) => {
          if (!item || item.type !== mediaType) return false;
          if (mediaType === 'movie' && watchedMovies[item.id]) return false;
          if (maxRuntime > 0 && item.runtime && item.runtime > maxRuntime) return false;
          if (genreId > 0 && item.genres?.length && !item.genres.some((g) => g.id === genreId)) {
            return false;
          }
          return true;
        });
        if (pool.length === 0) {
          showAppToast('No matching unwatched titles in your watchlist.', 'info');
          setIsSpinning(false);
          return;
        }
      } else {
        const page = Math.floor(Math.random() * 3) + 1;
        const providerStr =
          onlyMyProviders && myProviders.length > 0 ? myProviders.join('|') : undefined;
        const data =
          genreId > 0 || maxRuntime > 0 || providerStr
            ? await getDiscoverByGenre(
                mediaType,
                genreId > 0 ? genreId : undefined,
                page,
                6.5,
                'popularity.desc',
                undefined,
                providerStr ? countryCode : undefined,
                providerStr,
                maxRuntime > 0 ? { maxRuntime } : undefined
              )
            : mediaType === 'movie'
              ? await getPopularMovies()
              : await getDiscoverByGenre('tv', undefined, page, 6.5);

        pool = (data?.results || []).filter((item: any) => {
          if (selectedPick?.id === item.id) return false;
          if (mediaType === 'movie' && watchedMovies[item.id]) return false;
          return Boolean(item.poster_path);
        });
      }

      if (pool.length > 0) {
        const randomChoice = pool[Math.floor(Math.random() * pool.length)];
        timerRef.current = window.setTimeout(() => {
          setSelectedPick({
            ...randomChoice,
            _type: mediaType,
            title: randomChoice.title || randomChoice.name,
            releaseDate: randomChoice.release_date || randomChoice.first_air_date,
          });
          setIsSpinning(false);
        }, 550);
      } else {
        showAppToast('No picks matched those filters — try relaxing runtime or mood.', 'info');
        setIsSpinning(false);
      }
    } catch (err) {
      console.error("Tonight Picker error:", err);
      showAppToast('Could not fetch a pick right now. Please try again.', 'error');
      setIsSpinning(false);
    }
  };

  return (
    <AccessibleModal open={true} onClose={onClose} unstyled labelledBy="roulette-modal-title" className="w-[min(94vw,32rem)]">
      <div className="w-full glass-tier-2 rounded-[2rem] border border-[var(--bp-divider)] p-6 shadow-2xl relative flex flex-col gap-4 overflow-hidden max-h-[90dvh] overflow-y-auto hide-scrollbar">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Tonight Picker"
          className="absolute top-4 right-4 w-10 h-10 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] hover:bg-[var(--bp-glass-pill-hover)] transition-colors z-10"
        >
          <span className="material-symbols-rounded text-[20px]">close</span>
        </button>

        <div className="flex items-center gap-3 pr-10">
          <div className="w-11 h-11 rounded-xl bg-[var(--md-sys-color-primary)]/20 text-[var(--md-sys-color-primary)] flex items-center justify-center border border-[var(--md-sys-color-primary)]/30">
            <span className="material-symbols-rounded text-[24px]">casino</span>
          </div>
          <div>
            <h3 id="roulette-modal-title" className="font-display text-xl font-bold text-[var(--md-sys-color-on-surface)]">
              Tonight&apos;s Vibe Picker
            </h3>
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium">
              Filter by mood, time box, or your own watchlist
            </p>
          </div>
        </div>

        {/* Media & Source Toggles */}
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-[var(--bp-track-bg)] p-1 rounded-full border border-[var(--bp-glass-border)] grid grid-cols-2">
            {(['movie', 'tv'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setMediaType(t)}
                className={`py-1.5 rounded-full text-xs font-bold transition-colors ${
                  mediaType === t
                    ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                    : 'text-[var(--md-sys-color-on-surface-variant)]'
                }`}
              >
                {t === 'movie' ? 'Movies' : 'TV Shows'}
              </button>
            ))}
          </div>

          <div className="bg-[var(--bp-track-bg)] p-1 rounded-full border border-[var(--bp-glass-border)] grid grid-cols-2">
            {([
              { id: 'discover', label: 'Discover' },
              { id: 'watchlist', label: 'Watchlist' },
            ] as const).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSourceMode(m.id)}
                className={`py-1.5 rounded-full text-xs font-bold transition-colors ${
                  sourceMode === m.id
                    ? 'bg-[var(--md-sys-color-secondary)]/20 text-[var(--md-sys-color-secondary)]'
                    : 'text-[var(--md-sys-color-on-surface-variant)]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Vibe & Time Filters */}
        <div className="flex flex-col gap-3 bg-[var(--bp-track-bg)] p-4 rounded-xl border border-[var(--bp-glass-border)]">
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--md-sys-color-on-surface-variant)]">
              Mood / Vibe
            </span>
            <div className="flex flex-wrap gap-1.5">
              {VIBES.map((vibe) => (
                <button
                  type="button"
                  key={vibe.id}
                  onClick={() => setSelectedVibe(vibe.id)}
                  className={`text-xs font-semibold px-3 py-1 rounded-full border transition-all ${
                    selectedVibe === vibe.id
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                      : 'bg-[var(--bp-glass-pill)] border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                  }`}
                >
                  {vibe.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--bp-glass-border)]">
            <div className="flex items-center gap-1.5">
              {[
                { val: 0, label: 'Any Time' },
                { val: 35, label: '≤35m' },
                { val: 95, label: '≤95m' },
              ].map((t) => (
                <button
                  key={t.val}
                  type="button"
                  onClick={() => setMaxRuntime(t.val)}
                  className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                    maxRuntime === t.val
                      ? 'bg-[var(--md-sys-color-secondary)]/15 text-[var(--md-sys-color-secondary)] border-[var(--md-sys-color-secondary)]/40'
                      : 'bg-[var(--bp-glass-pill)] border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface-variant)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {sourceMode === 'discover' && myProviders.length > 0 && (
              <button
                type="button"
                onClick={() => setOnlyMyProviders((p) => !p)}
                className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                  onlyMyProviders
                    ? 'bg-[var(--md-sys-color-primary)]/15 text-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)]/40'
                    : 'bg-[var(--bp-glass-pill)] border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface-variant)]'
                }`}
              >
                {onlyMyProviders ? '✓ My Services' : 'My Services'}
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleSpin}
          disabled={isSpinning}
          className="w-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] font-bold text-sm py-3.5 rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_24px_-4px_var(--bp-accent-glow)] hover:brightness-110 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <span className={`material-symbols-rounded text-[20px] ${isSpinning ? 'animate-spin' : ''}`}>
            {isSpinning ? 'progress_activity' : 'auto_awesome'}
          </span>
          {isSpinning ? 'Finding Tonight’s Pick...' : selectedPick ? 'Pick Another!' : 'Pick What to Watch'}
        </button>

        {selectedPick && (
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className="bg-[var(--bp-track-bg)] border border-[var(--md-sys-color-primary)]/40 rounded-xl p-4 flex gap-4 relative overflow-hidden shadow-xl"
          >
            <div className="w-24 h-36 relative rounded-lg overflow-hidden flex-shrink-0 bg-[var(--md-sys-color-surface-container-highest)] border border-[var(--bp-glass-border)]">
              <Image
                src={getImageUrl(selectedPick.poster_path, 'w500')}
                alt={selectedPick.title}
                fill
                className="object-cover"
              />
            </div>

            <div className="flex-1 flex flex-col justify-between min-w-0">
              <div>
                <div className="flex items-center gap-1.5 text-[var(--md-sys-color-primary)] text-xs font-bold mb-1">
                  {selectedPick.vote_average ? (
                    <>
                      <span className="material-symbols-rounded text-[14px] filled">star</span>
                      <span>{selectedPick.vote_average.toFixed(1)}</span>
                    </>
                  ) : null}
                  {selectedPick.releaseDate && (
                    <span className="text-[var(--md-sys-color-on-surface-variant)] font-mono-tech">
                      • {selectedPick.releaseDate.split('-')[0]}
                    </span>
                  )}
                  {watchlist[getMediaKey(selectedPick.id, selectedPick._type)] && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--md-sys-color-secondary)]/15 text-[var(--md-sys-color-secondary)]">
                      In List
                    </span>
                  )}
                </div>
                <h4 className="font-display font-bold text-[var(--md-sys-color-on-surface)] text-base leading-tight">
                  {selectedPick.title}
                </h4>
                {selectedPick.overview && (
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] line-clamp-3 mt-1.5 leading-relaxed">
                    {selectedPick.overview}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 mt-3 pt-2 border-t border-[var(--bp-glass-border)]">
                <Link
                  href={`/${selectedPick._type === 'movie' ? 'movie' : 'show'}/${selectedPick.id}`}
                  onClick={onClose}
                  className="flex-1 bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface)] text-xs font-bold py-2 rounded-full text-center transition-colors"
                >
                  Open {selectedPick._type === 'movie' ? 'Movie' : 'Show'}
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </AccessibleModal>
  );
}
