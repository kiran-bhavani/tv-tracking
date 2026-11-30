// Server-side Trakt API helper
// ONLY import in Server Components or Server Actions.

export async function fetchTraktDetails(
  tmdbId: string | number,
  type: 'movie' | 'show' | 'episode',
  season?: number,
  episode?: number
) {
  const TRAKT_CLIENT_ID = process.env.TRAKT_CLIENT_ID;
  if (!TRAKT_CLIENT_ID) {
    return null;
  }

  const numericId = Number(tmdbId);
  if (!Number.isInteger(numericId) || numericId <= 0) return null;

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
    const slug = first?.[traktType]?.ids?.slug || first?.[traktType]?.ids?.trakt;
    if (!slug) return null;

    let url = '';
    if (type === 'episode' && season !== undefined && episode !== undefined) {
      url = `https://api.trakt.tv/shows/${slug}/seasons/${season}/episodes/${episode}?extended=full`;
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
  } catch (e) {
    console.error("Trakt API Error:", e);
    return null;
  }
}
