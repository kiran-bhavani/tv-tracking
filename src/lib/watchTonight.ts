export const RECAP_AFTER_DAYS = 7;
export const TONIGHT_BUDGETS = [60, 90, 120] as const;
export const TONIGHT_DEFAULT_MINUTES = 90;

export type TonightMediaType = 'tv' | 'movie';

export interface TonightEpisode {
  id: number;
  season: number;
  episode: number;
  note?: string;
  watchedAt?: string;
  skipped?: boolean;
}

export interface TonightTitle {
  id: number;
  name: string;
  poster_path: string | null;
  backdrop_path?: string | null;
  type: TonightMediaType;
  runtime?: number;
  number_of_episodes?: number;
  seasons?: { season_number: number; episode_count: number }[];
  updatedAt?: number;
}

export interface TonightPick {
  kind: 'episode' | 'movie';
  title: TonightTitle;
  runtime: number;
  season?: number;
  episode?: number;
}

function mediaKey(id: number, type: TonightMediaType): string {
  return `${type}:${id}`;
}

function watchedEpisodes(rawList: unknown): TonightEpisode[] {
  if (!Array.isArray(rawList)) return [];
  const byKey = new Map<string, TonightEpisode>();
  for (const item of rawList) {
    if (typeof item !== 'object' || item === null) continue;
    const ep = item as Partial<TonightEpisode>;
    if (typeof ep.episode !== 'number' || ep.episode <= 0) continue;
    const season = typeof ep.season === 'number' && ep.season >= 0 ? ep.season : 1;
    const key = `${season}:${ep.episode}`;
    byKey.set(key, {
      id: typeof ep.id === 'number' && ep.id > 0 ? ep.id : season * 10000 + ep.episode,
      season,
      episode: ep.episode,
      ...(typeof ep.note === 'string' ? { note: ep.note } : {}),
      ...(ep.watchedAt ? { watchedAt: ep.watchedAt } : {}),
      ...(ep.skipped ? { skipped: true } : {}),
    });
  }
  return Array.from(byKey.values()).toSorted((a, b) =>
    a.season !== b.season ? a.season - b.season : a.episode - b.episode
  );
}

function nextEpisode(
  seasons: TonightTitle['seasons'],
  watchedList: TonightEpisode[]
): { season: number; episode: number; isCaughtUp: boolean } {
  const regularWatched = watchedList.filter((e) => e.season > 0);
  const regularSeasons = (seasons || [])
    .filter((s) => s && s.season_number > 0 && s.episode_count > 0)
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

  if (regularWatched.length === 0) return { season: 1, episode: 1, isCaughtUp: false };
  const last = regularWatched[regularWatched.length - 1];
  return { season: last.season || 1, episode: (last.episode || 0) + 1, isCaughtUp: false };
}

export function lastWatchedEpisode(rawList: unknown): TonightEpisode | null {
  const watched = watchedEpisodes(rawList).filter((ep) => !ep.skipped && ep.season > 0);
  if (watched.length === 0) return null;
  return watched[watched.length - 1];
}

export function daysSinceIso(iso: string | undefined, nowMs: number = Date.now()): number | null {
  if (!iso) return null;
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return null;
  return Math.floor((nowMs - then) / (1000 * 60 * 60 * 24));
}

export function shouldShowPreviouslyOn(
  lastEpisode: TonightEpisode | null,
  fallbackUpdatedAt?: number,
  nowMs: number = Date.now()
): boolean {
  if (!lastEpisode) return false;
  const fromWatch = daysSinceIso(lastEpisode.watchedAt, nowMs);
  if (fromWatch !== null) return fromWatch >= RECAP_AFTER_DAYS;
  if (typeof fallbackUpdatedAt === 'number' && fallbackUpdatedAt > 0) {
    return Math.floor((nowMs - fallbackUpdatedAt) / (1000 * 60 * 60 * 24)) >= RECAP_AFTER_DAYS;
  }
  return true;
}

function titleRuntime(title: TonightTitle): number {
  if (typeof title.runtime === 'number' && title.runtime > 0) return title.runtime;
  return title.type === 'movie' ? 120 : 45;
}

function isHeldOrDropped(
  statuses: Record<string, string> | undefined,
  id: number,
  type: TonightMediaType
): boolean {
  const status = statuses?.[mediaKey(id, type)];
  return status === 'on_hold' || status === 'dropped';
}

export function pickTonight(options: {
  titles: TonightTitle[];
  watchedEpisodes: Record<number, unknown>;
  watchedMovies: Record<number, unknown>;
  libraryStatuses?: Record<string, string>;
  budgetMinutes?: number;
  prefer?: TonightMediaType;
}): { primary: TonightPick | null; alternative: TonightPick | null; closest: TonightPick | null } {
  const budget = options.budgetMinutes && options.budgetMinutes > 0
    ? options.budgetMinutes
    : TONIGHT_DEFAULT_MINUTES;
  const prefer = options.prefer || 'tv';

  const episodePicks: TonightPick[] = [];
  const moviePicks: TonightPick[] = [];
  const overflow: TonightPick[] = [];

  for (const title of options.titles) {
    if (!title?.id) continue;
    if (isHeldOrDropped(options.libraryStatuses, title.id, title.type)) continue;

    if (title.type === 'movie') {
      if (options.watchedMovies?.[title.id]) continue;
      const status = options.libraryStatuses?.[mediaKey(title.id, 'movie')];
      if (status === 'completed') continue;
      const runtime = titleRuntime(title);
      const pick: TonightPick = { kind: 'movie', title, runtime };
      if (runtime <= budget) moviePicks.push(pick);
      else overflow.push(pick);
      continue;
    }

    const status = options.libraryStatuses?.[mediaKey(title.id, 'tv')];
    if (status === 'plan_to_watch' || status === 'completed') continue;
    const watched = watchedEpisodes(options.watchedEpisodes?.[title.id]);
    const next = nextEpisode(title.seasons, watched);
    const total = title.number_of_episodes || 0;
    if (next.isCaughtUp || (total > 0 && watched.length >= total)) continue;
    const runtime = titleRuntime(title);
    const pick: TonightPick = {
      kind: 'episode',
      title,
      runtime,
      season: next.season,
      episode: next.episode,
    };
    if (runtime <= budget) episodePicks.push(pick);
    else overflow.push(pick);
  }

  const byRecent = (a: TonightPick, b: TonightPick) => (b.title.updatedAt || 0) - (a.title.updatedAt || 0);
  episodePicks.sort(byRecent);
  moviePicks.sort(byRecent);
  overflow.sort((a, b) => a.runtime - b.runtime || byRecent(a, b));

  const first = prefer === 'movie' ? moviePicks[0] || episodePicks[0] : episodePicks[0] || moviePicks[0];
  const second =
    first?.kind === 'episode'
      ? moviePicks[0] || episodePicks[1] || null
      : episodePicks[0] || moviePicks[1] || null;

  return {
    primary: first || null,
    alternative: second && second !== first ? second : null,
    closest: first ? null : overflow[0] || null,
  };
}
