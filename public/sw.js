const SHELL_CACHE = 'bingepulse-shell-v1';
const DATA_CACHE = 'bingepulse-data-v1';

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
            .filter((k) => k !== SHELL_CACHE && k !== DATA_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Stale-while-revalidate for Edge-cached TMDB/OMDb JSON & Next static assets
  if (
    url.pathname.startsWith('/api/tmdb') ||
    url.pathname.startsWith('/api/omdb') ||
    url.pathname.startsWith('/_next/static/')
  ) {
    event.respondWith(
      caches.open(DATA_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then(async (res) => {
            if (res && res.ok) {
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
