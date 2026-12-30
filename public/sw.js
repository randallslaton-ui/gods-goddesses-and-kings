// Lightweight PWA Service Worker for Installable Phone App experience
const CACHE_NAME = 'ggk-chicago-hq-v2';
const CORE = ['/', '/styles.css', '/app.js', '/manifest.json', '/admin-manifest.json'];

self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(CORE)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', ev => {
  ev.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', ev => {
  const url = new URL(ev.request.url);
  // Always bypass cache for admin backend, live APIs, SSE streams, and HD video streams
  if (ev.request.method !== 'GET' || url.pathname === '/admin' || url.pathname.startsWith('/api/') || url.pathname.startsWith('/media/')) {
    return;
  }
  ev.respondWith(
    fetch(ev.request).catch(() => caches.match(ev.request))
  );
});
