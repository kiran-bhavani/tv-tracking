import Image from 'next/image';
import DynamicThemeProvider from '@/components/DynamicThemeProvider';
import BackButton from '@/components/BackButton';
import DetailNavActions from '@/components/DetailNavActions';
import CatalogLoadError from '@/components/CatalogLoadError';
import { notFound } from 'next/navigation';
import { getImageUrl, formatRuntime, extractMovieRating } from '@/lib/utils';
import WatchlistButton from '@/components/WatchlistButton';
import ShowProgress from '@/components/ShowProgress';
import SaveToListButton from '@/components/SaveToListButton';
import OverviewText from '@/components/OverviewText';
import WatchProviders from '@/components/WatchProviders';
import YouTubeAutoLinker from '@/components/YouTubeAutoLinker';
import MovieReviewSection from '@/components/MovieReviewSection';
import ShareStoryButton from '@/components/ShareStoryButton';
import MarkMovieWatchedButton from '@/components/MarkMovieWatchedButton';
import { MovieCatalogExtras } from '@/components/CatalogExtras';
import { fetchOmdbDetails } from '@/lib/omdb';
import { fetchTraktDetails } from '@/lib/trakt';
import { getMovieDetails } from '@/lib/tmdb';
import type { Metadata } from 'next';

export const revalidate = 86400;

export async function generateStaticParams() {
  return [{ id: '157336' }, { id: '27205' }, { id: '155' }];
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  try {
    const movie = await getMovieDetails(id);
    if (!movie?.title) return { title: 'Movie' };
    const description = (movie.overview || `Track ${movie.title} on BingePulse.`).slice(0, 160);
    const image = movie.backdrop_path || movie.poster_path;
    return {
      title: movie.title,
      description,
      openGraph: {
        title: `${movie.title} | BingePulse`,
        description,
        images: image ? [{ url: `https://image.tmdb.org/t/p/w780${image}` }] : undefined,
      },
    };
  } catch {
    return { title: 'Movie' };
  }
}

export default async function MovieDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let movie: any;
  try {
    movie = await getMovieDetails(id);
    if (!movie || !movie.id) notFound();
  } catch (err) {
    if (String(err).includes('404')) notFound();
    return <CatalogLoadError title="Could not load this movie" />;
  }

  const backdropUrl = getImageUrl(movie.backdrop_path, 'w780');
  const posterUrl = getImageUrl(movie.poster_path, 'w500');

  let finalOverview = movie.overview;
  let traktRating: string | null = null;
  let imdbRating: string | null = null;

  if (!finalOverview || finalOverview.length < 10) {
    const [traktResult, omdbResult] = await Promise.allSettled([
      fetchTraktDetails(movie.id, 'movie'),
      fetchOmdbDetails(movie.title, 'movie'),
    ]);

    if (traktResult.status === 'fulfilled' && traktResult.value?.overview) {
      finalOverview = traktResult.value.overview;
      traktRating = traktResult.value.rating ? traktResult.value.rating.toFixed(1) : null;
    } else if (omdbResult.status === 'fulfilled' && omdbResult.value) {
      finalOverview = omdbResult.value.overview || finalOverview;
      imdbRating = omdbResult.value.imdbRating;
    }
  }

  const movieRating = extractMovieRating(movie);
  const isAnime = movie.original_language === 'ja' || Boolean(movie.genres?.some((g: any) => g.id === 16));
  const movieWatchData = {
    id: movie.id,
    name: movie.title,
    poster_path: movie.poster_path,
    backdrop_path: movie.backdrop_path,
    number_of_seasons: 0,
    number_of_episodes: 1,
    type: 'movie' as const,
    runtime: movie.runtime || 120,
    genres: movie.genres || [],
    vote_average: typeof movie.vote_average === 'number' ? movie.vote_average : undefined,
  };

  return (
    <DynamicThemeProvider imageUrl={posterUrl}>
      <div className="min-h-screen pb-nav">
        <div className="max-w-7xl w-full mx-auto px-4 md:px-8 pt-[max(0.75rem,env(safe-area-inset-top))] md:pt-5 flex flex-col gap-5">
          <section className="bp-hero relative rounded-[1.5rem] glass-tier-1">
            <div className="absolute inset-0 rounded-[1.5rem] overflow-hidden">
              <Image
                src={backdropUrl}
                alt={movie.title}
                fill
                sizes="100vw"
                className="object-cover object-[50%_20%]"
                priority
              />
              <div className="absolute inset-0 cinema-grain pointer-events-none" />
              <div className="absolute inset-0 bp-hero-scrim-y" />
              <div className="absolute inset-0 bp-hero-scrim-x" />
            </div>

            <BackButton />
            <DetailNavActions />

            <div className="relative z-10 p-4 pt-[4.5rem] sm:p-5 sm:pt-[4.75rem] flex flex-col gap-3">
              <div className="flex flex-row gap-4 items-end">
              <div className="w-20 sm:w-28 shrink-0 rounded-[0.875rem] overflow-hidden glass-tier-2 shadow-2xl relative aspect-[2/3]">
                <Image
                  src={posterUrl}
                  alt={movie.title}
                  fill
                  sizes="(max-width: 640px) 80px, 112px"
                  className="object-cover"
                  priority
                />
              </div>

              <div className="bp-hero-copy flex flex-col gap-2.5 flex-1 min-w-0 w-full">
                <div className="flex flex-wrap items-center gap-1.5 pr-[6.5rem] sm:pr-0">
                  <span className="px-2.5 py-0.5 rounded-full glass-tier-2 text-[11px] font-semibold text-[var(--md-sys-color-on-surface)] tabular-nums">
                    {movie.release_date?.split('-')[0] || 'TBA'}
                  </span>
                  {movieRating && (
                    <span className="px-2.5 py-0.5 rounded-full glass-tier-2 text-[11px] font-semibold text-[var(--md-sys-color-on-surface)]">
                      {movieRating}
                    </span>
                  )}
                  <span className="px-2.5 py-0.5 rounded-full bg-[var(--md-sys-color-primary-container)]/20 text-[var(--md-sys-color-primary)] text-[11px] font-semibold flex items-center gap-1 ring-1 ring-[var(--md-sys-color-primary-container)]/35 tabular-nums">
                    <span className="material-symbols-rounded text-[14px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                    <span>
                      {typeof movie.vote_average === 'number' ? movie.vote_average.toFixed(1) : 'N/A'} TMDB
                      {imdbRating && ` · IMDb ${imdbRating}`}
                      {traktRating && ` · Trakt ${traktRating}`}
                    </span>
                  </span>
                </div>

                <div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight leading-tight">
                    {movie.title}
                  </h1>
                  <p className="mt-1 text-[13px] sm:text-[14px] text-[var(--md-sys-color-on-surface-variant)]">
                    {movie.genres?.length > 0 && `${movie.genres.slice(0, 3).map((g: any) => g.name).join(' · ')}`}
                    {movie.runtime > 0 && ` · ${formatRuntime(movie.runtime)}`}
                  </p>
                </div>
              </div>
              </div>

                <div className="bp-hero-copy flex flex-wrap items-start gap-2">
                  <MarkMovieWatchedButton
                    movieId={movie.id}
                    movieTitle={movie.title}
                    movieData={movieWatchData}
                  />
                  <WatchlistButton show={movieWatchData} />
                  <SaveToListButton showId={movie.id} mediaType="movie" />
                  <ShareStoryButton
                    title={movie.title}
                    posterPath={movie.poster_path}
                    backdropPath={movie.backdrop_path}
                    type="movie"
                    rating={movie.vote_average}
                    year={movie.release_date?.split('-')[0]}
                    tagline={movie.tagline}
                  />
                </div>
            </div>
          </section>

          <div className="flex flex-col gap-4">
            <ShowProgress showId={movie.id} totalEpisodes={1} mediaType="movie" />
            <MovieReviewSection
              movieId={movie.id}
              movieTitle={movie.title}
              movieData={movieWatchData}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <aside className="lg:col-span-4 lg:sticky lg:top-6 flex flex-col gap-5">
              <WatchProviders providersData={movie["watch/providers"]} />
              <YouTubeAutoLinker
                mediaType="movie"
                tmdbId={movie.id}
                title={movie.title}
                originalTitle={movie.original_title}
                originalLanguage={movie.original_language}
                year={movie.release_date?.split('-')[0]}
                runtimeMinutes={movie.runtime}
              />
            </aside>

            <div className="lg:col-span-8 flex flex-col gap-7 min-w-0">
              <div className="glass-tier-1 rounded-[2rem] p-5 sm:p-6">
                <OverviewText initialText={finalOverview} language={movie.original_language} type="movie" title={movie.title} />
              </div>
              <MovieCatalogExtras movie={movie} isAnime={isAnime} />
            </div>
          </div>
        </div>
      </div>
    </DynamicThemeProvider>
  );
}
