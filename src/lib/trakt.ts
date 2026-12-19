// Server-side Trakt API helper
// ONLY import in Server Components or Server Actions.

const SLUG_RE = /^[a-zA-Z0-9_-]{1,128}$/;

export async function fetchTraktDetails(
  tmdbId: string | number,
  type: 'movie' | 'show' | 'episode',
  season?: number,
  episode?: number
) {
  const TRAKT_CLIENT_ID = process.env.TRAKT_CLIENT_ID;
  if (!TRAKT_CLIENT_ID) return null;

  const numericId = Number(tmdbId);
  if (!Number.isInteger(numericId) || numericId <= 0 || numericId > 100_000_000) return null;

  if (type !== 'movie' && type !== 'show' && type !== 'episode') return null;

  const safeSeason = season !== undefined ? Number(season) : undefined;
  const safeEpisode = episode !== undefined ? Number(episode) : undefined;
  if (type === 'episode') {
    if (
      safeSeason === undefined ||
      safeEpisode === undefined ||
      !Number.isInteger(safeSeason) ||
      safeSeason < 0 ||
      safeSeason > 500 ||
      !Number.isInteger(safeEpisode) ||
      safeEpisode < 0 ||
      safeEpisode > 5000
    ) {
      return null;
    }
  }

  try {
    const traktType = type === 'movie' ? 'movie' : 'show';
    const searchRes = await fetch(
      `https://api.trakt.tv/search/tmdb/${numericId}?type=${traktType}`,
      {
        headers: {
          'Content-Type': 'application/json',
          'trakt-api-version': '2',
          'trakt-api-key': TRAKT_CLIENT_ID,
        },
        signal: AbortSignal.timeout(6000),
        next: { revalidate: 86400 },
      }
    );

    if (!searchRes.ok) return null;
    const searchJson = await searchRes.json();
    const first = Array.isArray(searchJson) ? searchJson[0] : null;
    const rawSlug = String(first?.[traktType]?.ids?.slug || first?.[traktType]?.ids?.trakt || '');
    if (!rawSlug || !SLUG_RE.test(rawSlug)) return null;
    const slug = encodeURIComponent(rawSlug);

    let url = '';
    if (type === 'episode') {
      url = `https://api.trakt.tv/shows/${slug}/seasons/${safeSeason}/episodes/${safeEpisode}?extended=full`;
    } else if (type === 'show') {
      url = `https://api.trakt.tv/shows/${slug}?extended=full`;
    } else {
      url = `https://api.trakt.tv/movies/${slug}?extended=full`;
    }

    const res = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        'trakt-api-version': '2',
        'trakt-api-key': TRAKT_CLIENT_ID,
      },
      signal: AbortSignal.timeout(6000),
      next: { revalidate: 86400 },
    });

    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}
