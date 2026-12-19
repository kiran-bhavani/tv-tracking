// Server-only OMDb fetchers (do NOT add "use server" — client components must use /api/omdb).

export interface OmdbEpisodeData {
  overview: string | null;
  imdbRating: string | null;
}

export async function fetchOmdbEpisodeDetails(
  showName: string,
  seasonNumber: number,
  episodeNumber: number
): Promise<OmdbEpisodeData | null> {
  const OMDB_API_KEY = process.env.OMDB_API_KEY;
  if (!OMDB_API_KEY) return null;

  const safeName = typeof showName === 'string' ? showName.trim().slice(0, 120) : '';
  const season = Number(seasonNumber);
  const episode = Number(episodeNumber);
  if (!safeName || !Number.isInteger(season) || season < 1 || season > 500 || !Number.isInteger(episode) || episode < 1 || episode > 5000) {
    return null;
  }

  const params = new URLSearchParams({
    apikey: OMDB_API_KEY,
    t: safeName,
    Season: String(season),
    Episode: String(episode),
  });

  try {
    const res = await fetch(`https://www.omdbapi.com/?${params.toString()}`, {
      signal: AbortSignal.timeout(5000),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.Response === 'True') {
      return {
        overview: data.Plot && data.Plot !== 'N/A' ? String(data.Plot) : null,
        imdbRating: data.imdbRating && data.imdbRating !== 'N/A' ? String(data.imdbRating) : null,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchOmdbDetails(
  title: string,
  type: 'movie' | 'tv'
): Promise<OmdbEpisodeData | null> {
  const OMDB_API_KEY = process.env.OMDB_API_KEY;
  if (!OMDB_API_KEY) return null;

  const safeTitle = typeof title === 'string' ? title.trim().slice(0, 120) : '';
  if (!safeTitle) return null;

  const params = new URLSearchParams({
    apikey: OMDB_API_KEY,
    t: safeTitle,
    type: type === 'movie' ? 'movie' : 'series',
  });

  try {
    const res = await fetch(`https://www.omdbapi.com/?${params.toString()}`, {
      signal: AbortSignal.timeout(5000),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.Response === 'True') {
      return {
        overview: data.Plot && data.Plot !== 'N/A' ? String(data.Plot) : null,
        imdbRating: data.imdbRating && data.imdbRating !== 'N/A' ? String(data.imdbRating) : null,
      };
    }
    return null;
  } catch {
    return null;
  }
}
