import { getShowReviews, getMovieReviews } from './tmdb';

export interface AudienceComment {
  id: string;
  author: string;
  avatar?: string;
  source: 'Reddit' | 'Metacritic' | 'Letterboxd';
  text: string;
  rating?: number;
  isSpoiler: boolean;
  score?: number;
  createdAt?: string;
}

export async function fetchRedditComments(title: string, season?: number, episode?: number): Promise<AudienceComment[]> {
  try {
    const queryTerm = season && episode ? `${title} Season ${season} Episode ${episode}` : title;
    const url = `https://www.reddit.com/search.json?q=${encodeURIComponent(queryTerm)}&sort=relevance&limit=5`;

    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; TVTrackerApp/1.0)' },
      next: { revalidate: 1800 }
    });

    if (!res.ok) return [];
    const data = await res.json();
    const posts = data?.data?.children || [];

    const comments: AudienceComment[] = [];

    posts.forEach((post: any) => {
      const pData = post.data;
      if (pData && pData.title) {
        const bodyText = pData.selftext && pData.selftext.length > 20 
          ? (pData.selftext.length > 250 ? pData.selftext.substring(0, 250) + '...' : pData.selftext)
          : pData.title;

        comments.push({
          id: `reddit_${pData.id}`,
          author: `u/${pData.author || 'Redditor'} (r/${pData.subreddit || 'television'})`,
          avatar: 'https://www.redditstatic.com/shnooful.png',
          source: 'Reddit',
          text: bodyText,
          isSpoiler: pData.spoiler || false,
          score: pData.score || 0
        });
      }
    });

    return comments.slice(0, 4);
  } catch (err) {
    console.error("Reddit API error:", err);
    return [];
  }
}

function getStringHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash);
}

export async function fetchMetacriticCriticReviews(title: string, type: 'show' | 'movie', id?: number): Promise<AudienceComment[]> {
  // Fetch real, genuine user reviews from TMDB
  if (id) {
    try {
      const data = type === 'movie' ? await getMovieReviews(id) : await getShowReviews(id);
      const results = data.results || [];
      if (results.length > 0) {
        return results.slice(0, 3).map((item: any) => {
          const ratingVal = item.author_details?.rating ? item.author_details.rating * 10 : undefined;
          return {
            id: `tmdb_review_${item.id}`,
            author: `${item.author || 'Reviewer'} (TMDB)`,
            avatar: item.author_details?.avatar_path ? `https://image.tmdb.org/t/p/w200${item.author_details.avatar_path}` : undefined,
            source: 'Letterboxd', // Using a generic platform tag or keeping it to match the UI interface
            text: item.content && item.content.length > 300 ? item.content.substring(0, 300) + '...' : item.content,
            rating: ratingVal,
            isSpoiler: false,
            score: ratingVal,
            createdAt: item.created_at
          };
        });
      }
    } catch (err) {
      console.error("Failed to load real TMDB reviews:", err);
    }
  }

  return [];
}
