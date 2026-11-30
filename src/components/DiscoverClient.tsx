"use client";

import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import ShowCard from '@/components/ShowCard';
import RegionalWatchProviders from '@/components/RegionalWatchProviders';
import TrendingTrailersCarousel from '@/components/TrendingTrailersCarousel';
import ForYouRecommendations from '@/components/ForYouRecommendations';
import RegionalTrending from '@/components/RegionalTrending';
import InfiniteDiscoverRows from '@/components/InfiniteDiscoverRows';

interface DiscoverClientProps {
  tvTrending: any[];
  tvPopular: any[];
  tvGenres: { id: number; name: string }[];
  movieTrending: any[];
  moviePopular: any[];
  movieGenres: { id: number; name: string }[];
}

export default function DiscoverClient({
  tvTrending,
  tvPopular,
  tvGenres,
  movieTrending,
  moviePopular,
  movieGenres,
}: DiscoverClientProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const isMovie = searchParams?.get('type') === 'movie';
  const activeType = isMovie ? 'movie' : 'tv';

  const trending = isMovie ? movieTrending : tvTrending;
  const popular = isMovie ? moviePopular : tvPopular;
  const genres = isMovie ? movieGenres : tvGenres;

  const setType = (nextType: 'tv' | 'movie') => {
    const params = new URLSearchParams(searchParams?.toString() || '');
    params.set('type', nextType);
    router.replace(`/discover?${params.toString()}`, { scroll: false });
  };

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-background)] pb-32">
      <div className="sticky top-0 z-40 bg-[var(--md-sys-color-surface)]/90 backdrop-blur-md pt-[env(safe-area-inset-top)] px-4 py-3 border-b border-[var(--md-sys-color-outline-variant)]/50 shadow-sm">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-2xl font-medium text-[var(--md-sys-color-on-surface)] mb-3">Discover</h1>
          <Link
            href="/search"
            className="flex items-center gap-3 bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline)] rounded-full py-3 px-4 text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-highest)] transition"
          >
            <span className="material-symbols-rounded text-[20px]">search</span>
            <span className="text-[14px]">Search shows, movies, actors...</span>
          </Link>
        </div>
      </div>

      <div className="max-w-7xl mx-auto">
        <div className="px-4 mt-4 mb-3 flex justify-center">
          <div className="bg-[var(--md-sys-color-surface-container-high)] p-1 rounded-full flex gap-1 w-full max-w-xs relative border border-[var(--md-sys-color-outline-variant)]/50">
            <button
              type="button"
              onClick={() => setType('tv')}
              className={`flex-1 text-center py-1.5 rounded-full font-medium text-[14px] transition-colors ${
                !isMovie
                  ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-sm'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              TV Shows
            </button>
            <button
              type="button"
              onClick={() => setType('movie')}
              className={`flex-1 text-center py-1.5 rounded-full font-medium text-[14px] transition-colors ${
                isMovie
                  ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-sm'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              Movies
            </button>
          </div>
        </div>

        <RegionalWatchProviders isMovie={isMovie} />
        <TrendingTrailersCarousel />

        <div className="px-4">
          <ForYouRecommendations type={activeType} />
        </div>

        <div className="flex flex-col gap-8 pb-8">
          <RegionalTrending isMovie={isMovie} />

          <section>
            <div className="px-4 mb-3 flex justify-between items-end">
              <h2 className="text-xl font-medium text-[var(--md-sys-color-on-surface)]">
                Global Trending {isMovie ? 'Movies' : 'Shows'}
              </h2>
              <Link
                href={`/search?type=${activeType}`}
                className="text-xs text-[var(--md-sys-color-primary)] font-medium hover:underline"
              >
                See all
              </Link>
            </div>
            <div className="flex overflow-x-auto gap-4 px-4 snap-x snap-mandatory hide-scrollbar">
              {trending.slice(0, 10).map((item: any) => (
                <ShowCard key={item.id} show={{ ...item, media_type: activeType }} featured />
              ))}
            </div>
          </section>

          <section>
            <div className="px-4 mb-4 flex justify-between items-end">
              <h2 className="text-xl font-medium text-[var(--md-sys-color-on-surface)] tracking-tight">
                Popular Right Now
              </h2>
            </div>
            <div className="flex overflow-x-auto gap-4 px-4 snap-x snap-mandatory hide-scrollbar">
              {popular.slice(0, 10).map((item: any) => (
                <ShowCard key={item.id} show={{ ...item, media_type: activeType }} />
              ))}
            </div>
          </section>

          <section className="px-4">
            <h2 className="text-xl font-medium text-[var(--md-sys-color-on-surface)] mb-4">Browse Genres</h2>
            <InfiniteDiscoverRows type={activeType} genres={genres} />
          </section>
        </div>
      </div>
    </div>
  );
}
