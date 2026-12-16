"use client";

export interface AudienceComment {
  id: string;
  author: string;
  avatar?: string;
  source: 'Reddit' | 'TMDB';
  text: string;
  rating?: number;
  isSpoiler: boolean;
  score?: number;
  createdAt?: string;
}

export async function fetchRedditComments(title: string, season?: number, episode?: number): Promise<AudienceComment[]> {
  try {
    const queryTerm = season && episode ? `${title} Season ${season} Episode ${episode}` : title;
    const res = await fetch(`/api/community?source=reddit&q=${encodeURIComponent(queryTerm)}`, {
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.posts) ? data.posts : [];
  } catch (err) {
    console.error("Reddit proxy error:", err);
    return [];
  }
}
