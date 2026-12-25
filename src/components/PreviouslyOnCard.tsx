'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { useStore } from '@/store/useStore';
import { useStoreHydrated } from '@/hooks/useStoreHydrated';
import { getSeasonDetails } from '@/lib/tmdb-client';
import { getImageUrl } from '@/lib/utils';
import { lastWatchedEpisode, shouldShowPreviouslyOn } from '@/lib/watchTonight';

export default function PreviouslyOnCard({
  showId,
  updatedAt,
}: {
  showId: number;
  updatedAt?: number;
}) {
  const hydrated = useStoreHydrated();
  const watchedEpisodes = useStore((s) => s.watchedEpisodes);
  const hideSpoilers = useStore((s) => s.hideSpoilers);
  const [dismissed, setDismissed] = useState(false);
  const [overview, setOverview] = useState<string | null>(null);
  const [stillPath, setStillPath] = useState<string | null>(null);
  const [episodeName, setEpisodeName] = useState<string | null>(null);

  const last = hydrated ? lastWatchedEpisode(watchedEpisodes?.[showId]) : null;
  const show = hydrated && !dismissed && shouldShowPreviouslyOn(last, updatedAt);
  const note = last?.note?.trim() || '';
  const lastSeason = last?.season;
  const lastEpisodeNumber = last?.episode;

  useEffect(() => {
    if (!show || !lastSeason || !lastEpisodeNumber) return;
    let active = true;
    getSeasonDetails(showId, lastSeason)
      .then((season) => {
        if (!active) return;
        const episode = season?.episodes?.find((ep: any) => ep.episode_number === lastEpisodeNumber);
        if (!episode) return;
        setEpisodeName(episode.name || null);
        setStillPath(episode.still_path || null);
        setOverview(typeof episode.overview === 'string' ? episode.overview : null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [show, showId, lastSeason, lastEpisodeNumber]);

  if (!show || !last) return null;

  const recap = note || overview;
  const code = `S${String(last.season).padStart(2, '0')}E${String(last.episode).padStart(2, '0')}`;

  return (
    <section className="glass-tier-1 rounded-[1.5rem] p-4 sm:p-5 flex gap-4 items-start">
      <div className="w-28 sm:w-36 shrink-0 aspect-video rounded-[0.875rem] overflow-hidden relative bg-[var(--md-sys-color-surface-container-highest)]">
        {stillPath ? (
          <Image
            src={getImageUrl(stillPath, 'w342')}
            alt={hideSpoilers ? code : episodeName || code}
            fill
            sizes="144px"
            className={`object-cover ${hideSpoilers ? 'blur-md scale-110 opacity-70' : ''}`}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)]">
            <span className="material-symbols-rounded text-[28px]">history</span>
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono-tech text-[11px] font-bold uppercase tracking-widest text-[var(--md-sys-color-primary)]">
              Previously on…
            </p>
            <h2 className="text-[16px] font-semibold text-[var(--md-sys-color-on-surface)] mt-1">
              {code}
              {!hideSpoilers && episodeName ? ` · ${episodeName}` : ''}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss recap"
            className="w-9 h-9 rounded-full glass-tier-2 text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center"
          >
            <span className="material-symbols-rounded text-[18px]">close</span>
          </button>
        </div>
        <p className="mt-2 text-[13px] leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
          {hideSpoilers && !note
            ? 'You left off here. Episode details stay hidden while Spoiler Shield is on.'
            : recap || 'You left off here. Continue with the next episode when you are ready.'}
        </p>
      </div>
    </section>
  );
}
