"use client";

import { useState } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { getSeasonDetails } from "@/lib/tmdb-client";
import { canonicalEpisodeId, dedupeWatchedEpisodes, getImageUrl } from "@/lib/utils";
import dynamic from "next/dynamic";
import EpisodeRow from "./EpisodeRow";
import { useStore, WatchedEpisode } from "@/store/useStore";

const EpisodeDetailsModal = dynamic(() => import("./EpisodeDetailsModal"), { ssr: false });
import { cacheManager } from "@/lib/cache";

interface SeasonAccordionProps {
  showId: number;
  seasons: any[];
}

export default function SeasonAccordion({ showId, seasons }: SeasonAccordionProps) {
  const [expandedSeason, setExpandedSeason] = useState<number | null>(null);
  const [seasonDataCache, setSeasonDataCache] = useState<Record<number, any>>({});
  const [loadingSeason, setLoadingSeason] = useState<number | null>(null);
  const [seasonErrors, setSeasonErrors] = useState<Record<number, boolean>>({});
  const [selectedEpisodeIndex, setSelectedEpisodeIndex] = useState<number | null>(null);

  const markSeasonAsWatched = useStore((state) => state.markSeasonAsWatched);
  const watchedEpisodes = useStore((state) => state.watchedEpisodes);

  const regularSeasons = (seasons || [])
    .filter((s) => s && s.season_number > 0)
    .toSorted((a, b) => a.season_number - b.season_number);
  const specialSeasons = (seasons || []).filter((s) => s && s.season_number === 0);
  const sortedSeasons = [...regularSeasons, ...specialSeasons];

  const fetchSeason = async (seasonNumber: number) => {
    const cacheKey = `season_${showId}_${seasonNumber}`;
    setLoadingSeason(seasonNumber);
    setSeasonErrors((prev) => ({ ...prev, [seasonNumber]: false }));

    try {
      const data = await getSeasonDetails(showId, seasonNumber);
      setSeasonDataCache((prev) => ({ ...prev, [seasonNumber]: data }));
      if (data && Array.isArray(data.episodes) && data.episodes.length > 0) {
        cacheManager.set(cacheKey, data);
      }
    } catch (error) {
      console.error(`Failed to fetch season ${seasonNumber} details:`, error);
      setSeasonErrors((prev) => ({ ...prev, [seasonNumber]: true }));
    } finally {
      setLoadingSeason(null);
    }
  };

  const toggleSeason = async (seasonNumber: number) => {
    if (expandedSeason === seasonNumber) {
      setExpandedSeason(null);
      return;
    }

    setExpandedSeason(seasonNumber);

    const existing = seasonDataCache[seasonNumber];
    if (!existing || !Array.isArray(existing.episodes)) {
      const cacheKey = `season_${showId}_${seasonNumber}`;
      const cached = cacheManager.get<any>(cacheKey);

      if (cached && Array.isArray(cached.episodes) && cached.episodes.length > 0) {
        setSeasonDataCache((prev) => ({ ...prev, [seasonNumber]: cached }));
      } else {
        await fetchSeason(seasonNumber);
      }
    }
  };

  const handleMarkSeasonWatched = (e: React.MouseEvent, seasonNumber: number) => {
    e.stopPropagation();

    const runMarkWatched = async () => {
      let episodes = seasonDataCache[seasonNumber]?.episodes;
      if (!episodes || !Array.isArray(episodes)) {
        const cacheKey = `season_${showId}_${seasonNumber}`;
        const cached = cacheManager.get<any>(cacheKey);

        let data;
        if (cached && Array.isArray(cached.episodes)) {
          data = cached;
        } else {
          try {
            data = await getSeasonDetails(showId, seasonNumber);
            if (data && Array.isArray(data.episodes)) {
              cacheManager.set(cacheKey, data);
            }
          } catch {
            data = null;
          }
        }

        if (data && Array.isArray(data.episodes)) {
          setSeasonDataCache((prev) => ({ ...prev, [seasonNumber]: data }));
          episodes = data.episodes;
        }
      }

      if (episodes && Array.isArray(episodes)) {
        const watchedPayload: WatchedEpisode[] = episodes.map((ep: any) => ({
          id: canonicalEpisodeId(seasonNumber, ep.episode_number, ep.id),
          season: seasonNumber,
          episode: ep.episode_number,
        }));
        markSeasonAsWatched(showId, watchedPayload);
      }
    };

    runMarkWatched();
  };

  const dedupedWatched = dedupeWatchedEpisodes(watchedEpisodes?.[showId]);

  return (
    <div className="flex flex-col gap-3">
      {sortedSeasons.map((season: any) => {
        const isExpanded = expandedSeason === season.season_number;
        const posterUrl = getImageUrl(season.poster_path, 'w500');
        const seasonDetails = seasonDataCache[season.season_number];

        const seasonWatchedCount = dedupedWatched.filter(
          (ep) => ep.season === season.season_number
        ).length;
        const isFullyWatched =
          season.episode_count > 0 && seasonWatchedCount >= season.episode_count;

        return (
          <div
            key={season.id}
            className="bg-[var(--md-sys-color-surface-container)] rounded-[var(--radius-xl)] overflow-hidden shadow-sm"
          >
            <div className="flex items-center pr-3 sm:pr-4 hover:bg-[var(--md-sys-color-surface-container-highest)] transition-colors">
              <button
                type="button"
                onClick={() => toggleSeason(season.season_number)}
                aria-expanded={isExpanded}
                className="flex-1 flex items-center text-left focus-visible:outline-2 focus-visible:outline-[var(--md-sys-color-primary)]"
              >
                <div className="w-16 h-24 relative bg-[var(--md-sys-color-surface-container-high)] flex-shrink-0 border-r border-[var(--md-sys-color-outline-variant)]/20">
                  {season.poster_path && (
                    <Image
                      src={posterUrl}
                      alt={season.name}
                      fill
                      sizes="64px"
                      className="object-cover"
                    />
                  )}
                </div>
                <div className="flex-1 pl-4 py-3 min-w-0">
                  <h4 className="font-medium text-[var(--md-sys-color-on-surface)] text-[16px] leading-[24px] truncate">
                    {season.name}
                  </h4>
                  <p className="text-[14px] font-medium text-[var(--md-sys-color-primary)] mt-0.5">
                    {seasonWatchedCount}/{season.episode_count} Episodes
                  </p>
                  {season.air_date && (
                    <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
                      {new Date(season.air_date).getFullYear()}
                    </p>
                  )}
                </div>
                <span
                  className="material-symbols-rounded text-[24px] text-[var(--md-sys-color-on-surface-variant)] transition-transform duration-[var(--motion-duration-medium2)] mr-2"
                  style={{ transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)' }}
                >
                  expand_more
                </span>
              </button>

              <button
                type="button"
                onClick={(e) => handleMarkSeasonWatched(e, season.season_number)}
                aria-label={isFullyWatched ? `${season.name} watched` : `Mark ${season.name} as watched`}
                title={isFullyWatched ? "Season fully watched" : `Mark Season ${season.season_number} as watched`}
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-transform active:scale-90 flex-shrink-0 ${
                  isFullyWatched
                    ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-sm'
                    : 'bg-transparent border border-[var(--md-sys-color-outline)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-secondary-container)] hover:text-[var(--md-sys-color-on-secondary-container)] hover:border-transparent'
                }`}
              >
                <span
                  className="material-symbols-rounded text-[20px] transition-colors"
                  style={isFullyWatched ? { fontVariationSettings: "'FILL' 1" } : {}}
                >
                  done_all
                </span>
              </button>
            </div>

            <AnimatePresence>
              {isExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden bg-background"
                >
                  <div className="flex flex-col border-t border-border">
                    {loadingSeason === season.season_number && !seasonDetails ? (
                      <div className="flex flex-col items-center justify-center py-8 gap-2">
                        <span className="material-symbols-rounded text-[24px] animate-spin text-[var(--md-sys-color-primary)]">
                          progress_activity
                        </span>
                        <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">Loading episodes...</p>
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
                              <div key={episode.id || `${season.season_number}_${episode.episode_number}`} className="cv-auto">
                                <EpisodeRow
                                  episode={episode}
                                  showId={showId}
                                  allEpisodes={seasonDetails.episodes}
                                  onClick={() => setSelectedEpisodeIndex(index)}
                                />
                              </div>
                            ))
                          ) : (
                            <p className="text-center text-sm text-[var(--md-sys-color-on-surface-variant)] py-4">
                              No episodes available.
                            </p>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-6 gap-3">
                        <p className="text-center text-sm text-[var(--md-sys-color-on-surface-variant)]">
                          {seasonErrors[season.season_number] ? "Unable to load episodes." : "No episode data found."}
                        </p>
                        <button
                          type="button"
                          onClick={() => fetchSeason(season.season_number)}
                          className="px-4 py-1.5 rounded-full text-xs font-semibold bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] hover:opacity-90 active:scale-95 transition-all shadow-sm"
                        >
                          Retry
                        </button>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}

      {selectedEpisodeIndex !== null &&
        expandedSeason !== null &&
        seasonDataCache[expandedSeason]?.episodes && (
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
