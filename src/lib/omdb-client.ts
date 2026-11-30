"use client";

import { cacheManager } from './cache';

export interface OmdbEpisodeData {
  overview: string | null;
  imdbRating: string | null;
}

const OMDB_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export async function fetchOmdbEpisodeDetails(
  showName: string,
  seasonNumber: number,
  episodeNumber: number
): Promise<OmdbEpisodeData | null> {
  if (!showName.trim()) return null;
  const cacheKey = `omdb_ep_${showName.toLowerCase().trim()}_s${seasonNumber}e${episodeNumber}`;
  const cached = cacheManager.get<OmdbEpisodeData | { none: true }>(cacheKey);
  if (cached) return 'none' in cached ? null : cached;

  try {
    const params = new URLSearchParams({
      t: showName.trim(),
      season: String(seasonNumber),
      episode: String(episodeNumber),
    });
    const res = await fetch(`/api/omdb?${params.toString()}`, {
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as OmdbEpisodeData | null;
    cacheManager.set(cacheKey, data ?? { none: true }, OMDB_CACHE_TTL_MS);
    return data;
  } catch (error) {
    console.error("OMDb episode proxy error:", error);
    return null;
  }
}

export async function fetchOmdbDetails(
  title: string,
  type: 'movie' | 'tv'
): Promise<OmdbEpisodeData | null> {
  if (!title.trim()) return null;
  const cacheKey = `omdb_${type}_${title.toLowerCase().trim()}`;
  const cached = cacheManager.get<OmdbEpisodeData | { none: true }>(cacheKey);
  if (cached) return 'none' in cached ? null : cached;

  try {
    const params = new URLSearchParams({
      t: title.trim(),
      type: type === 'movie' ? 'movie' : 'series',
    });
    const res = await fetch(`/api/omdb?${params.toString()}`, {
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as OmdbEpisodeData | null;
    cacheManager.set(cacheKey, data ?? { none: true }, OMDB_CACHE_TTL_MS);
    return data;
  } catch (error) {
    console.error("OMDb title proxy error:", error);
    return null;
  }
}
