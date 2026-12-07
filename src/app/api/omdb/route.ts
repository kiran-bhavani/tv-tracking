import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const apiKey = process.env.OMDB_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: 'OMDb API key not configured' }, { status: 503 });
  }

  const sp = request.nextUrl.searchParams;
  const title = sp.get('t')?.trim();
  const imdbId = sp.get('i')?.trim();
  const type = sp.get('type')?.trim();
  const season = sp.get('season')?.trim();
  const episode = sp.get('episode')?.trim();

  if (!title && !imdbId) {
    return NextResponse.json({ error: 'Missing t or i parameter' }, { status: 400 });
  }

  const params = new URLSearchParams({ apikey: apiKey });
  if (imdbId && /^tt\d{5,12}$/.test(imdbId)) {
    params.set('i', imdbId);
  } else if (title) {
    params.set('t', title.slice(0, 120));
  } else {
    return NextResponse.json({ error: 'Invalid identifier' }, { status: 400 });
  }

  if (type === 'movie' || type === 'series') {
    params.set('type', type);
  }
  if (season && /^\d{1,3}$/.test(season)) {
    params.set('Season', season);
  }
  if (episode && /^\d{1,4}$/.test(episode)) {
    params.set('Episode', episode);
  }

  try {
    const res = await fetch(`https://www.omdbapi.com/?${params.toString()}`, {
      signal: AbortSignal.timeout(6000),
      next: { revalidate: 86400 },
    });
    if (!res.ok) {
      return NextResponse.json({ error: `OMDb status ${res.status}` }, { status: 502 });
    }
    const data = await res.json();
    const isValid = data && data.Response === 'True';
    return NextResponse.json(data, {
      status: 200,
      headers: {
        'Cache-Control': isValid
          ? 'public, s-maxage=86400, stale-while-revalidate=86400'
          : 'no-store',
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'OMDb request failed' }, { status: 502 });
  }
}
