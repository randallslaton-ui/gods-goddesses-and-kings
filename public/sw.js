// Lightweight PWA Service Worker for Installable Phone App experience
const CACHE_NAME = 'ggk-chicago-hq-v1';
const CORE = ['/', '/styles.css', '/app.js', '/manifest.json', '/admin', '/admin-manifest.json'];

self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(CORE)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', ev => {
  ev.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', ev => {
  const url = new URL(ev.request.url);
  // Always bypass cache for live APIs, SSE streams, and HD video streams
  if (ev.request.method !== 'GET' || url.pathname.startsWith('/api/') || url.pathname.startsWith('/media/')) {
    return;
  }
  ev.respondWith(
    fetch(ev.request).catch(() => caches.match(ev.request))
  );
});
