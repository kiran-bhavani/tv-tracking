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
    params.delete('genre');
    router.replace(`/discover?${params.toString()}`, { scroll: false });
  };

  const spotlight = trending?.[0];
  const spotlightTitle = spotlight?.name || spotlight?.title || '';
  const spotlightHref = spotlight
    ? `/${activeType === 'movie' ? 'movie' : 'show'}/${spotlight.id}`
    : '/discover';

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-background)] pb-32 md:pb-12">
      <header className="sticky top-0 z-40 bg-[var(--bp-header-scrim)] backdrop-blur-2xl border-b border-[var(--bp-glass-border)] pt-[env(safe-area-inset-top)] px-4 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[var(--md-sys-color-on-surface)] shrink-0">
            Discover
          </h1>

          <div className="hidden sm:flex bg-[var(--bp-glass-pill)] p-1 rounded-full gap-1 border border-[var(--bp-glass-border)]">
            <button
              type="button"
              data-focusable="true"
              onClick={() => setType('tv')}
              className={`px-4 py-1.5 rounded-full font-semibold text-xs sm:text-sm whitespace-nowrap transition-colors ${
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
              className={`px-4 py-1.5 rounded-full font-semibold text-xs sm:text-sm whitespace-nowrap transition-colors ${
                isMovie
                  ? 'bg-[var(--md-sys-color-primary)] text-white shadow-sm'
                  : 'text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              Movies
            </button>
          </div>

          <div className="flex items-center gap-1.5 md:hidden">
            <Link
              href="/notifications"
              data-focusable="true"
              aria-label="Notifications"
              className="w-10 h-10 rounded-full flex items-center justify-center bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] text-[var(--md-sys-color-on-surface-variant)] transition-colors"
            >
              <span className="material-symbols-rounded text-[19px]" aria-hidden="true">notifications</span>
            </Link>
          </div>

          <Link
            href="/search"
            data-focusable="true"
            className="hidden md:flex md:min-w-[220px] items-center gap-2.5 bg-[var(--bp-glass-pill)] hover:bg-[var(--bp-glass-pill-hover)] border border-[var(--bp-glass-border)] rounded-full py-2 px-4 text-[var(--md-sys-color-on-surface-variant)] transition-colors"
          >
            <span className="material-symbols-rounded text-[18px]" aria-hidden="true">search</span>
            <span className="text-xs sm:text-sm">Search shows, movies...</span>
          </Link>
        </div>

        {/* Mobile Segmented Type Toggle */}
        <div className="sm:hidden mt-2.5">
          <div className="grid grid-cols-2 bg-[var(--bp-track-bg)] p-1 rounded-full border border-[var(--bp-glass-border)]">
            <button
              type="button"
              onClick={() => setType('tv')}
              className={`py-1.5 rounded-full font-semibold text-xs whitespace-nowrap transition-colors ${
                !isMovie
                  ? 'bg-[var(--md-sys-color-primary)] text-white shadow-sm'
                  : 'text-[var(--md-sys-color-on-surface-variant)]'
              }`}
            >
              TV Shows
            </button>
            <button
              type="button"
              onClick={() => setType('movie')}
              className={`py-1.5 rounded-full font-semibold text-xs whitespace-nowrap transition-colors ${
                isMovie
                  ? 'bg-[var(--md-sys-color-primary)] text-white shadow-sm'
                  : 'text-[var(--md-sys-color-on-surface-variant)]'
              }`}
            >
              Movies
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto">
        {/* Featured Spotlight Hero */}
        {spotlight && (
          <div className="px-4 mt-4 mb-5">
            <div className="relative overflow-hidden rounded-2xl glass-panel specular-card min-h-[260px] md:min-h-[360px] flex items-end shadow-2xl">
              <Image
                src={getImageUrl(spotlight.backdrop_path || spotlight.poster_path, 'w780')}
                alt={spotlightTitle}
                fill
                priority
                sizes="(max-width: 768px) 100vw, 1200px"
                className="object-cover object-[50%_20%] opacity-65"
              />
              <div className="absolute inset-0 cinema-grain pointer-events-none" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#050507] via-[#050507]/60 to-transparent" />
              <div className="hidden md:block absolute inset-0 bg-gradient-to-r from-[#050507]/95 via-[#050507]/45 to-transparent" />

              <div className="relative z-10 p-5 sm:p-8 max-w-2xl space-y-2.5">
                <div className="flex items-center gap-2">
                  <span className="font-mono-tech px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-black/55 backdrop-blur-md text-[var(--md-sys-color-secondary)] border border-white/15">
                    #1 Trending {isMovie ? 'Movie' : 'Series'}
                  </span>
                  {typeof spotlight.vote_average === 'number' && spotlight.vote_average > 0 && (
                    <span className="font-mono-tech text-xs font-bold text-amber-300">
                      ★ {spotlight.vote_average.toFixed(1)}
                    </span>
                  )}
                </div>
                <h2 className="font-display text-2xl sm:text-4xl font-extrabold text-white tracking-tight leading-tight">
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
                    className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#F43F5E] to-[#FB7185] text-white text-xs sm:text-sm font-bold shadow-lg shadow-[#F43F5E]/25 hover:brightness-110 transition-all"
                  >
                    View Details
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
              <h2 className="font-display text-xl font-bold text-[var(--md-sys-color-on-surface)] tracking-tight">
                Top 10 Trending {isMovie ? 'Movies' : 'Shows'}
              </h2>
              <Link
                href={`/search?type=${activeType}`}
                className="text-xs text-[var(--md-sys-color-primary)] font-semibold hover:underline"
              >
                See all
              </Link>
            </div>
            <div className="relative">
              <div className="flex overflow-x-auto gap-3.5 px-4 py-2 -my-2 snap-x snap-mandatory hide-scrollbar scroll-smooth" id="discover-top10-track">
                {trending.slice(0, 10).map((item: any, idx: number) => (
                  <ShowCard key={item.id} show={{ ...item, media_type: activeType }} rank={idx + 1} />
                ))}
              </div>
              <button
                type="button"
                aria-label="Scroll trending left"
                onClick={() => document.getElementById('discover-top10-track')?.scrollBy({ left: -360, behavior: 'smooth' })}
                className="hidden md:flex absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/65 hover:bg-black/85 text-white border border-white/15 items-center justify-center backdrop-blur-md shadow-lg transition-opacity z-10"
              >
                <span className="material-symbols-rounded text-[20px]" aria-hidden="true">chevron_left</span>
              </button>
              <button
                type="button"
                aria-label="Scroll trending right"
                onClick={() => document.getElementById('discover-top10-track')?.scrollBy({ left: 360, behavior: 'smooth' })}
                className="hidden md:flex absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/65 hover:bg-black/85 text-white border border-white/15 items-center justify-center backdrop-blur-md shadow-lg transition-opacity z-10"
              >
                <span className="material-symbols-rounded text-[20px]" aria-hidden="true">chevron_right</span>
              </button>
            </div>
          </section>

          <section>
            <div className="px-4 mb-3 flex justify-between items-end">
              <h2 className="font-display text-xl font-bold text-[var(--md-sys-color-on-surface)] tracking-tight">
                Popular Right Now
              </h2>
            </div>
            <div className="flex overflow-x-auto gap-3.5 px-4 pb-2 snap-x snap-mandatory hide-scrollbar">
              {popular.slice(0, 10).map((item: any) => (
                <ShowCard key={item.id} show={{ ...item, media_type: activeType }} />
              ))}
            </div>
          </section>

          <section>
            <h2 className="font-display text-xl font-bold text-[var(--md-sys-color-on-surface)] px-4 mb-4 tracking-tight">
              Browse Genres
            </h2>
            <InfiniteDiscoverRows type={activeType} genres={genres} />
          </section>
        </div>
      </div>
    </div>
  );
}
