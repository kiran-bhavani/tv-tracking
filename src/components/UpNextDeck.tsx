"use client";

import { useStore, WatchlistShow } from '@/store/useStore';
import { logActivity } from '@/lib/activity';
import Image from 'next/image';
import Link from 'next/link';
import { getImageUrl, getSyntheticEpisodeId } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';

export default function UpNextDeck() {
  const watchlist = useStore((state) => state.watchlist);
  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const toggleEpisodeWatched = useStore((state) => state.toggleEpisodeWatched);

  // Filter TV shows in watchlist
  const activeTvShows = Object.values(watchlist || {}).filter(show => show && show.type !== 'movie');

  // Compute next unwatched episode for each TV show
  const upNextList = activeTvShows.map((show) => {
    const epData = (watchedEpisodes || {})[show.id] || [];
    const watchedEps = (Array.isArray(epData) ? epData : []).filter(
      (e) => typeof e === 'object' && e !== null
    ) as any[];

    const totalEps = show.number_of_episodes || 0;
    if (totalEps > 0 && watchedEps.length >= totalEps) return null; // Finished

    // Derive next season/episode from actual watched history (handles season transitions)
    let nextSeason = 1;
    let nextEpisode = 1;
    if (watchedEps.length > 0) {
      const sorted = [...watchedEps].sort((a, b) => {
        if ((a.season ?? 1) !== (b.season ?? 1)) return (a.season ?? 1) - (b.season ?? 1);
        return (a.episode ?? 0) - (b.episode ?? 0);
      });
      const last = sorted[sorted.length - 1];
      nextSeason = last.season ?? 1;
      nextEpisode = (last.episode ?? 0) + 1;
    }

    return {
      show,
      season: nextSeason,
      episode: nextEpisode,
      totalEps
    };
  }).filter(Boolean) as { show: WatchlistShow; season: number; episode: number; totalEps: number }[];

  // Sort by Last Interacted (updatedAt)
  upNextList.sort((a, b) => (b.show.updatedAt || 0) - (a.show.updatedAt || 0));

  if (upNextList.length === 0) return null;

  const handleMarkWatched = (item: typeof upNextList[0]) => {
    const epId = getSyntheticEpisodeId(item.show.id, item.season, item.episode);
    logActivity(item.show.id, item.show.name, item.season, item.episode, `Episode ${item.episode}`);
    toggleEpisodeWatched(item.show.id, {
      id: epId,
      season: item.season,
      episode: item.episode
    });
  };

  return (
    <div className="px-4 mt-4 mb-6">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-medium text-[var(--md-sys-color-on-surface)] text-[16px] flex items-center gap-1.5">
          <span className="material-symbols-rounded text-[18px] text-[var(--md-sys-color-primary)]" style={{ fontVariationSettings: "'FILL' 1" }}>bolt</span>
          Continue Watching
        </h3>
        <span className="text-[12px] font-medium text-[var(--md-sys-color-on-surface-variant)]">{upNextList.length} shows</span>
      </div>

      <div className="flex overflow-x-auto gap-3 pb-2 snap-x snap-mandatory hide-scrollbar">
        <AnimatePresence>
          {upNextList.map(({ show, season, episode, totalEps }) => {
            const poster = getImageUrl(show.poster_path);

            return (
              <motion.div
                key={show.id}
                layout
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="flex-shrink-0 w-64 bg-[var(--md-sys-color-surface-container)] rounded-[var(--radius-lg)] p-3 shadow-md flex gap-3 snap-start relative group"
              >
                <Link href={`/show/${show.id}`} className="w-16 h-24 relative rounded-[var(--radius-md)] overflow-hidden flex-shrink-0 bg-[var(--md-sys-color-surface-container-highest)]">
                  <Image src={poster} alt={show.name} fill className="object-cover" />
                </Link>

                <div className="flex-1 flex flex-col justify-between min-w-0">
                  <div>
                    <Link href={`/show/${show.id}`} className="font-medium text-[var(--md-sys-color-on-surface)] text-[14px] leading-[20px] truncate block hover:text-[var(--md-sys-color-primary)] transition-colors">
                      {show.name}
                    </Link>
                    <span className="text-[12px] font-bold text-[var(--md-sys-color-primary)] mt-0.5 block">
                      S{season} E{episode}
                    </span>
                    <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] block mt-0.5">
                      {episode} of {totalEps} episodes
                    </span>
                  </div>

                  <button
                    onClick={() => handleMarkWatched({ show, season, episode, totalEps })}
                    title="Mark Watched"
                    className="self-end bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] w-8 h-8 rounded-full flex items-center justify-center transition-transform active:scale-90 hover:opacity-90 shadow-sm"
                  >
                    <span className="material-symbols-rounded text-[18px]">check</span>
                  </button>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
