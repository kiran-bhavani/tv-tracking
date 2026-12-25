type WatchlistShow = {
  id: number;
  name: string;
  poster_path: string | null;
  backdrop_path: string | null;
  number_of_seasons: number;
  type: 'tv' | 'movie';
  updatedAt?: number;
};

type WatchedEpisode = {
  id: number;
  season: number;
  episode: number;
  watchedAt?: string;
  skipped?: boolean;
};

export type TombstoneMap = Record<string, number>;

function itemTime(item: { updatedAt?: number } | undefined) {
  return typeof item?.updatedAt === 'number' ? item.updatedAt : 0;
}

function episodeTime(episode: WatchedEpisode | undefined) {
  if (!episode?.watchedAt) return 0;
  const parsed = Date.parse(episode.watchedAt);
  return Number.isFinite(parsed) ? parsed : 0;
}

function dedupeEpisodes(rawList: WatchedEpisode[] | undefined): WatchedEpisode[] {
  if (!Array.isArray(rawList)) return [];
  const byKey = new Map<string, WatchedEpisode>();
  for (const item of rawList) {
    if (!item || typeof item.episode !== 'number' || item.episode <= 0) continue;
    const season = typeof item.season === 'number' && item.season >= 0 ? item.season : 1;
    const key = `${season}:${item.episode}`;
    const existing = byKey.get(key);
    if (!existing || episodeTime(item) >= episodeTime(existing)) {
      byKey.set(key, { ...item, season, episode: item.episode });
    }
  }
  return Array.from(byKey.values());
}

export function episodeTombstoneKey(showId: number, season: number, episode: number) {
  return `${showId}_${season}_${episode}`;
}

export function mergeTombstones(
  local: TombstoneMap | undefined,
  remote: TombstoneMap | undefined
): TombstoneMap {
  const out: TombstoneMap = { ...(remote || {}) };
  for (const [key, value] of Object.entries(local || {})) {
    if (typeof value !== 'number') continue;
    out[key] = Math.max(out[key] || 0, value);
  }
  return out;
}

export function mergeWatchlists(
  local: Record<string, WatchlistShow> | undefined,
  remote: Record<string, WatchlistShow> | undefined,
  localRemoved: TombstoneMap | undefined = {},
  remoteRemoved: TombstoneMap | undefined = {}
): Record<string, WatchlistShow> {
  const out: Record<string, WatchlistShow> = {};
  const localMap = local || {};
  const remoteMap = remote || {};
  const removed = mergeTombstones(localRemoved, remoteRemoved);
  const keys = new Set([...Object.keys(localMap), ...Object.keys(remoteMap)]);

  for (const key of keys) {
    const left = localMap[key];
    const right = remoteMap[key];
    const winner = left && right
      ? (itemTime(right) >= itemTime(left) ? right : left)
      : (left || right);
    if (!winner) continue;
    if ((removed[key] || 0) > itemTime(winner)) continue;
    out[key] = winner;
  }
  return out;
}

export function mergeWatchedEpisodes(
  local: Record<number, WatchedEpisode[]> | undefined,
  remote: Record<number, WatchedEpisode[]> | undefined,
  localRemoved: TombstoneMap | undefined = {},
  remoteRemoved: TombstoneMap | undefined = {}
): Record<number, WatchedEpisode[]> {
  const removed = mergeTombstones(localRemoved, remoteRemoved);
  const combined: Record<number, WatchedEpisode[]> = { ...(remote || {}) };

  Object.entries(local || {}).forEach(([sid, eps]) => {
    const id = Number(sid);
    combined[id] = dedupeEpisodes([...(combined[id] || []), ...(eps || [])]);
  });

  const out: Record<number, WatchedEpisode[]> = {};
  for (const [sid, eps] of Object.entries(combined)) {
    const showId = Number(sid);
    const kept = dedupeEpisodes(eps).filter((episode) => {
      const tombstone = removed[episodeTombstoneKey(showId, episode.season, episode.episode)] || 0;
      return tombstone <= episodeTime(episode);
    });
    if (kept.length > 0) out[showId] = kept;
  }
  return out;
}

export function mergeRecordMaps<T>(
  local: Record<string, T> | Record<number, T> | undefined,
  remote: Record<string, T> | Record<number, T> | undefined,
  preferLocal: boolean
): Record<string, T> {
  const left = (local || {}) as Record<string, T>;
  const right = (remote || {}) as Record<string, T>;
  return preferLocal ? { ...right, ...left } : { ...left, ...right };
}

function stampMs(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export function mergeByTimestamp<T>(
  local: Record<string, T> | Record<number, T> | undefined,
  remote: Record<string, T> | Record<number, T> | undefined,
  stampKeys: string[]
): Record<string, T> {
  const left = (local || {}) as Record<string, T>;
  const right = (remote || {}) as Record<string, T>;
  const out: Record<string, T> = { ...right };
  for (const [key, localItem] of Object.entries(left)) {
    const remoteItem = out[key];
    if (!remoteItem) {
      out[key] = localItem;
      continue;
    }
    const localRecord = localItem as Record<string, unknown>;
    const remoteRecord = remoteItem as Record<string, unknown>;
    const localStamp = Math.max(...stampKeys.map((field) => stampMs(localRecord?.[field])), 0);
    const remoteStamp = Math.max(...stampKeys.map((field) => stampMs(remoteRecord?.[field])), 0);
    out[key] = localStamp >= remoteStamp ? localItem : remoteItem;
  }
  return out;
}

export function parseUpdatedAtMs(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (value && typeof value === 'object' && typeof (value as { toMillis?: () => number }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}
