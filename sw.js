// Offline-Cache: immer zuerst frisch aus dem Netz (damit Updates sofort ankommen), offline aus dem Cache.
const CACHE = 'training-v97';
const MEDIA = 'training-media'; // Bilder und 3D-Modell, bleibt bei Updates erhalten; js/offline.js füllt und erneuert ihn
const CORE = ['./', 'index.html', 'css/style.css', 'js/app.js', 'js/store.js', 'js/exercises.js', 'js/exercises-flow.js', 'js/safety.js', 'js/analysis.js', 'js/audio.js', 'js/tts.js', 'js/haptics.js', 'js/chat.js', 'js/videos.js', 'js/clips.js', 'js/channels.js', 'js/photos.js', 'js/photodb.js', 'js/photomatch.js', 'js/voice.js', 'js/siri.js', 'js/share.js', 'js/offline.js', 'js/sports.js', 'js/format.js', 'js/plans.js', 'js/goals.js', 'js/traits.js', 'js/warmup.js', 'js/progress.js', 'js/review.js', 'js/planlink.js', 'js/sort.js', 'js/swipe.js', 'js/profile.js', 'js/alternatives.js', 'js/short.js', 'js/vendor/three.min.js', 'js/find.js', 'js/anatomy.js', 'js/anatomy-coach.js', 'js/bodymap.js', 'js/bodypaths.js', 'js/version.js', 'js/updates.js', 'js/motions3d.js', 'js/motions3d-extra.js', 'js/motions3d-coach.js', 'js/motions3d-flow.js', 'js/rig3d.js', 'js/hands3d.js', 'js/muscle3d.js', 'js/hebel.js', 'js/hebel-werte.js', 'js/modell.js', 'manifest.webmanifest', 'icons/ruecken-192.png', 'icons/ruecken-512.png', 'icons/ruecken-180.png', 'fonts/Barlow-400.woff2', 'fonts/Barlow-500.woff2', 'fonts/Barlow-600.woff2', 'fonts/Barlow-700.woff2', 'fonts/BarlowCondensed-500.woff2', 'fonts/BarlowCondensed-600.woff2', 'fonts/BarlowCondensed-700.woff2', 'fonts/BarlowSemiCondensed-500.woff2', 'fonts/BarlowSemiCondensed-600.woff2'];

// Schlechter Empfang (Studio): Kommt nach 4 s nichts, gilt der Cache, und zwar kurz für alle Dateien,
// damit nicht jede einzeln wartet und alte und neue Dateien zusammenkommen.
const SLOW_MS = 4000;
let slowUntil = 0;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== MEDIA && k.startsWith('training-')).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // Übungsfotos aus der freien Sammlung: einmal laden, danach auch offline.
  if (e.request.method === 'GET' && url.href.startsWith('https://raw.githubusercontent.com/yuhonas/free-exercise-db/')) {
    e.respondWith(caches.open(MEDIA).then(async cache => {
      const hit = await cache.match(url.href);
      if (hit) return hit;
      const r = await fetch(url.href, { mode: 'cors' });
      if (r.ok) cache.put(url.href, r.clone());
      return r;
    }).catch(() => Response.error()));
    return;
  }
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // API, YouTube, SDK: immer Netz
  if (url.pathname.endsWith('version.json')) return; // nie cachen
  const isMedia = /\/(img|models)\//.test(url.pathname);
  if (isMedia && url.search) return; // js/offline.js holt eine neue Fassung
  const isImg = isMedia || url.pathname.includes('/fonts/') || url.pathname.includes('/js/vendor/');
  e.respondWith(caches.open(isMedia ? MEDIA : CACHE).then(async cache => {
    if (isImg) { // Bilder ändern sich nicht: Cache zuerst
      const hit = await cache.match(e.request);
      if (hit) return hit;
    }
    const saved = () => cache.match(e.request, { ignoreSearch: true });
    if (Date.now() < slowUntil) { const hit = await saved(); if (hit) return hit; }
    const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) cache.put(e.request, r.clone()); return r; });
    try {
      const r = await Promise.race([net, new Promise(ok => setTimeout(ok, SLOW_MS))]);
      if (r) return r;
      const hit = await saved();
      if (hit) { slowUntil = Date.now() + 30000; net.catch(() => { }); return hit; }
      return await net;
    } catch {
      return (await saved()) || Response.error();
    }
  }));
});
