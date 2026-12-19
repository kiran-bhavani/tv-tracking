import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

export async function GET(request: NextRequest) {
  const rl = checkRateLimit(`omdb:${getClientIp(request.headers)}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } });
  }

  const apiKey = process.env.OMDB_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: 'OMDb service unavailable' }, { status: 503 });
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
  if (imdbId) {
    if (!/^tt\d{5,12}$/.test(imdbId)) {
      return NextResponse.json({ error: 'Invalid IMDb identifier' }, { status: 400 });
    }
    params.set('i', imdbId);
  } else if (title) {
    params.set('t', title.slice(0, 120));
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
    // Bypass Next.js Data Cache so HTTP 200 `{ Response: "False" }` errors are never cached for 24h
    const res = await fetch(`https://www.omdbapi.com/?${params.toString()}`, {
      signal: AbortSignal.timeout(6000),
      cache: 'no-store',
    });
    if (!res.ok) {
      return NextResponse.json({ error: 'Upstream OMDb error' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
    }
    const data = await res.json();
    const isValid = Boolean(data && data.Response === 'True');

    return NextResponse.json(data, {
      status: 200,
      headers: {
        'Cache-Control': isValid
          ? 'public, s-maxage=86400, stale-while-revalidate=86400'
          : 'no-store',
      },
    });
  } catch {
    return NextResponse.json({ error: 'OMDb request failed' }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
