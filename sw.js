// Offline-Cache: immer zuerst frisch aus dem Netz (damit Updates sofort ankommen), offline aus dem Cache.
const CACHE = 'training-v23';
const CORE = ['./', 'index.html', 'css/style.css', 'js/app.js', 'js/store.js', 'js/exercises.js', 'js/analysis.js', 'js/audio.js', 'js/tts.js', 'js/haptics.js', 'js/chat.js', 'js/videos.js', 'js/anatomy.js', 'js/bodymap.js', 'js/bodypaths.js', 'js/version.js', 'js/motions.js', 'js/motion3d.js', 'js/muscleman.js', 'js/vendor/three.min.js', 'models/muscleman.json', 'models/muscleman.bin', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png', 'fonts/Barlow-400.woff2', 'fonts/Barlow-500.woff2', 'fonts/Barlow-600.woff2', 'fonts/Barlow-700.woff2', 'fonts/BarlowCondensed-500.woff2', 'fonts/BarlowCondensed-600.woff2', 'fonts/BarlowCondensed-700.woff2', 'fonts/BarlowSemiCondensed-500.woff2', 'fonts/BarlowSemiCondensed-600.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && !k.startsWith('tts-')).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // API, YouTube, SDK: immer Netz
  if (url.pathname.endsWith('version.json')) return; // nie cachen
  const isImg = url.pathname.includes('/img/') || url.pathname.includes('/fonts/');
  e.respondWith(caches.open(CACHE).then(async cache => {
    if (isImg) { // Bilder ändern sich nicht: Cache zuerst
      const hit = await cache.match(e.request);
      if (hit) return hit;
    }
    try {
      const r = await fetch(e.request, { cache: 'no-cache' });
      if (r.ok) cache.put(e.request, r.clone());
      return r;
    } catch {
      return (await cache.match(e.request, { ignoreSearch: true })) || Response.error();
    }
  }));
});
