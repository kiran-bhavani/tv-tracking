"use server";

import { unstable_cache } from 'next/cache';
import { verifyFirebaseIdToken } from '@/lib/firebase-server-auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { VIDEO_ID_RE, fetchVideoDetailsMap, fetchVideoDurations, safeYouTubeHttpsUrl } from '@/lib/youtube';
import {
  buildYouTubePlaylistUrl,
  buildYouTubeSearchQuery,
  buildYouTubeWatchUrl,
  formatSecondsToDuration,
  parseIsoDurationSeconds,
  scoreMovieCandidate,
  scorePlaylistCandidate,
  type YouTubeLinkMode,
} from '@/lib/youtubeLinks';

const PLAYLIST_ID_RE = /^[a-zA-Z0-9_-]{10,128}$/;

export interface YouTubeAutoLinkResult {
  id: string;
  kind: 'video' | 'playlist';
  url: string;
  title: string;
  channel: string;
  thumbnail: string;
  duration?: string;
  itemCount?: number;
  hasCaptions?: boolean;
  isHd?: boolean;
  score: number;
  reason: string;
}

const cachedSearch = unstable_cache(
  async (safeQuery: string) => {
    const apiKey = process.env.YOUTUBE_API_KEY;
    if (!apiKey) throw new Error('missing_api_key');

    const searchUrl = new URL('https://www.googleapis.com/youtube/v3/search');
    searchUrl.searchParams.set('part', 'snippet');
    searchUrl.searchParams.set('type', 'video');
    searchUrl.searchParams.set('maxResults', '10');
    searchUrl.searchParams.set('safeSearch', 'moderate');
    searchUrl.searchParams.set('q', safeQuery);
    searchUrl.searchParams.set('key', apiKey);

    const res = await fetch(searchUrl.toString(), {
      signal: AbortSignal.timeout(6000),
      next: { revalidate: 86400 },
    });
    if (!res.ok) {
      throw new Error(`yt_search_${res.status}`);
    }

    const data = await res.json();
    const items: any[] = Array.isArray(data?.items) ? data.items : [];
    const validIds = items
      .map((item) => String(item?.id?.videoId || ''))
      .filter((id) => VIDEO_ID_RE.test(id));

    const durationMap = await fetchVideoDurations(validIds, apiKey);

    return items
      .map((item) => {
        const videoId = String(item?.id?.videoId || '');
        if (!VIDEO_ID_RE.test(videoId)) return null;
        const snippet = item?.snippet || {};
        const thumb =
          snippet?.thumbnails?.medium?.url ||
          snippet?.thumbnails?.high?.url ||
          snippet?.thumbnails?.default?.url ||
          '';
        return {
          id: videoId,
          title: String(snippet?.title || '').slice(0, 200),
          thumbnail: safeYouTubeHttpsUrl(thumb),
          timestamp: (durationMap.get(videoId) || '').slice(0, 24),
          author: String(snippet?.channelTitle || 'YouTube').slice(0, 120),
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .slice(0, 10);
  },
  ['yt-data-api-v3-search-v3'],
  { revalidate: 86400 }
);

export async function searchYouTubeVideos(query: string, idToken?: string | null) {
  const safeQuery = typeof query === 'string' ? query.trim().slice(0, 140) : '';
  if (!safeQuery) return [];

  const uid = await verifyFirebaseIdToken(idToken);
  if (!uid) return [];

  const rl = checkRateLimit(`ytsearch:${uid}`, 15, 60_000);
  if (!rl.allowed) return [];

  if (!process.env.YOUTUBE_API_KEY) return [];

  try {
    return await cachedSearch(safeQuery);
  } catch {
    return [];
  }
}

const cachedFindLinks = unstable_cache(
  async (
    cacheKey: string,
    mediaType: 'tv' | 'movie',
    title: string,
    originalTitle: string,
    originalLanguage: string,
    year: string,
    runtimeMinutes: number,
    episodeCount: number,
    language: string,
    mode: YouTubeLinkMode
  ): Promise<YouTubeAutoLinkResult[]> => {
    void cacheKey;
    const apiKey = process.env.YOUTUBE_API_KEY;
    if (!apiKey) throw new Error('missing_api_key');

    const query = buildYouTubeSearchQuery({
      title,
      originalTitle: originalTitle || undefined,
      year: year || undefined,
      mediaType,
      language,
      originalLanguage: originalLanguage || undefined,
      mode,
    });

    const searchUrl = new URL('https://www.googleapis.com/youtube/v3/search');
    searchUrl.searchParams.set('part', 'snippet');
    searchUrl.searchParams.set('type', mediaType === 'movie' ? 'video' : 'playlist');
    searchUrl.searchParams.set('maxResults', '10');
    searchUrl.searchParams.set('safeSearch', 'moderate');
    searchUrl.searchParams.set('q', query);
    searchUrl.searchParams.set('key', apiKey);
    if (mediaType === 'movie') {
      searchUrl.searchParams.set('videoDuration', 'long');
      if (mode === 'sub') searchUrl.searchParams.set('videoCaption', 'closedCaption');
    }

    const res = await fetch(searchUrl.toString(), {
      signal: AbortSignal.timeout(7000),
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`yt_find_${res.status}`);
    }

    const data = await res.json();
    const items: any[] = Array.isArray(data?.items) ? data.items : [];

    if (mediaType === 'movie') {
      const validIds = items
        .map((item) => String(item?.id?.videoId || ''))
        .filter((id) => VIDEO_ID_RE.test(id));
      const metaMap = await fetchVideoDetailsMap(validIds, apiKey);

      return items
        .map((item): YouTubeAutoLinkResult | null => {
          const videoId = String(item?.id?.videoId || '');
          if (!VIDEO_ID_RE.test(videoId)) return null;
          const meta = metaMap.get(videoId);
          if (!meta) return null;
          const durationSeconds = parseIsoDurationSeconds(meta.durationIso);
          const snippet = item?.snippet || {};
          const candidateTitle = String(snippet?.title || '').slice(0, 200);
          const scored = scoreMovieCandidate({
            candidateTitle,
            candidateDescription: String(snippet?.description || ''),
            durationSeconds,
            hasCaptions: meta.hasCaptions,
            isHd: meta.isHd,
            title,
            originalTitle: originalTitle || undefined,
            year: year || undefined,
            runtimeMinutes: runtimeMinutes > 0 ? runtimeMinutes : undefined,
            language,
            mode,
          });
          if (!scored.accepted) return null;
          const thumb =
            snippet?.thumbnails?.medium?.url ||
            snippet?.thumbnails?.high?.url ||
            snippet?.thumbnails?.default?.url ||
            '';
          return {
            id: videoId,
            kind: 'video',
            url: buildYouTubeWatchUrl(videoId),
            title: candidateTitle,
            channel: String(snippet?.channelTitle || 'YouTube').slice(0, 120),
            thumbnail: safeYouTubeHttpsUrl(thumb),
            duration: formatSecondsToDuration(durationSeconds),
            hasCaptions: meta.hasCaptions,
            isHd: meta.isHd,
            score: scored.score,
            reason: scored.reason,
          };
        })
        .filter((x): x is YouTubeAutoLinkResult => x !== null)
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);
    }

    // TV Shows -> Playlists (1 quota unit batch playlists.list lookup)
    const playlistIds = [...new Set(
      items
        .map((item) => String(item?.id?.playlistId || ''))
        .filter((id) => PLAYLIST_ID_RE.test(id))
    )];
    if (playlistIds.length === 0) return [];

    const plUrl = new URL('https://www.googleapis.com/youtube/v3/playlists');
    plUrl.searchParams.set('part', 'snippet,contentDetails');
    plUrl.searchParams.set('id', playlistIds.join(','));
    plUrl.searchParams.set('key', apiKey);
    const plRes = await fetch(plUrl.toString(), {
      signal: AbortSignal.timeout(6000),
      cache: 'no-store',
    });
    if (!plRes.ok) {
      throw new Error(`yt_playlists_${plRes.status}`);
    }
    const plData = await plRes.json();
    const plItems: any[] = Array.isArray(plData?.items) ? plData.items : [];

    return plItems
      .map((pl): YouTubeAutoLinkResult | null => {
        const playlistId = String(pl?.id || '');
        if (!PLAYLIST_ID_RE.test(playlistId)) return null;
        const snippet = pl?.snippet || {};
        const itemCount = Number(pl?.contentDetails?.itemCount) || 0;
        const candidateTitle = String(snippet?.title || '').slice(0, 200);
        const scored = scorePlaylistCandidate({
          candidateTitle,
          candidateDescription: String(snippet?.description || ''),
          itemCount,
          title,
          originalTitle: originalTitle || undefined,
          episodeCount: episodeCount > 0 ? episodeCount : undefined,
          averageRuntimeMinutes: runtimeMinutes > 0 ? runtimeMinutes : undefined,
          language,
          mode,
        });
        if (!scored.accepted) return null;
        const thumb =
          snippet?.thumbnails?.medium?.url ||
          snippet?.thumbnails?.high?.url ||
          snippet?.thumbnails?.default?.url ||
          '';
        return {
          id: playlistId,
          kind: 'playlist',
          url: buildYouTubePlaylistUrl(playlistId),
          title: candidateTitle,
          channel: String(snippet?.channelTitle || 'YouTube').slice(0, 120),
          thumbnail: safeYouTubeHttpsUrl(thumb),
          itemCount,
          score: scored.score,
          reason: scored.reason,
        };
      })
      .filter((x): x is YouTubeAutoLinkResult => x !== null)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  },
  ['yt-auto-link-v1'],
  { revalidate: 2592000 } // 30 days ("search once and link it")
);

export async function findYouTubeLinksAction(params: {
  mediaType: 'tv' | 'movie';
  tmdbId: number;
  title: string;
  originalTitle?: string;
  originalLanguage?: string;
  year?: string;
  runtimeMinutes?: number;
  episodeCount?: number;
  language: string;
  mode: YouTubeLinkMode;
  idToken?: string | null;
}): Promise<{ results: YouTubeAutoLinkResult[]; error?: string; requiresAuth?: boolean }> {
  const safeTitle = typeof params.title === 'string' ? params.title.trim().slice(0, 120) : '';
  if (!safeTitle || !Number.isInteger(params.tmdbId) || params.tmdbId <= 0) {
    return { results: [], error: 'Invalid media details.' };
  }

  const uid = await verifyFirebaseIdToken(params.idToken);
  if (!uid) {
    return { results: [], requiresAuth: true, error: 'Sign in to run smart YouTube link finder (or use Search YouTube App below for free).' };
  }

  const rl = checkRateLimit(`ytfind:${uid}`, 10, 60_000);
  if (!rl.allowed) {
    return { results: [], error: 'Too many lookups. Please wait a moment.' };
  }

  if (!process.env.YOUTUBE_API_KEY) {
    return { results: [], error: 'YouTube API key is not configured yet.' };
  }

  const safeLang = typeof params.language === 'string' ? params.language.toLowerCase().slice(0, 16) : 'original';
  const safeMode: YouTubeLinkMode =
    params.mode === 'sub' || params.mode === 'dub' ? params.mode : 'any';
  const cacheKey = `${params.mediaType}:${params.tmdbId}:${safeLang}:${safeMode}`;

  try {
    const results = await cachedFindLinks(
      cacheKey,
      params.mediaType,
      safeTitle,
      typeof params.originalTitle === 'string' ? params.originalTitle.trim().slice(0, 120) : '',
      typeof params.originalLanguage === 'string' ? params.originalLanguage.trim().slice(0, 12) : '',
      typeof params.year === 'string' && /^\d{4}$/.test(params.year) ? params.year : '',
      Number.isFinite(params.runtimeMinutes) ? Math.max(0, Math.min(600, Math.round(params.runtimeMinutes!))) : 0,
      Number.isFinite(params.episodeCount) ? Math.max(0, Math.min(5000, Math.round(params.episodeCount!))) : 0,
      safeLang,
      safeMode
    );
    return { results };
  } catch {
    return { results: [], error: 'Could not reach YouTube right now. Use Search YouTube App below.' };
  }
}
