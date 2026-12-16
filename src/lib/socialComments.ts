"use client";

import { getShowReviews, getMovieReviews } from './tmdb-client';

export interface SocialComment {
  id: string;
  author: string;
  avatar?: string;
  platform: 'trakt' | 'tmdb' | 'serializd';
  comment: string;
  rating?: number;
  isSpoiler: boolean;
  likes: number;
  createdAt: string;
  serializdUrl?: string;
}

export async function fetchSocialComments(
  type: 'show' | 'movie' | 'episode',
  title: string,
  id: number,
  season?: number,
  episode?: number
): Promise<SocialComment[]> {
  const comments: SocialComment[] = [];

  // 1. Fetch Trakt comments via Edge-cached server proxy (keeps TRAKT_CLIENT_ID private)
  if (id > 0) {
    try {
      const params = new URLSearchParams({
        source: 'trakt',
        type,
        tmdbId: String(id),
      });
      if (type === 'episode' && season !== undefined && episode !== undefined) {
        params.set('season', String(season));
        params.set('episode', String(episode));
      }
      const res = await fetch(`/api/community?${params.toString()}`, {
        signal: AbortSignal.timeout(7000),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data?.comments)) {
          comments.push(...data.comments);
        }
      }
    } catch (err) {
      console.error("Trakt proxy comments error:", err);
    }
  }

  // 2. Fallback to genuine TMDB reviews when Trakt returns few results (only for show/movie, not episode)
  if (id > 0 && type !== 'episode' && comments.length < 5) {
    try {
      const tmdbData = type === 'movie' ? await getMovieReviews(id) : await getShowReviews(id);
      const tmdbResults = tmdbData?.results || [];

      tmdbResults.forEach((item: any) => {
        if (!comments.some((c) => c.comment === item.content)) {
          comments.push({
            id: `tmdb_social_${item.id}`,
            author: item.author || 'Reviewer',
            avatar: item.author_details?.avatar_path
              ? item.author_details.avatar_path.startsWith('/https')
                ? item.author_details.avatar_path.slice(1)
                : `https://image.tmdb.org/t/p/w200${item.author_details.avatar_path}`
              : undefined,
            platform: 'tmdb',
            comment: item.content && item.content.length > 500 ? `${item.content.substring(0, 500)}...` : item.content,
            rating: item.author_details?.rating || undefined,
            isSpoiler: false,
            likes: item.author_details?.rating ? item.author_details.rating * 2 : 0,
            createdAt: item.created_at || new Date().toISOString(),
          });
        }
      });
    } catch (err) {
      console.error("Failed to fetch TMDB reviews for social fallback:", err);
    }
  }

  return comments;
}
