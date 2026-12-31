/* Money in a real page. Amounts are typed the French way. */
const visit = async (page, url, id = 'money', at = {}) => { if (page.url() === 'about:blank') await page.goto(url); await page.evaluate(([id, at]) => import('/js/core/ui.js').then(u => u.go(id, at)), [id, at]); };
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('desk.v2')));
const ok = page => page.click('#sheet .btn.main');
const today = page => page.evaluate(() => import('/js/core/util.js').then(u => u.today()));
const later = (page, n) => page.evaluate(n => import('/js/core/util.js').then(u => u.addDays(u.today(), n)), n);

export default {
  'money: all balances on one sheet, undo, reload, history': async ({ page, url, assert }) => {
    await visit(page, url); await page.click('[data-a=money-banks]');
    const f = page.locator('#sheet input'); assert.equal(await f.count(), 3);
    await f.nth(0).fill('1 234,50'); await f.nth(1).fill('62,5'); await f.nth(2).fill('abc'); await ok(page);
    assert.match(await page.innerText('#sherr'), /not a number/);
    await f.nth(2).fill(''); await ok(page);
    assert.match(await page.innerText('.hero'), /1,297/);
    assert.deepEqual((await saved(page)).accounts.map(a => a.hist.map(h => h.v)), [[1234.5], [62.5], []]);
    await page.click('[data-a=undo]'); assert.match(await page.innerText('.hero'), /No balance yet/);
    await page.click('[data-a=money-all]'); await f.nth(0).fill('1000'); await ok(page);
    await page.click('[data-a=money-all]'); await ok(page); assert.match(await page.innerText('#toast'), /Nothing changed/);
    await page.click('[data-page=account]:has-text("BoursoBank")');
    await page.click('[data-d=past]'); await page.fill('[name=v]', '900,25'); await page.fill('[name=d]', await later(page, -20)); await ok(page);
    assert.match(await page.innerText('#view'), /Up €99.75 \(11.1%\)/);
    await page.click(`[data-a=money-balance][data-d="${await later(page, -20)}"]`); await page.fill('[name=v]', '1100'); await ok(page);
    assert.match(await page.innerText('#view'), /Down €100/);
    await page.click(`[data-a=money-balance][data-d="${await today(page)}"]`); await page.check('[name=below]'); await ok(page);
    assert.match(await page.innerText('.hero'), /-€1,000/);
    await page.click(`[data-a=money-balance][data-d="${await today(page)}"]`); await page.click('[data-a=money-balance-del]');
    assert.match(await page.innerText('.hero'), /1,100/); await page.click('[data-a=undo]'); assert.match(await page.innerText('.hero'), /-€1,000/);
    await page.reload(); assert.match(await page.innerText('.hero'), /-€1,000/);
    await page.click('[data-a=money-account]'); await page.click('[data-a=money-account-del]'); assert.equal(await page.locator('[data-page=account]').count(), 2);
    await page.click('[data-a=undo]'); assert.equal(await page.locator('[data-page=account]').count(), 3);
  },
  'money: names are never read as code': async ({ page, url, assert }) => {
    const bad = '<img src=x onerror="window.hit=1">';
    await visit(page, url); await page.click('.panel [data-a=money-account]'); await page.fill('[name=name]', bad); await page.fill('[name=v]', '5'); await ok(page);
    await page.click('[data-a=money-sub]:has-text("Another")'); await page.fill('[name=name]', bad); await page.fill('[name=price]', '13,49'); await ok(page);
    await page.click('[data-a=money-pot-edit]'); await page.fill('[name=name]', bad); await page.fill('[name=target]', '100'); await ok(page);
    await page.click('[data-a=money-pot]'); await page.click('#sheet [data-a=close]'); await page.click('[data-a=money-all]'); await page.click('#sheet [data-a=close]');
    await page.click('[data-a=money-bill]'); await page.fill('[name=amount]', '30'); await page.click('#sheet [data-v=own]'); await page.fill('[name=n0]', bad); await page.click('#sheet [data-a=close]');
    await page.click('[data-page=account]'); assert.equal(await page.innerText('h1'), bad);
    await visit(page, url, 'subscriptions'); assert.equal(await page.locator('#view img, #sheet img').count(), 0); assert.equal(await page.evaluate(() => window.hit), undefined);
  },
  'money: subscriptions roll forward, pause and reach the calendar': async ({ page, url, assert }) => {
    await visit(page, url); await page.click('[data-a=money-sub][data-v=Netflix]'); await ok(page); assert.match(await page.innerText('#sherr'), /price/);
    await page.fill('[name=price]', '13,49'); await page.fill('[name=next]', '2024-01-31'); await ok(page);
    assert.match(await page.innerText('#view'), /€13.49 a month, €161.88 a year/);
    const on = () => page.evaluate(async () => { const u = await import('/js/core/ui.js'), t = await import('/js/core/util.js'), out = []; for (let i = 0; i < 31; i++) out.push(...u.extrasOn(t.addDays(t.today(), i)).filter(x => x.kind === 'payment')); return out; });
    assert.deepEqual((await on()).map(x => x.title), ['Payment: Netflix, €13.49']);
    await page.click('[data-a=money-sub][data-id]'); await page.fill('[name=price]', '14'); await ok(page);
    assert.deepEqual((s => [s.next, s.price])((await saved(page)).subs[0]), ['2024-01-31', 14]);
    await page.click('[data-a=money-hide]'); assert.deepEqual((await on()).map(x => x.title), ['Payment: Netflix']); await page.click('[data-a=money-hide]');
    await page.click('[data-page=subscriptions]'); await page.click('[data-a=money-sub][data-id]'); await page.click('[data-a=money-sub-off]');
    assert.equal((await on()).length, 0); assert.match(await page.innerText('#view'), /Paused/);
    await page.click('[data-a=money-sub][data-id]'); await page.click('[data-a=money-sub-off]'); assert.equal((await on()).length, 1);
    await page.click('[data-a=money-sub][data-id]'); await page.click('[data-a=money-sub-del]'); await page.click('[data-a=undo]'); assert.equal((await saved(page)).subs.length, 1);
  },
  'money: a savings goal fills up in two taps': async ({ page, url, assert }) => {
    await visit(page, url); await page.click('[data-a=money-pot-edit]'); await page.fill('[name=name]', 'Holiday'); await page.fill('[name=target]', '162,5'); await page.fill('[name=saved]', '50'); await ok(page);
    await page.click('[data-a=money-pot]'); await page.click('#sheet [data-v="100"]'); assert.match(await page.innerText('.mny-pot'), /€12.50 to go/);
    await page.click('[data-a=money-pot]'); await page.fill('[name=v]', '900'); await page.click('[data-a=money-pot-take]'); assert.match(await page.innerText('#sherr'), /not that much/);
    await page.fill('[name=v]', '12,5'); await ok(page); assert.match(await page.innerText('.mny-pot'), /Reached/);
    await page.click('[data-a=undo]'); await page.click('[data-a=money-pot]'); await page.click('#sheet [data-v="-50"]'); assert.equal((await saved(page)).pots[0].saved, 100);
    await page.click('[data-a=money-pot]'); await page.click('#sheet [data-a=money-pot-edit]'); await page.fill('[name=by]', await later(page, 100)); await ok(page); assert.match(await page.innerText('.mny-pot'), /a month to be there by/);
    await page.click('[data-a=money-pot]'); await page.click('#sheet [data-a=money-pot-edit]'); await page.click('[data-a=money-pot-del]'); await page.click('[data-a=undo]'); assert.equal(await page.locator('.mny-pot').count(), 1);
  },
  'money: hidden amounts are nowhere, and an empty field keeps them': async ({ page, url, assert }) => {
    await page.goto(url + '?demo'); await visit(page, url); await page.click('[data-a=money-hide]');
    const none = async where => { const h = await page.evaluate(() => document.querySelector('#view').innerHTML + document.querySelector('#sheet').innerHTML + document.querySelector('#toast').innerHTML); assert.ok(!/€\s?\d|value="\d+\.\d\d"/.test(h), where + ' ' + (h.match(/.{40}(€\s?\d|value="\d+\.\d\d").{20}/) || [''])[0]); };
    await none('money'); await page.click('[data-a=money-all]'); await none('all'); await ok(page); assert.match(await page.innerText('#toast'), /Nothing changed/);
    const price = () => page.evaluate(() => import('/js/core/store.js').then(s => s.S.subs.map(x => x.price).join())), was = await price();
    await page.click('[data-a=money-sub]'); await none('sub'); await ok(page); assert.equal(await price(), was);
    await page.click('[data-a=money-pot]'); await page.click('#sheet [data-a=money-pot-edit]'); await none('pot'); await ok(page); assert.equal(await page.evaluate(() => import('/js/core/store.js').then(s => s.S.pots[0].saved)), 760);
    await visit(page, url, 'subscriptions'); await none('subscriptions'); await visit(page, url, 'account', { id: 'm1' }); await none('account');
    await page.click('[data-a=money-balance]'); await none('balance'); await page.click('#sheet [data-a=close]');
    const out = await page.evaluate(async () => { const u = await import('/js/core/ui.js'); return JSON.stringify([u.parts.finders.find(f => f.name === 'Money').find('i'), u.parts.hub.map(h => h.view())]); });
    assert.match(out, /BoursoBank|Spotify/); assert.ok(!/€/.test(out), out);
  },
  'money: the line follows a finger, and a period can be chosen': async ({ page, url, assert }) => {
    await page.goto(url + '?demo'); await visit(page, url); const last = await page.innerText('.chartline'), box = await page.locator('.mny-chart svg').boundingBox();
    await page.mouse.move(box.x + box.width - 5, box.y + 50); await page.mouse.down(); await page.mouse.move(box.x + 60, box.y + 50, { steps: 4 }); await page.mouse.up();
    assert.notEqual(await page.innerText('.chartline'), last);
    await page.click('[data-a=money-range][data-id="1M"]'); assert.equal(await page.innerText('.chartline'), last); assert.equal(await page.getAttribute('[data-id="1M"]', 'aria-pressed'), 'true');
  },
  'money: a bill is split and shared as text': async ({ page, url, assert }) => {
    await page.addInitScript(() => { navigator.share = async x => { window.shared = x.text; }; });
    await visit(page, url); await page.click('[data-a=money-bill]'); await ok(page); assert.match(await page.innerText('#sherr'), /amount/);
    await page.fill('[name=amount]', '100'); await page.click('[aria-label="One person more"]'); assert.match(await page.innerText('#mny-out'), /2 × €33.33, 1 × €33.34/);
    await page.click('#sheet [data-v=own]'); await page.fill('[name=n0]', 'Léa'); await page.fill('[name=s0]', '40,5'); await page.click('#sheet [data-v="10"]');
    await ok(page); assert.equal(await page.evaluate(() => window.shared), '€110.00 with 10% tip for 3\nLéa: €44.55\nPerson 2: €32.73\nPerson 3: €32.72');
  }
};
