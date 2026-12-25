import Image from 'next/image';
import DynamicThemeProvider from '@/components/DynamicThemeProvider';
import Link from 'next/link';
import BackButton from '@/components/BackButton';
import { notFound } from 'next/navigation';
import { getImageUrl, formatRuntime, extractMovieRating } from '@/lib/utils';
import WatchlistButton from '@/components/WatchlistButton';
import ShowProgress from '@/components/ShowProgress';
import ShowCard from '@/components/ShowCard';
import SaveToListButton from '@/components/SaveToListButton';
import OverviewText from '@/components/OverviewText';
import MediaGallery from '@/components/MediaGallery';
import WatchProviders from '@/components/WatchProviders';
import MovieSpecsCard from '@/components/MovieSpecsCard';
import MovieCollectionCard from '@/components/MovieCollectionCard';
import MovieReviewSection from '@/components/MovieReviewSection';
import ShareStoryButton from '@/components/ShareStoryButton';
import MarkMovieWatchedButton from '@/components/MarkMovieWatchedButton';
import MdlBadges from '@/components/MdlBadges';
import ShowComments from '@/components/ShowComments';
import TriviaQuotesCard from '@/components/TriviaQuotesCard';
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
  } catch {
    notFound();
  }

  const backdropUrl = getImageUrl(movie.backdrop_path, 'w780');
  const posterUrl = getImageUrl(movie.poster_path, 'w500');

  const similarMovies =
    movie.recommendations?.results?.length > 0
      ? movie.recommendations.results
      : movie.similar?.results || [];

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

  return (
    <DynamicThemeProvider imageUrl={posterUrl}>
      <div className="min-h-screen pb-nav">
        <div className="max-w-7xl w-full mx-auto px-4 md:px-8 pt-4 md:pt-6 flex flex-col gap-8">
          {/* Liquid Glass Backdrop Hero */}
          <section className="relative rounded-[2rem] glass-tier-1">
            <div className="absolute inset-0 rounded-[2rem] overflow-hidden">
              <Image
                src={backdropUrl}
                alt={movie.title}
                fill
                sizes="100vw"
                className="object-cover object-[50%_20%]"
                priority
              />
              <div className="absolute inset-0 cinema-grain pointer-events-none" />
              <div className="absolute inset-0 bg-gradient-to-t from-[var(--md-sys-color-surface-container-lowest)] via-[var(--md-sys-color-surface-container-lowest)]/80 to-[var(--md-sys-color-surface-container-lowest)]/30" />
              <div className="absolute inset-0 bg-gradient-to-r from-[var(--md-sys-color-surface-container-lowest)]/95 via-[var(--md-sys-color-surface-container-lowest)]/55 to-transparent" />
            </div>

            <BackButton />

            <div className="relative z-10 p-5 pt-16 sm:p-8 sm:pt-20 flex flex-col lg:flex-row gap-6 lg:gap-8 items-start lg:items-end">
              {/* Movie Poster */}
              <div className="w-32 sm:w-44 lg:w-52 shrink-0 rounded-[1rem] overflow-hidden glass-tier-2 shadow-2xl relative aspect-[2/3]">
                <Image
                  src={posterUrl}
                  alt={movie.title}
                  fill
                  sizes="(max-width: 640px) 128px, 208px"
                  className="object-cover"
                  priority
                />
              </div>

              {/* Title, Metadata Pills & Action Row */}
              <div className="flex flex-col gap-3.5 flex-1 min-w-0 w-full">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1 rounded-full glass-tier-2 text-[12px] font-semibold text-[var(--md-sys-color-on-surface)] tabular-nums">
                    {movie.release_date?.split('-')[0] || 'TBA'}
                  </span>
                  {movieRating && (
                    <span className="px-3 py-1 rounded-full glass-tier-2 text-[12px] font-semibold text-[var(--md-sys-color-on-surface)]">
                      {movieRating}
                    </span>
                  )}
                  <span className="px-3 py-1 rounded-full bg-[var(--md-sys-color-primary-container)]/20 text-[var(--md-sys-color-primary)] text-[12px] font-semibold flex items-center gap-1 ring-1 ring-[var(--md-sys-color-primary-container)]/35 tabular-nums">
                    <span className="material-symbols-rounded text-[15px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                    <span>
                      {typeof movie.vote_average === 'number' ? movie.vote_average.toFixed(1) : 'N/A'} TMDB
                      {imdbRating && ` · IMDb ${imdbRating}`}
                      {traktRating && ` · Trakt ${traktRating}`}
                    </span>
                  </span>
                </div>

                <div>
                  <h1 className="text-3xl sm:text-5xl font-extrabold text-[var(--md-sys-color-on-surface)] tracking-tight leading-tight">
                    {movie.title}
                  </h1>
                  <p className="mt-2 text-[14px] sm:text-[15px] text-[var(--md-sys-color-on-surface-variant)]">
                    {movie.genres?.length > 0 && `${movie.genres.slice(0, 3).map((g: any) => g.name).join(' · ')}`}
                    {movie.runtime > 0 && ` · ${formatRuntime(movie.runtime)}`}
                  </p>
                </div>

                {movie.genres && movie.genres.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {movie.genres.map((genre: any) => (
                      <Link
                        key={genre.id}
                        href={`/discover?type=movie&genre=${genre.id}`}
                        className="text-[12px] font-semibold text-[var(--md-sys-color-on-surface-variant)] glass-tier-2 hover:bg-[var(--md-sys-color-primary-container)]/20 hover:text-[var(--md-sys-color-primary)] px-3 py-1 rounded-full transition-colors"
                      >
                        {genre.name}
                      </Link>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <MarkMovieWatchedButton
                    movieId={movie.id}
                    movieTitle={movie.title}
                    movieData={{
                      id: movie.id,
                      name: movie.title,
                      poster_path: movie.poster_path,
                      backdrop_path: movie.backdrop_path,
                      number_of_seasons: 0,
                      number_of_episodes: 1,
                      type: 'movie',
                      runtime: movie.runtime || 120,
                      genres: movie.genres || [],
                      vote_average: typeof movie.vote_average === 'number' ? movie.vote_average : undefined,
                    }}
                  />
                  <WatchlistButton
                    show={{
                      id: movie.id,
                      name: movie.title,
                      poster_path: movie.poster_path,
                      backdrop_path: movie.backdrop_path,
                      number_of_seasons: 0,
                      number_of_episodes: 1,
                      type: 'movie',
                      runtime: movie.runtime || 120,
                      genres: movie.genres || [],
                      vote_average: typeof movie.vote_average === 'number' ? movie.vote_average : undefined,
                    }}
                  />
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
            </div>
          </section>

          {/* 2-Column Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Sidebar (4 columns) */}
            <aside className="lg:col-span-4 lg:sticky lg:top-6 flex flex-col gap-5">
              <ShowProgress showId={movie.id} totalEpisodes={1} mediaType="movie" />
              <div className="glass-tier-1 rounded-[2rem] p-5">
                <MdlBadges
                  title={movie.title}
                  originalName={movie.original_title}
                  originalLanguage={movie.original_language}
                  mediaType="movie"
                  translationLanguages={(movie.translations?.translations || []).map((t: any) => t.english_name || t.name)}
                  keywords={movie.keywords?.keywords || []}
                />
              </div>
              <WatchProviders providersData={movie["watch/providers"]} />
              <MovieSpecsCard movie={movie} />
            </aside>

            {/* Right Main Column (8 columns) */}
            <div className="lg:col-span-8 flex flex-col gap-7 min-w-0">
              <MovieReviewSection
                movieId={movie.id}
                movieTitle={movie.title}
                movieData={{
                  id: movie.id,
                  name: movie.title,
                  poster_path: movie.poster_path,
                  backdrop_path: movie.backdrop_path,
                  number_of_seasons: 0,
                  number_of_episodes: 1,
                  type: 'movie',
                  runtime: movie.runtime || 120,
                  genres: movie.genres || [],
                  vote_average: typeof movie.vote_average === 'number' ? movie.vote_average : undefined,
                }}
              />

              <div className="glass-tier-1 rounded-[2rem] p-5 sm:p-6">
                <OverviewText initialText={finalOverview} language={movie.original_language} type="movie" title={movie.title} />
              </div>

              <TriviaQuotesCard title={movie.title} type="movie" tagline={movie.tagline} />

              {movie.belongs_to_collection && (
                <MovieCollectionCard collectionId={movie.belongs_to_collection.id} currentMovieId={movie.id} />
              )}

              <MediaGallery videos={movie.videos?.results} images={movie.images?.backdrops?.slice(0, 8)} />

              {movie.credits?.cast?.length > 0 && (
                <section className="flex flex-col gap-4">
                  <h2 className="text-[20px] font-semibold text-[var(--md-sys-color-on-surface)]">Top Cast</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                    {movie.credits.cast.slice(0, 10).map((actor: any) => (
                      <Link
                        href={`/person/${actor.id}`}
                        key={actor.id}
                        className="glass-tier-1 rounded-[1.25rem] p-2.5 flex flex-col gap-2 hover:bg-[var(--bp-surface-hover)] liquid-spring group"
                      >
                        <div className="w-full aspect-[3/4] rounded-[0.875rem] overflow-hidden relative bg-[var(--md-sys-color-surface-container-high)]">
                          {actor.profile_path ? (
                            <Image
                              src={getImageUrl(actor.profile_path, 'w500')}
                              alt={actor.name}
                              fill
                              sizes="140px"
                              className="object-cover transition-transform duration-500 group-hover:scale-105"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)]">
                              <span className="material-symbols-rounded text-[32px]">person</span>
                            </div>
                          )}
                        </div>
                        <div className="px-0.5 min-w-0">
                          <p className="text-[13px] font-semibold text-[var(--md-sys-color-on-surface)] truncate leading-tight">
                            {actor.name}
                          </p>
                          <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate leading-tight mt-0.5">
                            {actor.character}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>
              )}

              <ShowComments
                id={movie.id}
                type="movie"
                title={movie.title}
                isAnime={movie.original_language === 'ja' || Boolean(movie.genres?.some((g: any) => g.id === 16))}
              />

              {similarMovies.length > 0 && (
                <section className="flex flex-col gap-4">
                  <h2 className="text-[20px] font-semibold text-[var(--md-sys-color-on-surface)]">
                    Similar Movies
                  </h2>
                  <div className="flex overflow-x-auto gap-4 pb-2 snap-x snap-mandatory hide-scrollbar">
                    {similarMovies.slice(0, 10).map((similarMovie: any) => (
                      <ShowCard key={similarMovie.id} show={{ ...similarMovie, media_type: 'movie' }} />
                    ))}
                  </div>
                </section>
              )}
            </div>
          </div>
        </div>
      </div>
    </DynamicThemeProvider>
  );
}
