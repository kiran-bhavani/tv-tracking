"use client";

import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { X, Play, CheckCircle, Search, ListVideo } from 'lucide-react';
import YouTube, { YouTubeEvent } from 'react-youtube';
import Image from 'next/image';
import { searchYouTubeVideos } from '@/app/actions/youtube';
import { auth } from '@/lib/firebase';
import { ErrorBoundary } from './ErrorBoundary';
import AccessibleModal from '@/components/ui/AccessibleModal';

interface YouTubeTheaterModalProps {
  searchQuery?: string;
  onClose: () => void;
  onAutoTrack: (playlistIndex?: number, seconds?: number) => void;
  playlistId?: string;
  startPlaylistIndex?: number;
  startSeconds?: number;
}

export default function YouTubeTheaterModal({
  searchQuery = "",
  onClose,
  onAutoTrack,
  playlistId,
  startPlaylistIndex = 0,
  startSeconds = 0,
}: YouTubeTheaterModalProps) {
  const [videos, setVideos] = useState<any[]>([]);
  const [activeVideo, setActiveVideo] = useState<any | null>(null);
  const [loading, setLoading] = useState(!playlistId);
  const [tracked, setTracked] = useState(false);
  const [currentQuery, setCurrentQuery] = useState(searchQuery);
  const [searchInput, setSearchInput] = useState(searchQuery);
  const [playlistFilter, setPlaylistFilter] = useState('');
  const [currentPlaylistIndex, setCurrentPlaylistIndex] = useState(startPlaylistIndex);
  const [playlistVideos, setPlaylistVideos] = useState<any[]>([]);
  const [playerInstance, setPlayerInstance] = useState<any>(null);
  const [fetchingPlaylist, setFetchingPlaylist] = useState(Boolean(playlistId));
  const [playlistError, setPlaylistError] = useState(false);
  const [playlistRetryNonce, setPlaylistRetryNonce] = useState(0);

  const latestProgressRef = useRef<{ index: number; seconds: number }>({
    index: startPlaylistIndex,
    seconds: startSeconds,
  });

  // Sync playlist index & current seconds back to store cleanly
  const flushProgress = async (overrideIndex?: number) => {
    if (!playlistId) return;
    let secs = latestProgressRef.current.seconds;
    let idx = overrideIndex ?? latestProgressRef.current.index;
    if (playerInstance) {
      try {
        const curTime = await playerInstance.getCurrentTime();
        const curIdx = await playerInstance.getPlaylistIndex();
        if (typeof curTime === 'number' && !Number.isNaN(curTime)) {
          secs = Math.floor(curTime);
        }
        if (overrideIndex === undefined && typeof curIdx === 'number' && curIdx >= 0) {
          idx = curIdx;
        }
      } catch {
        // Ignore if player already torn down
      }
    }
    latestProgressRef.current = { index: idx, seconds: secs };
    onAutoTrack(idx, secs);
  };

  useEffect(() => {
    if (!playlistId) return;
    let mounted = true;
    setFetchingPlaylist(true);
    setPlaylistError(false);

    fetch(`/api/youtube/playlist?id=${encodeURIComponent(playlistId)}`)
      .then((res) => {
        if (!res.ok) throw new Error('Playlist request failed');
        return res.json();
      })
      .then((data) => {
        if (mounted && Array.isArray(data?.videos) && data.videos.length > 0) {
          setPlaylistVideos(data.videos);
        }
      })
      .catch(() => {
        if (mounted) setPlaylistError(true);
      })
      .finally(() => {
        if (mounted) setFetchingPlaylist(false);
      });

    return () => {
      mounted = false;
    };
  }, [playlistId, playlistRetryNonce]);

  useEffect(() => {
    if (playlistId) return;
    let mounted = true;

    async function fetchVideos() {
      setLoading(true);
      try {
        const idToken = await auth.currentUser?.getIdToken().catch(() => null);
        const results = await searchYouTubeVideos(currentQuery, idToken);
        if (!mounted) return;
        setVideos(results || []);
        if (results && results.length > 0) {
          setActiveVideo(results[0]);
        }
      } catch (err) {
        console.error("Fetch videos failed:", err);
      } finally {
        if (mounted) setLoading(false);
      }
    }

    fetchVideos();
    return () => {
      mounted = false;
    };
  }, [currentQuery, playlistId]);

  // Periodic checkpoint every 10s in playlist mode
  useEffect(() => {
    if (!playlistId || !playerInstance) return;
    const id = window.setInterval(() => {
      flushProgress();
    }, 10000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playlistId, playerInstance]);

  const handleClose = () => {
    flushProgress().finally(onClose);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      setCurrentQuery(searchInput.trim());
    }
  };

  const handleVideoEnd = () => {
    if (!tracked) {
      setTracked(true);
      if (playlistId) onAutoTrack(currentPlaylistIndex, 0);
      else onAutoTrack();
    }
  };

  const filteredPlaylist = playlistFilter.trim()
    ? playlistVideos.filter((v) =>
        `${v.title} ${v.index + 1}`.toLowerCase().includes(playlistFilter.toLowerCase())
      )
    : playlistVideos;

  const fallbackEmbedUrl = playlistId
    ? `https://www.youtube.com/embed/videoseries?list=${playlistId}&autoplay=1`
    : `https://www.youtube.com/embed/${activeVideo?.id}?autoplay=1`;

  return (
    <AccessibleModal
      open={true}
      onClose={handleClose}
      labelledBy="yt-theater-heading"
      variant="fullscreen"
      className="w-screen h-[100dvh] max-w-none max-h-none m-0"
    >
      <div className="w-full h-full flex flex-col md:flex-row bg-black/95 text-white overflow-hidden">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close Theater Player"
          className="fixed top-4 right-4 w-11 h-11 bg-[var(--md-sys-color-surface-container-highest)] hover:opacity-85 border border-[var(--bp-glass-border)] rounded-full flex items-center justify-center text-[var(--md-sys-color-on-surface)] transition-colors z-50 shadow-lg"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Main Video Stage */}
        <div className="w-full md:flex-1 flex flex-col items-center justify-center p-3 sm:p-5 lg:p-8 shrink-0">
          {loading ? (
            <div className="flex flex-col items-center py-16 animate-pulse">
              <div className="w-12 h-12 border-4 border-[var(--md-sys-color-primary)] border-t-transparent rounded-full animate-spin mb-4" />
              <p className="text-white font-bold">Searching YouTube for {currentQuery || searchQuery}...</p>
            </div>
          ) : activeVideo || playlistId ? (
            <div className="w-full max-w-6xl flex flex-col items-center">
              <motion.div
                key={activeVideo?.id || playlistId}
                initial={{ scale: 0.98, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="w-full aspect-video max-h-[55dvh] md:max-h-[75dvh] bg-black rounded-xl overflow-hidden shadow-2xl ring-1 ring-white/10 relative"
              >
                <ErrorBoundary
                  fallback={
                    <iframe
                      src={fallbackEmbedUrl}
                      className="absolute inset-0 w-full h-full border-0"
                      allowFullScreen
                      allow="autoplay; encrypted-media"
                    />
                  }
                >
                  <YouTube
                    videoId={!playlistId ? activeVideo?.id : undefined}
                    opts={{
                      width: '100%',
                      height: '100%',
                      playerVars: {
                        autoplay: playlistId ? 0 : 1,
                        modestbranding: 1,
                        rel: 0,
                        ...(startSeconds > 0 ? { start: Math.floor(startSeconds) } : {}),
                        ...(playlistId ? { listType: "playlist", list: playlistId, index: currentPlaylistIndex } : {}),
                      },
                    }}
                    onReady={(e) => {
                      setPlayerInstance(e.target);
                      if (playlistId && playlistVideos.length === 0) {
                        const pollPlaylist = async (retries = 8) => {
                          try {
                            const ids = e.target.getPlaylist();
                            if (ids && ids.length > 0) {
                              const limitedIds = ids.slice(0, 50);
                              const details = await Promise.all(
                                limitedIds.map(async (id: string, index: number) => {
                                  try {
                                    const res = await fetch(`https://noembed.com/embed?url=https://www.youtube.com/watch?v=${id}`);
                                    const data = await res.json();
                                    return {
                                      id,
                                      title: data.title || `Episode ${index + 1}`,
                                      thumbnail: data.thumbnail_url,
                                      author: data.author_name,
                                      index,
                                    };
                                  } catch {
                                    return { id, title: `Episode ${index + 1}`, index };
                                  }
                                })
                              );
                              setPlaylistVideos((prev) => (prev.length > 0 ? prev : details));
                            } else if (retries > 0) {
                              window.setTimeout(() => pollPlaylist(retries - 1), 500);
                            }
                          } catch {
                            // Ignore IFrame getter error
                          }
                        };
                        pollPlaylist();
                      }
                    }}
                    onEnd={handleVideoEnd}
                    onPause={() => flushProgress()}
                    onStateChange={async (e: YouTubeEvent<number>) => {
                      if (playlistId && e.data === 1) {
                        try {
                          const idx = await e.target.getPlaylistIndex();
                          if (typeof idx === 'number' && idx >= 0) {
                            setCurrentPlaylistIndex(idx);
                            latestProgressRef.current.index = idx;
                          }
                        } catch {
                          // ignore
                        }
                      }
                    }}
                    className="absolute inset-0 w-full h-full"
                    iframeClassName="w-full h-full"
                  />
                </ErrorBoundary>
              </motion.div>

              <div className="w-full mt-3 md:mt-5 text-left px-1">
                <h2 id="yt-theater-heading" className="text-lg md:text-2xl font-bold text-white line-clamp-1">
                  {playlistId
                    ? playlistVideos[currentPlaylistIndex]?.title || `Playlist Episode ${currentPlaylistIndex + 1}`
                    : activeVideo?.title}
                </h2>
                <p className="text-xs md:text-sm text-white/70 mt-1">
                  {playlistId
                    ? `Episode ${currentPlaylistIndex + 1}${playlistVideos.length ? ` of ${playlistVideos.length}` : ''} · Progress synced automatically`
                    : activeVideo?.author}
                </p>

                {tracked && (
                  <div className="mt-3 inline-flex items-center gap-2 bg-emerald-500/20 text-emerald-400 px-3 py-1.5 rounded-full font-bold text-xs">
                    <CheckCircle className="w-4 h-4" />
                    Episode Auto-Tracked Successfully!
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-white py-12">No results found on YouTube.</div>
          )}
        </div>

        {/* Responsive Queue Drawer: bottom sheet on mobile, right sidebar on md+ */}
        <div className="flex-1 md:flex-none md:w-80 lg:w-96 bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border-t md:border-t-0 md:border-l border-[var(--md-sys-color-outline-variant)]/30 flex flex-col min-h-0 overflow-hidden">
          {playlistId ? (
            <>
              <div className="p-3.5 border-b border-[var(--md-sys-color-outline-variant)]/30 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-[var(--md-sys-color-on-surface)] text-sm md:text-base flex items-center gap-2">
                    <ListVideo className="w-4 h-4 text-[var(--md-sys-color-primary)]" />
                    Playlist ({playlistVideos.length})
                  </h3>
                </div>
                {playlistVideos.length > 8 && (
                  <div className="relative">
                    <input
                      type="text"
                      value={playlistFilter}
                      onChange={(e) => setPlaylistFilter(e.target.value)}
                      placeholder="Filter episode or title..."
                      className="w-full bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] text-xs rounded-lg pl-8 pr-3 py-2 border border-[var(--md-sys-color-outline-variant)]/50 outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                    <Search className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)] absolute left-2.5 top-2.5" />
                  </div>
                )}
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                {fetchingPlaylist && playlistVideos.length === 0 ? (
                  <p className="text-[var(--md-sys-color-on-surface-variant)] text-xs animate-pulse p-2">
                    Loading full playlist...
                  </p>
                ) : playlistError && playlistVideos.length === 0 ? (
                  <div className="p-4 text-center space-y-2">
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                      Unable to load playlist items right now.
                    </p>
                    <button
                      type="button"
                      onClick={() => setPlaylistRetryNonce((n) => n + 1)}
                      className="px-3.5 py-1.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-bold"
                    >
                      Retry
                    </button>
                  </div>
                ) : (
                  filteredPlaylist.map((video) => (
                    <button
                      type="button"
                      key={`${video.id}_${video.index}`}
                      onClick={() => {
                        if (playerInstance?.playVideoAt) {
                          playerInstance.playVideoAt(video.index);
                        }
                        setCurrentPlaylistIndex(video.index);
                        latestProgressRef.current = { index: video.index, seconds: 0 };
                        onAutoTrack(video.index, 0);
                      }}
                      className={`w-full flex gap-3 text-left p-2 rounded-xl transition-all ${
                        currentPlaylistIndex === video.index
                          ? 'bg-[var(--md-sys-color-primary-container)]/40 border border-[var(--md-sys-color-primary)]/40'
                          : 'opacity-80 hover:opacity-100 hover:bg-[var(--md-sys-color-surface-container)]'
                      }`}
                    >
                      <div className="relative w-28 aspect-video rounded-lg overflow-hidden bg-black shrink-0">
                        {video.thumbnail && (
                          <Image
                            unoptimized
                            src={video.thumbnail}
                            alt={video.title}
                            fill
                            sizes="112px"
                            className="object-cover"
                          />
                        )}
                        <div className="absolute bottom-1 left-1 bg-black/80 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                          #{video.index + 1}
                        </div>
                        {currentPlaylistIndex === video.index && (
                          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                            <Play className="w-5 h-5 text-[var(--md-sys-color-primary)] fill-current" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="text-[var(--md-sys-color-on-surface)] text-xs font-bold line-clamp-2 leading-tight">
                          {video.title}
                        </h4>
                        <p className="text-[10px] text-[var(--md-sys-color-on-surface-variant)] mt-1 truncate">
                          {video.duration ? `${video.duration} · ` : ''}{video.author}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </>
          ) : (
            <>
              <div className="p-3.5 border-b border-[var(--md-sys-color-outline-variant)]/30">
                <h3 className="font-bold text-[var(--md-sys-color-on-surface)] text-sm md:text-base mb-2.5">
                  Refine Search
                </h3>
                <form onSubmit={handleSearchSubmit} className="relative">
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Search episode clip..."
                    className="w-full bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] text-xs rounded-lg pl-9 pr-3 py-2 border border-[var(--md-sys-color-outline-variant)]/50 focus:border-[var(--md-sys-color-primary)] outline-none transition-colors"
                  />
                  <Search className="w-3.5 h-3.5 text-[var(--md-sys-color-on-surface-variant)] absolute left-3 top-2.5" />
                </form>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                {videos.map((video) => (
                  <button
                    type="button"
                    key={video.id}
                    onClick={() => {
                      setActiveVideo(video);
                      setTracked(false);
                    }}
                    className={`w-full flex gap-3 text-left p-2 rounded-xl transition-all ${
                      activeVideo?.id === video.id
                        ? 'bg-[var(--md-sys-color-primary-container)]/40 border border-[var(--md-sys-color-primary)]/40'
                        : 'opacity-80 hover:opacity-100 hover:bg-[var(--md-sys-color-surface-container)]'
                    }`}
                  >
                    <div className="relative w-28 aspect-video rounded-lg overflow-hidden bg-black shrink-0">
                      <Image unoptimized src={video.thumbnail} alt={video.title} fill sizes="112px" className="object-cover" />
                      <div className="absolute bottom-1 right-1 bg-black/80 text-white text-[9px] px-1 rounded">
                        {video.timestamp}
                      </div>
                      {activeVideo?.id === video.id && (
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                          <Play className="w-5 h-5 text-white fill-white" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-[var(--md-sys-color-on-surface)] text-xs font-bold line-clamp-2 leading-tight">
                        {video.title}
                      </h4>
                      <p className="text-[10px] text-[var(--md-sys-color-on-surface-variant)] mt-1 truncate">
                        {video.author}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </AccessibleModal>
  );
}
