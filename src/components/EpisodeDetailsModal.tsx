"use client";

import { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import AccessibleModal from '@/components/ui/AccessibleModal';

const YouTubeTheaterModal = dynamic(() => import('@/components/YouTubeTheaterModal'), { ssr: false });
import Image from 'next/image';
import Link from 'next/link';
import { canonicalEpisodeId, findWatchedEpisode, getImageUrl } from '@/lib/utils';
import { useStore, findWatchlistItem, ShowPlaylist, WatchedEpisode } from '@/store/useStore';
import { logActivity } from '@/lib/activity';
import EpisodeComments from './EpisodeComments';
import EpisodeReactions from './EpisodeReactions';
import { fetchOmdbEpisodeDetails } from '@/lib/omdb-client';
import { fetchTraktEpisodeAction } from '@/app/actions/trakt';
import { fetchTvmazeEpisodeAction } from '@/app/actions/tvmaze';
import { getEpisodeDetails as fetchTmdbEpisode, getShowDetails } from '@/lib/tmdb-client';
import { showAppToast } from './ui/ToastProvider';
import OverviewText from './OverviewText';
import MediaGallery from './MediaGallery';

interface EpisodeDetailsModalProps {
  showId: number;
  allEpisodes: any[];
  initialEpisodeIndex: number;
  onClose: () => void;
}

const swipeConfidenceThreshold = 10000;
const swipePower = (offset: number, velocity: number) => Math.abs(offset) * velocity;

export default function EpisodeDetailsModal({
  showId,
  allEpisodes,
  initialEpisodeIndex,
  onClose,
}: EpisodeDetailsModalProps) {
  const [currentIndex, setCurrentIndex] = useState(initialEpisodeIndex);
  const [direction, setDirection] = useState(0);
  const [omdbData, setOmdbData] = useState<{ overview: string; imdbRating: string | null } | null>(null);
  const [episodeDetails, setEpisodeDetails] = useState<any | null>(null);
  const [showTheater, setShowTheater] = useState(false);
  const [activePlaylist, setActivePlaylist] = useState<ShowPlaylist | null>(null);

  const episode = allEpisodes[currentIndex];
  const seasonNumber = episode?.season_number ?? 1;
  const episodeNumber = episode?.episode_number ?? 1;

  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const watchlist = useStore((state) => state.watchlist);
  const hideSpoilers = useStore((state) => state.hideSpoilers);
  const toggleEpisodeWatched = useStore((state) => state.toggleEpisodeWatched);
  const toggleEpisodeSkipped = useStore((state) => state.toggleEpisodeSkipped);
  const rateEpisode = useStore((state) => state.rateEpisode);
  const setEpisodeNote = useStore((state) => state.setEpisodeNote);
  const rawShowPlaylists = useStore((state) => state.showPlaylists[showId]);
  const showPlaylists = rawShowPlaylists || [];
  const updatePlaylistProgress = useStore((state) => state.updatePlaylistProgress);

  const showEntry = findWatchlistItem(watchlist, showId, 'tv');
  const [resolvedShowName, setResolvedShowName] = useState<string>(showEntry?.name || '');
  const [resolvedLanguage, setResolvedLanguage] = useState<string>(showEntry?.original_language || 'en');
  const showName = showEntry?.name || resolvedShowName || 'Unknown Show';
  const matchedEpisode = episode
    ? findWatchedEpisode(watchedEpisodes[showId], seasonNumber, episodeNumber, episode.id)
    : undefined;
  const isSkipped = Boolean((matchedEpisode as WatchedEpisode | undefined)?.skipped);
  const isWatched = Boolean(matchedEpisode) && !isSkipped;
  const spoilerHidden = hideSpoilers && !isWatched && !isSkipped;
  const episodeRating = matchedEpisode?.rating ?? 0;
  const [noteInput, setNoteInput] = useState('');

  useEffect(() => {
    setNoteInput(matchedEpisode?.note || '');
  }, [matchedEpisode?.note, seasonNumber, episodeNumber]);

  useEffect(() => {
    let active = true;
    if (!showEntry?.name) {
      getShowDetails(showId)
        .then((d) => {
          if (active && d?.name) {
            setResolvedShowName(d.name);
            if (d.original_language) setResolvedLanguage(d.original_language);
          }
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [showId, showEntry?.name]);

  useEffect(() => {
    let isMounted = true;
    setOmdbData(null);

    if (episode && (!episode.overview || episode.overview.length < 10) && showName !== 'Unknown Show') {
      const fetchFallbacks = async () => {
        const trakt = await fetchTraktEpisodeAction(showId, seasonNumber, episodeNumber).catch(() => null);
        if (isMounted && trakt?.overview) {
          setOmdbData({ overview: trakt.overview, imdbRating: null });
          return;
        }

        const tvmaze = await fetchTvmazeEpisodeAction(showName, seasonNumber, episodeNumber).catch(() => null);
        const tvmazeSummary = tvmaze?.overview?.replace(/<[^>]*>?/gm, '').trim();
        if (isMounted && tvmazeSummary) {
          setOmdbData({ overview: tvmazeSummary, imdbRating: null });
          return;
        }

        const omdb = await fetchOmdbEpisodeDetails(showName, seasonNumber, episodeNumber).catch(() => null);
        if (isMounted && omdb) {
          setOmdbData(omdb as any);
        }
      };

      fetchFallbacks();
    }

    return () => {
      isMounted = false;
    };
  }, [episode, showId, showName, seasonNumber, episodeNumber]);

  useEffect(() => {
    let isMounted = true;
    setEpisodeDetails(null);
    if (episode) {
      fetchTmdbEpisode(showId, seasonNumber, episodeNumber)
        .then((data) => {
          if (isMounted && data) {
            setEpisodeDetails(data);
          }
        })
        .catch(() => {});
    }
    return () => {
      isMounted = false;
    };
  }, [episode, showId, seasonNumber, episodeNumber]);

  const handleToggle = () => {
    if (!episode) return;

    if (!isWatched) {
      logActivity(showId, showName, seasonNumber, episodeNumber, episode.name);
    }

    toggleEpisodeWatched(showId, {
      id: canonicalEpisodeId(seasonNumber, episodeNumber, episode.id),
      season: seasonNumber,
      episode: episodeNumber,
    });
  };

  const paginate = (newDirection: number) => {
    const newIndex = currentIndex + newDirection;
    if (newIndex >= 0 && newIndex < allEpisodes.length) {
      setDirection(newDirection);
      setCurrentIndex(newIndex);
    }
  };

  if (!episode) return null;

  const stillUrl = getImageUrl(episode.still_path, 'w500');

  const variants = {
    enter: (dir: number) => ({ x: dir > 0 ? 1000 : -1000, opacity: 0 }),
    center: { zIndex: 1, x: 0, opacity: 1 },
    exit: (dir: number) => ({ zIndex: 0, x: dir < 0 ? 1000 : -1000, opacity: 0 }),
  };

  const director = episode.crew?.find((c: any) => c.job === 'Director');
  const writer = episode.crew?.find((c: any) => c.job === 'Writer' || c.department === 'Writing');

  return (
    <AccessibleModal
      open={true}
      onClose={onClose}
      labelledBy="episode-modal-title"
      variant="sheet"
      className="sm:!w-[min(94vw,48rem)] sm:!max-w-[48rem]"
    >
      <div className="w-full h-[86dvh] sm:h-[84dvh] flex flex-col overflow-hidden relative bg-[var(--md-sys-color-surface)]">
      <div className="absolute top-[env(safe-area-inset-top)] right-4 mt-4 z-[70] flex items-center gap-2">
        {allEpisodes && allEpisodes.length > 1 && (
          <div className="flex items-center gap-1 bg-[var(--md-sys-color-surface-container-highest)]/90 backdrop-blur-md rounded-full p-1 shadow-md border border-[var(--bp-glass-border)]">
            <button
              type="button"
              onClick={() => paginate(-1)}
              disabled={currentIndex <= 0}
              aria-label="Previous episode"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface)] disabled:opacity-30 hover:bg-[var(--bp-glass-pill-hover)] transition-colors"
            >
              <span className="material-symbols-rounded text-[20px]">chevron_left</span>
            </button>
            <button
              type="button"
              onClick={() => paginate(1)}
              disabled={currentIndex >= allEpisodes.length - 1}
              aria-label="Next episode"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface)] disabled:opacity-30 hover:bg-[var(--bp-glass-pill-hover)] transition-colors"
            >
              <span className="material-symbols-rounded text-[20px]">chevron_right</span>
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close episode details"
          className="w-11 h-11 bg-[var(--md-sys-color-surface-container-highest)] hover:opacity-80 transition-opacity rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface)] shadow-md"
        >
          <span className="material-symbols-rounded">close</span>
        </button>
      </div>

      <AnimatePresence initial={false} custom={direction}>
        <motion.div
          key={currentIndex}
          custom={direction}
          variants={variants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{
            x: { type: "spring", stiffness: 300, damping: 30 },
            opacity: { duration: 0.2 },
          }}
          drag="x"
          dragDirectionLock
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={1}
          onDragEnd={(_, { offset, velocity }) => {
            const swipe = swipePower(offset.x, velocity.x);
            if (swipe < -swipeConfidenceThreshold) paginate(1);
            else if (swipe > swipeConfidenceThreshold) paginate(-1);
          }}
          className="absolute inset-0 flex flex-col overflow-y-auto hide-scrollbar"
        >
          <div className="h-80 sm:h-96 relative bg-[var(--md-sys-color-surface-container)] w-full flex-shrink-0">
            {episode.still_path ? (
              <Image src={stillUrl} alt={episode.name} fill sizes="100vw" className="object-cover" priority />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)]">
                No Image Available
              </div>
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-[var(--md-sys-color-surface)] via-[var(--md-sys-color-surface)]/60 to-transparent" />

            <div className="absolute bottom-0 left-0 w-full p-6 pb-4">
              <div className="flex justify-between items-center mb-2">
                <p className="text-[var(--md-sys-color-primary)] font-bold text-[14px] uppercase tracking-wider">
                  Season {seasonNumber} • Episode {episodeNumber}
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const epObj = {
                        id: canonicalEpisodeId(seasonNumber, episodeNumber, episode.id),
                        season: seasonNumber,
                        episode: episodeNumber,
                      };
                      toggleEpisodeSkipped(showId, epObj);
                      showAppToast(isSkipped ? `Unskipped S${seasonNumber}E${episodeNumber}` : `Skipped S${seasonNumber}E${episodeNumber}`, 'info');
                    }}
                    aria-label={isSkipped ? 'Unskip episode' : 'Skip episode'}
                    title={isSkipped ? 'Skipped (Click to unskip)' : 'Skip episode'}
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-transform active:scale-90 shadow-sm ${
                      isSkipped
                        ? 'bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface)] border border-[var(--bp-glass-border)]'
                        : 'bg-[var(--bp-glass-pill)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
                    }`}
                  >
                    <span className="material-symbols-rounded text-[20px]" aria-hidden="true">skip_next</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggle();
                    }}
                    aria-label={isWatched ? "Marked as watched" : "Mark as watched"}
                    className={`w-12 h-12 rounded-full flex items-center justify-center transition-transform active:scale-90 shadow-sm ${
                      isWatched
                        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                        : 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] hover:opacity-90'
                    }`}
                    title={isWatched ? "Marked as Watched" : "Mark as Watched"}
                  >
                    <span
                      className="material-symbols-rounded text-[24px]"
                      aria-hidden="true"
                      style={isWatched ? { fontVariationSettings: "'FILL' 1" } : {}}
                    >
                      check
                    </span>
                  </button>
                </div>
              </div>

              <h2 id="episode-modal-title" className="text-3xl sm:text-4xl font-medium text-[var(--md-sys-color-on-surface)] leading-tight">
                {spoilerHidden ? `Episode ${episodeNumber}` : episode.name}
              </h2>

              <div className="flex flex-wrap gap-2 mt-4 text-[12px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                <span className="flex items-center gap-1 bg-[var(--md-sys-color-surface-container-high)] px-2.5 py-1.5 rounded-[8px]">
                  <span className="material-symbols-rounded text-[14px] text-[var(--md-sys-color-primary)]" style={{ fontVariationSettings: "'FILL' 1" }}>
                    star
                  </span>
                  {episode.vote_average ? episode.vote_average.toFixed(1) : 'N/A'}{' '}
                  {omdbData?.imdbRating && `• IMDb ${omdbData.imdbRating}`}
                </span>
                <span className="flex items-center gap-1 bg-[var(--md-sys-color-surface-container-high)] px-2.5 py-1.5 rounded-[8px]">
                  <span className="material-symbols-rounded text-[14px]">calendar_month</span>
                  {episode.air_date ? new Date(`${episode.air_date}T00:00:00`).toLocaleDateString() : 'TBA'}
                </span>
                {episode.runtime > 0 && (
                  <span className="flex items-center gap-1 bg-[var(--md-sys-color-surface-container-high)] px-2.5 py-1.5 rounded-[8px]">
                    <span className="material-symbols-rounded text-[14px]">schedule</span>
                    {episode.runtime} min
                  </span>
                )}
              </div>

              {isWatched && (
                <div className="flex flex-col gap-2 mt-3">
                  <div className="flex items-center gap-1">
                    <span className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] font-medium mr-1">
                      Your Rating:
                    </span>
                    {[1, 2, 3, 4, 5].map((star) => {
                      const nextRating =
                        episodeRating === star ? star - 0.5 : episodeRating === star - 0.5 ? 0 : star;
                      const isHalf = episodeRating >= star - 0.5 && episodeRating < star;
                      const isFull = episodeRating >= star;
                      return (
                        <button
                          type="button"
                          key={star}
                          onClick={(e) => {
                            e.stopPropagation();
                            rateEpisode(
                              showId,
                              episode.id,
                              nextRating,
                              seasonNumber,
                              episodeNumber
                            );
                          }}
                          aria-label={`Rate ${star} stars (tap again for half-star)`}
                          className="transition-transform hover:scale-125 p-1"
                        >
                          <span
                            className={`material-symbols-rounded text-[24px] ${
                              isFull || isHalf
                                ? 'text-[var(--md-sys-color-primary-container)] icon-filled'
                                : 'text-[var(--md-sys-color-on-surface-variant)]/35'
                            }`}
                          >
                            {isHalf ? 'star_half' : 'star'}
                          </span>
                        </button>
                      );
                    })}
                    {episodeRating > 0 && (
                      <span className="text-[11px] text-[var(--md-sys-color-primary)] font-bold ml-1">
                        {episodeRating}/5
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 max-w-md">
                    <input
                      type="text"
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      onBlur={() => {
                        if (noteInput !== (matchedEpisode?.note || '')) {
                          setEpisodeNote(
                            showId,
                            episode.id,
                            noteInput,
                            seasonNumber,
                            episodeNumber
                          );
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.nativeEvent.isComposing && e.keyCode !== 229) {
                          setEpisodeNote(
                            showId,
                            episode.id,
                            noteInput,
                            seasonNumber,
                            episodeNumber
                          );
                          (e.target as HTMLInputElement).blur();
                        }
                      }}
                      placeholder="Add a private episode note..."
                      maxLength={500}
                      className="flex-1 text-xs px-3 py-1.5 rounded-lg bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline-variant)]/50 text-[var(--md-sys-color-on-surface)] placeholder-[var(--md-sys-color-on-surface-variant)] outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="px-6 pt-6 pb-12 relative z-10 flex-1 max-w-4xl w-full mx-auto">
            {episode.crew && episode.crew.length > 0 && (
              <div className="flex flex-wrap gap-x-8 gap-y-4 mb-8">
                {director && (
                  <div>
                    <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] uppercase font-bold tracking-wider mb-0.5">
                      Director
                    </p>
                    <Link
                      href={`/person/${director.id}`}
                      className="text-[14px] font-medium text-[var(--md-sys-color-on-surface)] hover:text-[var(--md-sys-color-primary)] transition-colors"
                    >
                      {director.name}
                    </Link>
                  </div>
                )}
                {writer && (
                  <div>
                    <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] uppercase font-bold tracking-wider mb-0.5">
                      Writer
                    </p>
                    <Link
                      href={`/person/${writer.id}`}
                      className="text-[14px] font-medium text-[var(--md-sys-color-on-surface)] hover:text-[var(--md-sys-color-primary)] transition-colors"
                    >
                      {writer.name}
                    </Link>
                  </div>
                )}
              </div>
            )}

            <div className="-mx-4 -mt-8">
              <OverviewText
                initialText={spoilerHidden ? '' : (omdbData?.overview || episode.overview || '')}
                language={resolvedLanguage}
                type="episode"
                title={showName}
                season={seasonNumber}
                episode={episodeNumber}
              />

              <div className="mt-6 mb-2 px-4">
                {showPlaylists.map((playlist) => (
                  <button
                    type="button"
                    key={playlist.id}
                    onClick={() => {
                      setActivePlaylist(playlist);
                      setShowTheater(true);
                    }}
                    className="w-full flex items-center justify-center gap-2 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold py-3.5 px-4 rounded-[var(--radius-lg)] shadow-md hover:scale-[1.01] active:scale-95 transition-all mb-3"
                  >
                    <span className="material-symbols-rounded text-[24px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                      smart_display
                    </span>
                    Resume Cut: {playlist.name} (Video {playlist.lastWatchedIndex + 1})
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setActivePlaylist(null);
                    setShowTheater(true);
                  }}
                  className="w-full flex items-center justify-center gap-2 bg-[var(--md-sys-color-primary-container)] text-[var(--bp-on-amber)] font-bold py-3.5 px-4 rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] hover:brightness-110 active:scale-95 transition-all"
                >
                  <span className="material-symbols-rounded text-[24px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                    play_arrow
                  </span>
                  Watch Auto-Tracked on YouTube
                </button>
                <p className="text-center text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-2 font-medium uppercase tracking-wider">
                  Searches YouTube for Full Episodes & Dubs
                </p>
              </div>
            </div>

            <div onPointerDown={(e) => e.stopPropagation()}>
              <EpisodeReactions
                showId={showId}
                seasonNumber={seasonNumber}
                episodeNumber={episodeNumber}
                cast={episode.guest_stars}
              />
            </div>

            <EpisodeComments
              showId={showId}
              seasonNumber={seasonNumber}
              episodeNumber={episodeNumber}
              showTitle={showName}
            />

            {(episodeDetails?.videos?.results?.length > 0 || episodeDetails?.images?.stills?.length > 0) && (
              <div className="-mx-4 mt-2 mb-6" onPointerDown={(e) => e.stopPropagation()}>
                <MediaGallery
                  title="Episode Previews & Photos"
                  videos={episodeDetails.videos?.results}
                  images={episodeDetails.images?.stills?.slice(0, 8)}
                />
              </div>
            )}

            {episode.guest_stars && episode.guest_stars.length > 0 && (
              <div className="mt-10">
                <h3 className="font-medium text-[var(--md-sys-color-on-surface)] mb-4 text-[18px]">Guest Stars</h3>
                <div
                  className="flex overflow-x-auto gap-5 pb-4 snap-x hide-scrollbar -mx-6 px-6"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  {episode.guest_stars.map((star: any) => (
                    <Link href={`/person/${star.id}`} key={star.id} className="flex-shrink-0 w-28 snap-start group">
                      <div className="w-full aspect-[2/3] rounded-[var(--radius-xl)] bg-[var(--md-sys-color-surface-container-high)] overflow-hidden relative mb-2 shadow-sm">
                        {star.profile_path ? (
                          <Image
                            src={getImageUrl(star.profile_path, 'w185')}
                            alt={star.name}
                            fill
                            sizes="112px"
                            className="object-cover transition-transform duration-[var(--motion-duration-long2)] group-hover:scale-105"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)]">
                            <span className="material-symbols-rounded text-[32px]">person</span>
                          </div>
                        )}
                      </div>
                      <p className="text-[12px] font-medium text-[var(--md-sys-color-on-surface)] truncate leading-tight transition-colors">
                        {star.name}
                      </p>
                      <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate leading-tight mt-0.5">
                        {star.character}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>

      {showTheater && (
        <YouTubeTheaterModal
          searchQuery={`${showName} Season ${seasonNumber} Episode ${episodeNumber} Full Episode`.replace(/\s+/g, ' ').trim()}
          onClose={() => setShowTheater(false)}
          onAutoTrack={(idx?: number, secs?: number) => {
            if (activePlaylist && idx !== undefined) {
              updatePlaylistProgress(showId, activePlaylist.id, idx, secs);
            } else if (!activePlaylist && episode && !isWatched) {
              toggleEpisodeWatched(showId, {
                id: canonicalEpisodeId(seasonNumber, episodeNumber, episode.id),
                season: seasonNumber,
                episode: episodeNumber,
              });
              showAppToast(`Marked S${seasonNumber}E${episodeNumber} as watched!`, 'success');
            }
          }}
          playlistId={activePlaylist?.playlistId}
          startPlaylistIndex={activePlaylist?.lastWatchedIndex || 0}
          startSeconds={activePlaylist?.lastWatchedSeconds || 0}
        />
      )}
      </div>
    </AccessibleModal>
  );
}
