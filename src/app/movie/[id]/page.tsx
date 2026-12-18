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

export const revalidate = 86400;

export async function generateStaticParams() {
  return [{ id: '157336' }, { id: '27205' }, { id: '155' }];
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

  const backdropUrl = getImageUrl(movie.backdrop_path, 'original');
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
      <div className="min-h-screen bg-[var(--md-sys-color-background)] pb-32">
        <div className="relative h-72 sm:h-80 w-full">
          <Image
            src={backdropUrl}
            alt={movie.title}
            fill
            sizes="100vw"
            className="object-cover object-[50%_20%]"
            priority
          />
          <div className="cinema-grain" />
          <div className="absolute inset-0 bg-gradient-to-t from-[var(--md-sys-color-background)] via-[var(--md-sys-color-background)]/45 to-black/30" />
          <BackButton />
        </div>

        <div className="max-w-7xl mx-auto">
          <div className="px-4 -mt-20 relative z-10 flex gap-4">
            <div className="w-28 h-40 sm:w-36 sm:h-52 flex-shrink-0 rounded-xl overflow-hidden border border-border shadow-2xl relative bg-[var(--md-sys-color-surface-container)]">
              <Image
                src={posterUrl}
                alt={movie.title}
                fill
                sizes="(max-width: 640px) 112px, 144px"
                className="object-cover"
                priority
              />
            </div>

            <div className="pt-8 flex flex-col justify-end pb-2 min-w-0">
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--md-sys-color-on-surface)] leading-tight">
                {movie.title}
              </h1>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-2 text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
                <span className="flex items-center gap-1 text-[var(--md-sys-color-primary)]">
                  <span className="material-symbols-rounded text-[16px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                  {typeof movie.vote_average === 'number' ? movie.vote_average.toFixed(1) : 'N/A'}
                  {imdbRating && ` • IMDb ${imdbRating}`}
                  {traktRating && ` • Trakt ${traktRating}`}
                </span>
                {movieRating && (
                  <>
                    <span>•</span>
                    <span className="text-[10px] font-black border border-border px-1.5 py-0.5 rounded text-[var(--md-sys-color-on-surface)]">
                      {movieRating}
                    </span>
                  </>
                )}
                <span>•</span>
                <span>{movie.release_date?.split('-')[0] || 'TBA'}</span>
                {movie.runtime > 0 && (
                  <>
                    <span>•</span>
                    <span>{formatRuntime(movie.runtime)}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="lg:grid lg:grid-cols-12 lg:gap-8 lg:items-start mt-4">
            <div className="lg:col-span-5 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto hide-scrollbar">
              {movie.genres && movie.genres.length > 0 && (
                <div className="px-4 flex flex-wrap gap-2">
                  {movie.genres.map((genre: any) => (
                    <Link
                      key={genre.id}
                      href={`/discover?type=movie&genre=${genre.id}`}
                      className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] bg-[var(--md-sys-color-surface-container-highest)]/60 hover:bg-[var(--md-sys-color-primary)]/20 hover:text-[var(--md-sys-color-primary)] border border-border/50 px-3 py-1.5 rounded-full transition-colors"
                    >
                      {genre.name}
                    </Link>
                  ))}
                </div>
              )}

              <div className="px-4 mt-5 flex flex-wrap gap-3">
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
                  }}
                />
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

              <ShowProgress showId={movie.id} totalEpisodes={1} mediaType="movie" />

              <div className="px-4">
                <MdlBadges
                  title={movie.title}
                  originalName={movie.original_title}
                  originalLanguage={movie.original_language}
                  mediaType="movie"
                  translationLanguages={(movie.translations?.translations || []).map((t: any) => t.english_name || t.name)}
                  keywords={movie.keywords?.keywords || []}
                />
              </div>

              <div className="px-4">
                <WatchProviders providersData={movie["watch/providers"]} />
              </div>

              <MovieSpecsCard movie={movie} />
            </div>

            <div className="lg:col-span-7">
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
                }}
              />
              <OverviewText initialText={finalOverview} language={movie.original_language} type="movie" title={movie.title} />
              <TriviaQuotesCard title={movie.title} type="movie" tagline={movie.tagline} />

              {movie.belongs_to_collection && (
                <MovieCollectionCard collectionId={movie.belongs_to_collection.id} currentMovieId={movie.id} />
              )}

              <MediaGallery videos={movie.videos?.results} images={movie.images?.backdrops?.slice(0, 8)} />

              {movie.credits?.cast?.length > 0 && (
                <div className="mt-8">
                  <h3 className="text-[18px] font-medium text-[var(--md-sys-color-on-surface)] px-4 mb-4">Cast</h3>
                  <div className="flex overflow-x-auto gap-3 px-4 snap-x snap-mandatory hide-scrollbar">
                    {movie.credits.cast.slice(0, 10).map((actor: any) => (
                      <Link href={`/person/${actor.id}`} key={actor.id} className="flex-shrink-0 w-28 snap-start group">
                        <div className="w-full aspect-[2/3] rounded-[var(--radius-xl)] overflow-hidden relative mb-2 bg-[var(--md-sys-color-surface-container-high)] shadow-sm">
                          {actor.profile_path ? (
                            <Image
                              src={getImageUrl(actor.profile_path, 'w500')}
                              alt={actor.name}
                              fill
                              sizes="112px"
                              className="object-cover transition-transform duration-[var(--motion-duration-long2)] group-hover:scale-105"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)]">
                              <span className="material-symbols-rounded text-[32px]">person</span>
                            </div>
                          )}
                        </div>
                        <p className="text-[12px] font-medium text-[var(--md-sys-color-on-surface)] truncate leading-tight transition-colors">
                          {actor.name}
                        </p>
                        <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate leading-tight mt-0.5">
                          {actor.character}
                        </p>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              <ShowComments
                id={movie.id}
                type="movie"
                title={movie.title}
                isAnime={movie.original_language === 'ja' || Boolean(movie.genres?.some((g: any) => g.id === 16))}
              />

              {similarMovies.length > 0 && (
                <div className="mt-8">
                  <h3 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] px-4 mb-3">
                    Similar Movies
                  </h3>
                  <div className="flex overflow-x-auto gap-4 px-4 pb-4 snap-x snap-mandatory hide-scrollbar">
                    {similarMovies.slice(0, 10).map((similarMovie: any) => (
                      <ShowCard key={similarMovie.id} show={{ ...similarMovie, media_type: 'movie' }} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </DynamicThemeProvider>
  );
}
