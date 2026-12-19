/**
 * CacheManager: Bounded LRU LocalStorage cache with per-entry TTL and TV/WebView-safe sorting.
 * Prevents QuotaExceededError from wiping the entire cache store.
 */

const CACHE_PREFIX = 'tvt_cache_';
const DEFAULT_TTL = 1000 * 60 * 60 * 24; // 24 hours
const MAX_ENTRIES = 220;
const MAX_BYTES = 2_400_000; // ~2.4 MB budget inside ~5MB LocalStorage quota

interface CacheItem<T> {
  timestamp: number;
  lastAccess: number;
  ttl: number;
  data: T;
}

function listCacheEntries(now: number): Array<{ key: string; bytes: number; lastAccess: number; expired: boolean }> {
  const entries: Array<{ key: string; bytes: number; lastAccess: number; expired: boolean }> = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith(CACHE_PREFIX)) continue;
    const raw = localStorage.getItem(key) || '';
    let lastAccess = 0;
    let expired = false;
    try {
      const parsed = JSON.parse(raw) as Partial<CacheItem<unknown>>;
      const ts = typeof parsed.timestamp === 'number' && Number.isFinite(parsed.timestamp) ? parsed.timestamp : 0;
      const ttl = typeof parsed.ttl === 'number' && parsed.ttl > 0 ? parsed.ttl : DEFAULT_TTL;
      lastAccess = typeof parsed.lastAccess === 'number' && Number.isFinite(parsed.lastAccess) ? parsed.lastAccess : ts;
      expired = ts === 0 || now - ts > ttl;
    } catch {
      expired = true;
    }
    entries.push({ key, bytes: (key.length + raw.length) * 2, lastAccess, expired });
  }
  // ES5-safe sort for older Smart-TV / embedded WebViews
  return entries.sort((a, b) => {
    if (a.expired !== b.expired) return a.expired ? -1 : 1;
    return a.lastAccess - b.lastAccess;
  });
}

function evictIfNeeded(incomingBytes: number, existingKey: string) {
  const now = Date.now();
  const entries = listCacheEntries(now);
  let totalBytes = 0;
  let count = 0;
  for (const e of entries) {
    if (e.key === existingKey) continue;
    totalBytes += e.bytes;
    count += 1;
  }

  for (const entry of entries) {
    if (entry.key === existingKey) continue;
    if (!entry.expired && count < MAX_ENTRIES && totalBytes + incomingBytes <= MAX_BYTES) break;
    localStorage.removeItem(entry.key);
    totalBytes -= entry.bytes;
    count -= 1;
  }
}

export const cacheManager = {
  get: <T>(key: string): T | null => {
    if (typeof window === 'undefined') return null;

    try {
      const fullKey = `${CACHE_PREFIX}${key}`;
      const itemStr = localStorage.getItem(fullKey);
      if (!itemStr) return null;

      const item = JSON.parse(itemStr) as CacheItem<T>;
      const now = Date.now();
      if (typeof item.timestamp !== 'number' || !Number.isFinite(item.timestamp)) {
        localStorage.removeItem(fullKey);
        return null;
      }
      const ttl = typeof item.ttl === 'number' && item.ttl > 0 ? item.ttl : DEFAULT_TTL;

      if (now - item.timestamp > ttl) {
        localStorage.removeItem(fullKey);
        return null;
      }

      if (now - (item.lastAccess || 0) > 60_000) {
        item.lastAccess = now;
        try {
          localStorage.setItem(fullKey, JSON.stringify(item));
        } catch {
          // Ignore quota errors on touch
        }
      }

      return item.data;
    } catch {
      return null;
    }
  },

  set: <T>(key: string, data: T, ttlMs: number = DEFAULT_TTL): void => {
    if (typeof window === 'undefined') return;

    const fullKey = `${CACHE_PREFIX}${key}`;
    const now = Date.now();
    const payload: CacheItem<T> = {
      timestamp: now,
      lastAccess: now,
      ttl: ttlMs,
      data,
    };

    try {
      const serialized = JSON.stringify(payload);
      const estimatedBytes = (fullKey.length + serialized.length) * 2;
      if (estimatedBytes > MAX_BYTES / 2) return;

      // Only scan/evict when key count approaches budget
      if (localStorage.length >= MAX_ENTRIES) {
        evictIfNeeded(estimatedBytes, fullKey);
      }
      localStorage.setItem(fullKey, serialized);
    } catch {
      try {
        const entries = listCacheEntries(now);
        const dropCount = Math.max(1, Math.ceil(entries.length / 2));
        entries.slice(0, dropCount).forEach((entry) => localStorage.removeItem(entry.key));
        localStorage.setItem(fullKey, JSON.stringify(payload));
      } catch {
        // Best-effort cache: swallow cleanly if storage is blocked/full
      }
    }
  },

  clearAll: (): void => {
    if (typeof window === 'undefined') return;
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(CACHE_PREFIX)) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((key) => localStorage.removeItem(key));
    } catch {
      // Ignore storage errors
    }
  },
};
