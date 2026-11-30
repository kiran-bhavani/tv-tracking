import { NextRequest, NextResponse } from 'next/server';
import ytpl from 'ytpl';

export async function GET(request: NextRequest) {
  const playlistId = request.nextUrl.searchParams.get('id')?.trim();
  if (!playlistId || !/^[a-zA-Z0-9_-]{8,128}$/.test(playlistId)) {
    return NextResponse.json({ error: 'Invalid playlist ID' }, { status: 400 });
  }

  try {
    const playlist = await ytpl(playlistId, { limit: 300 });
    const videos = (playlist.items || []).map((item, index) => ({
      id: item.id,
      title: item.title,
      thumbnail: item.bestThumbnail?.url || item.thumbnails?.[0]?.url || '',
      author: item.author?.name || playlist.author?.name || 'YouTube',
      duration: item.duration || '',
      index: typeof item.index === 'number' ? item.index - 1 : index,
    }));

    return NextResponse.json(
      {
        id: playlist.id,
        title: playlist.title,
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
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Unable to load playlist items', videos: [] },
      { status: 502 }
    );
  }
}
