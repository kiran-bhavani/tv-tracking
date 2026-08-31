"use client";

import { useStore, WatchedEpisode } from '@/store/useStore';
import { useEffect, useState } from 'react';
import { getImageUrl } from '@/lib/utils';
import { logActivity } from '@/lib/activity';

import Image from 'next/image';

interface EpisodeRowProps {
  showId: number;
  episode: any;
  allEpisodes: any[];
  onClick: () => void;
}

export default function EpisodeRow({ showId, episode, allEpisodes, onClick }: EpisodeRowProps) {
  const [mounted, setMounted] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);
  
  const seasonNumber = episode.season_number;
  
  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const watchlist = useStore((state) => state.watchlist);
  const toggleEpisodeWatched = useStore((state) => state.toggleEpisodeWatched);
  const markPreviousAsWatched = useStore((state) => state.markPreviousAsWatched);

  useEffect(() => {
    setMounted(true);
  }, []);

  const showEpisodes = (watchedEpisodes[showId] || []).filter(e => typeof e === 'object' && e !== null) as WatchedEpisode[];
  const isWatched = showEpisodes.some(e => e.id === episode.id);

  const handleToggle = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    
    if (!isWatched && episode.episode_number > 1) {
      // Prompt for previous episodes if checking an episode > 1
      const previousEpisodesWatched = allEpisodes
        .filter(e => e.episode_number < episode.episode_number)
        .every(e => showEpisodes.some(we => we.id === e.id));
      
      if (!previousEpisodesWatched) {
        setShowPrompt(true);
        return;
      }
    }
    
    executeToggle();
  };

  const executeToggle = () => {
    if (!isWatched) {
      const showName = watchlist[showId]?.name || 'Unknown Show';
      logActivity(showId, showName, seasonNumber, episode.episode_number, episode.name);
    }
    
    toggleEpisodeWatched(showId, {
      id: episode.id,
      season: seasonNumber,
      episode: episode.episode_number
    });
  };

  const handleCatchUp = () => {
    // Format allEpisodes to WatchedEpisode format for the store
    const formattedEpisodes = allEpisodes.map(ep => ({
      id: ep.id,
      season: ep.season_number,
      episode: ep.episode_number
    }));
    
    markPreviousAsWatched(showId, seasonNumber, episode.episode_number, formattedEpisodes);
    setShowPrompt(false);
  };

  return (
    <>
      <div 
        onClick={onClick}
        className="group cursor-pointer rounded-[var(--radius-xl)] p-4 flex gap-4 items-center transition-colors hover:bg-[var(--md-sys-color-surface-container-highest)] border border-transparent"
      >
        {episode.still_path ? (
          <div className="w-24 sm:w-32 aspect-video relative rounded-[var(--radius-md)] overflow-hidden flex-shrink-0 bg-[var(--md-sys-color-surface-container-high)] shadow-sm">
            <Image 
              src={getImageUrl(episode.still_path, 'w500')} 
              alt={episode.name} 
              fill 
              className="object-cover transition-transform duration-[var(--motion-duration-long2)] group-hover:scale-105" 
            />
          </div>
        ) : null}
        <div className="flex-1 min-w-0">
          <h4 className="font-medium text-[var(--md-sys-color-on-surface)] text-[16px] truncate">
            {episode.episode_number}. {episode.name}
          </h4>
          <div className="flex items-center gap-2 mt-1">
            <p className="text-[12px] text-[var(--md-sys-color-primary)] font-medium">
              {episode.air_date ? new Date(episode.air_date).toLocaleDateString() : 'TBA'}
            </p>
            {episode.runtime && (
              <>
                <span className="w-1 h-1 rounded-full bg-[var(--md-sys-color-outline-variant)]"></span>
                <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] truncate">
                  {episode.runtime} min
                </p>
              </>
            )}
          </div>
          {episode.overview && (
            <p className="text-[13px] text-[var(--md-sys-color-on-surface-variant)] mt-2 line-clamp-2 leading-relaxed">{episode.overview}</p>
          )}
        </div>

        <button
          onClick={handleToggle}
          title={isWatched ? "Watched (Click to unmark)" : "Mark episode as watched"}
          className={`w-10 h-10 rounded-full flex justify-center items-center flex-shrink-0 transition-all active:scale-90 ${
            !mounted ? 'bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)]' :
            isWatched 
              ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-sm' 
              : 'bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface-variant)] border border-transparent hover:bg-[var(--md-sys-color-surface-container-highest)] hover:border-[var(--md-sys-color-primary)] hover:text-[var(--md-sys-color-primary)]'
          }`}
        >
          {isWatched ? (
            <span className="material-symbols-rounded text-[20px]" style={{ fontVariationSettings: "'FILL' 1" }}>check</span>
          ) : (
            <span className="material-symbols-rounded text-[20px]">add</span>
          )}
        </button>
      </div>

      {/* Catch Up Prompt */}
      {showPrompt && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-[var(--md-sys-color-surface-container)] rounded-[var(--radius-2xl)] p-6 max-w-sm w-full border border-[var(--md-sys-color-outline-variant)]/50 shadow-sm">
            <h3 className="text-[20px] font-medium text-[var(--md-sys-color-on-surface)] mb-2">Catch up?</h3>
            <p className="text-[var(--md-sys-color-on-surface-variant)] text-[14px] mb-6">
              You are about to mark episode {episode.episode_number} as watched. Do you want to mark all previous episodes in this season as watched too?
            </p>
            <div className="flex flex-col gap-3">
              <button 
                onClick={handleCatchUp}
                className="w-full py-3 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-medium rounded-[var(--radius-full)] text-[14px] hover:opacity-90 transition-colors"
              >
                Yes, mark all previous
              </button>
              <button 
                onClick={() => { setShowPrompt(false); executeToggle(); }}
                className="w-full py-3 bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] font-medium rounded-[var(--radius-full)] text-[14px] hover:opacity-90 transition-colors"
              >
                No, just this one
              </button>
              <button 
                onClick={() => setShowPrompt(false)}
                className="w-full py-3 bg-transparent text-[var(--md-sys-color-on-surface)] font-medium rounded-[var(--radius-full)] text-[14px] hover:bg-[var(--md-sys-color-surface-container-highest)] transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
