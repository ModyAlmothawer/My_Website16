const CACHE_NAME = 'wesam-chat-v494-auth-fix';
const AVATARS = [...Array.from({length:20},(_,i)=>`./assets/avatars/avatar-${String(i+1).padStart(2,'0')}.webp`),...Array.from({length:30},(_,i)=>`./assets/avatars/avatar-${String(i+21).padStart(2,'0')}.webp`)];
const SHELL = ['./', './index.html', './style.css?v=4.9.3', './app.js?v=4.9.4', './manifest.webmanifest', './assets/nightmare-avatar.svg', './assets/premium-avatar-1000.webp', './assets/premium-avatar-1500.webp', './assets/pwa-192.png', './assets/pwa-512.png', ...AVATARS];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;
  const firebaseModule = /(^|\.)gstatic\.com$/.test(url.hostname) || /(^|\.)googleapis\.com$/.test(url.hostname);
  if (!sameOrigin && !firebaseModule) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response && (response.ok || response.type === 'opaque')) cache.put(request, response.clone()).catch(() => {});
      return response;
    } catch (error) {
      if (cached) return cached;
      if (sameOrigin) {
        const fallback = await cache.match('./index.html');
        if (fallback) return fallback;
      }
      throw error;
    }
  })());
});
