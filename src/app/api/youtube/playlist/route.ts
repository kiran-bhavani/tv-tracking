import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { VIDEO_ID_RE, fetchVideoDurations, safeYouTubeHttpsUrl } from '@/lib/youtube';

const MAX_PLAYLIST_ITEMS = 150;

export async function GET(request: NextRequest) {
  const rl = checkRateLimit(`ytpl:${getClientIp(request.headers)}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Too many requests', videos: [] },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  const playlistId = request.nextUrl.searchParams.get('id')?.trim();
  if (!playlistId || !/^[a-zA-Z0-9_-]{8,128}$/.test(playlistId)) {
    return NextResponse.json({ error: 'Invalid playlist ID', videos: [] }, { status: 400 });
  }

  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: 'YouTube playlist API is not configured', videos: [] },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  try {
    // 1. Fetch playlist title & total item count (1 quota unit)
    const metaUrl = new URL('https://www.googleapis.com/youtube/v3/playlists');
    metaUrl.searchParams.set('part', 'snippet,contentDetails');
    metaUrl.searchParams.set('id', playlistId);
    metaUrl.searchParams.set('key', apiKey);

    const metaRes = await fetch(metaUrl.toString(), {
      signal: AbortSignal.timeout(6000),
      next: { revalidate: 21600 },
    });
    if (!metaRes.ok) {
      return NextResponse.json(
        { error: 'Unable to load playlist metadata', videos: [] },
        { status: metaRes.status === 404 ? 404 : 502, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const metaData = await metaRes.json();
    const playlistMeta = Array.isArray(metaData?.items) ? metaData.items[0] : null;
    if (!playlistMeta) {
      return NextResponse.json({ error: 'Playlist not found', videos: [] }, { status: 404 });
    }

    const playlistTitle = String(playlistMeta?.snippet?.title || '').slice(0, 200);
    const playlistAuthor = String(playlistMeta?.snippet?.channelTitle || 'YouTube').slice(0, 120);
    const totalCount = Number(playlistMeta?.contentDetails?.itemCount) || 0;

    // 2. Paginate playlistItems.list up to MAX_PLAYLIST_ITEMS (1 quota unit per 50 items)
    const rawItems: any[] = [];
    let pageToken = '';
    let isPartial = false;
    while (rawItems.length < MAX_PLAYLIST_ITEMS) {
      const itemsUrl = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
      itemsUrl.searchParams.set('part', 'snippet,contentDetails');
      itemsUrl.searchParams.set('playlistId', playlistId);
      itemsUrl.searchParams.set('maxResults', '50');
      itemsUrl.searchParams.set('key', apiKey);
      if (pageToken) itemsUrl.searchParams.set('pageToken', pageToken);

      const itemsRes = await fetch(itemsUrl.toString(), {
        signal: AbortSignal.timeout(6000),
        next: { revalidate: 21600 },
      });
      if (!itemsRes.ok) {
        isPartial = true;
        break;
      }

      const itemsData = await itemsRes.json();
      const pageItems = Array.isArray(itemsData?.items) ? itemsData.items : [];
      rawItems.push(...pageItems);

      pageToken = typeof itemsData?.nextPageToken === 'string' ? itemsData.nextPageToken : '';
      if (!pageToken || pageItems.length === 0) break;
    }

    const validEntries = rawItems
      .slice(0, MAX_PLAYLIST_ITEMS)
      .map((item, idx) => {
        const videoId = String(item?.contentDetails?.videoId || item?.snippet?.resourceId?.videoId || '');
        if (!VIDEO_ID_RE.test(videoId)) return null;
        const snippet = item?.snippet || {};
        const thumb =
          snippet?.thumbnails?.medium?.url ||
          snippet?.thumbnails?.high?.url ||
          snippet?.thumbnails?.default?.url ||
          '';
        return {
          id: videoId,
          title: String(snippet?.title || '').slice(0, 200),
          thumbnail: safeYouTubeHttpsUrl(thumb),
          author: String(snippet?.videoOwnerChannelTitle || snippet?.channelTitle || playlistAuthor).slice(0, 120),
          index: typeof snippet?.position === 'number' ? snippet.position : idx,
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

    // 3. Batch-fetch video durations (1 quota unit per 50 videos)
    const durationMap = await fetchVideoDurations(
      validEntries.map((v) => v.id),
      apiKey
    );

    const videos = validEntries.map((v) => ({
      ...v,
      duration: (durationMap.get(v.id) || '').slice(0, 24),
    }));

    return NextResponse.json(
      {
        id: playlistId,
        title: playlistTitle,
        total: totalCount || videos.length,
        videos,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': isPartial
            ? 'no-store'
            : 'public, s-maxage=21600, stale-while-revalidate=43200',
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
