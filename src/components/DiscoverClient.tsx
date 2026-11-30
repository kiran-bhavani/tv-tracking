"use client";

import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams, useRouter } from 'next/navigation';
import ShowCard from '@/components/ShowCard';
import RegionalWatchProviders from '@/components/RegionalWatchProviders';
import TrendingTrailersCarousel from '@/components/TrendingTrailersCarousel';
import ForYouRecommendations from '@/components/ForYouRecommendations';
import RegionalTrending from '@/components/RegionalTrending';
import InfiniteDiscoverRows from '@/components/InfiniteDiscoverRows';
import { getImageUrl } from '@/lib/utils';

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

  const spotlight = trending?.[0];
  const spotlightTitle = spotlight?.name || spotlight?.title || '';
  const spotlightHref = spotlight ? `/${activeType}/${spotlight.id}` : '/discover';

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-background)] pb-32 md:pb-12">
      <header className="sticky top-0 z-40 glass-panel border-x-0 border-t-0 pt-[env(safe-area-inset-top)] px-4 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
            Discover
          </h1>

          <div className="bg-white/[0.05] p-1 rounded-full flex gap-1 border border-white/10">
            <button
              type="button"
              data-focusable="true"
              onClick={() => setType('tv')}
              className={`px-4 py-1.5 rounded-full font-semibold text-xs sm:text-sm transition-colors ${
                !isMovie
                  ? 'bg-[var(--md-sys-color-primary)] text-white shadow-sm'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              TV Shows
            </button>
            <button
              type="button"
              data-focusable="true"
              onClick={() => setType('movie')}
              className={`px-4 py-1.5 rounded-full font-semibold text-xs sm:text-sm transition-colors ${
                isMovie
                  ? 'bg-[var(--md-sys-color-primary)] text-white shadow-sm'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              Movies
            </button>
          </div>

          <Link
            href="/search"
            data-focusable="true"
            className="w-full sm:w-auto sm:min-w-[240px] flex items-center gap-2.5 bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 rounded-full py-2 px-4 text-[var(--md-sys-color-on-surface-variant)] transition-colors"
          >
            <span className="material-symbols-rounded text-[18px]">search</span>
            <span className="text-xs sm:text-sm">Search shows, movies, actors...</span>
          </Link>
        </div>
      </header>

      <div className="max-w-7xl mx-auto">
        {/* Featured Spotlight Hero (2027 Cinema Banner) */}
        {spotlight && (
          <div className="px-4 mt-4 mb-5">
            <div className="relative overflow-hidden rounded-[28px] glass-panel specular-card min-h-[240px] md:min-h-[320px] flex items-end shadow-2xl">
              <Image
                src={getImageUrl(spotlight.backdrop_path || spotlight.poster_path, 'w780')}
                alt={spotlightTitle}
                fill
                priority
                sizes="(max-width: 768px) 100vw, 1200px"
                className="object-cover opacity-55"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#050507] via-[#050507]/65 to-transparent" />
              <div className="hidden md:block absolute inset-0 bg-gradient-to-r from-[#050507]/95 via-[#050507]/45 to-transparent" />

              <div className="relative z-10 p-5 sm:p-7 max-w-2xl space-y-2.5">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[var(--md-sys-color-secondary)]/20 text-[var(--md-sys-color-secondary)] border border-[var(--md-sys-color-secondary)]/30">
                    #1 Trending {isMovie ? 'Movie' : 'Series'}
                  </span>
                  {typeof spotlight.vote_average === 'number' && spotlight.vote_average > 0 && (
                    <span className="text-xs font-bold tabular-nums text-amber-300">
                      ★ {spotlight.vote_average.toFixed(1)}
                    </span>
                  )}
                </div>
                <h2 className="text-2xl sm:text-4xl font-bold text-white tracking-tight leading-tight">
                  {spotlightTitle}
                </h2>
                {spotlight.overview && (
                  <p className="text-xs sm:text-sm text-white/75 line-clamp-2 max-w-xl">
                    {spotlight.overview}
                  </p>
                )}
                <div className="pt-1 flex items-center gap-3">
                  <Link
                    href={spotlightHref}
                    data-focusable="true"
                    className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#FF5A36] to-[#FF8A3D] text-white text-xs sm:text-sm font-bold shadow-lg shadow-[#FF5A36]/25 hover:brightness-110 transition-all"
                  >
                    Explore Title
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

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
