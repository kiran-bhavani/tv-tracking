import { NextRequest, NextResponse } from 'next/server';

const TMDB_DOMAINS = [
  'https://api.tmdb.org/3',
  'https://api.themoviedb.org/3'
];

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const path = searchParams.get('path');

  if (!path || !path.startsWith('/')) {
    return NextResponse.json({ error: 'Invalid or missing path parameter' }, { status: 400 });
  }

  const token = process.env.TMDB_API_TOKEN || process.env.NEXT_PUBLIC_TMDB_API_TOKEN;
  if (!token) {
    return NextResponse.json({ error: 'TMDB API token not configured on server' }, { status: 500 });
  }

  let lastError: any = null;
  for (const domain of TMDB_DOMAINS) {
    try {
      const url = `${domain}${path}`;
      const res = await fetch(url, {
        headers: {
          accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        next: { revalidate: 86400 } // 24-hour cache in Next.js Data Cache
      });

      if (!res.ok) {
        throw new Error(`TMDB responded with status ${res.status}`);
      }

      const data = await res.json();
      return NextResponse.json(data, {
        status: 200,
        headers: {
          'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=86400',
        }
      });
    } catch (err) {
      lastError = err;
    }
  }

  return NextResponse.json(
    { error: lastError?.message || 'Failed to fetch from TMDB' },
    { status: 502 }
  );
}
