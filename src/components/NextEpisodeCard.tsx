"use client";

import Image from 'next/image';
import { Calendar, Tv } from 'lucide-react';
import { getImageUrl, getLocalIsoDate } from '@/lib/utils';
import { formatDistanceToNow, parseISO } from 'date-fns';
import { useEffect, useState } from 'react';

interface NextEpisodeCardProps {
  nextEpisode: any;
}

export default function NextEpisodeCard({ nextEpisode }: NextEpisodeCardProps) {
  const [todayIso, setTodayIso] = useState<string>('');

  useEffect(() => {
    setTodayIso(getLocalIsoDate());
  }, []);

  if (!nextEpisode || !nextEpisode.air_date) return null;

  const airDate = parseISO(nextEpisode.air_date);
  const airIso = nextEpisode.air_date.slice(0, 10);
  const isFuture = todayIso ? airIso > todayIso : false;
  const timeDistance = !todayIso
    ? airDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
    : isFuture
    ? formatDistanceToNow(airDate, { addSuffix: true })
    : 'Airing today';

  const stillUrl = getImageUrl(nextEpisode.still_path, 'w500');

  return (
    <div className="px-4 mt-6">
      <div className="bg-[var(--md-sys-color-primary-container)]/35 border border-[var(--md-sys-color-primary)]/30 rounded-2xl p-4 shadow-lg flex flex-col sm:flex-row items-start sm:items-center gap-4 relative overflow-hidden">
        <div className="w-full sm:w-28 h-20 relative rounded-xl overflow-hidden bg-[var(--md-sys-color-surface-container-highest)] flex-shrink-0 border border-[var(--md-sys-color-primary)]/20">
          {nextEpisode.still_path ? (
            <Image src={stillUrl} alt={nextEpisode.name || 'Next episode'} fill sizes="(max-width: 640px) 100vw, 112px" className="object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-[var(--md-sys-color-primary)]/10 text-[var(--md-sys-color-primary)]">
              <Tv className="w-8 h-8" />
            </div>
          )}
          <div className="absolute top-1.5 left-1.5 bg-black/80 backdrop-blur-sm text-[10px] font-black text-white px-2 py-0.5 rounded">
            S{nextEpisode.season_number} E{nextEpisode.episode_number}
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-black text-[var(--md-sys-color-primary)] uppercase tracking-widest bg-[var(--md-sys-color-primary)]/20 px-2 py-0.5 rounded flex items-center gap-1">
              <Calendar className="w-3 h-3" /> Next Episode
            </span>
            <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
              {timeDistance}
            </span>
          </div>

          <h4 className="font-black text-[var(--md-sys-color-on-surface)] text-base truncate">
            {nextEpisode.name}
          </h4>

          {nextEpisode.overview ? (
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] line-clamp-1 mt-0.5">
              {nextEpisode.overview}
            </p>
          ) : (
            <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
              Air Date: {airDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
