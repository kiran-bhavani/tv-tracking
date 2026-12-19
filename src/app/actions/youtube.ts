"use server";

import { unstable_cache } from 'next/cache';
import { headers } from 'next/headers';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { VIDEO_ID_RE, fetchVideoDurations, safeYouTubeHttpsUrl } from '@/lib/youtube';

const cachedSearch = unstable_cache(
  async (safeQuery: string) => {
    const apiKey = process.env.YOUTUBE_API_KEY;
    if (!apiKey) return [];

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
    if (!res.ok) return [];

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
  ['yt-data-api-v3-search-v2'],
  { revalidate: 86400 }
);

export async function searchYouTubeVideos(query: string) {
  const safeQuery = typeof query === 'string' ? query.trim().slice(0, 140) : '';
  if (!safeQuery) return [];

  try {
    const hdrs = await headers();
    const rl = checkRateLimit(`ytsearch:${getClientIp(hdrs)}`, 15, 60_000);
    if (!rl.allowed) return [];
  } catch {
    // Allow fallback when called outside request context
  }

  try {
    return await cachedSearch(safeQuery);
  } catch {
    return [];
  }
}
