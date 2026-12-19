"use server";

import ytSearch from 'yt-search';
import { unstable_cache } from 'next/cache';

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

const cachedSearch = unstable_cache(
  async (safeQuery: string) => {
    const r = await withTimeout(ytSearch(safeQuery), 6000);
    return (r.videos || []).slice(0, 10).map((v: any) => ({
      id: String(v.videoId || '').slice(0, 32),
      title: String(v.title || '').slice(0, 200),
      thumbnail: typeof v.thumbnail === 'string' && v.thumbnail.startsWith('https://') ? v.thumbnail.slice(0, 1000) : '',
      timestamp: String(v.timestamp || '').slice(0, 24),
      author: String(v.author?.name || 'YouTube').slice(0, 120),
    }));
  },
  ['yt-search-v1'],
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
