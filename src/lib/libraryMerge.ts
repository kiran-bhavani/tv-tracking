import { dedupeWatchedEpisodes } from '@/lib/utils';
import type { WatchlistShow, WatchedEpisode } from '@/store/useStore';

function itemTime(item: { updatedAt?: number } | undefined) {
  return typeof item?.updatedAt === 'number' ? item.updatedAt : 0;
}

export function mergeWatchlists(
  local: Record<string, WatchlistShow> | undefined,
  remote: Record<string, WatchlistShow> | undefined,
  remoteUpdatedAtMs: number
): Record<string, WatchlistShow> {
  const out: Record<string, WatchlistShow> = {};
  const localMap = local || {};
  const remoteMap = remote || {};
  const keys = new Set([...Object.keys(localMap), ...Object.keys(remoteMap)]);

  for (const key of keys) {
    const left = localMap[key];
    const right = remoteMap[key];
    if (left && right) {
      out[key] = itemTime(right) >= itemTime(left) ? right : left;
      continue;
    }
    if (left && !right) {
      if (itemTime(left) >= remoteUpdatedAtMs) out[key] = left;
      continue;
    }
    if (right) out[key] = right;
  }
  return out;
}

export function mergeWatchedEpisodes(
  local: Record<number, WatchedEpisode[]> | undefined,
  remote: Record<number, WatchedEpisode[]> | undefined
): Record<number, WatchedEpisode[]> {
  const out: Record<number, WatchedEpisode[]> = { ...(remote || {}) };
  Object.entries(local || {}).forEach(([sid, eps]) => {
    const id = Number(sid);
    out[id] = dedupeWatchedEpisodes([...(out[id] || []), ...(eps || [])]) as WatchedEpisode[];
  });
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
