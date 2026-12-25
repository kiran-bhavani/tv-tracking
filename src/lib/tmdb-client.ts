"use client";

import { cacheManager } from './cache';

const inFlightRequests = new Map<string, Promise<any>>();
const CLIENT_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

function isCacheableReadPath(path: string): boolean {
  return (
    path.includes('/season/') ||
    path.startsWith('/discover/') ||
    path.startsWith('/genre/') ||
    path.startsWith('/watch/providers/') ||
    path.startsWith('/trending/') ||
    path.startsWith('/collection/') ||
    /^\/(tv|movie)\/\d+/.test(path)
  );
}

/**
 * Fetch TMDB payloads through our Edge-cached `/api/tmdb` proxy with L1 localStorage LRU
 * and in-flight deduplication to minimize Vercel Edge/Function calls.
 */
async function fetchTMDB(path: string) {
  if (isCacheableReadPath(path)) {
    const cached = cacheManager.get<any>(`tmdb_l1_${path}`);
    if (cached !== null) return cached;
  }

  const existing = inFlightRequests.get(path);
  if (existing) return existing;

  const promise = (async () => {
    const proxyRes = await fetch(`/api/tmdb?path=${encodeURIComponent(path)}`, {
      signal: AbortSignal.timeout(10000),
    });
    if (!proxyRes.ok) {
      throw new Error(`TMDB proxy failed for ${path}: ${proxyRes.status}`);
    }
    const json = await proxyRes.json();
    if (isCacheableReadPath(path) && json) {
      cacheManager.set(`tmdb_l1_${path}`, json, CLIENT_CACHE_TTL_MS);
    }
    return json;
  })().finally(() => {
    inFlightRequests.delete(path);
  });

  inFlightRequests.set(path, promise);
  return promise;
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

export async function searchMulti(query: string, page: number = 1) {
  return fetchTMDB(`/search/multi?query=${encodeURIComponent(query)}&include_adult=false&language=en-US&page=${page}`);
}

export const getShowCredits = async (id: string | number) => {
  return fetchTMDB(`/tv/${id}/credits`);
};

function upcomingWindow() {
  const today = new Date();
  const start = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const endDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 60);
  const end = `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, '0')}-${String(endDate.getDate()).padStart(2, '0')}`;
  return { start, end };
}

function toScheduleEntry(id: number, data: any, episode: any) {
  return {
    showId: id,
    showName: data.name,
    poster_path: data.poster_path,
    backdrop_path: data.backdrop_path,
    next_episode_to_air: episode,
  };
}

export const getUpcomingEpisodes = async (showIds: number[]) => {
  const uniqueIds = Array.from(new Set(showIds.filter((id) => Number.isInteger(id) && id > 0)));
  const results: Array<{
    showId: number;
    showName: string;
    poster_path?: string | null;
    next_episode_to_air: any;
  }> = [];
  const { start, end } = upcomingWindow();

  const CHUNK_SIZE = 6;
  for (let i = 0; i < uniqueIds.length; i += CHUNK_SIZE) {
    const chunk = uniqueIds.slice(i, i + CHUNK_SIZE);
    const settled = await Promise.allSettled(
      chunk.map(async (id) => {
        const cacheKey = `upcoming_eps_v3_${id}`;
        const cached = cacheManager.get<any[]>(cacheKey);
        if (cached !== null) return cached;

        const data = await fetchTMDB(`/tv/${id}`);
        const next = data?.next_episode_to_air;
        if (!next) {
          cacheManager.set(cacheKey, [], 30 * 60 * 1000);
          return [];
        }

        const seasonNumbers = new Set<number>([Number(next.season_number) || 1]);
        if (data?.last_episode_to_air?.season_number) {
          seasonNumbers.add(Number(data.last_episode_to_air.season_number));
        }

        const entries: any[] = [];
        for (const seasonNumber of seasonNumbers) {
          try {
            const season = await fetchTMDB(`/tv/${id}/season/${seasonNumber}`);
            for (const ep of season?.episodes || []) {
              const air = String(ep?.air_date || '').slice(0, 10);
              if (air && air >= start && air <= end) {
                entries.push(toScheduleEntry(id, data, ep));
              }
            }
          } catch {
            // Fall back to the next episode if season details fail
          }
        }

        const unique = entries.length > 0 ? entries : [toScheduleEntry(id, data, next)];
        unique.sort((a, b) =>
          String(a.next_episode_to_air.air_date).localeCompare(String(b.next_episode_to_air.air_date))
        );
        cacheManager.set(cacheKey, unique, 30 * 60 * 1000);
        return unique;
      })
    );
    for (const item of settled) {
      if (item.status === 'fulfilled' && Array.isArray(item.value)) {
        results.push(...item.value);
      }
    }
  }

  return results;
};

export async function getShowBasics(seriesId: string | number) {
  return fetchTMDB(`/tv/${seriesId}?language=en-US`);
}

export async function getShowDetails(seriesId: string | number) {
  return fetchTMDB(`/tv/${seriesId}?append_to_response=credits,similar,recommendations,videos,images,translations,watch/providers,content_ratings,keywords&include_image_language=en,null`);
}

export async function getShowExtras(seriesId: string | number) {
  return fetchTMDB(`/tv/${seriesId}?append_to_response=credits,similar,recommendations,videos,images,translations,keywords&include_image_language=en,null`);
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

export interface DiscoverExtraParams {
  maxRuntime?: number;
  minRuntime?: number;
  language?: string;
  dateGte?: string;
  dateLte?: string;
  monetization?: string;
}

export async function getDiscoverByGenre(
  type: 'tv' | 'movie', 
  genreId?: number, 
  page: number = 1, 
  minRating?: number, 
  sortBy: string = 'popularity.desc',
  year?: number,
  region?: string,
  watchProviderId?: string,
  extra?: DiscoverExtraParams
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
  if (extra?.maxRuntime) params.set('with_runtime.lte', String(extra.maxRuntime));
  if (extra?.minRuntime) params.set('with_runtime.gte', String(extra.minRuntime));
  if (extra?.language) params.set('with_original_language', extra.language);
  if (extra?.monetization) params.set('with_watch_monetization_types', extra.monetization);
  if (extra?.dateGte) {
    params.set(type === 'movie' ? 'primary_release_date.gte' : 'first_air_date.gte', extra.dateGte);
  }
  if (extra?.dateLte) {
    params.set(type === 'movie' ? 'primary_release_date.lte' : 'first_air_date.lte', extra.dateLte);
  }

  return fetchTMDB(`/discover/${type}?${params.toString()}`);
}


export async function getPersonDetails(personId: string | number) {
  return fetchTMDB(`/person/${personId}?append_to_response=combined_credits&language=en-US`);
}

export async function getMovieDetails(movieId: string | number) {
  return fetchTMDB(`/movie/${movieId}?append_to_response=credits,similar,recommendations,videos,images,translations,watch/providers,release_dates,keywords&include_image_language=en,null`);
}

export async function getMovieExtras(movieId: string | number) {
  return fetchTMDB(`/movie/${movieId}?append_to_response=credits,similar,recommendations,videos,images,translations,keywords&include_image_language=en,null`);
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

