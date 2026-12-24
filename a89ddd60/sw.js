const CACHE_NAME = 'shadow19-v9-3.3.0';
const CORE_ASSETS = [
  './', './index.html', './manifest.webmanifest', './updates.json', './site-settings.json',
  './css/style.css', './js/app.js', './js/firebase-content.js', './js/expansion.js', './js/roroai.js', './js/studio.js', './js/student-hub.js',
  './js/effects.js', './data/custom-lessons.json', './assets/shadow.svg', './assets/custom/roro-red-wallpaper.jpg'
];
self.addEventListener('message', (event) => { if (event.data?.type === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('notificationclick', (event) => { event.notification.close(); event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => { const client = clients.find((item) => 'focus' in item); return client ? client.focus() : self.clients.openWindow('./'); })); });
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)));
  self.skipWaiting();
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith('shadow19-') && key !== CACHE_NAME).map((key) => caches.delete(key)))));
  self.clients.claim();
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const networkFirst = /\.(?:html|js|css|webmanifest|json)$/i.test(url.pathname) || url.pathname.endsWith('/');
  if (networkFirst) {
    // Ignore cache-busting query strings when storing source files so polling updates.json
    // does not create a new permanent cache entry every five minutes.
    const cacheKey = new Request(`${url.origin}${url.pathname}`, { method: 'GET' });
    event.respondWith(fetch(request, { cache: 'no-store' }).then((response) => {
      if (response && response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, copy));
      }
      return response;
    }).catch(async () => (await caches.match(cacheKey)) || (await caches.match('./index.html')) || Response.error()));
    return;
  }
  event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => {
    if (response && response.ok) caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
    return response;
  }).catch(() => Response.error())));
});
