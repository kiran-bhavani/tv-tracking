"use client";

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { X, Play, CheckCircle } from 'lucide-react';
import YouTube, { YouTubeEvent } from 'react-youtube';
import Image from 'next/image';
import { searchYouTubeVideos } from '@/app/actions/youtube';
import { ErrorBoundary } from './ErrorBoundary';

interface YouTubeTheaterModalProps {
  searchQuery: string;
  onClose: () => void;
  onAutoTrack: () => void;
}

export default function YouTubeTheaterModal({ searchQuery, onClose, onAutoTrack }: YouTubeTheaterModalProps) {
  const [videos, setVideos] = useState<any[]>([]);
  const [activeVideo, setActiveVideo] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [tracked, setTracked] = useState(false);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    
    const fetchVideos = async () => {
      setLoading(true);
      try {
        const results = await searchYouTubeVideos(searchQuery);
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
  }, [searchQuery]);

  const handleVideoEnd = (event: YouTubeEvent) => {
    if (!tracked) {
      setTracked(true);
      onAutoTrack();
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
        ) : activeVideo ? (
          <div className="w-full max-w-6xl w-full flex flex-col items-center">
            <motion.div 
              key={activeVideo.id}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-full aspect-video bg-black rounded-xl overflow-hidden shadow-2xl ring-1 ring-white/10 relative"
            >
              <ErrorBoundary fallback={<iframe src={`https://www.youtube.com/embed/${activeVideo.id}?autoplay=1&modestbranding=1`} className="absolute inset-0 w-full h-full border-0" allowFullScreen allow="autoplay; encrypted-media" />}>
                <YouTube 
                  videoId={activeVideo.id}
                  opts={{
                    width: '100%',
                    height: '100%',
                    playerVars: {
                      autoplay: 1,
                      modestbranding: 1,
                      rel: 0,
                    },
                  }}
                  onEnd={handleVideoEnd}
                  className="absolute inset-0 w-full h-full"
                  iframeClassName="w-full h-full"
                />
              </ErrorBoundary>
            </motion.div>
            
            <div className="w-full mt-6 text-left">
              <h2 className="text-2xl font-bold text-white line-clamp-2">{activeVideo.title}</h2>
              <p className="text-[var(--md-sys-color-on-surface-variant)] mt-2">{activeVideo.author}</p>
              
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
      <div className="w-80 lg:w-96 bg-[var(--md-sys-color-surface-container-low)] border-l border-white/10 flex flex-col h-full overflow-hidden shrink-0 hidden md:flex">
        <div className="p-4 border-b border-white/10">
          <h3 className="font-bold text-white text-lg">Search Results</h3>
          <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">{searchQuery}</p>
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
    </motion.div>
  );
}
