// Server-only TMDB fetchers (do NOT add "use server" — client components must use /api/tmdb).

const BASE_URL = 'https://api.themoviedb.org/3';
const FALLBACK_BASE_URL = 'https://api.tmdb.org/3';

/**
 * Internal helper: fetch from TMDB server-side with path validation and fallback domain.
 */
async function fetchTMDB(path: string) {
  if (!path.startsWith('/') || path.includes('..') || path.includes('://')) {
    throw new Error(`Invalid TMDB path: ${path}`);
  }
  const token = process.env.TMDB_API_TOKEN;
  if (!token) {
    throw new Error('Missing TMDB_API_TOKEN in environment variables');
  }

  for (const base of [BASE_URL, FALLBACK_BASE_URL]) {
    try {
      const res = await fetch(`${base}${path}`, {
        method: 'GET',
        headers: {
          accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        signal: AbortSignal.timeout(4500),
        next: { revalidate: 86400 },
      });
      if (res.ok) return res.json();
      if (res.status === 404) throw new Error(`TMDB 404 for ${path}`);
    } catch (err: any) {
      if (err?.message?.includes('TMDB 404')) throw err;
    }
  }

  throw new Error(`TMDB fetch failed for ${path}`);
}

export async function getTrendingShows(timeWindow: 'day' | 'week' = 'week') {
  return fetchTMDB(`/trending/tv/${timeWindow}?language=en-US`);
}

export async function getTrendingMovies(timeWindow: 'day' | 'week' = 'week') {
  return fetchTMDB(`/trending/movie/${timeWindow}?language=en-US`);
}

export async function getPopularShows() {
  return fetchTMDB('/tv/popular?language=en-US&page=1');
}

export async function getPopularMovies() {
  return fetchTMDB('/movie/popular?language=en-US&page=1');
}

export async function searchMulti(query: string) {
  return fetchTMDB(`/search/multi?query=${encodeURIComponent(query)}&include_adult=false&language=en-US&page=1`);
}

export const getShowCredits = async (id: string | number) => {
  return fetchTMDB(`/tv/${id}/credits`);
};

export const getUpcomingEpisodes = async (showIds: number[]) => {
  const promises = showIds.map(async (id) => {
    const data = await fetchTMDB(`/tv/${id}`);
    if (data.next_episode_to_air) {
      return {
        showId: id,
        showName: data.name,
        poster_path: data.poster_path,
        next_episode_to_air: data.next_episode_to_air
      };
    }
    return null;
  });

  const results = await Promise.all(promises);
  return results.filter(Boolean) as any[];
};

export async function getShowDetails(seriesId: string | number) {
  return fetchTMDB(`/tv/${seriesId}?append_to_response=credits,similar,recommendations,videos,images,translations,watch/providers,content_ratings,keywords&include_image_language=en,null`);
}

export async function getSeasonDetails(seriesId: string | number, seasonNumber: string | number) {
  return fetchTMDB(`/tv/${seriesId}/season/${seasonNumber}`);
}

export async function getShowRecommendations(seriesId: string | number) {
  return fetchTMDB(`/tv/${seriesId}/recommendations?language=en-US&page=1`);
}

export async function getMovieRecommendations(movieId: string | number) {
  return fetchTMDB(`/movie/${movieId}/recommendations?language=en-US&page=1`);
}

export async function getGenres(type: 'tv' | 'movie' = 'tv') {
  return fetchTMDB(`/genre/${type}/list?language=en-US`);
}

export async function getDiscoverByGenre(
  type: 'tv' | 'movie', 
  genreId?: number, 
  page: number = 1, 
  minRating?: number, 
  sortBy: string = 'popularity.desc',
  year?: number,
  region?: string,
  watchProviderId?: string
) {
  let queryParams = `page=${page}&sort_by=${sortBy}&language=en-US`;
  if (genreId && genreId > 0) queryParams += `&with_genres=${genreId}`;
  if (minRating && minRating > 0) queryParams += `&vote_average.gte=${minRating}`;
  if (year && year > 0) {
    if (type === 'movie') queryParams += `&primary_release_year=${year}`;
    else queryParams += `&first_air_date_year=${year}`;
  }
  if (region) queryParams += `&watch_region=${region}`;
  if (watchProviderId) queryParams += `&with_watch_providers=${watchProviderId}`;
  
  return fetchTMDB(`/discover/${type}?${queryParams}`);
}


export async function getPersonDetails(personId: string | number) {
  return fetchTMDB(`/person/${personId}?append_to_response=combined_credits&language=en-US`);
}

export async function getMovieDetails(movieId: string | number) {
  return fetchTMDB(`/movie/${movieId}?append_to_response=credits,similar,recommendations,videos,images,translations,watch/providers,release_dates,keywords&include_image_language=en,null`);
}

export async function getEpisodeDetails(seriesId: string | number, seasonNumber: string | number, episodeNumber: string | number) {
  return fetchTMDB(`/tv/${seriesId}/season/${seasonNumber}/episode/${episodeNumber}?append_to_response=videos,images,translations&include_image_language=en,null`);
}

export async function getCollectionDetails(collectionId: string | number) {
  return fetchTMDB(`/collection/${collectionId}?language=en-US`);
}

export async function getShowReviews(id: string | number) {
  return fetchTMDB(`/tv/${id}/reviews`);
}

export async function getMovieReviews(id: string | number) {
  return fetchTMDB(`/movie/${id}/reviews`);
}

export async function getLocalWatchProviders(type: 'tv' | 'movie', region: string) {
  return fetchTMDB(`/watch/providers/${type}?language=en-US&watch_region=${region}`);
}

export async function getTrendingByRegion(type: 'tv' | 'movie', region: string) {
  return fetchTMDB(`/discover/${type}?language=en-US&sort_by=popularity.desc&watch_region=${region}&page=1`);
}

