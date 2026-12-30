/* Real-browser check of the main flows. Needs Playwright and the page served at the address below. */
const { chromium } = require('playwright'), assert = require('node:assert/strict');
const URL0 = process.argv[2] || 'http://localhost:8123/';
const pad = n => String(n).padStart(2, '0');
const at = (days, h, m = 0) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(h, m, 0, 0); const o = -d.getTimezoneOffset(), s = o < 0 ? '-' : '+'; return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00${s}${pad(Math.abs(o) / 60 | 0)}:${pad(Math.abs(o) % 60)}`; };
process.env.TZ = 'Europe/Paris';
(async () => {
  const b = await chromium.launch(), errs = [];
  const make = async () => { const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, timezoneId: 'Europe/Paris', permissions: ['clipboard-read', 'clipboard-write'] }); c.on('page', p => { p.on('pageerror', e => errs.push(e.message)); }); return c; };
  const T = {
    async 'import from the shortcut, then reload'() {
      const c = await make(), p = await c.newPage(), out = []; p.on('request', r => out.push(r.url()));
      const lines = ['calendar', `kcal | ${at(0, 0, 5)} | ${at(0, 0, 5)} | 420,5`, `kcal | ${at(-1, 12)} | ${at(-1, 12)} | 900`, `protein | ${at(0, 0, 5)} | ${at(0, 0, 5)} | 31`, `water | ${at(0, 0, 6)} | ${at(0, 0, 6)} | 500`, `sleep | ${at(-1, 23)} | ${at(0, 3)} | Core`, `sleep | ${at(0, 3)} | ${at(0, 6, 30)} | Deep`,
        `event | ${at(1, 10)} | ${at(1, 11)} | Travail | <img src=x onerror="window.hacked=1"> & co`, `event | ${at(1, 20)} | ${at(1, 23)} | Fêtes | Chez Léa`, 'kcal | garbage | x | 1'];
      await p.goto(URL0 + '#h=' + encodeURIComponent(lines.join('\n'))); 
      assert.equal(new URL(p.url()).hash, '');
      const has = async s => assert.ok((await p.innerText('main')).includes(s), 'missing: ' + s);
      for (const s of ['421', '7 h 30', '0.5 L', 'Chez Léa', '& co', '1 line could not be read']) await has(s);
      await p.reload(); await has('Chez Léa'); await has('7 h 30');
      assert.equal(await p.evaluate(() => window.hacked), undefined);
      assert.ok(out.every(u => u.startsWith(URL0) && !u.includes('420')), 'data left the page');
      await c.close();
    },
    async 'notes: add, tick, undo, edit, energy'() {
      const c = await make(), p = await c.newPage(); await p.goto(URL0);
      await p.fill('[name=q]', 'dentiste demain 11h\nfinish the deck today 2h\npay rent today !'); await p.click('.btn:has-text("Add")');
      assert.equal(await p.locator('#daylist .strong li').count(), 2);
      for (const [v, k] of [['80', 'high'], ['75', ''], ['25', ''], ['20', 'weak'], ['15', 'weak'], ['10', 'empty'], ['5', 'empty']]) { await p.locator('#bat input').fill(v); assert.equal((await p.getAttribute('#bat', 'class')).replace(/battery| low|\s/g, ''), k, v); }
      await p.locator('#bat input').fill('15'); assert.equal(await p.locator('#daylist .strong li').count(), 1); assert.match(await p.innerText('#daylist'), /Waiting until tomorrow \(1\)/);
      await p.click('#daylist .strong .tick'); assert.equal(await p.locator('#daylist .strong li').count(), 0);
      await p.click('#toast button'); assert.equal(await p.locator('#daylist .strong li').count(), 1);
      await p.click('#daylist .strong .tap'); await p.fill('dialog [name=text]', 'Pay the rent'); await p.click('dialog .chip:has-text("Famille")'); await p.click('dialog .main');
      assert.match(await p.innerText('#daylist'), /Pay the rent\s+Famille, important/);
      await p.reload(); assert.match(await p.innerText('#daylist'), /Pay the rent/); assert.equal(await p.inputValue('#bat input'), '15');
      await c.close();
    },
    async 'workout: starter plan, sets, reload midway, finish'() {
      const c = await make(), p = await c.newPage(); await p.goto(URL0); const body = () => p.click('nav [data-tab=body]');
      await body(); await p.click('[data-a=starter]'); await p.click('li:has-text("Push") [data-a=start]');
      await p.fill('[data-set="0,0,kg"]', '62,5'); await p.click('[data-a=set][data-id="0,0"]'); assert.ok(await p.isVisible('#rest'));
      await p.reload(); await body(); assert.equal(await p.inputValue('[data-set="0,0,kg"]'), '62.5');
      await p.click('[data-a=finish]'); assert.match(await p.innerText('main'), /1 set\b/);
      await p.click('li:has-text("Push") [data-a=start]'); assert.match(await p.innerText('main'), /Last time 62.5 kg x 8/);
      await c.close();
    },
    async 'habits, water, food, money'() {
      const c = await make(), p = await c.newPage(); await p.goto(URL0);
      await p.click('[data-a=habit]'); await p.fill('dialog [name=name]', 'Read'); await p.click('dialog .main'); await p.click('[data-a=habit-tick]'); assert.match(await p.innerText('main'), /1 day in a row/);
      await p.click('[data-a=water]'); assert.match(await p.innerText('main'), /0.25 L/);
      await p.click('nav [data-tab=body]'); await p.click('[data-a=body][data-id=food]'); await p.click('[data-a=food]'); await p.fill('dialog [name=kcal]', '105'); await p.click('dialog .main'); assert.match(await p.innerText('main'), /105 kcal/);
      await p.click('nav [data-tab=money]'); await p.click('[data-a=banks]'); await p.click('li:has-text("BoursoBank") button'); await p.fill('dialog [name=v]', '1 234,50'); await p.click('dialog .main'); assert.match(await p.innerText('.hero'), /1,235/);
      await p.click('[data-a=hide]'); assert.ok(!/1,23/.test(await p.innerText('main')));
      await c.close();
    },
    async 'backup round trip, unreadable data is kept, example never saves'() {
      const c = await make(), p = await c.newPage(); await p.goto(URL0); await p.evaluate(() => { navigator.canShare = undefined; });
      await p.fill('[name=q]', 'keep me today'); await p.click('.btn:has-text("Add")'); await p.click('[data-a=settings]');
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-a=copy]')]), f = await dl.path();
      await p.click('[data-a=erase]'); await p.click('dialog .main'); assert.ok(!/Keep me/.test(await p.innerText('main')));
      await p.click('[data-a=settings]'); const [ch] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-a=restore]')]); await ch.setFiles(f);
      await p.waitForSelector('text=Keep me');
      const before = await p.evaluate(() => localStorage['desk.v1']); await p.goto(URL0 + '?demo'); await p.click('[data-a=water]'); assert.equal(await p.evaluate(() => localStorage['desk.v1']), before);
      await p.evaluate(() => { localStorage['desk.v1'] = '{broken'; }); await p.goto(URL0); assert.match(await p.innerText('main'), /could not be read/); assert.equal(await p.evaluate(() => localStorage['desk.v1.unreadable']), '{broken');
      await c.close();
    },
    async 'meals: plan, reload, swap, shop, eaten, own recipe, Claude answer'() {
      const c = await make(), p = await c.newPage(), out = []; p.on('request', r => out.push(r.url())); await p.goto(URL0);
      const text = () => p.innerText('main'), meals = async () => { await p.click('nav [data-tab=body]'); await p.click('[data-a=body][data-id=meals]'); }, saved = () => p.evaluate(() => JSON.parse(localStorage['desk.v1']).meals);
      await meals(); await p.click('[data-a=meal-goals]'); await p.click('dialog [data-id=cut]'); assert.equal(await p.inputValue('dialog [name=kcal]'), '1800');
      await p.fill('dialog [name=carbs]', '300'); assert.match(await p.innerText('#mcheck'), /above/); await p.click('dialog [data-id=cut]'); await p.fill('dialog [name=days]', '5'); await p.fill('dialog [name=people]', '2'); await p.fill('dialog [name=budget]', '70'); await p.click('dialog .foot .main');
      assert.equal(await p.locator('.week.pick button').count(), 5); assert.match(await text(), /of 1,800/);
      await p.reload(); assert.match(await text(), /Meals[^]*Lunch[^]*Dinner/); await meals();
      const a = await saved(); await p.click('[data-a=meal-swap][data-id="0,lunch"]'); const b = await saved(); assert.notEqual(a.plan[0].lunch.id, b.plan[0].lunch.id); assert.equal(a.plan[0].dinner.id, b.plan[0].dinner.id);
      await p.click('#toast button'); assert.deepEqual((await saved()).plan, a.plan);
      await p.click('[data-a=meals][data-id=shop]'); assert.match(await text(), /5 days, 2 people/); await p.click('[data-a=got]'); assert.match(await text(), /In the basket/);
      await p.evaluate(() => { navigator.share = undefined; }); await p.click('[data-a=shop-share]'); await p.waitForSelector('#toast.on:has-text("List copied")'); assert.match(await p.evaluate(() => navigator.clipboard.readText()), /^- .+: \d/);
      await p.click('.back'); await p.click('[data-a=recipe]'); await p.click('[data-a=rate][data-v=like]'); await p.click('[data-a=eaten]'); await p.click('[data-a=body][data-id=food]'); assert.match(await text(), /kcal, added here/); assert.match(await text(), /your 1,800 goal/);
      await meals(); await p.click('[data-a=meals][data-id=recipes]'); await p.click('[data-a=own]'); await p.fill('dialog [name=name]', '<b>Tarte</b> maison'); await p.selectOption('dialog .item >> nth=0 >> select', 'oeufs'); await p.fill('dialog .item >> nth=0 >> input', '120'); await p.fill('dialog [name=steps]', 'Battre\nCuire'); await p.click('dialog .foot .main');
      await p.fill('#find', 'TARTE'); assert.equal(await p.locator('#found li').count(), 1); assert.match(await text(), /<b>Tarte<\/b> maison[^]*yours/); await p.fill('#find', 'boeuf'); await p.fill('#find', '');
      await p.click('[data-a=ask]'); await p.fill('dialog [name=idea]', 'saumon léger'); await p.click('[data-a=ask-copy]'); await p.waitForSelector('dialog :text("Copied")'); assert.match(await p.evaluate(() => navigator.clipboard.readText()), /saumon léger[^]*identifiant_ingredient/);
      await p.fill('dialog [name=answer]', 'sorry'); await p.click('dialog .foot .main'); assert.match(await p.innerText('#sherr'), /No recipe found/);
      await p.fill('dialog [name=answer]', 'Voici :\n```json\n[{"name":"Saumon vapeur","veg":false,"items":[["saumon",130],["__proto__",9],["riz",60]],"steps":["Cuire"]}]\n```'); await p.click('dialog .foot .main'); await p.reload(); await meals(); await p.click('[data-a=meals][data-id=recipes]'); assert.match(await text(), /Saumon vapeur[^]*from Claude/);
      await p.click('#found button:has-text("Saumon vapeur")'); await p.click('dialog [data-a=own]'); await p.click('dialog [data-a=own-del]'); assert.ok(!/Saumon vapeur/.test(await text()));
      assert.ok(out.every(u => u.startsWith(URL0)), 'something left the page'); await c.close();
    },
    async 'opens without a connection'() {
      const c = await make(), p = await c.newPage(); await p.goto(URL0); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(500);
      await c.setOffline(true); await p.reload(); assert.match(await p.innerText('main'), /Fill your desk/); await p.goto(URL0 + 'guide.html'); assert.match(await p.innerText('h1'), /Connect Health/);
      await c.close();
    }
  };
  const res = await Promise.all(Object.entries(T).map(([n, f]) => f().then(() => [n], e => [n, e.message.split('\n').slice(0, 8).join('\n')])));
  for (const [n, e] of res) console.log(e ? 'FAIL' : 'ok  ', n, e || '');
  if (errs.length) console.log('page errors', errs);
  await b.close(); process.exit(res.some(r => r[1]) || errs.length ? 1 : 0);
})();
