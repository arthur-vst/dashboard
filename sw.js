/* Keeps a copy of the page on the phone so it opens at once, with or without a connection. Only the page itself, never your data.
   tools/stamp.mjs writes the next two lines. Run it after every change, or phones keep the old version. */
const NAME = 'desk-fe0d854076';
const FILES = ["./","index.html","guide.html","guide.js","manifest.webmanifest","icon-180.png","icon-512.png","css/calendar.css","css/core.css","css/focus.css","css/habits.css","css/journal.css","css/life.css","css/meals.css","css/money.css","css/notes.css","css/settings.css","css/today.css","css/training.css","js/app.js","js/core/charts.js","js/core/parse.js","js/core/plan.js","js/core/store.js","js/core/ui.js","js/core/util.js","js/features/body.js","js/features/calendar.js","js/features/focus.js","js/features/food.js","js/features/goals.js","js/features/habits.js","js/features/journal.js","js/features/life.js","js/features/meals.js","js/features/money.js","js/features/notes.js","js/features/people.js","js/features/review.js","js/features/search.js","js/features/settings.js","js/features/sleep.js","js/features/today.js","js/features/training.js","js/logic/body.js","js/logic/meals.js","js/sample.js","js/theme.js"];
self.addEventListener('install', e => { e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('desk-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(NAME).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
