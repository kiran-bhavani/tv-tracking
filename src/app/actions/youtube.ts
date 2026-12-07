"use server";

import ytSearch from 'yt-search';

export async function searchYouTubeVideos(query: string) {
  const safeQuery = typeof query === 'string' ? query.trim().slice(0, 140) : '';
  if (!safeQuery) return [];
  try {
    const r = await ytSearch(safeQuery);
    const videos = (r.videos || []).slice(0, 10).map((v: any) => ({
      id: v.videoId,
      title: v.title,
      thumbnail: v.thumbnail,
      timestamp: v.timestamp,
      author: v.author?.name || 'YouTube',
    }));
    return videos;
  } catch (error) {
    console.error("YouTube search error:", error);
    return [];
  }
}
