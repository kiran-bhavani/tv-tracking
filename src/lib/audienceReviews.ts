"use client";

import { getShowReviews, getMovieReviews } from './tmdb-client';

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

export async function fetchMetacriticCriticReviews(title: string, type: 'show' | 'movie', id?: number): Promise<AudienceComment[]> {
  if (!id) return [];
  try {
    const data = type === 'movie' ? await getMovieReviews(id) : await getShowReviews(id);
    const results = data?.results || [];
    if (results.length > 0) {
      return results.slice(0, 3).map((item: any) => {
        const ratingVal = item.author_details?.rating ? item.author_details.rating * 10 : undefined;
        return {
          id: `tmdb_review_${item.id}`,
          author: `${item.author || 'Reviewer'} (TMDB)`,
          avatar: item.author_details?.avatar_path
            ? item.author_details.avatar_path.startsWith('/https')
              ? item.author_details.avatar_path.slice(1)
              : `https://image.tmdb.org/t/p/w200${item.author_details.avatar_path}`
            : undefined,
          source: 'TMDB' as const,
          text: item.content && item.content.length > 300 ? `${item.content.substring(0, 300)}...` : item.content,
          rating: ratingVal,
          isSpoiler: false,
          score: ratingVal,
          createdAt: item.created_at,
        };
      });
    }
  } catch (err) {
    console.error("Failed to load TMDB reviews:", err);
  }
  return [];
}
