"use server";

import ytSearch from 'yt-search';

export async function searchYouTubeVideos(query: string) {
  try {
    const r = await ytSearch(query);
    const videos = r.videos.slice(0, 10).map((v: any) => ({
      id: v.videoId,
      title: v.title,
      thumbnail: v.thumbnail,
      timestamp: v.timestamp,
      author: v.author.name
    }));
    return videos;
  } catch (error) {
    console.error("YouTube search error:", error);
    return [];
  }
}
