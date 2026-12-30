/* People, review, search and settings in a real browser. */
import { readFile } from 'node:fs/promises';
const pad = n => String(n).padStart(2, '0'), iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const T = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
const EVIL = '<img src=x onerror="window.hacked=1">';
const saved = p => p.evaluate(() => JSON.parse(localStorage['desk.v2']));
const text = p => p.innerText('main');
/* Opens Desk with some data already saved, on the page asked for. */
async function start(page, url, data, id) {
  await page.goto(url); await page.waitForSelector('html[data-ready]');
  if (data) { await page.evaluate(d => { localStorage['desk.v2'] = JSON.stringify({ v: 2, ...d }); }, data); await page.reload(); await page.waitForSelector('html[data-ready]'); }
  await show(page, id);
}
const show = (page, id, at) => page.evaluate(async ([id, at]) => { const u = await import(new URL('js/core/ui.js', location.href)); u.go(id, at || {}); }, [id, at]);
const undo = p => p.click('#toast [data-a=undo]');
const task = (id, o) => ({ id, text: id, cat: 'perso', mins: 30, imp: false, done: null, ...o });

export default {
  'people: add, edit, gifts, seen, note, remove, undo, reload': async ({ page, url, assert }) => {
    await start(page, url, null, 'people');
    await page.click('main [data-a=person-edit]'); await page.fill('dialog [name=name]', EVIL);
    await page.fill('dialog [name=d]', '31'); await page.selectOption('dialog [name=m]', '2'); await page.click('dialog .main'); assert.match(await page.innerText('#sherr'), /does not exist/);
    const b = T(5); await page.fill('dialog [name=d]', String(b.getDate())); await page.selectOption('dialog [name=m]', String(b.getMonth() + 1)); await page.fill('dialog [name=y]', String(b.getFullYear() - 30)); await page.selectOption('dialog [name=every]', '28'); await page.click('dialog .main');
    assert.match(await text(page), /<img src=x[^]*Not seen yet/);
    await page.click('main [data-page=person]'); assert.match(await text(page), /5 days[^]*until they turn 30/i);
    await page.click('[data-a=person-seen]'); assert.match(await text(page), /Last seen today/); await undo(page); assert.match(await text(page), /No visit noted/); await page.click('[data-a=person-seen]');
    for (const g of ['Teapot', EVIL]) { await page.fill('[data-f=person-gift-add] input', g); await page.keyboard.press('Enter'); }
    assert.equal(await page.locator('[data-a=person-gift]').count(), 2); await page.locator('[data-a=person-gift]').first().click(); assert.equal((await saved(page)).people[0].gifts[0].done, true);
    await page.click('[data-a=person-gift-note]'); const s = await saved(page); assert.equal(s.tasks[0].date, iso(T(1))); assert.equal(await page.locator('[data-a=person-gift-note]').count(), 0);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-a=person-ics]')]); assert.match(await readFile(await dl.path(), 'utf8'), /RRULE:FREQ=YEARLY/);
    await page.reload(); assert.match(await text(page), /Last seen today[^]*Teapot/);
    await page.click('[data-a=person-edit]'); await page.click('[data-a=person-del]'); assert.equal((await saved(page)).people.length, 0); await undo(page); assert.equal((await saved(page)).people.length, 1);
    assert.equal(await page.evaluate(() => window.hacked), undefined);
  },
  'people: birthdays in the calendar are only suggested': async ({ page, url, assert }) => {
    const E = (title, n) => { const d = T(n); d.setHours(0); return { s: +d, e: +d + 864e5, cal: 'Anniversaires', title }; };
    await start(page, url, { events: [E('Anniversaire de Nina', 9), E('Anniv Hugo', 12), E('Birthday dinner', 3)] }, 'people');
    assert.equal(await page.locator('[data-a=person-accept]').count(), 2); assert.equal(((await saved(page)).people || []).length, 0);
    await page.click('[data-a=person-accept][data-id=nina]'); await page.click('[data-a=person-skip][data-id=hugo]');
    assert.equal(await page.locator('[data-a=person-accept]').count(), 0); assert.deepEqual((await saved(page)).people.map(p => [p.name, p.born]), [['Nina', iso(T(9)).slice(5)]]);
  },
  'review: numbers, switcher, honest patterns, ritual': async ({ page, url, assert }) => {
    const days = {}; for (let i = 1; i <= 24; i++) days[iso(T(-i))] = { sleep: i % 2 ? 460 : 340, mood: i % 2 ? 4 : 2 };
    await start(page, url, { days, tasks: [task('Late one', { date: iso(T(-2)) }), task('Late two', { date: iso(T(-3)) }), task('Idea A'), task('Idea B'), task('Idea C'), task('Idea D'), task('Finished', { done: +T(-8) })] }, 'review');
    assert.match(await text(page), /Average sleep[^]*Higher mood went together with days after 7 h[^]*on the 12 days[^]*does not say one caused/i);
    assert.match(await text(page), /Workouts\s*No data/);
    for (const v of ['month', 'year', 'week']) { await page.click(`[data-a=review-view][data-id=${v}]`); assert.equal(await page.getAttribute(`[data-a=review-view][data-id=${v}]`, 'aria-pressed'), 'true'); }
    const title = await page.innerText('.review-when h2'); await page.click('[data-a=review-move][data-v="-1"]'); assert.notEqual(await page.innerText('.review-when h2'), title);
    await page.click('main [data-page=ritual]');
    await page.click('[data-a=ritual-late][data-v=drop]'); assert.equal((await saved(page)).tasks.length, 6); await undo(page); assert.equal((await saved(page)).tasks.length, 7);
    await page.click('[data-a=ritual-late][data-v=any]'); await page.click('[data-a=ritual-late][data-v=done]'); assert.match(await text(page), /Nothing is late/);
    await page.click('[data-a=ritual-step][data-v="1"]'); for (const k of ['Idea A', 'Idea B', 'Idea C', 'Idea D']) await page.click(`[data-a=ritual-pick][data-id="${k}"]`);
    assert.match(await text(page), /3 of 3 chosen/); assert.equal((await saved(page)).tasks.find(t => t.id === 'Idea D').imp, false);
    await page.click('[data-a=ritual-pick][data-id="Idea A"]'); assert.equal((await saved(page)).tasks.find(t => t.id === 'Idea A').date, null);
    await page.fill('[data-f=ritual-add] input', 'Call the bank'); await page.keyboard.press('Enter'); assert.match(await text(page), /3 of 3 chosen/);
    await page.click('[data-a=ritual-step][data-v="2"]'); assert.match(await text(page), /What matters:.*Call the bank/); await page.click('[data-a=ritual-end]'); assert.match(await text(page), /Done for the week of/);
  },
  'search: field keeps its place, pages, actions, note': async ({ page, url, assert }) => {
    await start(page, url, { people: [{ id: 'a', name: 'Léa ' + EVIL, gifts: [], note: '' }] }, 'search');
    await page.waitForFunction(() => document.activeElement.id === 'search-field'); assert.match(await text(page), /Go to[^]*Settings/);
    await page.keyboard.type('LEA'); assert.match(await text(page), /People[^]*Léa <img src=x/); assert.equal(await page.evaluate(() => document.activeElement.id), 'search-field');
    await page.click('#search-results [data-page=person]'); assert.match(await page.innerText('h1'), /Léa/); await page.goBack(); assert.equal(await page.inputValue('#search-field'), 'LEA');
    await page.fill('#search-field', 'dark'); await page.click('[data-a=search-do][data-id=dark]'); assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
    await page.fill('#search-field', 'add water'); await page.click('[data-a=search-do][data-id=water]'); assert.equal((await saved(page)).days[iso(T(0))].water, 250); await undo(page); assert.ok(!((await saved(page)).days[iso(T(0))] || {}).water);
    await page.fill('#search-field', 'dentist tomorrow 11h ' + EVIL); await page.click('[data-a=search-note]'); const t = (await saved(page)).tasks[0]; assert.equal(t.date, iso(T(1))); assert.equal(t.time, '11:00');
    assert.match(await text(page), /Recent/); assert.equal(await page.evaluate(() => window.hacked), undefined);
  },
  'settings: goals, day, calendars, appearance': async ({ page, url, assert }) => {
    const e = T(1); await start(page, url, { events: [{ s: +e, e: +e + 36e5, cal: 'Yoga', title: 'Class' }] }, 'settings');
    await page.fill('[data-k=water]', '2,5'); await page.fill('[data-k=sleep]', '7,5'); await page.fill('[data-k=kcal]', '2200'); let s = (await saved(page)).settings; assert.deepEqual([s.water, s.sleep, s.kcal], [2500, 450, 2200]);
    await page.fill('[data-k=kcal]', '2200000'); await page.waitForSelector('#said-goals:has-text("write a number")'); assert.equal((await saved(page)).settings.kcal, null); await page.fill('[data-k=water]', ''); assert.equal((await saved(page)).settings.water, null);
    await page.selectOption('[data-k=dayFrom]', '23'); s = (await saved(page)).settings; assert.deepEqual([s.dayFrom, s.dayTo], [23, 24]);
    await page.selectOption('[data-cal=Yoga]', 'famille'); assert.equal((await saved(page)).calMap.Yoga, 'famille');
    await page.click('[data-a=set-theme][data-v=dark]'); assert.deepEqual(await page.$$eval('meta[name=theme-color]', l => l.map(m => m.content)), ['#000000', '#000000']);
    await page.reload(); assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark'); await page.click('[data-a=set-theme][data-v=auto]'); assert.deepEqual(await page.$$eval('meta[name=theme-color]', l => l.map(m => m.content)), ['#ffffff', '#000000']);
  },
  'settings: save a copy, erase, bring back, load': async ({ page, url, assert, newPage }) => {
    await start(page, url, { tasks: [task('Keep me')] }, 'settings');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-a=set-copy]')]), f = await dl.path(); assert.match(dl.suggestedFilename(), /^desk-\d{4}-\d\d-\d\d\.json$/); await page.waitForSelector('text=Last copy today'); assert.ok((await saved(page)).lastCopy);
    await page.click('[data-a=set-erase]'); await page.click('dialog .main'); assert.equal((await saved(page)).tasks.length, 0); await undo(page); assert.equal((await saved(page)).tasks.length, 1);
    await page.click('[data-a=set-erase]'); await page.click('dialog .main'); await page.click('[data-a=set-unerase]'); assert.equal((await saved(page)).tasks.length, 1);
    await page.click('[data-a=set-erase]'); await page.click('dialog .main');
    const load = async file => { const [c] = await Promise.all([page.waitForEvent('filechooser'), page.click('[data-a=set-load]')]); await c.setFiles(file); };
    await load({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') }); await page.waitForSelector('#toast.on:has-text("not a Desk copy")');
    await load(f); await page.waitForSelector('dialog :text("Notes")'); await page.click('dialog .main'); assert.equal((await saved(page)).tasks[0].text, 'Keep me'); await undo(page); assert.equal((await saved(page)).tasks.length, 0);
  }
};
