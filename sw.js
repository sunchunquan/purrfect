/* Offline cache + self-updating.
   Strategy:
   - documents, scripts, styles and the manifest go network-first, so a deploy is visible on the
     next load even before the service worker itself is refreshed;
   - images (the cat sprites) are served from cache and refreshed in the background;
   - install tolerates single file failures (addAll is all-or-nothing, which could pin an old
     worker in place forever on a flaky network);
   - a new worker takes over at once and reloads any page still running the previous version.
   Bump CACHE whenever shipping changes, otherwise caches keep the old files. */

const CACHE = 'purrfect-v6';
const FILES = [
  './',
  './index.html',
  './css/main.css',
  './js/main.js',
  './js/stage.js',
  './js/state.js',
  './js/i18n.js',
  './js/audio.js',
  './js/cats.js',
  './js/minigame.js',
  './js/art/cat.js',
  './js/art/photo.js',
  './js/art/scenes.js',
  './manifest.webmanifest',
  './assets/favicon.svg',
  './assets/cats/black.webp',
  './assets/cats/orange.webp',
  './assets/cats/calico.webp',
  './assets/cats/white.webp',
  './assets/cats/silver.webp',
  './assets/cats/tuxedo.webp',
  './assets/cats/tortie.webp',
  './assets/cats/blue.webp',
  './assets/cats/brown.webp',
  './assets/cats/siamese.webp',
  './assets/cats/ragdoll.webp',
  './assets/cats/siberian.webp',
  './assets/cats/norwegian.webp'
];

const FRESH = /\.(?:html?|js|mjs|css|webmanifest|json)$/i;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // fetch with cache: 'reload' so the new version is not built from stale HTTP cache entries
    await Promise.allSettled(FILES.map((url) => cache.add(new Request(url, { cache: 'reload' }))));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const stale = keys.filter((k) => k !== CACHE);
    await Promise.all(stale.map((k) => caches.delete(k)));
    await self.clients.claim();
    // an older version was running somewhere: reload its tabs so they pick up the new build
    if (stale.length) {
      const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      await Promise.all(tabs.map((c) => c.navigate(c.url).catch(() => {})));
    }
  })());
});

async function networkFirst(req, isDoc) {
  const cache = await caches.open(CACHE);
  try {
    const url = new URL(req.url);
    const fresh = isDoc
      ? fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' })
      : fetch(new Request(req, { cache: 'no-cache' }));
    const res = await fresh;
    if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (isDoc) {
      const shell = await cache.match('./index.html');
      if (shell) return shell;
    }
    throw err;
  }
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req, { ignoreSearch: true });
  const net = fetch(req).then((res) => {
    if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
    return res;
  }).catch(() => null);
  if (hit) {
    net.catch(() => {});
    return hit;
  }
  const res = await net;
  return res || Response.error();
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  const isDoc = req.mode === 'navigate' || req.destination === 'document';
  if (isDoc || FRESH.test(url.pathname)) {
    event.respondWith(networkFirst(req, isDoc));
  } else {
    event.respondWith(staleWhileRevalidate(req));
  }
});
