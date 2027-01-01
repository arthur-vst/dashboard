/* What everything else rests on: the import, old data, going back, offline, copies, and nothing leaking. */
const stamp = (days, h, m = 0) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, m, 0, 0); const o = -d.getTimezoneOffset(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:00+${p(o / 60 | 0)}:${p(o % 60)}`; };
const open = async (page, url) => { await page.goto(url); await page.waitForSelector('html[data-ready]'); };
const PAGES = ['today', 'notes', 'calendar', 'free', 'body', 'exercise', 'exercises', 'workouts', 'body-weight', 'nights', 'food-add', 'caffeine', 'shopping', 'pantry', 'recipes', 'life', 'money', 'account', 'subscriptions', 'goals', 'goal', 'habits', 'habit', 'journal', 'entry', 'focus', 'people', 'person', 'review', 'ritual', 'search', 'settings'];
export default {
  async 'the shortcut brings calendars in, and the address is cleaned'({ page, url, assert }) {
    const lines = [`${stamp(1, 10)} | ${stamp(1, 11)} | Travail | <img src=x onerror="window.hacked=1"> & co`, `event | ${stamp(1, 20)} | ${stamp(1, 23)} | Fêtes | Chez Léa`, `Sleep | ${stamp(0, 1)} | ${stamp(0, 2)} | Deep`, 'garbage | x'];
    await open(page, url + '#h=' + encodeURIComponent(lines.join('\n')));
    assert.equal(new URL(page.url()).hash, ''); assert.match(await page.innerText('#toast'), /2 events ahead/);
    for (const again of [0, 1]) { assert.match(await page.innerText('main'), /Chez Léa/); assert.match(await page.innerText('main'), /& co/); await page.reload(); await page.waitForSelector('html[data-ready]'); }
    for (const p of ['calendar', 'settings', 'search', 'review']) { await page.evaluate(p => { const b = document.createElement('button'); b.dataset.a = 'go'; b.dataset.page = p; document.body.append(b); b.click(); b.remove(); }, p); }
    assert.equal(await page.evaluate(() => window.hacked), undefined);
    await page.goto(url + '#h=' + encodeURIComponent('Sleep | a | b | Deep')); await page.waitForSelector('#toast.on'); assert.match(await page.innerText('#toast'), /old Health shortcut/); assert.equal(await page.evaluate(() => JSON.parse(localStorage['desk.v2']).events.length), 2);
  },
  async 'data from the first Desk is still there'({ page, url, assert }) {
    await page.goto(url + 'manifest.webmanifest');
    await page.evaluate(() => { const d = new Date(), t = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); localStorage['desk.v1'] = JSON.stringify({ v: 1, tasks: [{ id: 'a', text: 'Old note', cat: 'perso', date: t, time: null, mins: 30, imp: true, done: null }], habits: [], days: { [t]: { water: 250, food: [], health: { water: 500, sleep: { total: 430 } } } }, energy: {}, events: [], calMap: {}, plans: [], sessions: [], accounts: [{ id: 'b', name: 'Bourso', kind: 'cash', hist: [{ d: t, v: 1200 }] }], settings: {} }); });
    await open(page, url); const text = await page.innerText('main'); assert.match(text, /Old note/); assert.match(text, /0\.75 L/); assert.match(text, /7 h 10/);
    await page.click('main [data-a=water]'); const both = await page.evaluate(() => [localStorage['desk.v1'].includes('Old note'), JSON.parse(localStorage['desk.v2']).accounts[0].hist[0].v]); assert.deepEqual(both, [true, 1200]);
  },
  async 'unreadable data is kept, and the example never saves'({ page, url, assert }) {
    await page.goto(url + 'manifest.webmanifest'); await page.evaluate(() => { localStorage['desk.v2'] = '{broken'; }); await open(page, url);
    assert.match(await page.innerText('main'), /could not be read/); assert.equal(await page.evaluate(() => localStorage['desk.unreadable']), '{broken');
    await open(page, url + '?demo'); await page.click('main [data-a=water]'); assert.equal(await page.evaluate(() => localStorage['desk.v2']), '{broken');
  },
  async 'every page opens, empty and with the example, without spilling sideways'({ page, url, assert }) {
    for (const q of ['', '?demo']) for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 700 }); await open(page, url + q);
      for (const id of PAGES) {
        const r = await page.evaluate(id => { const b = document.createElement('button'); b.dataset.a = 'go'; b.dataset.page = id; document.body.append(b); b.click(); b.remove(); return { page: history.state.page, over: document.documentElement.scrollWidth - innerWidth, h: !!document.querySelector('main h1, main .hero') || document.querySelector('main').innerText.length > 20, bad: (document.querySelector('main').innerText.match(/undefined|NaN|\[object|null|Invalid Date/) || [''])[0] }; }, id);
        assert.equal(r.page, id); assert.ok(r.over <= 0, `${id}${q} at ${width} spills ${r.over}px`); assert.ok(r.h, id + ' is blank'); assert.equal(r.bad, '', `${id}${q} shows ${r.bad}`);
      }
    }
  },
  async 'swiping back returns to the page before'({ page, url, assert }) {
    await open(page, url + '?demo'); await page.click('nav [data-page=life]'); await page.click('main [data-page=money]'); await page.goBack(); assert.equal(await page.innerText('main h1'), 'Life'); await page.goBack(); assert.ok(await page.isVisible('#bat, .battery'));
  },
  async 'opens without a connection'({ page, url, assert, context }) {
    await open(page, url); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForFunction(async () => (await Promise.all((await caches.keys()).map(async k => (await (await caches.open(k)).keys()).length))).some(n => n > 40));
    await context.setOffline(true); await page.reload(); await page.waitForSelector('html[data-ready]'); assert.ok(await page.isVisible('nav')); await page.goto(url + 'guide.html'); assert.ok(await page.isVisible('h1'));
  }
};
