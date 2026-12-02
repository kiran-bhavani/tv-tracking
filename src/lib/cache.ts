/**
 * CacheManager: Bounded LRU LocalStorage cache with per-entry TTL and user-prefix clearing.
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

function listCacheEntries(): Array<{ key: string; bytes: number; lastAccess: number }> {
  const entries: Array<{ key: string; bytes: number; lastAccess: number }> = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith(CACHE_PREFIX)) continue;
    const raw = localStorage.getItem(key) || '';
    let lastAccess = 0;
    try {
      const parsed = JSON.parse(raw) as Partial<CacheItem<unknown>>;
      lastAccess = parsed.lastAccess || parsed.timestamp || 0;
    } catch {
      lastAccess = 0;
    }
    entries.push({ key, bytes: raw.length * 2, lastAccess });
  }
  return entries.toSorted((a, b) => a.lastAccess - b.lastAccess);
}

function evictIfNeeded(incomingBytes: number) {
  const entries = listCacheEntries();
  let totalBytes = entries.reduce((sum, e) => sum + e.bytes, 0);
  let count = entries.length;

  for (const entry of entries) {
    if (count < MAX_ENTRIES && totalBytes + incomingBytes <= MAX_BYTES) break;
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
    const payload: CacheItem<T> = {
      timestamp: Date.now(),
      lastAccess: Date.now(),
      ttl: ttlMs,
      data,
    };

    try {
      const serialized = JSON.stringify(payload);
      const estimatedBytes = serialized.length * 2;
      if (estimatedBytes > MAX_BYTES / 2) return; // Never store giant blobs

      evictIfNeeded(estimatedBytes);
      localStorage.setItem(fullKey, serialized);
    } catch (e) {
      if (e instanceof DOMException && e.name === 'QuotaExceededError') {
        // Evict oldest half cleanly before retrying once
        const entries = listCacheEntries();
        const dropCount = Math.max(1, Math.ceil(entries.length / 2));
        entries.slice(0, dropCount).forEach((entry) => localStorage.removeItem(entry.key));
        try {
          localStorage.setItem(fullKey, JSON.stringify(payload));
        } catch {
          // Best-effort cache: swallow cleanly if storage remains unavailable
        }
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
    } catch (e) {
      console.error("Failed to clear cache", e);
    }
  },
};
