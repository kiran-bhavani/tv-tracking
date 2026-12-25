"use client";

import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams, useRouter } from 'next/navigation';
import TopNav from '@/components/TopNav';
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
  catalogError?: boolean;
}

export default function DiscoverClient({
  tvTrending,
  tvPopular,
  tvGenres,
  movieTrending,
  moviePopular,
  movieGenres,
  catalogError = false,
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
    <div className="min-h-screen pb-nav">
      <TopNav title="Discover" />

      <div className="max-w-7xl w-full mx-auto px-4 md:px-8 pt-6 flex flex-col gap-8">
        {catalogError && (
          <div className="glass-tier-1 rounded-[2rem] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-[14px] text-[var(--md-sys-color-on-surface)]">
              Some catalog rows could not load. Retry to refresh Discover.
            </p>
            <button
              type="button"
              onClick={() => router.refresh()}
              className="min-h-11 px-5 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] text-[13px] font-bold"
            >
              Retry
            </button>
          </div>
        )}
        {/* Header & Full-Pill Category Chips */}
        <section className="flex flex-col gap-4">
          <div className="hidden md:flex items-end justify-between gap-4">
            <div>
              <h1 className="text-[32px] font-bold tracking-tight text-[var(--md-sys-color-on-surface)]">
                Discover
              </h1>
              <p className="text-[14px] text-[var(--md-sys-color-on-surface-variant)] mt-1">
                Curated cinema and prestige television tailored to your taste.
              </p>
            </div>
            <Link
              href="/search"
              data-focusable="true"
              className="px-4 py-2 rounded-full glass-tier-1 flex items-center gap-2 text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] hover:bg-[var(--bp-surface-hover)] liquid-spring"
            >
              <span className="material-symbols-rounded text-[18px]">search</span>
              <span>Full Search</span>
            </Link>
          </div>

          <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar py-1">
            <button
              type="button"
              data-focusable="true"
              aria-pressed={!isMovie}
              onClick={() => setType('tv')}
              className={`shrink-0 px-4 py-2 rounded-full text-[13px] font-semibold liquid-spring ${
                !isMovie
                  ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]'
                  : 'glass-tier-1 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              TV Shows
            </button>
            <button
              type="button"
              data-focusable="true"
              aria-pressed={isMovie}
              onClick={() => setType('movie')}
              className={`shrink-0 px-4 py-2 rounded-full text-[13px] font-semibold liquid-spring ${
                isMovie
                  ? 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]'
                  : 'glass-tier-1 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)]'
              }`}
            >
              Movies
            </button>
            {genres.slice(0, 6).map((g) => (
              <Link
                key={g.id}
                href={`/discover?type=${activeType}&genre=${g.id}`}
                className="shrink-0 px-4 py-2 rounded-full glass-tier-1 text-[13px] font-semibold text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] liquid-spring"
              >
                {g.name}
              </Link>
            ))}
          </div>
        </section>

        {/* Trending Tonight Hero Glass Card */}
        {spotlight && (
          <section aria-label="Trending Tonight">
            <div className="bp-hero relative rounded-[2rem] overflow-hidden glass-tier-1 min-h-[320px] md:min-h-[380px] flex items-end p-6 md:p-8">
              <Image
                src={getImageUrl(spotlight.backdrop_path || spotlight.poster_path, 'w780')}
                alt={spotlightTitle}
                fill
                priority
                sizes="(max-width: 768px) 100vw, 1200px"
                className="object-cover object-[50%_20%]"
              />
              <div className="absolute inset-0 bp-hero-scrim-x" />
              <div className="absolute inset-0 bp-hero-scrim-y" />

              <div className="bp-hero-copy relative z-10 max-w-2xl flex flex-col gap-3.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-[var(--md-sys-color-secondary-container)]/25 text-[var(--md-sys-color-secondary)] border border-[var(--md-sys-color-secondary)]/25 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--md-sys-color-secondary)] animate-pulse" />
                    Trending Tonight
                  </span>
                  {typeof spotlight.vote_average === 'number' && spotlight.vote_average > 0 && (
                    <span className="px-3 py-1 rounded-full text-[11px] font-semibold glass-tier-2 text-[var(--md-sys-color-primary)] tabular-nums flex items-center gap-1">
                      <span className="material-symbols-rounded text-[14px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                        star
                      </span>
                      {spotlight.vote_average.toFixed(1)} TMDB
                    </span>
                  )}
                </div>

                <h2 className="text-3xl sm:text-4xl font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight leading-tight">
                  {spotlightTitle}
                </h2>

                {spotlight.overview && (
                  <p className="text-[14px] sm:text-[15px] text-[var(--md-sys-color-on-surface-variant)] line-clamp-2 max-w-xl">
                    {spotlight.overview}
                  </p>
                )}

                <div className="flex items-center gap-3 pt-1">
                  <Link
                    href={spotlightHref}
                    data-focusable="true"
                    className="px-6 py-3 rounded-full bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-fixed)] text-[14px] font-semibold flex items-center gap-2 hover:brightness-110 liquid-spring shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]"
                  >
                    <span className="material-symbols-rounded text-[18px]">info</span>
                    <span>View Details</span>
                  </Link>
                </div>
              </div>
            </div>
          </section>
        )}

        <RegionalWatchProviders isMovie={isMovie} />
        <TrendingTrailersCarousel />
        <ForYouRecommendations type={activeType} />
        <RegionalTrending isMovie={isMovie} />

        {/* Top 10 Trending */}
        <section className="flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <h2 className="text-[20px] font-semibold text-[var(--md-sys-color-on-surface)] tracking-tight">
              Top 10 This Week
            </h2>
            <Link
              href={`/search?type=${activeType}`}
              className="text-[13px] text-[var(--md-sys-color-primary)] font-semibold hover:underline"
            >
              View All
            </Link>
          </div>
          <div className="relative">
            <div
              className="flex overflow-x-auto gap-4 py-2 -my-2 snap-x snap-mandatory hide-scrollbar scroll-smooth"
              id="discover-top10-track"
            >
              {trending.slice(0, 10).map((item: any, idx: number) => (
                <ShowCard key={item.id} show={{ ...item, media_type: activeType }} rank={idx + 1} />
              ))}
            </div>
            <button
              type="button"
              aria-label="Scroll trending left"
              onClick={() => document.getElementById('discover-top10-track')?.scrollBy({ left: -360, behavior: 'smooth' })}
              className="hidden md:flex absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full glass-tier-2 text-[var(--md-sys-color-on-surface)] items-center justify-center shadow-lg z-10 hover:bg-[var(--bp-surface-hover)]"
            >
              <span className="material-symbols-rounded text-[20px]" aria-hidden="true">chevron_left</span>
            </button>
            <button
              type="button"
              aria-label="Scroll trending right"
              onClick={() => document.getElementById('discover-top10-track')?.scrollBy({ left: 360, behavior: 'smooth' })}
              className="hidden md:flex absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full glass-tier-2 text-[var(--md-sys-color-on-surface)] items-center justify-center shadow-lg z-10 hover:bg-[var(--bp-surface-hover)]"
            >
              <span className="material-symbols-rounded text-[20px]" aria-hidden="true">chevron_right</span>
            </button>
          </div>
        </section>

        {/* Popular Right Now */}
        <section className="flex flex-col gap-4">
          <div className="flex justify-between items-center">
            <h2 className="text-[20px] font-semibold text-[var(--md-sys-color-on-surface)] tracking-tight">
              Popular Right Now
            </h2>
          </div>
          <div className="flex overflow-x-auto gap-4 pb-2 snap-x snap-mandatory hide-scrollbar">
            {popular.slice(0, 10).map((item: any) => (
              <ShowCard key={item.id} show={{ ...item, media_type: activeType }} />
            ))}
          </div>
        </section>

        {/* Browse Genres */}
        <section className="flex flex-col gap-4 pb-6">
          <h2 className="text-[20px] font-semibold text-[var(--md-sys-color-on-surface)] tracking-tight">
            Browse Genres
          </h2>
          <InfiniteDiscoverRows type={activeType} genres={genres} />
        </section>
      </div>
    </div>
  );
}
