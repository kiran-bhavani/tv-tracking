import { Suspense } from 'react';
import {
  getGenres,
  getTrendingShows,
  getPopularShows,
  getTrendingMovies,
  getPopularMovies,
} from '@/lib/tmdb';
import DiscoverClient from '@/components/DiscoverClient';

export const revalidate = 86400;

export default async function DiscoverPage() {
  const [tvTrendingRes, tvPopularRes, tvGenresRes, movieTrendingRes, moviePopularRes, movieGenresRes] =
    await Promise.allSettled([
      getTrendingShows('week'),
      getPopularShows(),
      getGenres('tv'),
      getTrendingMovies('week'),
      getPopularMovies(),
      getGenres('movie'),
    ]);

  const val = <T,>(res: PromiseSettledResult<T>): T | null =>
    res.status === 'fulfilled' ? res.value : null;
  const catalogError = [tvTrendingRes, tvPopularRes, movieTrendingRes, moviePopularRes].some(
    (res) => res.status === 'rejected'
  );

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--md-sys-color-background)] p-4 animate-pulse" />
      }
    >
      <DiscoverClient
        tvTrending={val(tvTrendingRes)?.results || []}
        tvPopular={val(tvPopularRes)?.results || []}
        tvGenres={val(tvGenresRes)?.genres || []}
        movieTrending={val(movieTrendingRes)?.results || []}
        moviePopular={val(moviePopularRes)?.results || []}
        movieGenres={val(movieGenresRes)?.genres || []}
        catalogError={catalogError}
      />
    </Suspense>
  );
}
