"use client";

import { useState, useEffect } from 'react';
import { motion, AnimatePresence, PanInfo } from 'framer-motion';

import VideoPlayerModal from '@/components/VideoPlayerModal';
import YouTubeTheaterModal from '@/components/YouTubeTheaterModal';
import Image from 'next/image';
import Link from 'next/link';
import { getImageUrl } from '@/lib/utils';
import { useStore } from '@/store/useStore';
import { logActivity } from '@/lib/activity';
import EpisodeComments from './EpisodeComments';
import EpisodeReactions from './EpisodeReactions';
import { fetchOmdbEpisodeDetails, OmdbEpisodeData } from '@/lib/omdb-client';
import { fetchTraktEpisodeAction } from '@/app/actions/trakt';
import { fetchTvmazeEpisode } from '@/lib/tvmaze';
import { getEpisodeDetails as fetchTmdbEpisodeAction } from '@/lib/tmdb-client';
import OverviewText from './OverviewText';
import MediaGallery from './MediaGallery';
import TraktShoutsSection from './TraktShoutsSection';

interface EpisodeDetailsModalProps {
  showId: number;
  allEpisodes: any[];
  initialEpisodeIndex: number;
  onClose: () => void;
}

const swipeConfidenceThreshold = 10000;
const swipePower = (offset: number, velocity: number) => {
  return Math.abs(offset) * velocity;
};

export default function EpisodeDetailsModal({ showId, allEpisodes, initialEpisodeIndex, onClose }: EpisodeDetailsModalProps) {
  const [currentIndex, setCurrentIndex] = useState(initialEpisodeIndex);
  const [direction, setDirection] = useState(0);
  const [omdbData, setOmdbData] = useState<{overview: string, imdbRating: string | null} | null>(null);
  const [episodeDetails, setEpisodeDetails] = useState<any | null>(null);
  const [trailerKey, setTrailerKey] = useState<string | null>(null);
  const [showTheater, setShowTheater] = useState(false);
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const episode = allEpisodes[currentIndex];
  const seasonNumber = episode?.season_number || 1;
  const episodeNumber = episode?.episode_number || 1;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const watchedEpisodes = useStore((state) => state.watchedEpisodes);
  const watchlist = useStore((state) => state.watchlist);
  const toggleEpisodeWatched = useStore((state) => state.toggleEpisodeWatched);
  const rateEpisode = useStore((state) => state.rateEpisode);
  const rawShowPlaylists = useStore((state) => state.showPlaylists[showId]);
  const showPlaylists = rawShowPlaylists || [];
  const updatePlaylistProgress = useStore((state) => state.updatePlaylistProgress);

  const showName = watchlist[showId]?.name || 'Unknown Show';
  const showEpisodes = (watchedEpisodes[showId] || []).filter(e => typeof e === 'object' && e !== null) as any[];
  const isWatched = showEpisodes.some(e => e.id === episode?.id);
  const episodeRating = showEpisodes.find(e => e.id === episode?.id)?.rating ?? 0;

  // Lazy load Trakt/OMDb data if TMDB overview is missing
  useEffect(() => {
    let isMounted = true;
    setOmdbData(null); // Reset when switching episodes

    if (episode && (!episode.overview || episode.overview.length < 10) && showName !== 'Unknown Show') {
      const fetchFallbacks = async () => {
        // Try Trakt first
        const trakt = await fetchTraktEpisodeAction(showId, seasonNumber, episode.episode_number);
        if (isMounted && trakt && trakt.overview) {
          setOmdbData({ overview: trakt.overview, imdbRating: null });
          return;
        }
        
        // If Trakt fails, try TVmaze
        const tvmaze = await fetchTvmazeEpisode(showName, seasonNumber, episode.episode_number);
        if (isMounted && tvmaze && tvmaze.overview) {
          setOmdbData({ overview: tvmaze.overview, imdbRating: null });
          return;
        }

        // If TVmaze fails, try OMDb
        const omdb = await fetchOmdbEpisodeDetails(showName, seasonNumber, episode.episode_number);
        if (isMounted && omdb) {
          setOmdbData(omdb as any);
        }
      };
      
      fetchFallbacks();
    }

    return () => {
      isMounted = false;
    };
  }, [episode?.id, showId, showName, seasonNumber, episode?.episode_number, episode?.overview]);

  // Lazy load TMDB rich media (Videos & Images)
  useEffect(() => {
    let isMounted = true;
    setEpisodeDetails(null);
    if (episode) {
      fetchTmdbEpisodeAction(showId, seasonNumber, episode.episode_number).then(data => {
        if (isMounted && data) {
          setEpisodeDetails(data);
        }
      });
    }
    return () => { isMounted = false; };
  }, [showId, seasonNumber, episode?.episode_number]);

  const handleToggle = () => {
    if (!episode) return;
    
    if (!isWatched) {
      logActivity(showId, showName, seasonNumber, episode.episode_number, episode.name);
    }
    
    toggleEpisodeWatched(showId, {
      id: episode.id,
      season: seasonNumber,
      episode: episode.episode_number
    });
  };

  const paginate = (newDirection: number) => {
    const newIndex = currentIndex + newDirection;
    if (newIndex >= 0 && newIndex < allEpisodes.length) {
      setDirection(newDirection);
      setCurrentIndex(newIndex);
    }
  };

  // Prevent background scrolling when modal is open
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, []);

  if (!episode) return null;

  const stillUrl = getImageUrl(episode.still_path, 'w500');

  const variants = {
    enter: (direction: number) => {
      return {
        x: direction > 0 ? 1000 : -1000,
        opacity: 0
      };
    },
    center: {
      zIndex: 1,
      x: 0,
      opacity: 1
    },
    exit: (direction: number) => {
      return {
        zIndex: 0,
        x: direction < 0 ? 1000 : -1000,
        opacity: 0
      };
    }
  };

  return (
    <motion.div 
      initial={{ y: "100%" }}
      animate={{ y: 0 }}
      exit={{ y: "100%" }}
      transition={{ type: "spring", damping: 25, stiffness: 200 }}
      className="fixed inset-0 z-[60] bg-[var(--md-sys-color-surface)] flex flex-col overflow-hidden"
    >
      {/* Close Button (Fixed outside the swipeable area to prevent it sliding) */}
      <div className="absolute top-[env(safe-area-inset-top)] right-4 mt-4 z-[70]">
        <button 
          onClick={onClose}
          className="w-10 h-10 bg-[var(--md-sys-color-surface-container-highest)] hover:opacity-80 transition-opacity rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface)] shadow-md"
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
            opacity: { duration: 0.2 }
          }}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={1}
          onDragEnd={(e, { offset, velocity }) => {
            const swipe = swipePower(offset.x, velocity.x);

            if (swipe < -swipeConfidenceThreshold) {
              paginate(1);
            } else if (swipe > swipeConfidenceThreshold) {
              paginate(-1);
            }
          }}
          className="absolute inset-0 flex flex-col overflow-y-auto hide-scrollbar"
        >
          {/* Header Image (Cinematic) */}
          <div className="h-80 sm:h-96 relative bg-[var(--md-sys-color-surface-container)] w-full flex-shrink-0">
            {episode.still_path ? (
              <Image src={stillUrl} alt={episode.name} fill className="object-cover" priority />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)]">No Image Available</div>
            )}
            
            {/* Dark Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-[var(--md-sys-color-surface)] via-[var(--md-sys-color-surface)]/60 to-transparent" />

            {/* Title Overlay */}
            <div className="absolute bottom-0 left-0 w-full p-6 pb-4">
              <div className="flex justify-between items-center mb-2">
                <p className="text-[var(--md-sys-color-primary)] font-bold text-[14px] uppercase tracking-wider">Episode {episode.episode_number}</p>
                
                {/* Mark Watched Toggle */}
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggle();
                  }}
                  className={`w-12 h-12 rounded-full flex items-center justify-center transition-transform active:scale-90 shadow-sm ${
                    isWatched 
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]' 
                      : 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] hover:opacity-90'
                  }`}
                  title={isWatched ? "Marked as Watched" : "Mark as Watched"}
                >
                  <span className="material-symbols-rounded text-[24px]" style={isWatched ? { fontVariationSettings: "'FILL' 1" } : {}}>check</span>
                </button>
              </div>
              
              <h2 className="text-3xl sm:text-4xl font-medium text-[var(--md-sys-color-on-surface)] leading-tight">{episode.name}</h2>
              
              <div className="flex flex-wrap gap-2 mt-4 text-[12px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                <span className="flex items-center gap-1 bg-[var(--md-sys-color-surface-container-high)] px-2.5 py-1.5 rounded-[8px]">
                  <span className="material-symbols-rounded text-[14px] text-[var(--md-sys-color-primary)]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                  {episode.vote_average?.toFixed(1) || 'N/A'} {omdbData?.imdbRating && `• IMDb ${omdbData.imdbRating}`}
                </span>
                <span className="flex items-center gap-1 bg-[var(--md-sys-color-surface-container-high)] px-2.5 py-1.5 rounded-[8px]">
                  <span className="material-symbols-rounded text-[14px]">calendar_month</span>
                  {episode.air_date ? new Date(episode.air_date).toLocaleDateString() : 'TBA'}
                </span>
                {episode.runtime > 0 && (
                  <span className="flex items-center gap-1 bg-[var(--md-sys-color-surface-container-high)] px-2.5 py-1.5 rounded-[8px]">
                    <span className="material-symbols-rounded text-[14px]">schedule</span>
                    {episode.runtime} min
                  </span>
                )}
              </div>

              {/* Episode Star Rating — only shown when watched */}
              {isWatched && (
                <div className="flex items-center gap-1 mt-3">
                  <span className="text-[12px] text-[var(--md-sys-color-on-surface-variant)] font-medium mr-1">Your Rating:</span>
                  {[1,2,3,4,5].map((star) => (
                    <button
                      key={star}
                      onClick={(e) => { e.stopPropagation(); rateEpisode(showId, episode.id, star === episodeRating ? 0 : star); }}
                      className="transition-transform hover:scale-125"
                      title={`Rate ${star} star${star > 1 ? 's' : ''}`}
                    >
                      <span
                        className={`material-symbols-rounded text-[24px] ${
                          star <= episodeRating
                            ? 'text-[#F5B400] icon-filled'
                            : 'text-[var(--md-sys-color-surface-variant)]'
                        }`}
                      >
                        star
                      </span>
                    </button>
                  ))}
                  {episodeRating > 0 && (
                    <span className="text-[11px] text-[var(--md-sys-color-primary)] font-bold ml-1">{episodeRating}/5</span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Content (Scrollable) */}
          <div className="px-6 pt-6 pb-12 relative z-10 flex-1">
            {/* Crew (Director / Writer) */}
            {episode.crew && episode.crew.length > 0 && (
              <div className="flex flex-wrap gap-x-8 gap-y-4 mb-8">
                {episode.crew.find((c: any) => c.job === 'Director') && (
                  <div>
                    <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] uppercase font-bold tracking-wider mb-0.5">Director</p>
                    <Link href={`/person/${episode.crew.find((c: any) => c.job === 'Director').id}`} className="text-[14px] font-medium text-[var(--md-sys-color-on-surface)] hover:text-[var(--md-sys-color-primary)] transition-colors">
                      {episode.crew.find((c: any) => c.job === 'Director').name}
                    </Link>
                  </div>
                )}
                {episode.crew.find((c: any) => c.job === 'Writer' || c.department === 'Writing') && (
                  <div>
                    <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] uppercase font-bold tracking-wider mb-0.5">Writer</p>
                    <Link href={`/person/${episode.crew.find((c: any) => c.job === 'Writer' || c.department === 'Writing').id}`} className="text-[14px] font-medium text-[var(--md-sys-color-on-surface)] hover:text-[var(--md-sys-color-primary)] transition-colors">
                      {episode.crew.find((c: any) => c.job === 'Writer' || c.department === 'Writing').name}
                    </Link>
                  </div>
                )}
              </div>
            )}

            <div className="-mx-4 -mt-8">
              <OverviewText 
                initialText={omdbData?.overview || episode.overview || ""} 
                language="en" 
                type="episode" 
                title={showName} 
                season={seasonNumber} 
                episode={episode.episode_number} 
              />

              {/* Watch on YouTube Button */}
              <div className="mt-6 mb-2">
                {showPlaylists.map((playlist: any) => (
                  <button
                    key={playlist.id}
                    onClick={() => { setActivePlaylistId(playlist.playlistId); setShowTheater(true); }}
                    className="w-full flex items-center justify-center gap-2 bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold py-3.5 px-4 rounded-[var(--radius-lg)] shadow-md hover:scale-[1.02] active:scale-95 transition-all mb-3"
                  >
                    <span className="material-symbols-rounded text-[24px]" style={{ fontVariationSettings: "'FILL' 1" }}>smart_display</span>
                    Resume: {playlist.name}
                  </button>
                ))}
                <button
                  onClick={() => { setActivePlaylistId(null); setShowTheater(true); }}
                  className="w-full flex items-center justify-center gap-2 bg-[#E50914] text-white font-bold py-3.5 px-4 rounded-[var(--radius-lg)] shadow-md shadow-red-500/10 hover:bg-red-600 active:scale-95 transition-all"
                >
                  <span className="material-symbols-rounded text-[24px]" style={{ fontVariationSettings: "'FILL' 1" }}>play_arrow</span>
                  Watch Auto-Tracked on YouTube
                </button>
                <p className="text-center text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-2 font-medium uppercase tracking-wider">
                  Searches YouTube for Full Episodes & Dubs
                </p>
              </div>
            </div>

            {/* Episode Emotion Polls & Character MVP Voting */}
            <EpisodeReactions 
              showId={showId} 
              seasonNumber={seasonNumber} 
              episodeNumber={episode.episode_number} 
              cast={episode.guest_stars} 
            />

            {/* In-App Discussion / Comments (Includes Trakt, Simkl & Serializd) */}
            <EpisodeComments 
              showId={showId} 
              seasonNumber={seasonNumber} 
              episodeNumber={episode.episode_number} 
              showTitle={showName}
            />

            {(episodeDetails?.videos?.results?.length > 0 || episodeDetails?.images?.stills?.length > 0) && (
              <div
                className="-mx-4 mt-2 mb-6"
                onPointerDown={(e) => e.stopPropagation()}
              >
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
                {/* Stop drag propagation so horizontal scroll doesn't flip episodes */}
                <div
                  className="flex overflow-x-auto gap-5 pb-4 snap-x hide-scrollbar -mx-6 px-6"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  {episode.guest_stars.map((star: any) => (
                    <Link href={`/person/${star.id}`} key={star.id} className="flex-shrink-0 w-28 snap-start group">
                      <div className="w-full aspect-[2/3] rounded-[var(--radius-xl)] bg-[var(--md-sys-color-surface-container-high)] overflow-hidden relative mb-2 shadow-sm">
                        {star.profile_path ? (
                          <Image src={getImageUrl(star.profile_path, 'w185')} alt={star.name} fill className="object-cover transition-transform duration-[var(--motion-duration-long2)] group-hover:scale-105" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)]">
                            <span className="material-symbols-rounded text-[32px]">person</span>
                          </div>
                        )}
                      </div>
                      <p className="text-[12px] font-medium text-[var(--md-sys-color-on-surface)] truncate leading-tight transition-colors">{star.name}</p>
                      <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate leading-tight mt-0.5">{star.character}</p>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
      {/* Theater Mode Modal */}
      {showTheater && (
        <YouTubeTheaterModal
          searchQuery={`${showName} ${
            (watchlist[showId] as any)?.original_name && (watchlist[showId] as any)?.original_name !== showName 
              ? `(${(watchlist[showId] as any).original_name})` 
              : ''
          } ${(watchlist[showId] as any)?.first_air_date ? (watchlist[showId] as any).first_air_date.substring(0, 4) : ''} Season ${seasonNumber} Episode ${episode.episode_number} Full Episode`.replace(/\s+/g, ' ').trim()}
          onClose={() => setShowTheater(false)}
          onAutoTrack={(idx?: number) => {
            if (activePlaylistId && idx !== undefined) {
              updatePlaylistProgress(showId, activePlaylistId, idx);
            }
            if (!isWatched) {
              handleToggle();
            }
          }}
          playlistId={activePlaylistId || undefined}
          startPlaylistIndex={activePlaylistId ? showPlaylists.find((p: any) => p.playlistId === activePlaylistId)?.lastWatchedIndex || 0 : 0}
        />
      )}
    </motion.div>
  );
}
