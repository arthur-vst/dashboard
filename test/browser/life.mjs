/* Life, goals, habits and journal, as one uses them. */
const EVIL = '<img src=x onerror="window.hacked=1">';
const start = async (page, url) => { await page.goto(url); await page.waitForSelector('html[data-ready]'); };
const tab = async (page, id) => { await page.click('nav [data-page=life]'); await page.click(`main [data-a=go][data-page=${id}]`); };
const main = page => page.innerText('main');
const has = (page, re) => page.waitForFunction(s => new RegExp(s, 'i').test(document.querySelector('main').innerText), re.source);
const reload = async page => { await page.reload(); await page.waitForSelector('html[data-ready]'); };
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('desk.v2')));
const ok = page => page.click('dialog .btn.main');

export default {
  async 'goals: write, log, undo, edit, finish, archive, delete'({ page, url, assert }) {
    await start(page, url); await tab(page, 'goals');
    await page.click('[data-a=goal-new] >> nth=0'); await ok(page); assert.ok(await page.isVisible('dialog'), 'an empty title is refused');
    await page.fill('dialog [name=title]', 'Read 3 books'); assert.equal(await page.inputValue('dialog [name=target]'), '3'); assert.equal(await page.inputValue('dialog [name=unit]'), 'books'); await ok(page);
    await page.click('main [data-a=goal-one]'); await has(page, /1 of 3 books/); await page.click('#toast [data-a=undo]'); await has(page, /0 of 3 books/);
    await page.click('main [data-page=goal]'); await page.click('[data-a=goal-one]'); await page.click('[data-a=goal-one]'); await has(page, /2 of 3 books/);
    await page.click('[data-a=goal-entry]'); await page.fill('dialog [name=v]', '1'); await ok(page); await has(page, /1 of 3 books/);
    await page.click('[data-a=goal-log]'); await page.click('dialog [data-a=goal-amount]'); await has(page, /2 of 3 books/);
    await page.click('[data-a=goal-one]'); assert.match(await page.innerText('#toast'), /reached your goal/i); await reload(page); await has(page, /3 of 3 books/);
    await page.click('[data-a=goal-done]'); await has(page, /Finished/); await page.click('[data-a=goal-back]'); await page.click('[data-a=goal-off]'); await has(page, /Archived/); await page.click('[data-a=goal-back]');
    await page.click('[data-a=goal-entry]'); await page.click('dialog [data-a=goal-entry-del]'); await has(page, /0 of 3 books/);
    await page.click('[data-a=goal-edit]'); await page.click('dialog [data-a=goal-del]'); assert.equal((await saved(page)).goals.length, 0); await page.click('#toast [data-a=undo]'); await has(page, /Read 3 books/);
  },
  async 'goals: decimals, a weight going down, steps and a habit'({ page, url, assert }) {
    await start(page, url); await tab(page, 'goals');
    await page.click('[data-a=goal-new] >> nth=0'); await page.fill('dialog [name=title]', 'Get to 62,5 kg'); assert.equal(await page.inputValue('dialog [name=target]'), '62.5');
    await ok(page); assert.match(await page.innerText('#sherr'), /where you are now/i); await page.fill('dialog [name=from]', '70'); await ok(page);
    await page.click('main [data-a=goal-log]'); await page.fill('dialog [name=v]', 'x'); await ok(page); assert.match(await page.innerText('#sherr'), /number/i); await page.fill('dialog [name=v]', '66,25'); await ok(page); await has(page, /50%/);
    await page.click('[data-a=goal-new]'); await page.fill('dialog [name=title]', EVIL); await page.click('dialog [data-a=radio][data-v=steps]'); await page.fill('dialog [name=steps]', 'One\n\n' + EVIL); await ok(page);
    await page.click(`main [data-page=goal]:has-text("onerror")`); await page.click('[data-a=goal-step] >> nth=0'); await has(page, /1 of 2 steps/); await page.fill('[data-f=goal-step-add] input', 'Three'); await page.press('[data-f=goal-step-add] input', 'Enter'); await has(page, /1 of 3 steps/);
    assert.equal(await page.evaluate(() => document.activeElement.name), 'text');
    await page.click('[data-a=goal-step-edit]:has-text("Three")'); await page.click('dialog [data-by="-1"]'); assert.deepEqual((await saved(page)).goals[1].steps.map(s => s.text), ['One', 'Three', EVIL]);
    await page.click('[data-a=goal-step-edit]:has-text("Three")'); await page.click('dialog [data-a=goal-step-del]'); await has(page, /1 of 2 steps/);
    await page.click('main .back'); await page.click('[data-a=goal-new]'); await page.fill('dialog [name=title]', 'Walk'); await page.click('dialog [data-a=radio][data-v=habit]'); await page.fill('dialog [name=keep]', '70'); await ok(page);
    const s = await saved(page); assert.equal(s.habits[0].name, 'Walk'); assert.equal(s.goals[2].habit, s.habits[0].id); assert.equal(await page.evaluate(() => window.hacked), undefined);
  },
  async 'habits: tick, past days, several a day, pause, order, delete'({ page, url, assert }) {
    await start(page, url); await tab(page, 'habits');
    await page.click('[data-a=habit-new] >> nth=0'); await page.fill('dialog [name=name]', EVIL); await ok(page);
    await page.click('[data-a=habit-new]'); await page.fill('dialog [name=name]', 'Water'); await page.fill('dialog [name=count]', '0'); await ok(page); assert.match(await page.innerText('#sherr'), /1 to 50/); await page.fill('dialog [name=count]', '2'); await ok(page);
    await page.click('[data-a=habit-tick] >> nth=0'); await has(page, /1 day in a row/); const water = page.locator('[data-a=habit-tick] >> nth=1');
    await water.click(); await has(page, /1 of 2/); await water.click(); assert.equal(await water.getAttribute('aria-pressed'), 'true'); await water.click(); assert.equal(await water.getAttribute('aria-pressed'), 'false'); await page.click('#toast [data-a=undo]'); assert.equal(await water.getAttribute('aria-pressed'), 'true');
    await page.click('[data-a=habit-order]'); await page.click('[data-a=habit-move][data-v="1"] >> nth=0'); assert.equal((await saved(page)).habits[0].name, 'Water'); await page.click('[data-a=habit-order]');
    await page.click('main [data-page=habit]:has-text("Water")'); await page.click('[data-a=habit-month] >> nth=0'); await page.click('.habit-cal button >> nth=0'); await reload(page); assert.equal(Object.keys((await saved(page)).habits[0].log).length, 2);
    await page.click('[data-a=habit-pause]'); await has(page, /Paused/); await page.click('[data-a=habit-resume]'); await has(page, /Pause this habit/);
    await page.click('[data-a=habit-edit]'); await page.click('dialog [data-a=habit-del]'); assert.equal((await saved(page)).habits.length, 1); await page.click('#toast [data-a=undo]'); assert.equal((await saved(page)).habits.length, 2); assert.equal(await page.evaluate(() => window.hacked), undefined);
  },
  async 'habits: yesterday is filled in from one sheet'({ page, url, assert }) {
    await start(page, url); await tab(page, 'habits'); await page.click('[data-a=habit-new][data-name=Stretch]'); await ok(page);
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('desk.v2')); s.habits[0].made = '2020-01-01'; localStorage.setItem('desk.v2', JSON.stringify(s)); }); await reload(page);
    await page.click('[data-a=habit-yesterday]'); await page.click('dialog [data-a=habit-tick]'); assert.equal(await page.getAttribute('dialog [data-a=habit-tick]', 'aria-pressed'), 'true'); await page.click('dialog [data-a=close]'); await has(page, /1 day in a row/); assert.equal(await page.locator('[data-a=habit-yesterday]').count(), 0);
  },
  async 'journal: typing is kept through redraws, undo and leaving'({ page, url, assert }) {
    await start(page, url); await tab(page, 'journal'); const box = 'main [data-i=journal-line]';
    await page.click('[data-a=journal-mood][data-v="4"]'); await page.click(box); await page.keyboard.type('Hello'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft');
    /* Any other part of Desk may redraw the page at any time. */
    await page.evaluate(async () => (await import(new URL('js/core/ui.js', location.href).href)).render());
    assert.deepEqual(await page.evaluate(s => { const t = document.querySelector(s); return [document.activeElement === t, t.value, t.selectionStart]; }, box), [true, 'Hello', 3]);
    await page.keyboard.type('X'); await page.click('h1'); assert.equal((await saved(page)).days[Object.keys((await saved(page)).days)[0]].journal, 'HelXlo');
    await page.evaluate(async () => (await import(new URL('js/core/ui.js', location.href).href)).change('Something', () => {})); await page.fill(box, 'Typed after ' + EVIL); await page.click('#toast [data-a=undo]'); await page.waitForTimeout(50); assert.match(await page.inputValue(box), /^Typed after/);
    await page.fill(box, 'Last words ' + EVIL); await reload(page); assert.match(await page.inputValue(box), /^Last words/); assert.equal(await page.getAttribute('[data-a=journal-mood][data-v="4"]', 'aria-pressed'), 'true');
    await page.click('[data-a=journal-other]'); await page.fill(box, 'The été was long ' + EVIL); await page.click('main .back'); await page.fill('[data-i=journal-search]', 'ETE was'); assert.match(await page.innerText('#journal-found'), /1 day found/); assert.equal(await page.evaluate(() => document.activeElement.type), 'search');
    await page.click('#journal-found [data-page=entry]'); await page.click('[data-a=journal-del]'); assert.equal(await page.inputValue(box), ''); await page.click('#toast [data-a=undo]'); await page.waitForTimeout(50); assert.match(await page.inputValue(box), /^The été/);
    await page.click('[data-a=journal-day] >> nth=1'); assert.match(await page.inputValue(box), /^Last words/); assert.equal(await page.evaluate(() => window.hacked), undefined);
  },
  async 'life: every row opens its page, and the demo has something to say'({ page, url, assert }) {
    await start(page, url + '?demo'); await page.click('nav [data-page=life]'); assert.match(await main(page), /Last seven days/); const ids = await page.$$eval('main .hub [data-page]', l => l.map(x => x.dataset.page)); assert.ok(['goals', 'habits', 'journal'].every(x => ids.includes(x)));
    for (const id of ids) { await page.click('nav [data-page=life]'); await page.click(`main .hub [data-page="${id}"]`); assert.ok((await main(page)).length > 5, id); }
  },
  async 'goals: a new one on the last day of the year, a reworded title, and hidden euros'({ page, url, assert }) {
    await page.clock.install({ time: new Date(2026, 11, 31, 10) }); await page.goto(url + 'manifest.webmanifest');
    await page.evaluate(() => { const g = { id: 'g', title: 'Save for the house', kind: 'number', unit: '€', from: 0, target: 3000, by: '2026-12-31', made: '2026-01-01', how: 'add', log: [{ d: '2026-12-01', v: 1200 }], steps: [], done: null }; localStorage['desk.v2'] = JSON.stringify({ v: 2, goals: [g], settings: { hide: true } }); });
    await start(page, url); const none = async where => { const h = await page.evaluate(() => document.querySelector('#view').innerHTML + document.querySelector('#sheet').innerHTML + document.querySelector('#toast').innerHTML); assert.ok(!/1[,.]?[23]00|3[,.]?000|1[,.]?8[05]0/.test(h), where); };
    await has(page, /Amounts hidden/); await none('today'); await tab(page, 'goals'); await none('goals'); await page.click('main [data-page=goal]'); await none('goal');
    await page.click('[data-a=goal-log]'); await none('log'); await page.fill('dialog [name=v]', '50'); await ok(page); await none('logged'); await page.click('[data-a=goal-entry] >> nth=1'); await none('entry'); await ok(page); assert.deepEqual((await saved(page)).goals[0].log.map(x => x.v), [1200, 50]);
    await page.click('[data-a=goal-edit]'); await page.fill('dialog [name=title]', 'Save for 1 house'); await none('edit'); await ok(page); const g = (await saved(page)).goals[0]; assert.deepEqual([g.title, g.target, g.unit, g.from], ['Save for 1 house', 3000, '€', 0]);
    await page.click('main .back'); await page.click('[data-a=goal-new]'); await page.fill('dialog [name=title]', 'Read 12 books'); await ok(page); const n = (await saved(page)).goals[1]; assert.deepEqual([n.made, n.by], ['2027-01-01', '2027-12-31']);
  }
};
