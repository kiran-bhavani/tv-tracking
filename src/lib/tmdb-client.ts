"use client";

/**
 * Internal helper: fetch from TMDB with multi-tier fallback:
 * 1. Direct client fetch via api.tmdb.org (0 Vercel invocations, avoids ISP block on api.themoviedb.org)
 * 2. Direct client fetch via api.themoviedb.org
 * 3. Server-side Edge-cached fallback (/api/tmdb) for blocked networks, ISPs, or adblockers
 */
async function fetchTMDB(path: string) {
  const token = process.env.NEXT_PUBLIC_TMDB_API_TOKEN;

  // 1 & 2: Direct browser-to-TMDB calls (Zero Vercel server usage)
  if (token) {
    const domains = ['https://api.tmdb.org/3', 'https://api.themoviedb.org/3'];
    for (const domain of domains) {
      try {
        const res = await fetch(`${domain}${path}`, {
          method: 'GET',
          headers: {
            accept: 'application/json',
            Authorization: `Bearer ${token}`,
          },
        });
        if (res.ok) {
          return await res.json();
        }
      } catch {
        // Continue to next domain or server fallback on network/DNS/CORS error
      }
    }
  }

  // 3: Edge-cached server proxy fallback (immune to ISP/DNS blocks, uses server TMDB_API_TOKEN)
  try {
    const proxyRes = await fetch(`/api/tmdb?path=${encodeURIComponent(path)}`);
    if (proxyRes.ok) {
      return await proxyRes.json();
    }
  } catch (proxyError) {
    console.error(`Proxy fetch failed for ${path}:`, proxyError);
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
  return fetchTMDB(`/tv/${seriesId}?append_to_response=credits,similar,recommendations,videos,images,translations,watch/providers,content_ratings&include_image_language=en,null`);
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
  return fetchTMDB(`/movie/${movieId}?append_to_response=credits,similar,recommendations,videos,images,translations,watch/providers,release_dates&include_image_language=en,null`);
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

