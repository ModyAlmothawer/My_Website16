const CACHE_NAME = 'shadow19-v8-light-update';
const CORE_ASSETS = [
  './', './index.html', './manifest.webmanifest', './updates.json', './site-settings.json',
  './css/style.css', './js/app.js', './js/firebase-content.js', './js/expansion.js', './js/roroai.js', './js/studio.js',
  './js/effects.js', './data/custom-lessons.json', './assets/shadow.svg', './assets/custom/roro-red-wallpaper.jpg'
];
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)));
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
  )));
  self.clients.claim();
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // HTML, scripts and styles are network-first so published app updates reach installed users.
  if (url.pathname.endsWith('.html') || /\.(?:js|css)$/i.test(url.pathname)) {
    event.respondWith(fetch(request, { cache: 'no-store' }).then(response => {
      if (response && response.ok) caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone()));
      return response;
    }).catch(async () => (await caches.match(request)) || (await caches.match('./index.html'))));
    return;
  }

  // JSON manifests are network-first so users can receive new lessons and release notices.
  if (/\.json$/i.test(url.pathname)) {
    event.respondWith(fetch(request).then((response) => {
      if (response && response.ok) {
        const copy = response.clone();
        const stableKey = new Request(`${url.origin}${url.pathname}`);
        caches.open(CACHE_NAME).then((cache) => cache.put(stableKey, copy));
      }
      return response;
    }).catch(async () => {
      const stableKey = new Request(`${url.origin}${url.pathname}`);
      return (await caches.match(stableKey)) || Response.error();
    }));
    return;
  }

  event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => {
    if (response && response.ok) {
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
    }
    return response;
  }).catch(() => caches.match('./index.html'))));
});
