"use client";

import { useEffect, useState } from "react";
import { handleTabListKeyDown } from "@/lib/a11y";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { getSeasonDetails } from "@/lib/tmdb-client";
import { canonicalEpisodeId, dedupeWatchedEpisodes, getImageUrl, isWatchedNonSkipped } from "@/lib/utils";
import dynamic from "next/dynamic";
import EpisodeRow from "./EpisodeRow";
import { useStore, WatchedEpisode } from "@/store/useStore";
import { useStoreHydrated } from "@/hooks/useStoreHydrated";

const EpisodeDetailsModal = dynamic(() => import("./EpisodeDetailsModal"), { ssr: false });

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

  const hydrated = useStoreHydrated();
  const markSeasonAsWatched = useStore((state) => state.markSeasonAsWatched);
  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const showRatings = useStore((state) => state.showRatings);
  const rateShowOrSeason = useStore((state) => state.rateShowOrSeason);

  const regularSeasons = (seasons || [])
    .filter((s) => s && s.season_number > 0)
    .toSorted((a, b) => a.season_number - b.season_number);
  const specialSeasons = (seasons || []).filter((s) => s && s.season_number === 0);
  const sortedSeasons = [...regularSeasons, ...specialSeasons];
  const desktopSeasonNumber = expandedSeason ?? sortedSeasons[0]?.season_number ?? null;

  const fetchSeason = async (seasonNumber: number) => {
    setLoadingSeason(seasonNumber);
    setSeasonErrors((prev) => ({ ...prev, [seasonNumber]: false }));

    try {
      const data = await getSeasonDetails(showId, seasonNumber);
      setSeasonDataCache((prev) => ({ ...prev, [seasonNumber]: data }));
    } catch (error) {
      console.error(`Failed to fetch season ${seasonNumber} details:`, error);
      setSeasonErrors((prev) => ({ ...prev, [seasonNumber]: true }));
    } finally {
      setLoadingSeason(null);
    }
  };

  useEffect(() => {
    if (desktopSeasonNumber !== null && !seasonDataCache[desktopSeasonNumber] && loadingSeason !== desktopSeasonNumber) {
      if (typeof window !== 'undefined' && window.innerWidth >= 768) {
        fetchSeason(desktopSeasonNumber);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desktopSeasonNumber]);

  const toggleSeason = async (seasonNumber: number) => {
    if (expandedSeason === seasonNumber) {
      setExpandedSeason(null);
      return;
    }

    setExpandedSeason(seasonNumber);

    const existing = seasonDataCache[seasonNumber];
    if (!existing || !Array.isArray(existing.episodes)) {
      await fetchSeason(seasonNumber);
    }
  };

  const handleMarkSeasonWatched = (e: React.MouseEvent, seasonNumber: number) => {
    e.stopPropagation();

    const runMarkWatched = async () => {
      let episodes = seasonDataCache[seasonNumber]?.episodes;
      if (!episodes || !Array.isArray(episodes)) {
        let data;
        try {
          data = await getSeasonDetails(showId, seasonNumber);
        } catch {
          data = null;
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

  const dedupedWatched = hydrated ? dedupeWatchedEpisodes(watchedEpisodes?.[showId]) : [];

  const renderSeasonRatings = (seasonNumber: number) => {
    const ratingKey = `season:${showId}:${seasonNumber}`;
    const current = showRatings?.[ratingKey]?.rating || 0;
    return (
      <div
        className="flex items-center gap-0.5 mt-1"
        onClick={(e) => e.stopPropagation()}
        role="group"
        aria-label={`Rate Season ${seasonNumber}`}
      >
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              rateShowOrSeason(ratingKey, current === star ? 0 : star);
            }}
            aria-label={`Rate Season ${seasonNumber} ${star} stars`}
            className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-[var(--bp-glass-pill-hover)] transition-colors"
          >
            <span
              className={`material-symbols-rounded text-[20px] ${
                current >= star ? 'text-amber-500 icon-filled' : 'text-[var(--md-sys-color-on-surface-variant)]/35'
              }`}
            >
              star
            </span>
          </button>
        ))}
      </div>
    );
  };

  const renderEpisodesPane = (season: any) => {
    const seasonDetails = seasonDataCache[season.season_number];
    return (
      <div className="flex flex-col">
        {loadingSeason === season.season_number && !seasonDetails ? (
          <div className="p-4 flex flex-col gap-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex gap-3 sm:gap-4 items-center p-2">
                <div className="w-28 sm:w-36 aspect-video rounded-xl bg-[var(--md-sys-color-surface-container-highest)] animate-pulse shrink-0" />
                <div className="flex-1 flex flex-col gap-2">
                  <div className="h-4 w-2/3 rounded-md bg-[var(--md-sys-color-surface-container-highest)] animate-pulse" />
                  <div className="h-3 w-1/3 rounded-md bg-[var(--md-sys-color-surface-container-highest)] animate-pulse" />
                </div>
              </div>
            ))}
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
                      onClick={() => {
                        setExpandedSeason(season.season_number);
                        setSelectedEpisodeIndex(index);
                      }}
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
    );
  };

  const activeDesktopSeason = sortedSeasons.find((s) => s.season_number === desktopSeasonNumber) || sortedSeasons[0];

  return (
    <>
      {/* Mobile Accordion */}
      <div className="flex flex-col gap-3 md:hidden">
        {sortedSeasons.map((season: any) => {
          const isExpanded = expandedSeason === season.season_number;
          const posterUrl = getImageUrl(season.poster_path, 'w500');

          const seasonEps = dedupedWatched.filter(
            (ep) => ep.season === season.season_number
          );
          const seasonWatchedCount = seasonEps.filter(isWatchedNonSkipped).length;
          const seasonSkippedCount = seasonEps.filter((ep) => Boolean(ep.skipped)).length;
          const isFullyWatched =
            season.episode_count > 0 && seasonEps.length >= season.episode_count;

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
                  className="flex-1 flex items-center text-left min-w-0 focus-visible:outline-2 focus-visible:outline-[var(--md-sys-color-primary)]"
                >
                  <div className="w-16 h-24 relative bg-[var(--md-sys-color-surface-container-high)] flex-shrink-0 border-r border-[var(--md-sys-color-outline-variant)]/20 flex items-center justify-center">
                    {season.poster_path ? (
                      <Image
                        src={posterUrl}
                        alt={season.name}
                        fill
                        loading="eager"
                        sizes="64px"
                        className="object-cover"
                      />
                    ) : (
                      <span className="material-symbols-rounded text-[22px] text-[var(--md-sys-color-on-surface-variant)]/40" aria-hidden="true">movie</span>
                    )}
                  </div>
                  <div className="flex-1 pl-4 py-3 min-w-0">
                    <h4 className="font-medium text-[var(--md-sys-color-on-surface)] text-[16px] leading-[24px] truncate">
                      {season.name}
                    </h4>
                    <p className="text-[14px] font-medium text-[var(--md-sys-color-primary)] mt-0.5">
                      {seasonWatchedCount}/{season.episode_count} Episodes
                      {seasonSkippedCount > 0 ? ` · ${seasonSkippedCount} skipped` : ''}
                    </p>
                    {season.air_date && (
                      <p className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        {new Date(season.air_date).getFullYear()}
                      </p>
                    )}
                  </div>
                  <span
                    className="material-symbols-rounded text-[24px] text-[var(--md-sys-color-on-surface-variant)] transition-transform duration-[var(--motion-duration-medium2)] mr-2"
                    aria-hidden="true"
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
                    aria-hidden="true"
                    style={isFullyWatched ? { fontVariationSettings: "'FILL' 1" } : {}}
                  >
                    done_all
                  </span>
                </button>
              </div>
              <div className="px-4 pb-2.5 pt-1 border-t border-[var(--bp-glass-border)]/40 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">Season Rating</span>
                {renderSeasonRatings(season.season_number)}
              </div>

              <AnimatePresence>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden bg-background border-t border-border"
                  >
                    {renderEpisodesPane(season)}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      {/* Tablet / Desktop Horizontal Season Tabs + Full-Width Episode Cards */}
      <div className="hidden md:flex md:flex-col gap-4">
        <div
          className="flex items-center gap-2 overflow-x-auto hide-scrollbar pb-1"
          role="tablist"
          aria-label="Seasons"
          onKeyDown={handleTabListKeyDown}
        >
          {sortedSeasons.map((season: any) => {
            const isSelected = activeDesktopSeason?.season_number === season.season_number;
            const seasonEps = dedupedWatched.filter(
              (ep) => ep.season === season.season_number
            );
            const seasonWatchedCount = seasonEps.filter(isWatchedNonSkipped).length;
            const isFullyWatched =
              season.episode_count > 0 && seasonEps.length >= season.episode_count;

            return (
              <button
                key={season.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => {
                  setExpandedSeason(season.season_number);
                  if (!seasonDataCache[season.season_number]) fetchSeason(season.season_number);
                }}
                className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition-all flex items-center gap-2 shrink-0 ${
                  isSelected
                    ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)] border-[var(--md-sys-color-primary-container)] shadow-sm'
                    : 'bg-[var(--bp-glass-pill)] text-[var(--md-sys-color-on-surface)] border-[var(--bp-glass-border)] hover:bg-[var(--bp-glass-pill-hover)]'
                }`}
              >
                <span>{season.name}</span>
                <span className={`font-mono-tech text-[10px] px-1.5 py-0.5 rounded-full ${
                  isSelected ? 'bg-black/15 text-[var(--bp-on-amber)]' : 'bg-[var(--bp-track-bg)] text-[var(--md-sys-color-on-surface-variant)]'
                }`}>
                  {seasonWatchedCount}/{season.episode_count}
                </span>
                {isFullyWatched && (
                  <span className="material-symbols-rounded text-[14px]" aria-hidden="true">check_circle</span>
                )}
              </button>
            );
          })}
        </div>

        {activeDesktopSeason && (() => {
          const activeEps = dedupedWatched.filter(
            (ep) => ep.season === activeDesktopSeason.season_number
          );
          const activeWatchedCount = activeEps.filter(isWatchedNonSkipped).length;
          const activeSkippedCount = activeEps.filter((ep) => Boolean(ep.skipped)).length;
          const activeFullyWatched =
            activeDesktopSeason.episode_count > 0 && activeEps.length >= activeDesktopSeason.episode_count;

          return (
            <div className="bg-[var(--md-sys-color-surface-container)] rounded-2xl border border-[var(--bp-glass-border)] overflow-hidden shadow-sm">
              <div className="px-5 py-3.5 border-b border-[var(--bp-glass-border)] flex flex-wrap items-center justify-between gap-3 bg-[var(--md-sys-color-surface-container-high)]/40">
                <div>
                  <h4 className="font-display font-bold text-lg text-[var(--md-sys-color-on-surface)]">
                    {activeDesktopSeason.name}
                  </h4>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                    {activeWatchedCount}/{activeDesktopSeason.episode_count} Episodes
                    {activeSkippedCount > 0 ? ` · ${activeSkippedCount} skipped` : ''}
                    {activeDesktopSeason.air_date ? ` · ${new Date(activeDesktopSeason.air_date).getFullYear()}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {renderSeasonRatings(activeDesktopSeason.season_number)}
                  <button
                    type="button"
                    onClick={(e) => handleMarkSeasonWatched(e, activeDesktopSeason.season_number)}
                    aria-label={activeFullyWatched ? `${activeDesktopSeason.name} watched` : `Mark ${activeDesktopSeason.name} as watched`}
                    className={`h-9 px-3.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 ${
                      activeFullyWatched
                        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                        : 'bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface)]'
                    }`}
                  >
                    <span className="material-symbols-rounded text-[16px]" aria-hidden="true">done_all</span>
                    <span>{activeFullyWatched ? 'Season Watched' : 'Mark Season Watched'}</span>
                  </button>
                </div>
              </div>
              {renderEpisodesPane(activeDesktopSeason)}
            </div>
          );
        })()}
      </div>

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
    </>
  );
}
