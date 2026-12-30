"use server";

import { unstable_cache } from 'next/cache';
import { verifyFirebaseIdToken } from '@/lib/firebase-server-auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { VIDEO_ID_RE, fetchVideoDurations, safeYouTubeHttpsUrl } from '@/lib/youtube';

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
