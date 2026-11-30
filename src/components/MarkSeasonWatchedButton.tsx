"use client";

import { useStore, WatchedEpisode } from '@/store/useStore';
import { logActivity } from '@/lib/activity';
import { canonicalEpisodeId, findWatchedEpisode } from '@/lib/utils';
import { CheckCheck, Check } from 'lucide-react';
import { useState } from 'react';

interface MarkSeasonWatchedButtonProps {
  showId: number;
  showName: string;
  seasonNumber: number;
  totalEpisodes: number;
}

export default function MarkSeasonWatchedButton({
  showId,
  showName,
  seasonNumber,
  totalEpisodes,
}: MarkSeasonWatchedButtonProps) {
  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const toggleEpisodeWatched = useStore((state) => state.toggleEpisodeWatched);
  const [loading, setLoading] = useState(false);

  const showWatched = watchedEpisodes?.[showId];
  const episodeNumbers = Array.from({ length: totalEpisodes }, (_, i) => i + 1);
  const isSeasonComplete =
    episodeNumbers.length > 0 &&
    episodeNumbers.every((epNum) => Boolean(findWatchedEpisode(showWatched, seasonNumber, epNum)));

  const handleToggleSeason = () => {
    setLoading(true);
    const targetState = !isSeasonComplete;

    episodeNumbers.forEach((epNum) => {
      const existing = findWatchedEpisode(showWatched, seasonNumber, epNum);
      const isWatched = Boolean(existing);

      if (targetState !== isWatched) {
        if (targetState) {
          logActivity(showId, showName, seasonNumber, epNum, `Season ${seasonNumber} Episode ${epNum}`);
        }
        const payload: WatchedEpisode = existing
          ? { id: existing.id, season: existing.season, episode: existing.episode }
          : {
              id: canonicalEpisodeId(seasonNumber, epNum),
              season: seasonNumber,
              episode: epNum,
            };
        toggleEpisodeWatched(showId, payload);
      }
    });

    setTimeout(() => setLoading(false), 300);
  };

  return (
    <button
      type="button"
      onClick={handleToggleSeason}
      disabled={loading}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs transition-all border shadow-sm ${
        isSeasonComplete
          ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
          : 'bg-[var(--md-sys-color-primary)]/15 text-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)]/30 hover:bg-[var(--md-sys-color-primary)]/25'
      }`}
    >
      {isSeasonComplete ? (
        <>
          <CheckCheck className="w-4 h-4 stroke-[2.5]" />
          <span>Season {seasonNumber} Watched</span>
        </>
      ) : (
        <>
          <Check className="w-4 h-4 stroke-[2.5]" />
          <span>Mark Season {seasonNumber} Watched</span>
        </>
      )}
    </button>
  );
}
