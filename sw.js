/* Offline cache. Bump CACHE when shipping changes, otherwise browsers keep the old files. */

const CACHE = 'purrfect-v5';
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

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
