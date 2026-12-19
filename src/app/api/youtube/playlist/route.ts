import { NextRequest, NextResponse } from 'next/server';
import ytpl from 'ytpl';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

function safeHttps(url: unknown): string {
  if (typeof url !== 'string') return '';
  return url.startsWith('https://') ? url.slice(0, 1000) : '';
}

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

export async function GET(request: NextRequest) {
  const rl = checkRateLimit(`ytpl:${getClientIp(request.headers)}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests', videos: [] }, { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } });
  }

  const playlistId = request.nextUrl.searchParams.get('id')?.trim();
  if (!playlistId || !/^[a-zA-Z0-9_-]{8,128}$/.test(playlistId)) {
    return NextResponse.json({ error: 'Invalid playlist ID' }, { status: 400 });
  }

  try {
    const playlist = await withTimeout(ytpl(playlistId, { limit: 150 }), 8000);
    const videos = (playlist.items || []).map((item, index) => ({
      id: item.id,
      title: String(item.title || '').slice(0, 200),
      thumbnail: safeHttps(item.bestThumbnail?.url || item.thumbnails?.[0]?.url),
      author: String(item.author?.name || playlist.author?.name || 'YouTube').slice(0, 120),
      duration: String(item.duration || '').slice(0, 24),
      index: typeof item.index === 'number' ? item.index - 1 : index,
    }));

    return NextResponse.json(
      {
        id: playlist.id,
        title: String(playlist.title || '').slice(0, 200),
        total: playlist.estimatedItemCount || videos.length,
        videos,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'public, s-maxage=21600, stale-while-revalidate=43200',
        },
      }
    );
  } catch {
    return NextResponse.json(
      { error: 'Unable to load playlist items', videos: [] },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
