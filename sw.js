// Offline-Cache: immer zuerst frisch aus dem Netz (damit Updates sofort ankommen), offline aus dem Cache.
const CACHE = 'training-v145';
const MEDIA = 'training-media'; // Bilder und 3D-Modell, bleibt bei Updates erhalten; js/system/offline.js füllt und erneuert ihn
const CORE = [
  './', 'index.html', 'css/style.css', 'css/design2.css', 'css/palettes.css', 'manifest.webmanifest', 'icons/ruecken-192.png', 'icons/ruecken-512.png', 'icons/ruecken-180.png',
  'js/alternatives.js', 'js/analysis.js', 'js/anatomy-coach.js', 'js/anatomy.js', 'js/app.js', 'js/audio.js', 'js/backup.js', 'js/bodypaths.js',
  'js/channels.js', 'js/clips.js', 'js/dates.js', 'js/development.js', 'js/exercises-flow.js', 'js/exercises-iso.js', 'js/exercises-single.js', 'js/exercises.js', 'js/extras.js', 'js/find.js', 'js/flow3d.js', 'js/format.js', 'js/goals.js',
  'js/hands3d.js', 'js/hebel-werte.js', 'js/hebel.js', 'js/log.js', 'js/modell.js', 'js/motions3d-coach.js', 'js/motions3d-extra.js',
  'js/motions3d-flow.js', 'js/motions3d-iso.js', 'js/motions3d-single.js', 'js/muscle-parts.js', 'js/motions3d.js', 'js/muscle3d.js', 'js/muscle-focus.js', 'js/photodb.js', 'js/photomatch.js', 'js/photos.js', 'js/planlink.js', 'js/plans.js',
  'js/player.js', 'js/profile.js', 'js/progress.js', 'js/rating.js', 'js/recovery.js', 'js/rig3d.js', 'js/safety.js', 'js/share.js', 'js/short.js', 'js/sides.js', 'js/siri.js', 'js/sports.js',
  'js/store.js', 'js/test-data.js', 'js/test-mode.js', 'js/today.js', 'js/traits.js', 'js/tts.js', 'js/updates.js', 'js/validate.js', 'js/version.js', 'js/videos.js', 'js/voice.js',
  'js/warmup.js', 'js/wav.js', 'js/weeks.js',
  'js/complement.js', 'js/adapt.js', 'js/fit.js', 'js/pick.js', 'js/planner.js', 'js/dialogs/adapt-dialog.js', 'js/dialogs/week-planner.js', 'js/counter.js', 'js/dialogs/counter-dialog.js', 'js/dialogs/log-dialog.js', 'js/dialogs/muscle-dialog.js', 'js/dialogs/muscle-finder.js', 'js/dialogs/offers.js', 'js/coach/conversation.js', 'js/coach/gemini-api.js', 'js/coach/gemini-race.js', 'js/coach/prompt.js', 'js/coach/proposals.js', 'js/coach/report.js', 'js/coach/tools.js',
  'js/dialogs/alternatives-list.js', 'js/dialogs/custom-exercise.js', 'js/dialogs/day-dialogs.js', 'js/dialogs/day-picker.js',
  'js/dialogs/exercise-dialog.js', 'js/dialogs/history-dialog.js', 'js/dialogs/plan-dialogs.js', 'js/dialogs/plan-item.js',
  'js/dialogs/settings-dialog.js', 'js/dialogs/siri-dialog.js', 'js/dialogs/sport-dialog.js', 'js/dialogs/test-plan.js', 'js/dialogs/order-dialog.js', 'js/dialogs/today-dialogs.js',
  'js/dialogs/warmup-dialog.js', 'js/dialogs/welcome-dialog.js',
  'js/system/offline.js', 'js/system/updater.js',
  'js/training/announcements.js', 'js/training/guided.js', 'js/training/guided-cues.js', 'js/training/guided-plan.js', 'js/training/guided-script.js', 'js/training/hold-timer.js', 'js/training/session.js', 'js/training/workout.js',
  'js/ui/actions.js', 'js/ui/balance-figure.js', 'js/ui/body-map.js', 'js/ui/day-status.js', 'js/ui/design.js', 'js/ui/development-page.js', 'js/ui/design-start.js', 'js/ui/dom.js', 'js/ui/exercise-list.js', 'js/ui/exercise-media.js', 'js/ui/figure-images.js', 'js/ui/muscle-figure.js',
  'js/ui/figure.js', 'js/ui/haptics.js', 'js/ui/modal.js', 'js/ui/notify.js', 'js/ui/parts.js', 'js/ui/platform.js', 'js/ui/pointer.js',
  'js/ui/recovery-page.js', 'js/ui/review.js', 'js/ui/router.js', 'js/ui/sort.js', 'js/ui/swipe.js', 'js/ui/touch.js', 'js/ui/week-texts.js',
  'js/vendor/three.min.js',
  'js/views/sound-button.js', 'js/views/balance-view.js', 'js/views/chat-view.js', 'js/views/guided-view.js', 'js/views/library-view.js', 'js/views/plan-view.js', 'js/views/workout-full.js', 'js/views/workout-view.js',
  'fonts/Barlow-400.woff2', 'fonts/Barlow-500.woff2', 'fonts/Barlow-600.woff2', 'fonts/Barlow-700.woff2', 'fonts/BarlowCondensed-500.woff2',
  'fonts/BarlowCondensed-600.woff2', 'fonts/BarlowCondensed-700.woff2', 'fonts/BarlowSemiCondensed-500.woff2', 'fonts/BarlowSemiCondensed-600.woff2', 'fonts/BricolageGrotesque.woff2',
];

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
  if (isMedia && url.search) return; // js/system/offline.js holt eine neue Fassung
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
