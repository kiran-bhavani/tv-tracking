"use server";

import { unstable_cache } from 'next/cache';

function formatIsoDuration(iso: string): string {
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return '';
  const h = Number(match[1] || 0);
  const m = Number(match[2] || 0);
  const s = Number(match[3] || 0);
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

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
      next: { revalidate: 3600 },
    });
    if (!res.ok) return [];

    const data = await res.json();
    const items: any[] = Array.isArray(data?.items) ? data.items : [];
    const videoIds = items
      .map((item) => String(item?.id?.videoId || ''))
      .filter((id) => /^[a-zA-Z0-9_-]{6,20}$/.test(id));

    const durationMap = new Map<string, string>();
    if (videoIds.length > 0) {
      try {
        const detailsUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
        detailsUrl.searchParams.set('part', 'contentDetails');
        detailsUrl.searchParams.set('id', videoIds.join(','));
        detailsUrl.searchParams.set('key', apiKey);
        const detRes = await fetch(detailsUrl.toString(), {
          signal: AbortSignal.timeout(4000),
          next: { revalidate: 3600 },
        });
        if (detRes.ok) {
          const detData = await detRes.json();
          for (const d of Array.isArray(detData?.items) ? detData.items : []) {
            if (d?.id && typeof d?.contentDetails?.duration === 'string') {
              durationMap.set(String(d.id), formatIsoDuration(d.contentDetails.duration));
            }
          }
        }
      } catch {
        // Duration lookup is optional
      }
    }

    return items.slice(0, 10).map((item) => {
      const videoId = String(item?.id?.videoId || '').slice(0, 32);
      const snippet = item?.snippet || {};
      const thumb =
        snippet?.thumbnails?.medium?.url ||
        snippet?.thumbnails?.high?.url ||
        snippet?.thumbnails?.default?.url ||
        '';
      return {
        id: videoId,
        title: String(snippet?.title || '').slice(0, 200),
        thumbnail: typeof thumb === 'string' && thumb.startsWith('https://') ? thumb.slice(0, 1000) : '',
        timestamp: (durationMap.get(videoId) || '').slice(0, 24),
        author: String(snippet?.channelTitle || 'YouTube').slice(0, 120),
      };
    });
  },
  ['yt-data-api-v3-search-v1'],
  { revalidate: 3600 }
);

export async function searchYouTubeVideos(query: string) {
  const safeQuery = typeof query === 'string' ? query.trim().slice(0, 140) : '';
  if (!safeQuery) return [];
  try {
    return await cachedSearch(safeQuery);
  } catch {
    return [];
  }
}
