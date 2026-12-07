import { NextRequest, NextResponse } from 'next/server';

const TMDB_DOMAINS = [
  'https://api.tmdb.org/3',
  'https://api.themoviedb.org/3',
];

// Strictly allowlist public TMDB v3 read routes and disallow path traversal / account endpoints
const ALLOWED_PATH_RE =
  /^\/(tv|movie|person|search|discover|trending|configuration|watch\/providers|genre|collection)(\/[a-zA-Z0-9_.,-]+)*$/;

const ALLOWED_QUERY_KEYS = new Set([
  'language',
  'page',
  'query',
  'include_adult',
  'region',
  'watch_region',
  'append_to_response',
  'include_image_language',
  'with_genres',
  'without_genres',
  'with_watch_providers',
  'with_keywords',
  'sort_by',
  'vote_average.gte',
  'vote_count.gte',
  'primary_release_year',
  'first_air_date_year',
  'with_runtime.gte',
  'with_runtime.lte',
  'with_original_language',
  'primary_release_date.gte',
  'primary_release_date.lte',
  'first_air_date.gte',
  'first_air_date.lte',
  'with_watch_monetization_types',
  'external_source',
]);

function validateAndSanitizeTmdbPath(rawPath: string): string | null {
  let parsed: URL;
  try {
    // Reject protocol-relative // or backslashes
    if (!rawPath.startsWith('/') || rawPath.startsWith('//') || rawPath.includes('\\') || rawPath.includes('..')) {
      return null;
    }
    parsed = new URL(`https://tmdb.invalid${rawPath}`);
  } catch {
    return null;
  }

  const pathname = parsed.pathname.replace(/\/+$/, '') || '/';
  if (!ALLOWED_PATH_RE.test(pathname)) {
    return null;
  }

  const sanitizedParams = new URLSearchParams();
  parsed.searchParams.forEach((val, key) => {
    if (ALLOWED_QUERY_KEYS.has(key)) {
      sanitizedParams.set(key, val);
    }
  });

  const qs = sanitizedParams.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

export async function GET(request: NextRequest) {
  const rawPath = request.nextUrl.searchParams.get('path');
  if (!rawPath) {
    return NextResponse.json({ error: 'Missing path parameter' }, { status: 400 });
  }

  const cleanPath = validateAndSanitizeTmdbPath(rawPath);
  if (!cleanPath) {
    return NextResponse.json({ error: 'Invalid or disallowed TMDB path' }, { status: 400 });
  }

  const token = process.env.TMDB_API_TOKEN;
  if (!token) {
    return NextResponse.json({ error: 'TMDB API token not configured on server' }, { status: 500 });
  }

  let lastStatus = 502;
  let lastError = 'Failed to fetch from TMDB';

  for (const domain of TMDB_DOMAINS) {
    try {
      const res = await fetch(`${domain}${cleanPath}`, {
        headers: {
          accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        signal: AbortSignal.timeout(4500),
        next: { revalidate: 86400 },
      });

      if (!res.ok) {
        lastStatus = res.status;
        lastError = `TMDB responded with status ${res.status}`;
        if (res.status === 404) {
          return NextResponse.json({ error: 'Not found' }, { status: 404 });
        }
        continue;
      }

      const data = await res.json();
      return NextResponse.json(data, {
        status: 200,
        headers: {
          'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=86400',
        },
      });
    } catch (err: any) {
      lastError = err?.message || 'Upstream TMDB error';
    }
  }

  return NextResponse.json({ error: lastError }, { status: lastStatus >= 400 && lastStatus < 600 ? lastStatus : 502 });
}
