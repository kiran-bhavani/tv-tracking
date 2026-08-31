"use client";

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { Play, Film } from 'lucide-react';
import { getImageUrl } from '@/lib/utils';
import VideoPlayerModal from './VideoPlayerModal';
import { fetchTrendingTrailersAction } from '@/app/actions/tmdb';
import { cacheManager } from '@/lib/cache';

const FALLBACK_TRAILERS = [
  {
    id: 157336,
    title: 'Interstellar',
    media_type: 'movie',
    type: 'Official Trailer',
    videoKey: 'zSWdZVtXT7E',
    backdrop_path: '/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg',
    poster_path: '/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg'
  },
  {
    id: 27205,
    title: 'Inception',
    media_type: 'movie',
    type: 'Teaser Trailer',
    videoKey: 'YoHD9XEInc0',
    backdrop_path: '/8ZTVqvKDQ8emSGUEMjsS4yHAi4B.jpg',
    poster_path: '/oYuLEW9W2vBBGLn2vRAtHDLIftC.jpg'
  },
  {
    id: 1396,
    title: 'Breaking Bad',
    media_type: 'tv',
    type: 'Featurette & Bloopers',
    videoKey: 'HhesaQXLuRY',
    backdrop_path: '/tsry6tIyCoFawYrE2fWmyz5zyvM.jpg',
    poster_path: '/ztkUQFLlC19CCMYHW9o1zWhJRNq.jpg'
  },
  {
    id: 66732,
    title: 'Stranger Things',
    media_type: 'tv',
    type: 'Season 4 Trailer',
    videoKey: 'b9EkMc79ZSU',
    backdrop_path: '/56v2KjBlU4XaOv9rVYEQypROD7P.jpg',
    poster_path: '/49WJfeN0moxb9IPfGn88qMG4d2m.jpg'
  }
];

const TRAILERS_CACHE_KEY = 'trending_trailers_v1';

export default function TrendingTrailersCarousel() {
  const [trailers, setTrailers] = useState<any[]>(() => {
    return cacheManager.get<any[]>(TRAILERS_CACHE_KEY) || FALLBACK_TRAILERS;
  });
  const [selectedVideo, setSelectedVideo] = useState<{ key: string; title: string } | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadTrailers() {
      try {
        const dynamicTrailers = await fetchTrendingTrailersAction();
        if (isMounted && dynamicTrailers && dynamicTrailers.length > 0) {
          setTrailers(dynamicTrailers);
          cacheManager.set(TRAILERS_CACHE_KEY, dynamicTrailers);
        }
      } catch (err) {
        console.error("Failed to load dynamic trailers:", err);
      }
    }

    loadTrailers();
    return () => { isMounted = false; };
  }, []);

  return (
    <div className="flex flex-col gap-3 my-4">
      <div className="px-4 flex items-center justify-between">
        <h3 className="font-bold text-[var(--md-sys-color-on-surface)] text-base flex items-center gap-1.5">
          <Film className="w-4 h-4 text-[var(--md-sys-color-primary)]" /> Trending Trailers & Clips
        </h3>
        <span className="text-[10px] font-black text-[var(--md-sys-color-primary)] uppercase tracking-wider bg-[var(--md-sys-color-primary)]/15 px-2 py-0.5 rounded-full border border-[var(--md-sys-color-primary)]/20">
          HD Videos
        </span>
      </div>

      <div className="flex overflow-x-auto gap-4 px-4 pb-2 snap-x snap-mandatory hide-scrollbar">
        {trailers.map((item) => (
          <div
            key={`${item.media_type}_${item.id}`}
            onClick={() => setSelectedVideo({ key: item.videoKey, title: item.title })}
            className="flex-shrink-0 w-64 h-36 relative rounded-2xl overflow-hidden bg-[var(--md-sys-color-surface-container-highest)] border border-border/80 shadow-lg cursor-pointer group snap-start"
          >
            {item.backdrop_path ? (
              <Image
                src={getImageUrl(item.backdrop_path, 'w500')}
                alt={item.title}
                fill
                className="object-cover group-hover:scale-105 transition-transform duration-[var(--motion-duration-long2)]"
              />
            ) : (
              <div className="w-full h-full bg-[var(--md-sys-color-surface-container-highest)] flex items-center justify-center text-xs text-[var(--md-sys-color-on-surface-variant)]">
                {item.title}
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />

            {/* Play Button Overlay */}
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-12 h-12 rounded-full bg-[var(--md-sys-color-primary)]/90 text-[var(--md-sys-color-primary)]-foreground flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
                <Play className="w-6 h-6 fill-current ml-0.5" />
              </div>
            </div>

            {/* Video Details */}
            <div className="absolute bottom-3 left-3 right-3 flex flex-col">
              <span className="text-[10px] font-black text-[var(--md-sys-color-primary)] uppercase tracking-wider">
                {item.type}
              </span>
              <span className="font-bold text-[var(--md-sys-color-on-surface)] text-sm truncate">
                {item.title}
              </span>
            </div>
          </div>
        ))}
      </div>

      {selectedVideo && (
        <VideoPlayerModal
          videoKey={selectedVideo.key}
          onClose={() => setSelectedVideo(null)}
        />
      )}
    </div>
  );
}
