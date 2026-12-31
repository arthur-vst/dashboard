/* Nothing typed or saved may be lost: undo, a second window, going back, a sheet left open, a full phone. */
const open = async (page, url) => { await page.goto(url); await page.waitForSelector('html[data-ready]'); };
const saved = page => page.evaluate(() => JSON.parse(localStorage['desk.v2']));
const pad = n => String(n).padStart(2, '0'), T = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const line = title => `${T(1)}T10:00:00 | ${T(1)}T11:00:00 | Perso | ${title}`;
const add = async (page, text) => { await page.fill('.cap textarea', text); await page.click('.cap .main'); };
/* An iPhone freezes a window in the background: it hears nothing of what the others save. */
const deaf = page => page.addInitScript(() => addEventListener('storage', e => e.stopImmediatePropagation(), true));
const settle = page => page.waitForTimeout(80);

export default {
  async 'undo takes back one change, not what was done after it'({ page, url, assert }) {
    await open(page, url); await add(page, 'first'); await add(page, 'second');
    await page.locator('#bat input').fill('40'); await page.evaluate(l => { location.hash = '#h=' + encodeURIComponent(l); }, line('Dentist')); await page.waitForSelector('#toast.on:has-text("Calendar updated")');
    await page.click('nav [data-page=notes]'); await page.locator('.note', { hasText: 'First' }).locator('.tick').click();
    await page.click('nav [data-page=today]'); await page.locator('#bat input').fill('35'); await page.click('#toast [data-a=undo]');
    const s = await saved(page); assert.deepEqual(s.tasks.map(t => [t.text, !!t.done]), [['First', false], ['Second', false]]); assert.equal(s.energy[T(0)], 35); assert.equal(s.events.length, 1); assert.equal(await page.inputValue('#bat input'), '35');
  },
  async 'an old window never writes over what a newer one saved'({ page, url, assert, newPage }) {
    await deaf(page); await open(page, url); await add(page, 'old window');
    const p = await newPage(); await open(p, url + '#h=' + encodeURIComponent(line('Dentist'))); await add(p, 'new window'); await p.click('main [data-a=water]'); const water = (await saved(p)).days[T(0)].water;
    /* The first tap in the old window, without it having heard anything. */
    await page.click('main [data-a=water]'); let s = await saved(page);
    assert.deepEqual(s.tasks.map(t => t.text), ['Old window', 'New window']); assert.equal(s.events.length, 1); assert.equal(s.days[T(0)].water, 2 * water);
    await page.click('#toast [data-a=undo]').catch(() => {}); s = await saved(page); assert.equal(s.tasks.length, 2); assert.equal(s.events.length, 1);
    /* Coming back to a window shows what is new before anything is tapped. */
    await p.bringToFront(); await add(p, 'later'); await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))); await settle(page); assert.match(await page.innerText('main'), /New window|3 notes|Dentist/);
    await page.click('nav [data-page=notes]'); assert.equal(await page.locator('.note').count(), 3);
  },
  async 'something still being saved survives a write from another window'({ page, url, assert, newPage }) {
    await open(page, url); const p = await newPage(); await open(p, url);
    await page.evaluate(async () => (await import(new URL('js/core/ui.js', location.href).href)).go('journal')); await page.fill('[data-i=journal-line]', 'Half a line');
    await p.evaluate(async () => { const { change } = await import(new URL('js/core/ui.js', location.href).href), st = await import(new URL('js/core/store.js', location.href).href); change('x', () => { st.S.energy['2026-01-01'] = 50; }); });
    await page.waitForTimeout(600); const s = await saved(page); assert.equal(s.days[T(0)].journal, 'Half a line'); assert.equal(s.energy['2026-01-01'], 50); assert.equal(await page.inputValue('[data-i=journal-line]'), 'Half a line');
  },
  async 'going back or touching the edge does not throw away an open sheet'({ page, url, assert }) {
    await open(page, url); await page.click('nav [data-page=notes]'); await add(page, 'renew passport'); await page.click('.note .t');
    await page.click('summary:has-text("Details")'); await page.fill('[name=note]', 'A long story');
    const box = await page.locator('#sheet').boundingBox(); await page.mouse.click(box.x + 6, box.y + box.height / 2); await settle(page); assert.ok(await page.isVisible('#sheet'), 'its own edge is part of the sheet');
    await page.mouse.click(195, 20); await settle(page); assert.equal(await page.inputValue('[name=note]'), 'A long story');
    await page.goBack(); await settle(page); assert.equal(await page.inputValue('[name=note]'), 'A long story'); assert.match(await page.innerText('#toast'), /Save or cancel/);
    await page.click('dialog .foot .main'); assert.equal((await saved(page)).tasks[0].note, 'A long story'); assert.equal(await page.innerText('main h1'), 'Notes');
    /* With nothing typed, both simply close it. */
    await page.click('.note .t'); await page.mouse.click(195, 20); await settle(page); assert.equal(await page.isVisible('#sheet'), false);
    await page.click('.note .t'); await page.goBack(); await settle(page); assert.equal(await page.isVisible('#sheet'), false);
  },
  async 'calendars arriving leave an open sheet alone'({ page, url, assert }) {
    await open(page, url); await page.click('nav [data-page=notes]'); await add(page, 'renew passport'); await page.click('.note .t'); await page.fill('dialog [name=text]', 'Renew both passports');
    await page.evaluate(l => { location.hash = '#h=' + encodeURIComponent(l); }, line('Dentist')); await page.waitForSelector('#toast.on:has-text("Calendar updated")');
    assert.equal(await page.inputValue('dialog [name=text]'), 'Renew both passports'); await page.click('dialog .foot .main');
    const s = await saved(page); assert.equal(s.tasks[0].text, 'Renew both passports'); assert.equal(s.events.length, 1); assert.equal(await page.innerText('main h1'), 'Notes'); assert.equal(new URL(page.url()).hash, '');
  },
  async 'a note half written is still there after a reload'({ page, url, assert }) {
    await open(page, url); await page.fill('.cap textarea', 'call the pl'); await page.reload(); await page.waitForSelector('html[data-ready]'); assert.equal(await page.inputValue('.cap textarea'), 'call the pl');
    await page.click('.cap .main'); await page.reload(); await page.waitForSelector('html[data-ready]'); assert.equal(await page.inputValue('.cap textarea'), '');
  },
  async 'a phone that refuses to save says so, and undo still works'({ page, url, assert }) {
    await open(page, url); await add(page, 'one'); await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
    await add(page, 'two'); assert.match(await page.innerText('#toast'), /refused to save/); assert.match(await page.innerText('#toast'), /Undo/); assert.equal((await saved(page)).tasks.length, 1);
  }
};
