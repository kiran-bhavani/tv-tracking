"use client";

import { useState, useEffect } from 'react';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { getImageUrl } from '@/lib/utils';
import { cacheManager } from '@/lib/cache';

const VideoPlayerModal = dynamic(() => import('./VideoPlayerModal'), { ssr: false });

const FALLBACK_TRAILERS = [
  {
    id: 157336,
    title: 'Interstellar',
    media_type: 'movie',
    type: 'Official Trailer',
    videoKey: 'zSWdZVtXT7E',
    backdrop_path: '/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg',
    poster_path: '/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg',
  },
  {
    id: 27205,
    title: 'Inception',
    media_type: 'movie',
    type: 'Teaser Trailer',
    videoKey: 'YoHD9XEInc0',
    backdrop_path: '/8ZTVqvKDQ8emSGUEMjsS4yHAi4B.jpg',
    poster_path: '/oYuLEW9W2vBBGLn2vRAtHDLIftC.jpg',
  },
  {
    id: 1396,
    title: 'Breaking Bad',
    media_type: 'tv',
    type: 'Featurette & Bloopers',
    videoKey: 'HhesaQXLuRY',
    backdrop_path: '/tsry6tIyCoFawYrE2fWmyz5zyvM.jpg',
    poster_path: '/ztkUQFLlC19CCMYHW9o1zWhJRNq.jpg',
  },
  {
    id: 66732,
    title: 'Stranger Things',
    media_type: 'tv',
    type: 'Season 4 Trailer',
    videoKey: 'b9EkMc79ZSU',
    backdrop_path: '/56v2KjBlU4XaOv9rVYEQypROD7P.jpg',
    poster_path: '/49WJfeN0moxb9IPfGn88qMG4d2m.jpg',
  },
];

const TRAILERS_CACHE_KEY = 'trending_trailers_v2';
const TRAILERS_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

export default function TrendingTrailersCarousel() {
  const [trailers, setTrailers] = useState<any[]>(FALLBACK_TRAILERS);
  const [selectedVideo, setSelectedVideo] = useState<{ key: string; title: string } | null>(null);

  useEffect(() => {
    let isMounted = true;
    const cached = cacheManager.get<any[]>(TRAILERS_CACHE_KEY);
    if (cached && cached.length > 0) {
      setTrailers(cached);
      return;
    }

    async function loadTrailers() {
      try {
        const res = await fetch(`/api/tmdb?path=${encodeURIComponent('/trending/all/day?language=en-US')}`, {
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) return;
        const data = await res.json();
        const candidates = (data?.results || [])
          .filter((item: any) => item && (item.media_type === 'tv' || item.media_type === 'movie') && item.backdrop_path)
          .slice(0, 6);

        const settled = await Promise.allSettled(
          candidates.map(async (item: any) => {
            const vidRes = await fetch(
              `/api/tmdb?path=${encodeURIComponent(`/${item.media_type}/${item.id}/videos?language=en-US`)}`,
              { signal: AbortSignal.timeout(6000) }
            );
            if (!vidRes.ok) return null;
            const vidJson = await vidRes.json();
            const yt = (vidJson?.results || []).find(
              (v: any) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser') && v.key
            );
            if (!yt) return null;
            return {
              id: item.id,
              title: item.title || item.name || 'Trailer',
              media_type: item.media_type,
              type: yt.type || 'Official Trailer',
              videoKey: yt.key,
              backdrop_path: item.backdrop_path,
              poster_path: item.poster_path,
            };
          })
        );

        const resolved = settled
          .filter((r): r is PromiseFulfilledResult<any> => r.status === 'fulfilled' && Boolean(r.value))
          .map((r) => r.value)
          .slice(0, 5);

        if (isMounted && resolved.length > 0) {
          setTrailers(resolved);
          cacheManager.set(TRAILERS_CACHE_KEY, resolved, TRAILERS_CACHE_TTL_MS);
        }
      } catch (err) {
        console.error("Failed to load dynamic trailers:", err);
      }
    }

    loadTrailers();
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="flex flex-col gap-3 my-4">
      <div className="px-4 flex items-center justify-between">
        <h3 className="font-display font-bold text-[var(--md-sys-color-on-surface)] text-lg flex items-center gap-1.5">
          <span className="material-symbols-rounded text-[20px] text-[var(--md-sys-color-primary)]">movie</span>
          Trending Trailers & Clips
        </h3>
        <span className="text-[10px] font-black text-[var(--md-sys-color-primary)] uppercase tracking-wider bg-[var(--md-sys-color-primary)]/15 px-2 py-0.5 rounded-full border border-[var(--md-sys-color-primary)]/20">
          HD Videos
        </span>
      </div>

      <div className="flex overflow-x-auto gap-4 px-4 pb-2 snap-x snap-mandatory hide-scrollbar">
        {trailers.map((item) => (
          <button
            type="button"
            key={`${item.media_type}_${item.id}`}
            onClick={() => setSelectedVideo({ key: item.videoKey, title: item.title })}
            className="flex-shrink-0 w-64 h-36 relative rounded-2xl overflow-hidden bg-[var(--md-sys-color-surface-container-highest)] border border-[var(--md-sys-color-outline-variant)]/60 shadow-lg cursor-pointer group snap-start text-left"
          >
            {item.backdrop_path ? (
              <Image
                src={getImageUrl(item.backdrop_path, 'w500')}
                alt={item.title}
                fill
                sizes="256px"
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
              <div className="w-12 h-12 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
                <span className="material-symbols-rounded text-[28px] ml-0.5" style={{ fontVariationSettings: "'FILL' 1" }}>
                  play_arrow
                </span>
              </div>
            </div>

            {/* Video Details */}
            <div className="absolute bottom-3 left-3 right-3 flex flex-col">
              <span className="text-[10px] font-black text-[var(--md-sys-color-primary)] uppercase tracking-wider">
                {item.type}
              </span>
              <span className="font-bold text-white text-sm truncate">
                {item.title}
              </span>
            </div>
          </button>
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
