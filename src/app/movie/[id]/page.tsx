import Image from 'next/image';
import DynamicThemeProvider from '@/components/DynamicThemeProvider';
import Link from 'next/link';
import { ArrowLeft, Star, Play } from 'lucide-react';
import BackButton from '@/components/BackButton';
import { notFound } from 'next/navigation';
import { getImageUrl } from '@/lib/utils';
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
import TriviaQuotesCard from '@/components/TriviaQuotesCard';
import ShowComments from '@/components/ShowComments';
import TraktShoutsSection from '@/components/TraktShoutsSection';
import { fetchOmdbDetails } from '@/lib/omdb';
import { fetchTraktDetails } from '@/lib/trakt';
import { getMovieDetails } from '@/lib/tmdb';
import { formatRuntime, extractMovieRating } from '@/lib/utils';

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

  const similarMovies = movie.recommendations?.results?.length > 0 
    ? movie.recommendations.results 
    : (movie.similar?.results || []);

  let finalOverview = movie.overview;
  let imdbRating = null;

  // Fetch all fallbacks in parallel — only use results if TMDB overview is missing
  if (!finalOverview || finalOverview.length < 10) {
    const [traktResult, omdbResult] = await Promise.allSettled([
      fetchTraktDetails(movie.id, 'movie'),
      fetchOmdbDetails(movie.title, 'movie'),
    ]);

    if (traktResult.status === 'fulfilled' && traktResult.value?.overview) {
      finalOverview = traktResult.value.overview;
      imdbRating = traktResult.value.ids?.imdb ? traktResult.value.rating?.toFixed(1) : null;
    } else if (omdbResult.status === 'fulfilled' && omdbResult.value) {
      finalOverview = omdbResult.value.overview || finalOverview;
      imdbRating = omdbResult.value.imdbRating;
    }
}

  const movieRating = extractMovieRating(movie);

  return (
    <DynamicThemeProvider imageUrl={posterUrl}>
    <div className="min-h-screen bg-[var(--md-sys-color-background)] pb-32">
      {/* Hero Section */}
      <div className="relative h-72 w-full">
        <Image
          src={backdropUrl}
          alt={movie.title}
          fill
          className="object-cover"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-[var(--background)]/40 text-[var(--md-sys-color-primary)]-foreground/30" />
        
        <BackButton className="absolute top-safe-pt mt-4 left-4 p-2 bg-[var(--md-sys-color-surface-container-highest)] rounded-full backdrop-blur-sm text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container-highest)]/80 transition-colors" />
      </div>

      <div className="px-4 -mt-20 relative z-10 flex gap-4">
        {/* Poster */}
        <div className="w-28 h-40 flex-shrink-0 rounded-lg overflow-hidden border border-border shadow-2xl relative bg-[var(--md-sys-color-surface-container)]">
          <Image src={posterUrl} alt={movie.title} fill className="object-cover" priority />
        </div>
        
        {/* Title and Info */}
        <div className="pt-8 flex flex-col justify-end pb-2 min-w-0">
          <h1 className="text-2xl font-black text-[var(--md-sys-color-on-surface)] leading-tight truncate">{movie.title}</h1>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-2 text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
            <span className="flex items-center gap-1 text-[var(--md-sys-color-primary)]">
              <Star className="w-4 h-4 fill-current" />
              {movie.vote_average.toFixed(1)}
              {imdbRating && ` • IMDb ${imdbRating}`}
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
            <span>{movie.release_date?.split('-')[0]}</span>
            {movie.runtime > 0 && (
              <>
                <span>•</span>
                <span>{formatRuntime(movie.runtime)}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Genre Pills */}
      {movie.genres && movie.genres.length > 0 && (
        <div className="px-4 mt-4 flex flex-wrap gap-2">
          {movie.genres.map((genre: any) => (
            <Link
              key={genre.id}
              href={`/discover?genre=${genre.id}`}
              className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] bg-[var(--md-sys-color-surface-container-highest)]/60 hover:bg-[var(--md-sys-color-primary)]/20 hover:text-[var(--md-sys-color-primary)] border border-border/50 px-3 py-1 rounded-full transition-colors"
            >
              {genre.name}
            </Link>
          ))}
        </div>
      )}

      {/* Action Buttons */}
      <div className="px-4 mt-6 flex gap-3">
        <WatchlistButton show={{
          id: movie.id,
          name: movie.title,
          poster_path: movie.poster_path,
          backdrop_path: movie.backdrop_path,
          number_of_seasons: 0,
          number_of_episodes: 1, // Movies are 1 "episode"
          type: 'movie',
          runtime: movie.runtime || 120,
          genres: movie.genres || []
        }} />
        <SaveToListButton showId={movie.id} />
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

      {/* Progress */}
      <ShowProgress showId={movie.id} totalEpisodes={1} />

      {/* Where to Watch */}
      <div className="px-4">
        <WatchProviders providersData={movie["watch/providers"]} />
      </div>

      {/* Box Office & Crew Specs */}
      <MovieSpecsCard movie={movie} />

      {/* User Review & Rating Journal */}
      <MovieReviewSection movieId={movie.id} movieTitle={movie.title} />

      {/* Overview */}
      <OverviewText initialText={finalOverview} language={movie.original_language} type="movie" title={movie.title} />

      {/* Trivia & Iconic Quotes */}


      {/* Franchise Collection Progress */}
      {movie.belongs_to_collection && (
        <MovieCollectionCard collectionId={movie.belongs_to_collection.id} currentMovieId={movie.id} />
      )}

      {/* Photos & Videos */}
      <MediaGallery 
        videos={movie.videos?.results} 
        images={movie.images?.backdrops?.slice(0, 8)} 
      />

      {/* Cast (Horizontal Scroll) */}
      {movie.credits?.cast?.length > 0 && (
        <div className="mt-8">
          <h3 className="text-[18px] font-medium text-[var(--md-sys-color-on-surface)] px-4 mb-4">Cast</h3>
          <div className="flex overflow-x-auto gap-3 px-4 snap-x snap-mandatory hide-scrollbar">
            {movie.credits.cast.slice(0, 10).map((actor: any) => (
              <Link href={`/person/${actor.id}`} key={actor.id} className="flex-shrink-0 w-28 snap-start group">
                <div className="w-full aspect-[2/3] rounded-[var(--radius-xl)] overflow-hidden relative mb-2 bg-[var(--md-sys-color-surface-container-high)] shadow-sm">
                  {actor.profile_path ? (
                    <Image src={getImageUrl(actor.profile_path, 'w500')} alt={actor.name} fill className="object-cover transition-transform duration-[var(--motion-duration-long2)] group-hover:scale-105" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)]">
                      <span className="material-symbols-rounded text-[32px]">person</span>
                    </div>
                  )}
                </div>
                <p className="text-[12px] font-medium text-[var(--md-sys-color-on-surface)] truncate leading-tight transition-colors">{actor.name}</p>
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate leading-tight mt-0.5">{actor.character}</p>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Movie & Critic Reviews */}
      <ShowComments id={movie.id} type="movie" title={movie.title} />

      {/* Similar Movies */}
      {similarMovies.length > 0 && (
        <div className="mt-8">
          <h3 className="text-lg font-bold text-[var(--md-sys-color-on-surface)] px-4 mb-3">Similar Movies</h3>
          <div className="flex overflow-x-auto gap-4 px-4 pb-4 snap-x snap-mandatory hide-scrollbar">
            {similarMovies.slice(0, 10).map((similarMovie: any) => (
              <ShowCard key={similarMovie.id} show={{...similarMovie, media_type: 'movie'}} />
            ))}
          </div>
        </div>
      )}
    </div>
    </DynamicThemeProvider>
  );
}
