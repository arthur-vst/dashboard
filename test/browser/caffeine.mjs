/* Caffeine, as a person would use it. The clock is set, so the hours are the same at any time of day. */
const open = async (page, url, time = '2026-06-10T14:00:00') => { await page.clock.install({ time: new Date(time + '+02:00') }); await page.goto(url); await page.click('main [data-page=body][data-id=caffeine]'); };
const words = async (page, at) => (await page.innerText(at)).replace(/\u00a0/g, ' '), main = page => words(page, 'main'), save = page => page.click('dialog .foot .main'), saved = page => page.evaluate(() => JSON.parse(localStorage['desk.v2']));
export default {
  'caffeine: the four presets, undo, change, remove, and it stays': async ({ page, url, assert }) => {
    await open(page, url); assert.doesNotMatch(await main(page), /\b0 mg/);
    assert.match(await main(page), /Espresso\s+63 mg\s+Until 21:20\s+Red Bull\s+80 mg, 250 ml\s+Until 19:37\s+Monster\s+160 mg, 500 ml\s+Until 14:37\s+Pill\s+200 mg\s+Too late for tonight/);
    for (const id of ['espresso', 'redbull', 'monster', 'pill']) await page.click(`[data-a=caf-add][data-id=${id}]`);
    assert.match(await page.innerText('main .hero'), /503/); assert.match(await main(page), /503 mg today is above 400 mg/); await page.click('#toast button'); assert.match(await page.innerText('main .hero'), /303/); assert.doesNotMatch(await main(page), /is above/);
    await page.click('[data-a=caf-edit]:has-text("Monster")'); await page.fill('dialog [name=at]', '09:00'); await save(page); assert.match(await page.innerText('main .hero'), /223/);
    await page.click('[data-a=caf-edit]:has-text("Red Bull")'); await page.click('dialog [data-a=caf-del]'); assert.match(await page.innerText('main .hero'), /143/);
    await page.reload(); assert.match(await page.innerText('main .hero'), /143/); assert.deepEqual((await saved(page)).days['2026-06-10'].caffeine.map(x => [x.name, x.mg, x.at]), [['Espresso', 63, '14:00'], ['Monster', 160, '09:00']]);
    await page.click('nav [data-page=today]'); assert.match(await main(page), /Caffeine\s+\d+ mg left at 23:00\s+143 mg now/);
  },
  'caffeine: another amount, a later time, wrong values, code in a name': async ({ page, url, assert }) => {
    await open(page, url); await page.click('[data-a=caf-other]'); await save(page); assert.match(await page.innerText('#sherr'), /mg/);
    await page.fill('dialog [name=name]', '<img src=x>'); await page.fill('dialog [name=mg]', '100'); await page.fill('dialog [name=at]', '18:00'); await save(page);
    assert.match(await main(page), /<img src=x>\s+18:00, planned/); assert.equal(await page.locator('main img').count(), 0); assert.match(await page.innerText('main .hero'), /^0/); assert.match(await main(page), /At 23:00\s+50 mg/);
  },
  'caffeine: bedtime and speed, the chart, and time passing': async ({ page, url, assert }) => {
    await open(page, url); await page.click('[data-a=caf-add][data-id=pill]'); await page.click('[data-a=caf-set]'); await page.fill('dialog [name=bed]', '00:30'); await page.click('dialog [data-v=fast]'); await save(page);
    assert.match(await main(page), /At 00:30\s+25 mg/); await page.click('.caf-chart [data-a=pick] >> nth=17'); assert.match(await words(page, '.chartline'), /50 mg at 21:00/);
    await page.clock.fastForward(3.5 * 36e5); assert.match(await page.innerText('main .hero'), /100/);
  },
  'caffeine: after midnight it is still the same evening': async ({ page, url, assert }) => {
    await open(page, url, '2026-06-11T01:00:00'); await page.click('[data-a=caf-add][data-id=espresso]'); assert.match(await main(page), /Taken\s+Espresso\s+01:00/); assert.ok((await saved(page)).days['2026-06-11'].caffeine);
    await page.click('[data-a=caf-edit]'); await page.fill('dialog [name=at]', '22:00'); await save(page); const s = await saved(page); assert.equal(s.days['2026-06-10'].caffeine[0].at, '22:00'); assert.equal(s.days['2026-06-11'].caffeine, undefined); assert.match(await main(page), /Today\s+63 mg/);
  },
  'caffeine: found by searching in French': async ({ page, url, assert }) => { await page.goto(url); await page.click('main [data-page=search]'); await page.fill('#search-field', 'café'); await page.click('#search-results [data-id=caffeine]'); assert.ok(await page.isVisible('.caf-presets')); },
  'caffeine: the last tab in Body, all five on one line': async ({ page, url, assert }) => {
    for (const width of [320, 375, 390]) { await page.setViewportSize({ width, height: 700 }); await page.goto(url + '?demo'); await page.click('nav [data-page=body]'); await page.click('[data-a=body-part][data-id=caffeine]'); const t = await page.$$eval('[data-a=body-part]', l => l.map(b => [b.innerText, b.getBoundingClientRect().top])); assert.deepEqual(t.map(x => x[0]), ['Training', 'Sleep', 'Food', 'Meals', 'Caffeine']); assert.equal(new Set(t.map(x => x[1])).size, 1, 'wraps at ' + width); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }
  }
};
