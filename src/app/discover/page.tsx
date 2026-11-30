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
    await Promise.all([
      getTrendingShows('week'),
      getPopularShows(),
      getGenres('tv'),
      getTrendingMovies('week'),
      getPopularMovies(),
      getGenres('movie'),
    ]);

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--md-sys-color-background)] p-4 animate-pulse" />
      }
    >
      <DiscoverClient
        tvTrending={tvTrendingRes?.results || []}
        tvPopular={tvPopularRes?.results || []}
        tvGenres={tvGenresRes?.genres || []}
        movieTrending={movieTrendingRes?.results || []}
        moviePopular={moviePopularRes?.results || []}
        movieGenres={movieGenresRes?.genres || []}
      />
    </Suspense>
  );
}
