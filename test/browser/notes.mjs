/* Notes and focus in a real browser. The runner gives each test a fresh page and its own storage. */
const saved = p => p.evaluate(() => JSON.parse(localStorage['desk.v2'] || '{}'));
const toNotes = async (page, url) => { await page.goto(url); await page.click('nav [data-page=notes]'); };
const add = async (page, text) => { await page.fill('.cap textarea', text); await page.click('.cap .main'); };
const group = (page, name) => page.locator('section', { has: page.locator(`h2:text-is("${name}")`) });
const toFocus = async page => { await page.click('nav [data-page=life]'); await page.evaluate(() => { const b = document.createElement('button'); b.dataset.a = 'go'; b.dataset.page = 'focus'; document.querySelector('#view').append(b); b.click(); }); };
/* A sheet reports that it closed a moment later. */
const settle = page => page.waitForTimeout(80);

export default {
  async 'notes: typing shows what is understood, adding can be undone'({ page, url, assert }) {
    await toNotes(page, url); await page.click('[data-a=note-write]');
    await page.fill('.cap textarea', 'gym tomorrow 6pm 1h30 #travail !\n<img src=x onerror="window.hacked=1"> every monday');
    const look = await page.innerText('.cap-look'); assert.match(look, /Gym Tomorrow at 18:00, 1 h 30, Travail, important/); assert.match(look, /every Monday, Perso/);
    await page.click('nav [data-page=calendar]'); await page.click('nav [data-page=notes]'); assert.match(await page.inputValue('.cap textarea'), /^gym/, 'a draft survives leaving the page');
    await page.click('.cap .main'); assert.equal(await page.locator('.note').count(), 2); assert.equal(await page.inputValue('.cap textarea'), '');
    await page.click('#toast button'); assert.equal(await page.locator('.note').count(), 0);
    await add(page, 'x <img src=x onerror="window.hacked=1">'); await page.click('.note .t'); await page.click('[data-a=close]'); await page.click('.note-move'); await page.click('[data-a=close]');
    assert.equal(await page.evaluate(() => window.hacked), undefined);
  },
  async 'notes: tick, undo, open again, repeat comes back'({ page, url, assert }) {
    await toNotes(page, url); await add(page, 'pay rent today\nwater the plants every day');
    await page.locator('.note', { hasText: 'Pay rent' }).locator('.tick').click(); assert.match(await page.innerText('#toast'), /Done: Pay rent/);
    await page.click('#toast button'); assert.equal(await group(page, 'Today').locator('.note').count(), 2);
    await page.locator('.note', { hasText: 'Water' }).locator('.tick').click(); assert.match(await page.innerText('#toast'), /Back tomorrow/);
    assert.equal(await group(page, 'Coming up').locator('.note').count(), 1);
    await page.locator('summary:has-text("Finished (1)")').dispatchEvent('click'); await page.locator('.note.done .tick').dispatchEvent('click'); assert.equal(await page.locator('.note.done').count(), 0); assert.equal(await group(page, 'Today').locator('.note').count(), 2);
    await page.reload(); assert.equal(await page.locator('.note').count(), 3);
  },
  async 'notes: move in two taps, category filter, list view'({ page, url, assert }) {
    await toNotes(page, url); await add(page, 'call Hugo today 15h\nidea');
    await group(page, 'Today').locator('.note-move').click(); await page.click('[data-a=note-to]:has-text("Next week")');
    await settle(page); assert.equal(await group(page, 'Coming up').locator('.note').count(), 1); assert.equal((await saved(page)).tasks[0].time, '15:00');
    await group(page, 'Coming up').locator('.note-move').click(); await page.click('[data-a=note-to]:has-text("No day")'); assert.equal(await group(page, 'Any time').locator('.note').count(), 2);
    await page.click('[data-a=filter][data-id=travail]'); await add(page, 'invoice'); assert.equal((await saved(page)).tasks[2].cat, 'travail'); assert.equal(await page.locator('.note').count(), 1);
    await page.click('[data-a=filter][data-id=famille]'); await page.click('.link:has-text("Show all notes")');
    await page.click('[data-a=note-view][data-id=list]'); assert.equal(await page.locator('.note-row').count(), 3); assert.equal(await page.locator('.note').count(), 0);
  },
  async 'notes: the edit sheet'({ page, url, assert }) {
    await toNotes(page, url); await add(page, 'renew passport'); await page.click('.note .t');
    await page.click('[data-a=note-day]:has-text("Tomorrow")'); await page.fill('[name=time]', '09:30'); await page.fill('[name=mins]', '1h15'); await page.click('dialog .chip:has-text("Famille")'); await page.check('[name=pin]');
    await page.click('summary:has-text("Steps")'); await page.click('[data-a=sub-add]'); await page.keyboard.type('Photos'); await page.keyboard.press('Enter'); await page.keyboard.type('Form'); await page.click('[data-a=sub-add]');
    assert.deepEqual(await page.locator('.note-sub input').evaluateAll(l => l.map(x => x.value)), ['Photos', 'Form', '']);
    await page.click('summary:has-text("Details")'); await page.fill('[name=note]', 'Bring the old one'); await page.click('dialog .foot .main');
    const pin = group(page, 'Pinned'); assert.match(await pin.innerText(), /Famille\s+Tomorrow at 09:30, 1\sh\s15, 0 of 2 steps/);
    await page.click('[data-a=sub-done]'); assert.match(await pin.innerText(), /1 of 2 steps/); assert.match(await pin.innerText(), /Form/);
    await page.click('.note .t'); await page.click('summary:has-text("Repeats")'); await page.click('dialog .chip:has-text("Weekly")'); assert.ok(await page.isVisible('[data-wd="1"]')); assert.equal(await page.locator('[data-wd][aria-pressed=true]').count(), 1); await page.locator('[data-wd][aria-pressed=true]').click(); await page.click('[data-wd="1"]'); await page.fill('[name=n]', '2');
    await page.locator('[data-a=sub-drop]').first().click(); await page.click('dialog .foot .main');
    const t = (await saved(page)).tasks[0]; assert.deepEqual(t.every, { n: 2, unit: 'week', wd: [1] }); assert.deepEqual(t.subs.map(x => x.text), ['Form']); assert.equal(t.note, 'Bring the old one');
    await page.click('.note .t'); await page.click('[data-a=note-del]'); await settle(page); assert.equal(await page.locator('.note').count(), 0); await page.click('#toast button'); assert.equal(await page.locator('.note').count(), 1);
  },
  async 'notes: into the iPhone calendar'({ page, url, assert }) {
    await toNotes(page, url); await add(page, 'dentist, Paris tomorrow 11h every 2 weeks'); await page.click('.note .t');
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('[data-a=note-ics]')]); const chunks = []; for await (const c of await file.createReadStream()) chunks.push(c);
    const text = Buffer.concat(chunks).toString(); assert.match(text, /SUMMARY:Dentist\\, Paris/); assert.match(text, /DTSTART:\d{8}T110000/); assert.match(text, /RRULE:FREQ=WEEKLY;INTERVAL=2/);
  },
  async 'focus: from a note, pause, reload, end, note done'({ page, url, assert }) {
    await page.clock.install(); await toNotes(page, url); await add(page, 'write the brief today'); await page.click('.note .t'); await page.click('[data-a=note-focus]');
    await page.click('dialog .chip:has-text("15")'); await page.click('dialog .foot .main'); assert.match(await page.innerText('.focus-time'), /^(15:00|14:5\d)$/);
    await page.clock.runFor(5 * 6e4); assert.match(await page.innerText('.focus-time'), /^(10:00|9:5\d|10:01)$/);
    await page.click('.focus-btns [data-a=focus-pause]'); await page.clock.runFor(60 * 6e4); await page.click('[data-a=close]'); assert.match(await page.innerText('#dock'), /paused/);
    await page.reload(); assert.match(await page.innerText('#dock'), /^(10:0|9:5)/);
    await page.click('#dock [data-a=focus-pause]'); await page.click('#dock .focus-line'); await page.click('[data-a=focus-more]'); assert.match(await page.innerText('.focus-time'), /^1[45]:/);
    await page.clock.runFor(15 * 6e4 + 4000); assert.match(await page.innerText('dialog h2'), /Focus finished/);
    const s = await saved(page); assert.deepEqual([s.focus.active, s.focus.log.length, s.focus.log[0].mins], [null, 1, 20]);
    await page.click('dialog [data-a=focus-done]'); assert.ok((await saved(page)).tasks[0].done); assert.equal(await page.locator('#dock *').count(), 0);
  },
  async 'focus: ended while closed is kept once, stopping early keeps whole minutes'({ page, url, assert, newPage }) {
    await page.goto(url); await page.evaluate(() => { const b = document.createElement('div'); b.innerHTML = '<button data-a="focus-again" data-id="" data-v="Read" data-d="25"></button>'; document.body.append(b); b.firstChild.click(); });
    await page.evaluate(() => { const s = JSON.parse(localStorage['desk.v2']); s.focus.active.s -= 3 * 36e5; localStorage['desk.v2'] = JSON.stringify(s); });
    await page.reload(); assert.match(await page.innerText('#dock'), /25 min done/); await page.reload(); const p = await newPage(); await p.goto(url);
    assert.deepEqual((await saved(p)).focus.log.map(x => [x.mins, x.text]), [[25, 'Read']]);
    await p.close(); await toFocus(page); await page.click('.focus-go'); await page.click('[data-a=focus-stop]'); await settle(page); assert.match(await page.innerText('#toast'), /Under a minute/); assert.equal((await saved(page)).focus.log.length, 1);
    await page.click('#toast button'); await page.click('#dock .focus-line'); assert.ok(await page.isVisible('.focus-time')); await page.click('[data-a=focus-stop]');
    await settle(page); await page.click('[data-f=focus-start] .chip:has-text("Other")'); await page.fill('[name=own]', ''); await page.click('.focus-go'); assert.match(await page.innerText('[data-f=focus-start] [role=alert]'), /number of minutes/);
    await page.fill('[name=own]', '62,5'); await page.click('.focus-go'); assert.match(await page.innerText('.focus-time'), /^1:0[23]:/);
  },
  async 'focus: the end does not interrupt typing'({ page, url, assert }) {
    await page.clock.install(); await toNotes(page, url); await page.evaluate(() => { const b = document.createElement('div'); b.innerHTML = '<button data-a="focus-again" data-id="" data-v="Read" data-d="1"></button>'; document.body.append(b); b.firstChild.click(); });
    await page.click('[data-a=close]'); await settle(page); await page.focus('.cap textarea'); await page.keyboard.type('half a'); await page.clock.runFor(61e3); await page.keyboard.type(' thought');
    assert.equal(await page.inputValue('.cap textarea'), 'half a thought'); assert.equal(await page.evaluate(() => document.querySelector('#sheet').open), false);
    await page.click('#dock [data-a=focus-ended]'); await page.click('[data-a=focus-break]'); assert.match(await page.innerText('.focus-time'), /^(5:00|4:59)$/);
    await page.clock.runFor(5 * 6e4 + 1500); assert.match(await page.innerText('dialog h2'), /Break over/); assert.equal((await saved(page)).focus.log.length, 1);
  }
};
