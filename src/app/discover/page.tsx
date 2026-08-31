import Link from 'next/link';
import { getGenres, getTrendingShows, getPopularShows, getTrendingMovies, getPopularMovies } from '@/lib/tmdb';
import ShowCard from '@/components/ShowCard';
import { Search } from 'lucide-react';
import ForYouRecommendations from '@/components/ForYouRecommendations';
import InfiniteDiscoverRows from '@/components/InfiniteDiscoverRows';
import TrendingTrailersCarousel from '@/components/TrendingTrailersCarousel';
import RegionalWatchProviders from '@/components/RegionalWatchProviders';
import RegionalTrending from '@/components/RegionalTrending';

export const revalidate = 86400; // Revalidate Discover page once every 24 hours

export default async function DiscoverPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const resolvedSearchParams = await searchParams;
  const isMovie = resolvedSearchParams.type === 'movie';
  
  const [trendingData, popularData, genresData] = await Promise.all([
    isMovie ? getTrendingMovies('week') : getTrendingShows('week'),
    isMovie ? getPopularMovies() : getPopularShows(),
    getGenres(isMovie ? 'movie' : 'tv')
  ]);

  const trending = trendingData.results || [];
  const popular = popularData.results || [];
  const genres = genresData.genres || [];

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-background)] pb-32">
      {/* Search Bar at the top (TV Time style) */}
      <div className="sticky top-0 z-40 bg-[var(--md-sys-color-surface)]/90 backdrop-blur-md pt-[env(safe-area-inset-top)] px-4 py-3 border-b border-[var(--md-sys-color-outline-variant)]/50 shadow-sm">
        <h1 className="text-2xl font-medium text-[var(--md-sys-color-on-surface)] mb-3">Discover</h1>
        <Link href="/search" className="flex items-center gap-3 bg-[var(--md-sys-color-surface-container-high)] border border-[var(--md-sys-color-outline)] rounded-full py-3 px-4 text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container-highest)] transition">
          <span className="material-symbols-rounded text-[20px]">search</span>
          <span className="text-[14px]">Search shows, movies, users...</span>
        </Link>
      </div>
      
      {/* Toggle */}
      <div className="px-4 mt-4 mb-3 flex justify-center">
        <div className="bg-[var(--md-sys-color-surface-container-high)] p-1 rounded-full flex gap-1 w-full max-w-xs relative border border-[var(--md-sys-color-outline-variant)]/50">
          <Link href="/discover?type=tv" className={`flex-1 text-center py-1.5 rounded-full font-medium text-[14px] transition-colors ${!isMovie ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-sm' : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'}`}>
            TV Shows
          </Link>
          <Link href="/discover?type=movie" className={`flex-1 text-center py-1.5 rounded-full font-medium text-[14px] transition-colors ${isMovie ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] shadow-sm' : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'}`}>
            Movies
          </Link>
        </div>
      </div>

      {/* Streaming Service Provider Chips */}
      <RegionalWatchProviders isMovie={isMovie} />

      {/* Trending Trailers Video Carousel */}
      <TrendingTrailersCarousel />

      {/* Recommended For You Engine */}
      <ForYouRecommendations type={isMovie ? 'movie' : 'tv'} />

      <div className="flex flex-col gap-8 pb-8">
        {/* Regional Trending Section */}
        <RegionalTrending isMovie={isMovie} />

        {/* Global Trending Section */}
        <section>
          <div className="px-4 mb-3 flex justify-between items-end">
            <h2 className="text-xl font-medium text-[var(--md-sys-color-on-surface)]">Global Trending {isMovie ? 'Movies' : 'Shows'}</h2>
            <Link href={`/search?type=${isMovie ? 'movie' : 'tv'}`} className="text-xs text-[var(--md-sys-color-primary)] font-medium hover:underline">See all</Link>
          </div>
          <div className="flex overflow-x-auto gap-4 px-4 snap-x snap-mandatory hide-scrollbar">
            {trending.slice(0, 10).map((item: any) => (
              <ShowCard key={item.id} show={{...item, media_type: isMovie ? 'movie' : 'tv'}} featured />
            ))}
          </div>
        </section>

        {/* Popular Section */}
        <section>
          <div className="px-4 mb-4 flex justify-between items-end">
            <h2 className="text-xl font-medium text-[var(--md-sys-color-on-surface)] tracking-tight">Popular Right Now</h2>
          </div>
          <div className="flex overflow-x-auto gap-4 px-4 snap-x snap-mandatory hide-scrollbar">
            {popular.slice(0, 10).map((item: any) => (
              <ShowCard key={item.id} show={{...item, media_type: isMovie ? 'movie' : 'tv'}} />
            ))}
          </div>
        </section>

        {/* Genres Grid */}
        <section className="px-4">
          <h2 className="text-xl font-medium text-[var(--md-sys-color-on-surface)] mb-4">Browse Genres</h2>
          <InfiniteDiscoverRows type={isMovie ? 'movie' : 'tv'} genres={genres} />
        </section>
      </div>
    </div>
  );
}
