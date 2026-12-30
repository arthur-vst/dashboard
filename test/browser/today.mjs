/* Today in a real browser, on a fixed morning: Wednesday 30 December 2026, 10:07. */
const T = '2026-12-30', at = (h, m = 0, d = 30) => Date.UTC(2026, 11, d, h - 1, m); // Paris is one hour ahead in winter
const task = (id, o = {}) => ({ id, text: id, date: T, mins: 30, ...o });
async function begin(page, url, o = {}, time = at(10, 7)) {
  await page.clock.install({ time }); await page.goto(url);
  if (o) await fill(page, o);
  await page.waitForSelector('html[data-ready]');
}
async function fill(page, o) {
  await page.evaluate(s => localStorage.setItem('desk.v2', s), JSON.stringify({ v: 2, lastImport: { at: at(9), count: 3, bad: [], badCount: 0 }, ...o }));
  await page.reload();
}
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('desk.v2')));
const slots = async page => Object.fromEntries((await saved(page)).tasks.filter(t => t.slot).map(t => [t.id, t.slot.at]));
const text = page => page.innerText('main');
const events = () => [{ s: at(9, 30), e: at(10, 30), cal: 'Travail', title: 'Team call' }, { s: at(14), e: at(15), cal: 'Perso', title: 'Dentist' }, { s: at(14, 30), e: at(15, 30), cal: 'Travail', title: '<img src=x onerror=window.bad=1>' }, { s: at(11, 0, 31), e: at(12, 0, 31), cal: 'Perso', title: 'Budget' }];

export default {
  async 'an empty Desk welcomes'({ page, url, assert }) {
    await begin(page, url, null); const t = await text(page);
    assert.match(t, /Wednesday\s+30 December/); assert.match(t, /Welcome to your desk/); assert.equal(await page.locator('.day-track').count(), 0);
    assert.equal(await page.inputValue('#bat input'), '100'); assert.ok(await page.isVisible('a[href="guide.html"]'));
  },
  async 'the battery moves what waits, without losing the drag, and keeps its history'({ page, url, assert }) {
    await begin(page, url, { tasks: [task('rent', { imp: true }), task('photos', { mins: 120 })], energy: { '2026-12-29': 40 } });
    await page.evaluate(() => { document.querySelector('#bat input').same = 1; });
    for (const [v, k] of [['80', 'high'], ['75', ''], ['20', 'weak'], ['10', 'empty']]) { await page.locator('#bat input').fill(v); assert.equal((await page.getAttribute('#bat', 'class')).replace(/battery| low|\s/g, ''), k, v); }
    assert.match(await text(page), /Waiting until tomorrow \(1\)/); assert.equal(await page.evaluate(() => document.querySelector('#bat input').same), 1);
    assert.deepEqual((await saved(page)).energy, { '2026-12-29': 40, [T]: 10 });
    await page.click('.day-wait summary'); await page.click('[data-a=day-move]'); const s = await saved(page); assert.deepEqual(s.tasks.map(t => t.date), [T, '2026-12-31']); assert.ok(!/Waiting until/.test(await text(page)));
    await page.click('#toast [data-a=undo]'); assert.match(await text(page), /Waiting until tomorrow \(1\)/); await page.reload(); assert.equal(await page.inputValue('#bat input'), '10');
  },
  async 'plan the day, plan again after a change, clear, undo'({ page, url, assert }) {
    await begin(page, url, { events: events(), tasks: [task('rent', { imp: true }), task('photos', { mins: 120 }), task('late', { date: '2026-12-28', mins: 10 })] });
    assert.match(await text(page), /since Mon 28 Dec/); await page.click('[data-a=day-plan]');
    assert.deepEqual(await slots(page), { rent: '10:30', photos: '11:10', late: '13:20' }); assert.equal(await page.locator('.soft-slot').count(), 3); assert.equal(await page.locator('[data-a=day-plan]').count(), 0);
    await page.click('#toast [data-a=undo]'); assert.deepEqual(await slots(page), {}); await page.click('[data-a=day-plan]');
    await page.clock.runFor(90 * 6e4); await page.click('[data-a=day-plan]:has-text("Plan again")'); assert.deepEqual(await slots(page), { rent: '13:20', photos: '11:10', late: '15:30' });
    await page.click('[data-a=day-unplan]'); assert.deepEqual(await slots(page), {}); await page.click('#toast [data-a=undo]'); assert.equal(Object.keys(await slots(page)).length, 3);
  },
  async 'ribbon: what is on, tapping a block, overlaps, safe titles'({ page, url, assert }) {
    await begin(page, url, { events: events() }); assert.match(await page.innerText('.day-cur'), /Team call[^]*now/); assert.match(await text(page), /Free from 10:30 to 14:00, 2 h 30 planned in all\./);
    await page.locator('.day-track button').nth(1).click(); assert.match(await page.innerText('.day-cur'), /Dentist\s+14:00 to 15:00, Perso\s+in 3 h 53/);
    assert.match(await text(page), /Dentist and <img src=x onerror=window.bad=1> overlap from 14:30 to 15:00/); assert.match(await text(page), /Tomorrow\s[^]*Budget/); assert.equal(await page.evaluate(() => window.bad), undefined);
  },
  async 'time passes by itself, but never under someone typing'({ page, url, assert }) {
    await begin(page, url, { events: events(), tasks: [task('rent')] }); await page.evaluate(() => scrollTo(0, 200)); const y = await page.evaluate(() => scrollY), left = async () => (await page.innerText('main')).match(/in 3 h (\d\d)/)[1];
    await page.locator('.day-track button').nth(1).focus(); await page.keyboard.press('Enter'); const a = await left();
    await page.clock.runFor(61e3); const b = await left(); assert.ok(b < a); assert.equal(await page.evaluate(() => scrollY), y); assert.equal(await page.evaluate(() => document.activeElement.dataset.a), 'day-pick');
    const q = page.locator('[name=q]'); await q.click(); await q.fill('half a thou'); await page.clock.runFor(121e3); assert.equal(await q.inputValue(), 'half a thou'); assert.equal(await left(), b);
    await q.blur(); await page.clock.runFor(61e3); assert.ok(await left() < b); assert.equal(await q.inputValue(), 'half a thou');
  },
  async 'the evening leads with tomorrow and lets the rest go'({ page, url, assert }) {
    await begin(page, url, { events: events(), tasks: [task('rent', { imp: true }), task('plants', { every: { n: 1, unit: 'week' } })] }, at(20, 30));
    const t = await text(page); assert.match(t, /Tomorrow\s+Starts at 11:00 with Budget/); assert.ok(t.indexOf('Tomorrow') < t.indexOf('rent')); assert.equal(await page.locator('[data-a=day-plan]').count(), 0);
    await page.click('[data-a=day-move]'); const s = await saved(page); assert.deepEqual(s.tasks.map(x => x.date), ['2026-12-31', '2026-12-31']); assert.deepEqual(s.tasks[1].every.wd, [3]);
  },
  async 'old or unreadable calendars are mentioned'({ page, url, assert }) {
    await begin(page, url, { events: events(), lastImport: { at: at(9, 0, 25), count: 1, bad: [], badCount: 0 } }); assert.equal(await page.getAttribute('.today-news a', 'href'), 'shortcuts://run-shortcut?name=Desk');
    await fill(page, { events: events(), lastImport: { at: at(9), count: 1, bad: ['x'], badCount: 1 } }); assert.match(await text(page), /1 calendar line could not be read/);
  }
};
