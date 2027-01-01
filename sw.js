/* Keeps a copy of the page on the phone so it opens at once, with or without a connection. Only the page itself, never your data.
   tools/stamp.mjs writes the next two lines. Run it after every change, or phones keep the old version. */
const NAME = 'desk-3878a5b740';
const FILES = ["./","index.html","guide.html","guide.js","manifest.webmanifest","icon-180.png","icon-512.png","css/calendar.css","css/core.css","css/focus.css","css/guide.css","css/habits.css","css/journal.css","css/life.css","css/meals.css","css/money.css","css/notes.css","css/settings.css","css/today.css","css/training.css","js/app.js","js/core/charts.js","js/core/merge.js","js/core/openfood.js","js/core/parse.js","js/core/photo.js","js/core/plan.js","js/core/store.js","js/core/tidy.js","js/core/ui.js","js/core/util.js","js/features/body.js","js/features/caffeine.js","js/features/calendar.js","js/features/estimate.js","js/features/focus.js","js/features/food.js","js/features/goals.js","js/features/habits.js","js/features/journal.js","js/features/life.js","js/features/meals.js","js/features/money.js","js/features/notes.js","js/features/people.js","js/features/review.js","js/features/search.js","js/features/settings.js","js/features/sleep.js","js/features/today.js","js/features/training.js","js/logic/body.js","js/logic/caffeine.js","js/logic/calendar.js","js/logic/dishes.js","js/logic/estimate.js","js/logic/focus.js","js/logic/food.js","js/logic/goals.js","js/logic/habits.js","js/logic/journal.js","js/logic/label.js","js/logic/meals.js","js/logic/money.js","js/logic/notes.js","js/logic/people.js","js/logic/review.js","js/logic/search.js","js/logic/sleep.js","js/logic/today.js","js/logic/training.js","js/sample.js","js/theme.js"];
self.addEventListener('install', e => { e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil((async () => {
  const names = (await caches.keys()).filter(n => n.startsWith('desk-') && n !== NAME);
  await Promise.all(names.map(n => caches.delete(n))); await self.clients.claim();
  /* The first Desk (desk-1 to desk-9) saved elsewhere: what is typed in a window still showing it would never be seen here. */
  if (names.some(n => /^desk-\d$/.test(n))) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
})()); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  /* The label reader is large, so it is kept only once it has been used. */
  if (e.request.url.includes('/vendor/')) { e.respondWith(caches.open('vendor-tesseract-7').then(async c => { const was = await c.match(e.request); if (was) return was; const r = await fetch(e.request); if (r.ok) await c.put(e.request, r.clone()).catch(() => {}); return r; })); return; }
  e.respondWith(caches.open(NAME).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
