"use client";

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { X, Play, CheckCircle, Search } from 'lucide-react';
import YouTube, { YouTubeEvent } from 'react-youtube';
import Image from 'next/image';
import { searchYouTubeVideos } from '@/app/actions/youtube';
import { ErrorBoundary } from './ErrorBoundary';

interface YouTubeTheaterModalProps {
  searchQuery?: string;
  onClose: () => void;
  onAutoTrack: (playlistIndex?: number) => void;
  playlistId?: string;
  startPlaylistIndex?: number;
}

export default function YouTubeTheaterModal({ searchQuery = "", onClose, onAutoTrack, playlistId, startPlaylistIndex = 0 }: YouTubeTheaterModalProps) {
  const [videos, setVideos] = useState<any[]>([]);
  const [activeVideo, setActiveVideo] = useState<any | null>(null);
  const [loading, setLoading] = useState(!playlistId);
  const [tracked, setTracked] = useState(false);
  const [currentQuery, setCurrentQuery] = useState(searchQuery);
  const [searchInput, setSearchInput] = useState(searchQuery);
  const [currentPlaylistIndex, setCurrentPlaylistIndex] = useState(startPlaylistIndex);
  const [playlistVideos, setPlaylistVideos] = useState<any[]>([]);
  const [playerInstance, setPlayerInstance] = useState<any>(null);
  const [fetchingPlaylist, setFetchingPlaylist] = useState(false);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    
    const fetchVideos = async () => {
      if (playlistId) return;
      setLoading(true);
      try {
        const results = await searchYouTubeVideos(currentQuery);
        setVideos(results || []);
        if (results && results.length > 0) {
          setActiveVideo(results[0]);
        }
      } catch (err) {
        console.error("Fetch videos failed:", err);
      } finally {
        setLoading(false);
      }
    };
    
    fetchVideos();
    
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [currentQuery]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      setCurrentQuery(searchInput.trim());
    }
  };

  const handleVideoEnd = (event: YouTubeEvent) => {
    if (!tracked) {
      setTracked(true);
      if (playlistId) onAutoTrack(currentPlaylistIndex); else onAutoTrack();
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex bg-black/95 backdrop-blur-sm"
    >
      <button 
        onClick={onClose}
        className="absolute top-6 right-6 w-10 h-10 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-colors z-[110]"
      >
        <X className="w-6 h-6" />
      </button>

      {/* Main Player Area */}
      <div className="flex-1 flex flex-col items-center justify-center p-4 lg:p-8">
        {loading ? (
          <div className="flex flex-col items-center animate-pulse">
            <div className="w-12 h-12 border-4 border-[var(--md-sys-color-primary)] border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-white font-bold">Searching YouTube for {searchQuery}...</p>
          </div>
        ) : (activeVideo || playlistId) ? (
          <div className="w-full max-w-6xl w-full flex flex-col items-center">
            <motion.div 
              key={activeVideo?.id || playlistId}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-full aspect-video bg-black rounded-xl overflow-hidden shadow-2xl ring-1 ring-white/10 relative"
            >
              <ErrorBoundary fallback={<iframe src={playlistId ? `https://www.youtube.com/embed/videoseries?list=${playlistId}&autoplay=1` : `https://www.youtube.com/embed/${activeVideo?.id}?autoplay=1`} className="absolute inset-0 w-full h-full border-0" allowFullScreen allow="autoplay; encrypted-media" />}>
                <YouTube 
                  videoId={!playlistId ? activeVideo?.id : undefined}
                  opts={{
                    width: '100%',
                    height: '100%',
                    playerVars: {
                      autoplay: playlistId ? 0 : 1,
                      modestbranding: 1,
                      rel: 0,
                      ...(playlistId ? { listType: "playlist", list: playlistId, index: currentPlaylistIndex } : {}),
                    },
                  }}
                  onReady={(e) => {
                    setPlayerInstance(e.target);
                    if (playlistId) {
                       const pollPlaylist = async (retries = 10) => {
                          const ids = e.target.getPlaylist();
                          if (ids && ids.length > 0) {
                             setFetchingPlaylist(true);
                             const limitedIds = ids.slice(0, 50);
                             const details = await Promise.all(
                                limitedIds.map(async (id: string, index: number) => {
                                   try {
                                      const res = await fetch(`https://noembed.com/embed?url=https://www.youtube.com/watch?v=${id}`);
                                      const data = await res.json();
                                      return { id, title: data.title || `Video ${index + 1}`, thumbnail: data.thumbnail_url, author: data.author_name, index };
                                   } catch {
                                      return { id, title: `Video ${index + 1}`, index };
                                   }
                                })
                             );
                             setPlaylistVideos(details);
                             setFetchingPlaylist(false);
                          } else if (retries > 0) {
                             setTimeout(() => pollPlaylist(retries - 1), 500);
                          }
                       };
                       pollPlaylist();
                    }
                  }}
                  onEnd={handleVideoEnd}
                  onStateChange={async (e) => {
                    if (playlistId && e.data === 1) {
                      try { const idx = await e.target.getPlaylistIndex(); setCurrentPlaylistIndex(idx); } catch(err) {}
                    }
                  }}
                  className="absolute inset-0 w-full h-full"
                  iframeClassName="w-full h-full"
                />
              </ErrorBoundary>
            </motion.div>
            
            <div className="w-full mt-6 text-left">
              <h2 className="text-2xl font-bold text-white line-clamp-2">{playlistId ? "YouTube Playlist Mode" : activeVideo?.title}</h2>
              <p className="text-[var(--md-sys-color-on-surface-variant)] mt-2">{playlistId ? "Tracking Progress Independently" : activeVideo?.author}</p>
              
              {tracked && (
                <div className="mt-4 inline-flex items-center gap-2 bg-emerald-500/20 text-emerald-400 px-4 py-2 rounded-full font-bold">
                  <CheckCircle className="w-5 h-5" />
                  Episode Auto-Tracked Successfully!
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="text-white">No results found on YouTube.</div>
        )}
      </div>

      {/* Sidebar Playlist */}
      {playlistId ? (
      <div className="w-80 lg:w-96 bg-[var(--md-sys-color-surface-container-low)] border-l border-white/10 flex flex-col h-full overflow-hidden shrink-0 hidden md:flex">
        <div className="p-4 border-b border-white/10">
          <h3 className="font-bold text-white text-lg">Playlist Videos</h3>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {fetchingPlaylist ? (
            <p className="text-white/50 text-sm animate-pulse">Loading playlist details...</p>
          ) : playlistVideos.map((video) => (
            <button
              key={video.id}
              onClick={() => {
                if (playerInstance) playerInstance.playVideoAt(video.index);
                setCurrentPlaylistIndex(video.index);
              }}
              className={`w-full flex gap-3 text-left group ${currentPlaylistIndex === video.index ? 'opacity-100 bg-white/5 p-2 rounded-lg -m-2' : 'opacity-60 hover:opacity-100'} transition-all`}
            >
              <div className="relative w-32 aspect-video rounded-md overflow-hidden bg-black shrink-0">
                {video.thumbnail && <Image src={video.thumbnail} alt={video.title} fill className="object-cover" />}
                {currentPlaylistIndex === video.index && (
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                    <Play className="w-6 h-6 text-[var(--md-sys-color-primary)] fill-current" />
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="text-white text-sm font-bold line-clamp-2 leading-tight group-hover:text-[var(--md-sys-color-primary)] transition-colors">{video.title}</h4>
                <p className="text-[10px] text-[var(--md-sys-color-on-surface-variant)] mt-1 truncate">{video.author}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
      ) : (
      <div className="w-80 lg:w-96 bg-[var(--md-sys-color-surface-container-low)] border-l border-white/10 flex flex-col h-full overflow-hidden shrink-0 hidden md:flex">
        <div className="p-4 border-b border-white/10">
          <h3 className="font-bold text-white text-lg mb-3">Refine Search</h3>
          <form onSubmit={handleSearchSubmit} className="relative">
            <input 
              type="text" 
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full bg-[var(--md-sys-color-surface-container-high)] text-white text-sm rounded-lg pl-10 pr-4 py-2 border border-white/10 focus:border-[var(--md-sys-color-primary)] outline-none transition-colors"
            />
            <Search className="w-4 h-4 text-white/50 absolute left-3 top-2.5" />
            <button type="submit" className="hidden">Search</button>
          </form>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {videos.map((video) => (
            <button
              key={video.id}
              onClick={() => {
                setActiveVideo(video);
                setTracked(false);
              }}
              className={`w-full flex gap-3 text-left group ${activeVideo?.id === video.id ? 'opacity-100' : 'opacity-60 hover:opacity-100'} transition-opacity`}
            >
              <div className="relative w-32 aspect-video rounded-md overflow-hidden bg-black shrink-0">
                <Image src={video.thumbnail} alt={video.title} fill className="object-cover" />
                <div className="absolute bottom-1 right-1 bg-black/80 text-white text-[9px] px-1 rounded">{video.timestamp}</div>
                {activeVideo?.id === video.id && (
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                    <Play className="w-6 h-6 text-white fill-white" />
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="text-white text-sm font-bold line-clamp-2 leading-tight group-hover:text-[var(--md-sys-color-primary)] transition-colors">{video.title}</h4>
                <p className="text-[10px] text-[var(--md-sys-color-on-surface-variant)] mt-1 truncate">{video.author}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
      )}
    </motion.div>
  );
}
