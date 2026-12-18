// TMDB image size options — see https://developer.themoviedb.org/docs/image-basics
type ImageSize = 'w92' | 'w154' | 'w185' | 'w342' | 'w500' | 'w780' | 'h632' | 'original';

export function getImageUrl(path: string | null | undefined, size: ImageSize = 'w342') {
  if (!path) return '/placeholder.png';
  return `https://image.tmdb.org/t/p/${size}${path}`;
}

export function formatRuntime(minutes?: number): string {
  if (!minutes || minutes <= 0) return '';
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function formatBingeTime(totalEpisodes?: number, avgRuntimeMinutes: number = 45): string {
  if (!totalEpisodes || totalEpisodes <= 0) return '';
  const totalMins = totalEpisodes * avgRuntimeMinutes;
  const days = Math.floor(totalMins / (24 * 60));
  const hours = Math.floor((totalMins % (24 * 60)) / 60);

  if (days > 0) {
    return `${days} ${days === 1 ? 'day' : 'days'}, ${hours} ${hours === 1 ? 'hr' : 'hrs'}`;
  }
  return `${hours} ${hours === 1 ? 'hr' : 'hrs'}`;
}

export function extractTvRating(showData: any): string | null {
  if (!showData?.content_ratings?.results) return null;
  const results = showData.content_ratings.results;
  const usRating = results.find((r: any) => r.iso_3166_1 === 'US');
  if (usRating?.rating) return usRating.rating;
  return results[0]?.rating || null;
}

export function extractMovieRating(movieData: any): string | null {
  if (!movieData?.release_dates?.results) return null;
  const results = movieData.release_dates.results;
  const usRelease = results.find((r: any) => r.iso_3166_1 === 'US');
  if (usRelease?.release_dates) {
    const cert = usRelease.release_dates.find((d: any) => d.certification && d.certification.length > 0);
    if (cert) return cert.certification;
  }
  return null;
}

export function getMediaKey(id: number, type: 'tv' | 'movie' = 'tv'): string {
  return `${type}:${id}`;
}

export function getSyntheticEpisodeId(showId: number, season: number, episode: number): number {
  void showId;
  const safeSeason = Math.max(0, season || 0);
  const safeEp = Math.max(1, episode || 1);
  return safeSeason * 10000 + safeEp;
}

export function canonicalEpisodeId(season: number, episode: number, tmdbEpisodeId?: number): number {
  if (typeof tmdbEpisodeId === 'number' && tmdbEpisodeId > 0) {
    return tmdbEpisodeId;
  }
  return getSyntheticEpisodeId(0, season, episode);
}

export interface EpisodeLike {
  id: number;
  season: number;
  episode: number;
  rating?: number;
  note?: string;
  watchedAt?: string;
  skipped?: boolean;
}

export function isWatchedNonSkipped(ep: EpisodeLike | undefined | null): boolean {
  return Boolean(ep && !ep.skipped);
}

export function isSameEpisode(a: EpisodeLike, season: number, episode: number, tmdbEpisodeId?: number): boolean {
  if (a.season === season && a.episode === episode) return true;
  if (typeof tmdbEpisodeId === 'number' && tmdbEpisodeId > 0 && a.id === tmdbEpisodeId) return true;
  return false;
}

export function findWatchedEpisode(
  watchedList: unknown,
  season: number,
  episode: number,
  tmdbEpisodeId?: number
): EpisodeLike | undefined {
  if (!Array.isArray(watchedList)) return undefined;
  return watchedList.find(
    (e): e is EpisodeLike =>
      typeof e === 'object' &&
      e !== null &&
      typeof (e as EpisodeLike).season === 'number' &&
      typeof (e as EpisodeLike).episode === 'number' &&
      isSameEpisode(e as EpisodeLike, season, episode, tmdbEpisodeId)
  );
}

export function dedupeWatchedEpisodes(rawList: unknown): EpisodeLike[] {
  if (!Array.isArray(rawList)) return [];
  const byKey = new Map<string, EpisodeLike>();

  for (const item of rawList) {
    if (typeof item !== 'object' || item === null) continue;
    const ep = item as Partial<EpisodeLike>;
    if (typeof ep.episode !== 'number' || ep.episode <= 0) continue;
    const season = typeof ep.season === 'number' && ep.season >= 0 ? ep.season : 1;
    const episode = ep.episode;
    const key = `${season}:${episode}`;
    const syntheticId = getSyntheticEpisodeId(0, season, episode);
    const candidateId = typeof ep.id === 'number' && ep.id > 0 ? ep.id : syntheticId;

    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, {
        id: candidateId,
        season,
        episode,
        ...(ep.rating !== undefined ? { rating: ep.rating } : {}),
        ...(ep.note !== undefined ? { note: ep.note } : {}),
        ...(ep.watchedAt ? { watchedAt: ep.watchedAt } : {}),
        ...(ep.skipped ? { skipped: true } : {}),
      });
    } else {
      // Prefer real TMDB episode ID (anything other than synthetic fallback) and keep ratings/notes/timestamps
      const existingIsSynthetic =
        existing.id === syntheticId || (existing.id >= 1000 && existing.id % 1000 === episode);
      const bestId =
        existingIsSynthetic && candidateId !== syntheticId ? candidateId : existing.id;
      const mergedSkipped = Boolean(existing.skipped && ep.skipped);
      byKey.set(key, {
        id: bestId,
        season,
        episode,
        ...(existing.rating !== undefined
          ? { rating: existing.rating }
          : ep.rating !== undefined
          ? { rating: ep.rating }
          : {}),
        ...(existing.note !== undefined
          ? { note: existing.note }
          : ep.note !== undefined
          ? { note: ep.note }
          : {}),
        ...(existing.watchedAt
          ? { watchedAt: existing.watchedAt }
          : ep.watchedAt
          ? { watchedAt: ep.watchedAt }
          : {}),
        ...(mergedSkipped ? { skipped: true } : {}),
      });
    }
  }

  return Array.from(byKey.values()).toSorted((a, b) =>
    a.season !== b.season ? a.season - b.season : a.episode - b.episode
  );
}

export function getLocalIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isEpisodeAired(airDate?: string | null, todayIso: string = getLocalIsoDate()): boolean {
  if (!airDate || airDate.length < 10) return false;
  return airDate.slice(0, 10) <= todayIso;
}

export interface SeasonMeta {
  season_number: number;
  episode_count: number;
}

export function computeNextEpisode(
  seasonsMeta: SeasonMeta[] | undefined,
  watchedList: EpisodeLike[],
  includeSpecials: boolean = false
): { season: number; episode: number; isCaughtUp: boolean } {
  const regularWatched = watchedList.filter((e) => includeSpecials || e.season > 0);
  const regularSeasons = (seasonsMeta || [])
    .filter((s) => s && (includeSpecials ? s.season_number >= 0 : s.season_number > 0) && s.episode_count > 0)
    .toSorted((a, b) => a.season_number - b.season_number);

  if (regularSeasons.length > 0) {
    const watchedKeys = new Set(regularWatched.map((e) => `${e.season}:${e.episode}`));
    for (const season of regularSeasons) {
      for (let epNum = 1; epNum <= season.episode_count; epNum++) {
        if (!watchedKeys.has(`${season.season_number}:${epNum}`)) {
          return { season: season.season_number, episode: epNum, isCaughtUp: false };
        }
      }
    }
    const lastSeason = regularSeasons[regularSeasons.length - 1];
    return {
      season: lastSeason.season_number,
      episode: lastSeason.episode_count,
      isCaughtUp: true,
    };
  }

  // Fallback when season metadata is unavailable
  if (regularWatched.length === 0) {
    return { season: 1, episode: 1, isCaughtUp: false };
  }
  const sorted = regularWatched.toSorted((a, b) =>
    a.season !== b.season ? a.season - b.season : a.episode - b.episode
  );
  const last = sorted[sorted.length - 1];
  return {
    season: last.season || 1,
    episode: (last.episode || 0) + 1,
    isCaughtUp: false,
  };
}
