/* The calendar, free time, new events and the guide, in a real browser. */
import { readFile } from 'node:fs/promises';
const pad = n => String(n).padStart(2, '0');
const day = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const NASTY = '<img src=x onerror="window.hacked=1"> & co';
const LINES = [`${day(1)}T10:00:00 | ${day(1)}T11:00:00 | Travail | ${NASTY}`, `${day(1)}T10:30:00 | ${day(1)}T12:00:00 | Perso | Dentiste`, `${day(3)}T00:00:00 | ${day(5)}T00:00:00 | Famille | Annecy`, `${day(9)}T20:00:00 | ${day(9)}T23:00:00 | Fêtes | Chez Léa | bis`];
const arrive = async (page, url, lines = LINES) => { await page.goto(url + '#h=' + encodeURIComponent(lines.join('\n'))); await page.click('nav [data-page=calendar]'); };
const view = (page, id) => page.click(`[data-a=cal-view][data-id=${id}]`);

export default {
  async 'calendar: a day in the month, an event, a note about it, undo'({ page, url, assert }) {
    await arrive(page, url); assert.match(await page.innerText('.cal-status'), /updated today/);
    if (day(1).slice(0, 7) !== day(0).slice(0, 7)) await page.click('[data-a=cal-move][data-id="1"]');
    await page.click(`[data-a=cal-day][data-d="${day(1)}"]`); const main = await page.innerText('main');
    assert.ok(main.includes(NASTY)); assert.match(main, /overlap/); assert.equal(await page.evaluate(() => window.hacked), undefined);
    await page.click('[data-a=cal-event]:has-text("Dentiste")'); assert.match(await page.innerText('dialog'), /10:30 to 12:00[\s\S]*1 h 30[\s\S]*Overlaps with <img/);
    await page.click('[data-a=cal-note]'); await page.click('dialog .main'); assert.match(await page.innerText('#sherr'), /Write something/);
    await page.fill('dialog [name=text]', 'Carte vitale'); await page.click('dialog .main'); assert.ok((await page.innerText('.cal-rows')).includes('Carte vitale'));
    await page.click('[data-a=cal-event]:has-text("Dentiste")'); assert.match(await page.innerText('dialog'), /Notes about this\s+Carte vitale/); await page.click('dialog [data-a=close]');
    await page.click('#toast [data-a=undo]'); assert.ok(!(await page.innerText('main')).includes('Carte vitale'));
    await page.reload(); assert.ok((await page.innerText('main')).includes('Dentiste'));
  },
  async 'calendar: week, list and year'({ page, url, assert }) {
    await arrive(page, url); await view(page, 'week');
    const title = await page.innerText('main h1'); await page.click('[data-a=cal-move][data-id="1"]'); assert.notEqual(await page.innerText('main h1'), title); await page.click('[data-a=cal-today]'); assert.equal(await page.innerText('main h1'), title);
    await view(page, 'list'); let t = await page.innerText('#cal-list'); assert.match(t, /Tomorrow/); assert.match(t, /day 2 of 2/); assert.match(t, /free day/);
    await page.fill('[data-i=cal-find]', 'chez lea'); t = await page.innerText('#cal-list'); assert.match(t, /Chez Léa \| bis/); assert.ok(!t.includes('Annecy')); assert.ok(await page.evaluate(() => document.activeElement.type === 'search'));
    await page.fill('[data-i=cal-find]', ''); await page.click('[data-a=filter][data-id=famille]'); t = await page.innerText('#cal-list'); assert.ok(t.includes('Annecy') && !t.includes('Dentiste')); await page.click('[data-a=filter][data-id=famille]');
    await view(page, 'year'); assert.match(await page.innerText('main'), /known from/); assert.equal(await page.locator('.ym').count(), 12);
    if (day(9).slice(0, 4) !== day(0).slice(0, 4)) await page.click('[data-a=cal-move][data-id="1"]');
    await page.click(`.ym [data-d="${day(9)}"]`); assert.ok((await page.innerText('.cal-rows')).includes('Chez Léa'));
  },
  async 'calendar: free time as text, without titles'({ page, url, assert }) {
    await arrive(page, url); await page.click('[data-page=free]');
    await page.fill('[name=from]', day(1)); await page.fill('[name=to]', day(3)); await page.fill('[name=a]', '09:00'); await page.fill('[name=b]', '18:00');
    let t = await page.innerText('#free-text'); assert.match(t, /09:00 to 10:00 or 12:00 to 18:00/); assert.equal(t.split('\n').length, 3); assert.ok(!/Dentiste|img|Annecy/.test(t));
    await page.click('[data-a=free-lang][data-id=fr]'); assert.match(await page.innerText('#free-text'), /^Je suis disponible :[\s\S]*de 9h à 10h ou de 12h à 18h/);
    await page.click(`[data-a=free-skip][data-id="${day(1)}"]`); assert.ok(!(await page.innerText('#free-text')).includes('10h'));
    await page.uncheck('[name=whole]'); assert.equal((await page.innerText('#free-text')).split('\n').length, 4);
    await page.fill('[name=to]', day(0)); assert.match(await page.innerText('#free-out'), /before the first/);
  },
  async 'calendar: a new event becomes a file for the iPhone'({ page, url, assert }) {
    await page.goto(url); await page.click('nav [data-page=calendar]'); assert.ok(await page.isVisible('a[href="guide.html"]'));
    await page.evaluate(() => { navigator.canShare = undefined; });
    await page.click('[data-a=cal-new]'); await page.fill('dialog [name=title]', 'Dîner, chez nous'); await page.fill('dialog [name=d]', day(2)); await page.fill('dialog [name=at]', '19:30');
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('dialog .main')]), text = await readFile(await file.path(), 'utf8');
    assert.ok(text.includes(`DTSTART:${day(2).replace(/-/g, '')}T193000`)); assert.ok(text.includes('SUMMARY:Dîner\\, chez nous'));
  },
  async 'guide: starts with the ready-made shortcut, the hand-built steps are folded'({ page, url, assert }) {
    await page.goto(url + 'guide.html'); assert.equal(await page.getAttribute('#go', 'href'), 'shortcuts://run-shortcut?name=Desk'); assert.equal(await page.isVisible('#addr'), false);
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('#get')]); assert.equal(file.suggestedFilename(), 'Desk.shortcut'); assert.equal(await file.failure(), null);
  },
  async 'guide: copies the address and reads pasted lines without saving'({ page, url, assert }) {
    await page.goto(url + 'guide.html'); await page.click('#hand > summary'); assert.equal(await page.innerText('#addr'), url + '#h=');
    await page.fill('#lines', LINES.join('\n') + '\nhalf a title'); const t = await page.innerText('#said');
    assert.match(t, /understands 4 events/); assert.match(t, /1 line could not be read/); assert.ok(t.includes(NASTY)); assert.equal(await page.evaluate(() => window.hacked), undefined);
    await page.fill('#lines', `${day(1)} | ${day(1)} | Perso | x`); assert.match(await page.innerText('#said'), /hours are missing/);
    assert.equal(await page.evaluate(() => localStorage.getItem('desk.v2')), null);
  }
};
