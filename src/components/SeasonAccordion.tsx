"use client";

import { useState } from "react";
import Image from "next/image";
import { ChevronDown, ChevronUp, Check, CheckCheck, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { getSeasonDetails } from "@/lib/tmdb-client";
import { getImageUrl } from "@/lib/utils";
import EpisodeRow from "./EpisodeRow";
import EpisodeDetailsModal from "./EpisodeDetailsModal";
import MediaGallery from "./MediaGallery";
import { useStore, WatchedEpisode } from "@/store/useStore";
import { cacheManager } from "@/lib/cache";

interface SeasonAccordionProps {
  showId: number;
  seasons: any[];
}

export default function SeasonAccordion({ showId, seasons }: SeasonAccordionProps) {
  const [expandedSeason, setExpandedSeason] = useState<number | null>(null);
  const [seasonDataCache, setSeasonDataCache] = useState<Record<number, any>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [selectedEpisodeIndex, setSelectedEpisodeIndex] = useState<number | null>(null);
  
  const markSeasonAsWatched = useStore((state) => state.markSeasonAsWatched);
  const watchedEpisodes = useStore((state) => state.watchedEpisodes);

  // Filter out season 0 (Specials) if preferred, or keep it. TV Time usually shows it at the bottom.
  const validSeasons = seasons.filter(s => s.season_number > 0).sort((a, b) => b.season_number - a.season_number); // Show newest first? TV Time usually shows oldest first.
  const sortedSeasons = validSeasons.sort((a, b) => a.season_number - b.season_number);

  const toggleSeason = async (seasonNumber: number) => {
    if (expandedSeason === seasonNumber) {
      setExpandedSeason(null);
      return;
    }

    setExpandedSeason(seasonNumber);
    
    // Fetch if not in cache
    if (!seasonDataCache[seasonNumber]) {
      const cacheKey = `season_${showId}_${seasonNumber}`;
      const cached = cacheManager.get<any>(cacheKey);
      
      if (cached) {
        setSeasonDataCache(prev => ({ ...prev, [seasonNumber]: cached }));
      } else {
        setIsLoading(true);
        try {
          const data = await getSeasonDetails(showId, seasonNumber);
          setSeasonDataCache(prev => ({ ...prev, [seasonNumber]: data }));
          cacheManager.set(cacheKey, data);
        } catch (error) {
          console.error("Failed to fetch season details", error);
        } finally {
          setIsLoading(false);
        }
      }
    }
  };

  const handleMarkSeasonWatched = (e: React.MouseEvent, seasonNumber: number) => {
    e.stopPropagation(); // Prevent accordion toggle
    
    // We need the episode IDs to mark them as watched.
    // If we haven't fetched the season yet, we must fetch it first.
    const runMarkWatched = async () => {
      let episodes = seasonDataCache[seasonNumber]?.episodes;
      if (!episodes) {
        const cacheKey = `season_${showId}_${seasonNumber}`;
        const cached = cacheManager.get<any>(cacheKey);
        
        let data;
        if (cached) {
          data = cached;
        } else {
          data = await getSeasonDetails(showId, seasonNumber);
          cacheManager.set(cacheKey, data);
        }
        
        setSeasonDataCache(prev => ({ ...prev, [seasonNumber]: data }));
        episodes = data.episodes;
      }
      
      if (episodes) {
        const watchedPayload: WatchedEpisode[] = episodes.map((ep: any) => ({
          id: ep.id,
          season: seasonNumber,
          episode: ep.episode_number
        }));
        markSeasonAsWatched(showId, watchedPayload);
      }
    };
    
    runMarkWatched();
  };

  return (
    <div className="flex flex-col gap-3">
      {sortedSeasons.map((season: any) => {
        const isExpanded = expandedSeason === season.season_number;
        const posterUrl = getImageUrl(season.poster_path, 'w500');
        const seasonDetails = seasonDataCache[season.season_number];
        
        const showWatchedList = watchedEpisodes?.[showId] || [];
        const seasonWatchedCount = showWatchedList.filter((ep: any) => ep.season === season.season_number).length;
        const isFullyWatched = season.episode_count > 0 && seasonWatchedCount >= season.episode_count;

        return (
          <div key={season.id} className="bg-[var(--md-sys-color-surface-container)] rounded-[var(--radius-xl)] overflow-hidden shadow-sm">
            {/* Header (Clickable) */}
            <div 
              className="flex items-center pr-4 cursor-pointer hover:bg-[var(--md-sys-color-surface-container-highest)] transition-colors"
              onClick={() => toggleSeason(season.season_number)}
            >
              <div className="w-16 h-24 relative bg-[var(--md-sys-color-surface-container-high)] flex-shrink-0 border-r border-[var(--md-sys-color-outline-variant)]/20">
                {season.poster_path && (
                  <Image src={posterUrl} alt={season.name} fill className="object-cover" />
                )}
              </div>
              <div className="flex-1 pl-4 py-3">
                <h4 className="font-medium text-[var(--md-sys-color-on-surface)] text-[16px] leading-[24px]">{season.name}</h4>
                <p className="text-[14px] font-medium text-[var(--md-sys-color-primary)] mt-0.5">{season.episode_count} Episodes</p>
                {season.air_date && (
                  <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] mt-1">{new Date(season.air_date).getFullYear()}</p>
                )}
              </div>
              
              {/* Check All Season Button */}
              <button 
                onClick={(e) => handleMarkSeasonWatched(e, season.season_number)}
                title={isFullyWatched ? "Season fully watched" : `Mark Season ${season.season_number} as watched`}
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-transform active:scale-90 mr-2 ${
                  isFullyWatched 
                    ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-sm' 
                    : 'bg-transparent border border-[var(--md-sys-color-outline)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-secondary-container)] hover:text-[var(--md-sys-color-on-secondary-container)] hover:border-transparent'
                }`}
              >
                <span className="material-symbols-rounded text-[20px] transition-colors" style={isFullyWatched ? { fontVariationSettings: "'FILL' 1" } : {}}>done_all</span>
              </button>

              {/* Chevron */}
              <div className="text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center">
                <span className="material-symbols-rounded text-[24px] transition-transform duration-[var(--motion-duration-medium2)]" style={{ transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)' }}>expand_more</span>
              </div>
            </div>

            {/* Accordion Content */}
            <AnimatePresence>
              {isExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden bg-background"
                >
                  <div className="flex flex-col border-t border-border">
                    {isLoading && !seasonDetails ? (
                      <div className="flex justify-center py-6">
                        <Loader2 className="w-6 h-6 animate-spin text-[var(--md-sys-color-primary)]" />
                      </div>
                    ) : seasonDetails ? (
                      <>
                        {seasonDetails.overview && (
                          <div className="px-4 pt-5 text-sm text-[var(--md-sys-color-on-surface-variant)] leading-relaxed whitespace-pre-wrap">
                            {seasonDetails.overview}
                          </div>
                        )}

                        <div className="p-4 flex flex-col gap-3">
                          {seasonDetails.episodes?.length > 0 ? (
                            seasonDetails.episodes.map((episode: any, index: number) => (
                              <EpisodeRow 
                                key={episode.id} 
                                episode={episode} 
                                showId={showId}
                                allEpisodes={seasonDetails.episodes}
                                onClick={() => setSelectedEpisodeIndex(index)}
                              />
                            ))
                          ) : (
                            <p className="text-center text-sm text-[var(--md-sys-color-on-surface-variant)] py-4">No episodes available.</p>
                          )}
                        </div>
                      </>
                    ) : (
                      <p className="text-center text-sm text-[var(--md-sys-color-on-surface-variant)] py-4">Failed to load season data.</p>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
      
      {/* Swipeable Full Screen Modal */}
      {selectedEpisodeIndex !== null && expandedSeason !== null && seasonDataCache[expandedSeason]?.episodes && (
        <EpisodeDetailsModal 
          showId={showId}
          allEpisodes={seasonDataCache[expandedSeason].episodes}
          initialEpisodeIndex={selectedEpisodeIndex}
          onClose={() => setSelectedEpisodeIndex(null)}
        />
      )}
    </div>
  );
}
