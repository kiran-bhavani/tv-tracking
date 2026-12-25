'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useStore } from '@/store/useStore';
import { useStoreHydrated } from '@/hooks/useStoreHydrated';
import { formatRuntime, getImageUrl } from '@/lib/utils';
import {
  pickTonight,
  TONIGHT_BUDGETS,
  TONIGHT_DEFAULT_MINUTES,
  type TonightMediaType,
  type TonightPick,
} from '@/lib/watchTonight';

function pickHref(pick: TonightPick) {
  return pick.kind === 'movie' ? `/movie/${pick.title.id}` : `/show/${pick.title.id}`;
}

function pickLabel(pick: TonightPick) {
  if (pick.kind === 'movie') return formatRuntime(pick.runtime) || 'Movie';
  return `S${String(pick.season).padStart(2, '0')}E${String(pick.episode).padStart(2, '0')} · ${formatRuntime(pick.runtime) || `${pick.runtime}m`}`;
}

export default function TonightCard({ prefer = 'tv' }: { prefer?: TonightMediaType }) {
  const hydrated = useStoreHydrated();
  const watchlist = useStore((s) => s.watchlist);
  const watchedEpisodes = useStore((s) => s.watchedEpisodes);
  const watchedMovies = useStore((s) => s.watchedMovies);
  const libraryStatuses = useStore((s) => s.libraryStatuses);
  const [budget, setBudget] = useState<number>(TONIGHT_DEFAULT_MINUTES);

  const picks = useMemo(() => {
    if (!hydrated) return null;
    return pickTonight({
      titles: Object.values(watchlist || {}).filter(Boolean),
      watchedEpisodes: watchedEpisodes || {},
      watchedMovies: watchedMovies || {},
      libraryStatuses: libraryStatuses || {},
      budgetMinutes: budget,
      prefer,
    });
  }, [hydrated, watchlist, watchedEpisodes, watchedMovies, libraryStatuses, budget, prefer]);

  if (!hydrated || !picks) return null;
  if (!picks.primary && !picks.closest) return null;

  const featured = picks.primary || picks.closest;
  if (!featured) return null;

  return (
    <section className="glass-tier-1 rounded-[1.5rem] p-4 sm:p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono-tech text-[11px] font-bold uppercase tracking-widest text-[var(--md-sys-color-primary)]">
            Tonight
          </p>
          <h2 className="text-[18px] font-semibold text-[var(--md-sys-color-on-surface)] mt-1">
            {picks.primary ? `${budget} minutes, from your library` : `Closest fit is ${featured.runtime}m`}
          </h2>
        </div>
        <div className="flex items-center gap-1.5" role="group" aria-label="Tonight time budget">
          {TONIGHT_BUDGETS.map((mins) => (
            <button
              key={mins}
              type="button"
              aria-pressed={budget === mins}
              onClick={() => setBudget(mins)}
              className={`px-3 py-1.5 rounded-full text-[12px] font-semibold tabular-nums ${
                budget === mins
                  ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)]'
                  : 'glass-tier-2 text-[var(--md-sys-color-on-surface-variant)]'
              }`}
            >
              {mins}m
            </button>
          ))}
        </div>
      </div>

      <Link
        href={pickHref(featured)}
        data-focusable="true"
        className="flex items-center gap-3 rounded-[1.15rem] hover:bg-[var(--bp-surface-hover)] p-1 -m-1"
      >
        <div className="w-14 h-[84px] relative rounded-[0.75rem] overflow-hidden bg-[var(--md-sys-color-surface-container-highest)] shrink-0">
          <Image
            src={getImageUrl(featured.title.poster_path, 'w185')}
            alt={featured.title.name}
            fill
            sizes="56px"
            className="object-cover"
          />
        </div>
        <div className="min-w-0">
          <p className="text-[16px] font-semibold text-[var(--md-sys-color-on-surface)] truncate">
            {featured.title.name}
          </p>
          <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
            {pickLabel(featured)}
          </p>
        </div>
        <span className="ml-auto shrink-0 px-3 py-2 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] text-[12px] font-bold">
          {featured.kind === 'movie' ? 'Watch' : 'Continue'}
        </span>
      </Link>

      {picks.alternative && (
        <Link
          href={pickHref(picks.alternative)}
          className="text-[13px] font-semibold text-[var(--md-sys-color-primary)]"
        >
          Or {picks.alternative.title.name} · {pickLabel(picks.alternative)}
        </Link>
      )}
    </section>
  );
}
