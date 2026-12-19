import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';

const TMDB_DOMAINS = [
  'https://api.tmdb.org/3',
  'https://api.themoviedb.org/3',
];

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
  if (rawPath.length > 512) return null;
  let parsed: URL;
  try {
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
  for (const [key, val] of parsed.searchParams.entries()) {
    if (!ALLOWED_QUERY_KEYS.has(key)) continue;
    if (val.length > 200) return null;
    if (key === 'page') {
      const p = Number(val);
      if (!Number.isInteger(p) || p < 1 || p > 500) return null;
    }
    sanitizedParams.set(key, val);
  }

  const qs = sanitizedParams.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

export async function GET(request: NextRequest) {
  const rl = checkRateLimit(`tmdb:${getClientIp(request.headers)}`, 180, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } });
  }

  const topLevelPage = request.nextUrl.searchParams.get('page');
  if (topLevelPage !== null) {
    const p = Number(topLevelPage);
    if (!Number.isInteger(p) || p < 1 || p > 500) {
      return NextResponse.json({ error: 'Invalid page parameter' }, { status: 400 });
    }
  }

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
    return NextResponse.json({ error: 'TMDB service unavailable' }, { status: 503 });
  }

  let lastStatus = 502;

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
        if (res.status === 404 || res.status === 401 || res.status === 403 || res.status === 429) {
          return NextResponse.json(
            { error: res.status === 404 ? 'Not found' : res.status === 429 ? 'Rate limited' : 'Upstream error' },
            { status: res.status, headers: { 'Cache-Control': 'no-store' } }
          );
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
    } catch {
      lastStatus = 502;
    }
  }

  return NextResponse.json(
    { error: 'Failed to fetch from TMDB' },
    { status: lastStatus >= 400 && lastStatus < 600 ? lastStatus : 502, headers: { 'Cache-Control': 'no-store' } }
  );
}
