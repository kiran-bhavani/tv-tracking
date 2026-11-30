import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const source = sp.get('source');

  if (source === 'reddit') {
    const q = sp.get('q')?.trim().slice(0, 140);
    if (!q) {
      return NextResponse.json({ posts: [] }, { status: 400 });
    }

    try {
      const res = await fetch(
        `https://www.reddit.com/search.json?q=${encodeURIComponent(q)}&sort=relevance&limit=6`,
        {
          headers: { 'User-Agent': 'BingePulse/2.0 (web; Next.js Edge proxy)' },
          signal: AbortSignal.timeout(6000),
          next: { revalidate: 3600 },
        }
      );

      if (!res.ok) {
        return NextResponse.json({ posts: [] }, { status: 200 });
      }
      const data = await res.json();
      const children = Array.isArray(data?.data?.children) ? data.data.children : [];
      const posts = children
        .map((c: any) => c?.data)
        .filter((p: any) => p && p.title)
        .slice(0, 4)
        .map((p: any) => ({
          id: `reddit_${p.id}`,
          author: `u/${p.author || 'Redditor'} (r/${p.subreddit || 'television'})`,
          avatar: 'https://www.redditstatic.com/shnooful.png',
          source: 'Reddit',
          text:
            p.selftext && p.selftext.length > 20
              ? p.selftext.length > 250
                ? `${p.selftext.slice(0, 250)}...`
                : p.selftext
              : p.title,
          isSpoiler: Boolean(p.spoiler),
          score: p.score || 0,
        }));

      return NextResponse.json(
        { posts },
        {
          status: 200,
          headers: {
            'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200',
          },
        }
      );
    } catch {
      return NextResponse.json({ posts: [] }, { status: 200 });
    }
  }

  if (source === 'trakt') {
    const traktClientId = process.env.TRAKT_CLIENT_ID;
    const type = sp.get('type');
    const tmdbId = sp.get('tmdbId');
    const season = sp.get('season');
    const episode = sp.get('episode');

    if (!traktClientId || !tmdbId || !/^\d{1,10}$/.test(tmdbId)) {
      return NextResponse.json({ comments: [] }, { status: 200 });
    }

    try {
      const traktType = type === 'movie' ? 'movie' : 'show';
      const searchRes = await fetch(
        `https://api.trakt.tv/search/tmdb/${tmdbId}?type=${traktType}`,
        {
          headers: {
            'Content-Type': 'application/json',
            'trakt-api-version': '2',
            'trakt-api-key': traktClientId,
          },
          signal: AbortSignal.timeout(6000),
          next: { revalidate: 86400 },
        }
      );

      if (!searchRes.ok) {
        return NextResponse.json({ comments: [] }, { status: 200 });
      }
      const searchJson = await searchRes.json();
      const first = Array.isArray(searchJson) ? searchJson[0] : null;
      const slug = first?.[traktType]?.ids?.slug || first?.[traktType]?.ids?.trakt;
      if (!slug) {
        return NextResponse.json({ comments: [] }, { status: 200 });
      }

      let endpoint = '';
      if (type === 'movie') {
        endpoint = `https://api.trakt.tv/movies/${slug}/comments/trending`;
      } else if (type === 'episode' && season && episode && /^\d{1,3}$/.test(season) && /^\d{1,4}$/.test(episode)) {
        endpoint = `https://api.trakt.tv/shows/${slug}/seasons/${season}/episodes/${episode}/comments/trending`;
      } else {
        endpoint = `https://api.trakt.tv/shows/${slug}/comments/trending`;
      }

      const commentsRes = await fetch(endpoint, {
        headers: {
          'Content-Type': 'application/json',
          'trakt-api-version': '2',
          'trakt-api-key': traktClientId,
        },
        signal: AbortSignal.timeout(6000),
        next: { revalidate: 3600 },
      });

      if (!commentsRes.ok) {
        return NextResponse.json({ comments: [] }, { status: 200 });
      }
      const data = await commentsRes.json();
      const comments = (Array.isArray(data) ? data : []).slice(0, 8).map((item: any) => ({
        id: `trakt_${item.comment?.id}`,
        author: item.user?.username || 'Trakt Member',
        avatar: item.user?.images?.avatar?.full,
        platform: 'trakt',
        comment: item.comment?.comment || '',
        rating: item.comment?.user_rating,
        isSpoiler: Boolean(item.comment?.spoiler),
        likes: item.comment?.likes || 0,
        createdAt: item.comment?.created_at || new Date().toISOString(),
      })).filter((c: any) => c.comment);

      return NextResponse.json(
        { comments },
        {
          status: 200,
          headers: {
            'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200',
          },
        }
      );
    } catch {
      return NextResponse.json({ comments: [] }, { status: 200 });
    }
  }

  return NextResponse.json({ error: 'Unsupported community source' }, { status: 400 });
}
