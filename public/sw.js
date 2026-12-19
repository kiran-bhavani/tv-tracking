const SHELL_CACHE = 'bingepulse-shell-v2';
const STATIC_CACHE = 'bingepulse-static-v2';
const API_CACHE = 'bingepulse-api-v2';
const CURRENT_CACHES = new Set([SHELL_CACHE, STATIC_CACHE, API_CACHE]);

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      cache.addAll(['/', '/movies', '/discover', '/calendar', '/profile', '/manifest.json', '/placeholder.png']).catch(() => {})
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => !CURRENT_CACHES.has(k))
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function shouldCacheResponse(url, res) {
  if (!res || !res.ok) return false;
  if (url.pathname.startsWith('/api/omdb')) {
    try {
      const json = await res.clone().json();
      return Boolean(json && json.Response === 'True');
    } catch {
      return false;
    }
  }
  return true;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Separate immutable Next.js static chunks so API browsing cannot evict live bundles
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const res = await fetch(request);
        if (res && res.ok) {
          await cache.put(request, res.clone());
        }
        return res;
      })
    );
    return;
  }

  // Bounded SWR cache for TMDB / valid OMDb API JSON
  if (url.pathname.startsWith('/api/tmdb') || url.pathname.startsWith('/api/omdb')) {
    event.respondWith(
      caches.open(API_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then(async (res) => {
            if (await shouldCacheResponse(url, res)) {
              await cache.put(request, res.clone());
              const keys = await cache.keys();
              if (keys.length > 120) {
                await Promise.all(keys.slice(0, keys.length - 120).map((k) => cache.delete(k)));
              }
            }
            return res;
          })
          .catch(
            () =>
              cached ||
              new Response(JSON.stringify({ error: 'Offline' }), {
                status: 503,
                headers: { 'Content-Type': 'application/json' },
              })
          );
        return cached || networkPromise;
      })
    );
    return;
  }

  // Navigation requests: network-first with cached shell fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(SHELL_CACHE);
        return (await cache.match(request)) || (await cache.match('/')) || Response.error();
      })
    );
  }
});
