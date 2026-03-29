/* ============================================================
   Service Worker — HP-Tränaren
   Strategy:
     - App shell (HTML, CSS, JS, fonts) → Cache First
     - Anthropic API calls             → Network Only
     - Everything else                 → Network, fallback cache
   ============================================================ */

const CACHE_NAME = 'hp-app-v1';

/* Files to pre-cache on install (app shell) */
const PRECACHE = [
  './',
  './index.html',
  './mek.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

/* ── INSTALL: cache app shell ── */
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

/* ── ACTIVATE: remove old caches ── */
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

/* ── FETCH ── */
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  /* Anthropic API → always go to network, never cache */
  if (url.hostname === 'api.anthropic.com') {
    event.respondWith(fetch(event.request));
    return;
  }

  /* Google Fonts → network first, cache fallback */
  if (url.hostname.includes('fonts.googleapis.com') ||
      url.hostname.includes('fonts.gstatic.com')) {
    event.respondWith(
      caches.open(CACHE_NAME).then(cache =>
        fetch(event.request)
          .then(resp => { cache.put(event.request, resp.clone()); return resp; })
          .catch(() => cache.match(event.request))
      )
    );
    return;
  }

  /* App shell → cache first, network fallback */
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(resp => {
        /* Only cache same-origin successful responses */
        if (resp && resp.status === 200 && url.origin === self.location.origin) {
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, resp.clone()));
        }
        return resp;
      });
    })
  );
});
