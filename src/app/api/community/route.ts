import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

function safeHttpsUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('https://')) return undefined;
  try {
    const u = new URL(trimmed);
    return u.protocol === 'https:' ? u.toString().slice(0, 1000) : undefined;
  } catch {
    return undefined;
  }
}

const SLUG_RE = /^[a-zA-Z0-9_-]{1,128}$/;

export async function GET(request: NextRequest) {
  const rl = checkRateLimit(`community:${getClientIp(request.headers)}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } });
  }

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
        return NextResponse.json({ posts: [], error: 'Upstream unavailable' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
      }
      const data = await res.json();
      const children = Array.isArray(data?.data?.children) ? data.data.children : [];
      const posts = children
        .map((c: any) => c?.data)
        .filter((p: any) => p && typeof p.title === 'string' && p.title.length > 0)
        .slice(0, 4)
        .map((p: any) => {
          const selfText = typeof p.selftext === 'string' ? p.selftext : '';
          const rawBody = selfText.length > 20 ? selfText : String(p.title);
          return {
            id: `reddit_${String(p.id || '').slice(0, 32)}`,
            author: `u/${typeof p.author === 'string' ? p.author.slice(0, 40) : 'Redditor'} (r/${typeof p.subreddit === 'string' ? p.subreddit.slice(0, 40) : 'television'})`,
            avatar: 'https://www.redditstatic.com/shnooful.png',
            source: 'Reddit',
            text: rawBody.length > 250 ? `${rawBody.slice(0, 250)}...` : rawBody,
            isSpoiler: Boolean(p.spoiler),
            score: typeof p.score === 'number' && Number.isFinite(p.score) ? p.score : 0,
          };
        });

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
      return NextResponse.json({ posts: [], error: 'Upstream error' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
    }
  }

  if (source === 'trakt') {
    const traktClientId = process.env.TRAKT_CLIENT_ID;
    const type = sp.get('type');
    const tmdbId = sp.get('tmdbId');
    const season = sp.get('season');
    const episode = sp.get('episode');

    if (!traktClientId) {
      return NextResponse.json({ comments: [], error: 'Service unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
    }
    if (!tmdbId || !/^\d{1,10}$/.test(tmdbId)) {
      return NextResponse.json({ comments: [], error: 'Invalid tmdbId' }, { status: 400 });
    }
    if (type === 'episode' && (!season || !episode || !/^\d{1,3}$/.test(season) || !/^\d{1,4}$/.test(episode))) {
      return NextResponse.json({ comments: [], error: 'Invalid season or episode' }, { status: 400 });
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
        return NextResponse.json({ comments: [], error: 'Upstream error' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
      }
      const searchJson = await searchRes.json();
      const first = Array.isArray(searchJson) ? searchJson[0] : null;
      const rawSlug = String(first?.[traktType]?.ids?.slug || first?.[traktType]?.ids?.trakt || '');
      if (!rawSlug || !SLUG_RE.test(rawSlug)) {
        return NextResponse.json({ comments: [] }, { status: 200, headers: { 'Cache-Control': 'public, s-maxage=3600' } });
      }
      const safeSlug = encodeURIComponent(rawSlug);

      let endpoint = '';
      if (type === 'movie') {
        endpoint = `https://api.trakt.tv/movies/${safeSlug}/comments/trending`;
      } else if (type === 'episode') {
        endpoint = `https://api.trakt.tv/shows/${safeSlug}/seasons/${season}/episodes/${episode}/comments/trending`;
      } else {
        endpoint = `https://api.trakt.tv/shows/${safeSlug}/comments/trending`;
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
        return NextResponse.json({ comments: [], error: 'Upstream error' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
      }
      const data = await commentsRes.json();
      const comments = (Array.isArray(data) ? data : [])
        .slice(0, 8)
        .map((item: any) => {
          const text = typeof item?.comment?.comment === 'string' ? item.comment.comment.slice(0, 1000) : '';
          return {
            id: `trakt_${String(item?.comment?.id || '').slice(0, 32)}`,
            author: typeof item?.user?.username === 'string' ? item.user.username.slice(0, 60) : 'Trakt Member',
            avatar: safeHttpsUrl(item?.user?.images?.avatar?.full),
            platform: 'trakt',
            comment: text,
            rating: typeof item?.comment?.user_rating === 'number' ? item.comment.user_rating : undefined,
            isSpoiler: Boolean(item?.comment?.spoiler),
            likes: typeof item?.comment?.likes === 'number' ? item.comment.likes : 0,
            createdAt: typeof item?.comment?.created_at === 'string' ? item.comment.created_at : new Date().toISOString(),
          };
        })
        .filter((c: any) => c.comment);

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
      return NextResponse.json({ comments: [], error: 'Upstream error' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
    }
  }

  return NextResponse.json({ error: 'Unsupported community source' }, { status: 400 });
}
