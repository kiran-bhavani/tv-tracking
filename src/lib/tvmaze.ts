// Server-side / Client-side TVmaze API helper

export interface TvmazeEpisode {
  id: number;
  name: string;
  season: number;
  number: number;
  airdate: string;
  airstamp: string;
  runtime: number;
  image?: {
    medium?: string;
    original?: string;
  };
  summary?: string;
}

/** Linear-time HTML tag stripper (avoids regex backtracking on unclosed `<`). */
function stripHtml(input: unknown): string {
  if (typeof input !== 'string' || !input) return '';
  let out = '';
  let inTag = false;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (ch === '<') {
      inTag = true;
    } else if (ch === '>') {
      inTag = false;
    } else if (!inTag) {
      out += ch;
    }
  }
  return out.trim();
}

export async function fetchTvmazeShow(showName: string) {
  const safeName = typeof showName === 'string' ? showName.trim().slice(0, 140) : '';
  if (!safeName) return null;
  try {
    const res = await fetch(`https://api.tvmaze.com/singlesearch/shows?q=${encodeURIComponent(safeName)}`, {
      signal: AbortSignal.timeout(6000),
      next: { revalidate: 86400 },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function fetchTvmazeShowEpisodes(showName: string): Promise<TvmazeEpisode[]> {
  try {
    const show = await fetchTvmazeShow(showName);
    const showId = Number(show?.id);
    if (!Number.isInteger(showId) || showId <= 0) return [];

    const res = await fetch(`https://api.tvmaze.com/shows/${showId}/episodes?specials=1`, {
      signal: AbortSignal.timeout(6000),
      next: { revalidate: 86400 },
    });
    if (!res.ok) return [];
    const data = await res.json();

    return (Array.isArray(data) ? data : []).map((ep: any) => ({
      ...ep,
      summary: stripHtml(ep?.summary),
    }));
  } catch {
    return [];
  }
}

export async function fetchTvmazeSchedule(country: string = 'US'): Promise<any[]> {
  const safeCountry = typeof country === 'string' && /^[A-Za-z]{2}$/.test(country.trim()) ? country.trim().toUpperCase() : 'US';
  try {
    const res = await fetch(`https://api.tvmaze.com/schedule?country=${encodeURIComponent(safeCountry)}`, {
      signal: AbortSignal.timeout(6000),
      next: { revalidate: 3600 },
    });
    if (!res.ok) return [];
    return await res.json();
  } catch {
    return [];
  }
}

export async function fetchTvmazeEpisode(showName: string, season: number, episode: number) {
  const safeSeason = Number(season);
  const safeEpisode = Number(episode);
  if (
    !Number.isInteger(safeSeason) || safeSeason < 0 || safeSeason > 500 ||
    !Number.isInteger(safeEpisode) || safeEpisode < 0 || safeEpisode > 5000
  ) {
    return null;
  }
  try {
    const show = await fetchTvmazeShow(showName);
    const showId = Number(show?.id);
    if (!Number.isInteger(showId) || showId <= 0) return null;

    const res = await fetch(
      `https://api.tvmaze.com/shows/${showId}/episodebynumber?season=${safeSeason}&number=${safeEpisode}`,
      {
        signal: AbortSignal.timeout(6000),
        next: { revalidate: 86400 },
      }
    );
    if (!res.ok) return null;
    const data = await res.json();

    if (data && data.summary) {
      data.summary = stripHtml(data.summary);
    }

    return data;
  } catch {
    return null;
  }
}
