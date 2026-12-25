// Server-only TMDB fetchers (do NOT add "use server" — client components must use /api/tmdb).

const BASE_URL = 'https://api.themoviedb.org/3';
const FALLBACK_BASE_URL = 'https://api.tmdb.org/3';

const ALLOWED_TMDB_PATH_RE =
  /^\/(tv|movie|person|search|discover|trending|configuration|watch\/providers|genre|collection)(\/[a-zA-Z0-9_.,-]+)*$/;

/**
 * Internal helper: fetch from TMDB server-side with strict path validation and fallback domain.
 */
async function fetchTMDB(path: string) {
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\') || path.includes('..') || path.includes('://')) {
    throw new Error(`Invalid TMDB path: ${path}`);
  }
  const parsed = new URL(`https://tmdb.invalid${path}`);
  const pathname = parsed.pathname.replace(/\/+$/, '') || '/';
  if (!ALLOWED_TMDB_PATH_RE.test(pathname)) {
    throw new Error(`Disallowed TMDB path: ${pathname}`);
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
  const uniqueIds = Array.from(new Set(showIds.filter((id) => Number.isInteger(id) && id > 0))).slice(0, 40);
  const results: any[] = [];
  const CHUNK_SIZE = 6;
  const today = new Date();
  const start = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const endDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 60);
  const end = `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, '0')}-${String(endDate.getDate()).padStart(2, '0')}`;

  for (let i = 0; i < uniqueIds.length; i += CHUNK_SIZE) {
    const chunk = uniqueIds.slice(i, i + CHUNK_SIZE);
    const settled = await Promise.allSettled(
      chunk.map(async (id) => {
        const data = await fetchTMDB(`/tv/${id}`);
        const next = data?.next_episode_to_air;
        if (!next) return [];
        const seasonNumber = Number(next.season_number) || 1;
        const entries: any[] = [];
        try {
          const season = await fetchTMDB(`/tv/${id}/season/${seasonNumber}`);
          for (const ep of season?.episodes || []) {
            const air = String(ep?.air_date || '').slice(0, 10);
            if (air && air >= start && air <= end) {
              entries.push({
                showId: id,
                showName: data.name,
                poster_path: data.poster_path,
                next_episode_to_air: ep,
              });
            }
          }
        } catch {
          // Keep the next-episode fallback below
        }
        return entries.length > 0
          ? entries
          : [{
              showId: id,
              showName: data.name,
              poster_path: data.poster_path,
              next_episode_to_air: next,
            }];
      })
    );
    for (const res of settled) {
      if (res.status === 'fulfilled' && Array.isArray(res.value)) results.push(...res.value);
    }
  }

  return results;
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
  const params = new URLSearchParams({
    page: String(Math.max(1, Math.min(500, Math.trunc(page) || 1))),
    sort_by: sortBy,
    language: 'en-US',
  });
  if (genreId && genreId > 0) params.set('with_genres', String(genreId));
  if (minRating && minRating > 0) params.set('vote_average.gte', String(minRating));
  if (year && year > 0) {
    params.set(type === 'movie' ? 'primary_release_year' : 'first_air_date_year', String(year));
  }
  if (region) params.set('watch_region', region);
  if (watchProviderId) params.set('with_watch_providers', watchProviderId);

  return fetchTMDB(`/discover/${type}?${params.toString()}`);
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
  return fetchTMDB(`/watch/providers/${type}?language=en-US&watch_region=${encodeURIComponent(region)}`);
}

export async function getTrendingByRegion(type: 'tv' | 'movie', region: string) {
  return fetchTMDB(`/discover/${type}?language=en-US&sort_by=popularity.desc&watch_region=${encodeURIComponent(region)}&page=1`);
}

