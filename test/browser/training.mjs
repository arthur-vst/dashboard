/* Training and Sleep, driven like a person would. */
const open = async (page, url, part = 'training') => { await page.goto(url); await page.click('nav [data-page=body]'); await page.click(`[data-a=body-part][data-id=${part}]`); };
const main = page => page.innerText('main');
const saved = (page, fn) => page.evaluate(`(${fn})(JSON.parse(localStorage.getItem('desk.v2')))`);

export default {
  async 'training: starter plans, live sets, reload midway, finish, last time and next step'({ page, url, assert }) {
    await open(page, url); await page.click('[data-a=tr-starter]');
    await page.click('li:has-text("Push") [data-a=tr-start]');
    await page.fill('[data-i=tr-num][data-id="0,0,kg"]', '62,5');
    assert.match(await page.innerText('[data-a=tr-pick][data-id="0,1"]'), /62.5 kg x 8/, 'later sets follow');
    await page.click('.tr-now .main'); assert.match(await page.innerText('#dock'), /Rest 1:(30|29)/);
    await page.reload(); await page.waitForSelector('[data-dock=rest]');
    assert.equal(await page.inputValue('[data-i=tr-num][data-id="0,1,kg"]'), '62.5');
    await page.click('[data-a=tr-rest-more]'); assert.match(await page.innerText('#dock'), /Rest 1:5|Rest 2:0/);
    await page.click('[data-a=tr-rest-skip]'); assert.equal(await page.locator('[data-dock=rest]').count(), 0);
    for (let i = 0; i < 3; i++) await page.click('.tr-now .main');
    assert.match(await page.innerText('.tr-on'), /Shoulder press/, 'moves to the next exercise');
    await page.click('nav [data-page=notes]'); await page.click('[data-dock=workout] button'); assert.match(await main(page), /6 sets left of 10/);
    await page.fill('[data-i=tr-note]', 'Good one'); await page.click('[data-a=tr-finish]');
    assert.match(await page.innerText('#toast'), /Push saved, 4 sets/); assert.equal(await page.locator('#dock > *').count(), 0);
    await page.click('[data-a=undo]'); assert.match(await main(page), /6 sets left/); await page.click('[data-a=tr-finish]');
    await page.click('li:has-text("Push") [data-a=tr-start]'); assert.match(await page.innerText('.tr-on'), /Last time 62.5 kg x 8, 8, 8, 8/);
    await page.click('[data-a=tr-try]'); assert.equal(await page.inputValue('[data-i=tr-num][data-id="0,0,kg"]'), '65');
    await page.click('.tr-now .main'); assert.match(await page.innerText('.tr-on'), /Your best yet: 65 kg x 8/);
    await page.click('[data-a=tr-discard]'); assert.equal(await saved(page, 'S => S.active'), null);
    await page.click('[data-a=go][data-page=workout]'); assert.match(await main(page), /Good one/);
    await page.click('[data-a=go][data-page=exercise]'); assert.match(await main(page), /Estimated one-rep max 79.2 kg/);
  },
  async 'training: change a workout on the fly, plates'({ page, url, assert }) {
    await open(page, url); await page.click('[data-a=tr-starter]'); await page.click('li:has-text("Legs") [data-a=tr-start]');
    await page.click('[data-a=tr-set-add]'); assert.match(await main(page), /11 sets left/);
    await page.click('[data-a=tr-set-del]'); assert.match(await main(page), /10 sets left/);
    await page.click('[data-a=tr-plates]'); await page.fill('dialog [name=kg]', '61'); assert.match(await page.innerText('#tr-plates'), /20[\s\S]*cannot make 61 kg exactly/);
    await page.click('dialog [data-by="2.5"]'); await page.fill('dialog [name=kg]', '100'); await page.click('dialog .main'); assert.equal(await page.inputValue('[data-id="0,0,kg"]'), '100');
    await page.click('[data-a=tr-ex-add]'); await page.fill('dialog [name=line]', '<img src=x onerror=alert(1)> 2x5'); await page.click('dialog .main');
    assert.equal(await page.locator('main img').count(), 0); assert.match(await main(page), /12 sets left/);
    await page.click('[data-a=tr-ex-more]'); await page.click('dialog [data-a=tr-ex-del]'); assert.match(await main(page), /10 sets left/);
    await page.click('[data-a=undo]'); assert.match(await main(page), /12 sets left/);
  },
  async 'training: write a plan, log a run, body weight'({ page, url, assert }) {
    await open(page, url); await page.click('[data-a=tr-plan]'); await page.fill('dialog [name=name]', 'Dos'); await page.fill('dialog [name=ex]', 'Tirage 3x10 42,5kg\nGainage');
    assert.match(await page.innerText('#tr-read'), /3 sets of 10, 42.5 kg[\s\S]*No sets found, so 3 sets of 10/); await page.click('dialog .main');
    await page.click('[data-a=tr-plan][data-id]:has-text("Dos")'); await page.click('dialog [data-a=tr-plan-del]'); await page.click('[data-a=undo]'); assert.match(await main(page), /Dos/);
    await page.click('[data-a=tr-log][data-id=run]'); await page.fill('dialog [name=mins]', '32'); await page.fill('dialog [name=km]', '5,2'); await page.click('dialog .main'); assert.match(await main(page), /32 min, 5.2 km/);
    await page.click('[data-a=go][data-page=workout]'); assert.match(await main(page), /6:09/); await page.click('[data-a=tr-del]'); assert.ok(!/5.2 km/.test(await main(page)));
    await page.click('[data-a=bw-add]'); await page.click('dialog .main'); assert.ok(await page.isVisible('dialog'), 'nothing typed is refused');
    await page.fill('dialog [name=kg]', '72,4'); await page.click('dialog .main'); assert.match(await main(page), /72.4 kg/);
  },
  async 'sleep: last night in one tap, rested, edit, remove'({ page, url, assert }) {
    await open(page, url, 'sleep'); await page.fill('[name=bed]', '23:15'); assert.match(await page.innerText('[data-sl-total]'), /7 h 45/);
    await page.click('[data-f=sl-last] .main'); assert.match(await page.innerText('.hero'), /7 h 45/); assert.match(await main(page), /15 min short/);
    await page.click('[data-a=sl-rest][data-id="4"]'); assert.equal(await page.getAttribute('[data-a=sl-rest][data-id="4"]', 'aria-pressed'), 'true');
    await page.click('[data-a=sl-edit]'); await page.click('dialog [data-v=hours]'); await page.fill('dialog [name=h]', '8'); await page.fill('dialog [name=m]', '10'); await page.click('dialog .main');
    assert.match(await page.innerText('.hero'), /8 h 10/); assert.equal(await saved(page, 'S => Object.values(S.days)[0].bed'), undefined);
    await page.click('[data-a=sl-edit]'); await page.click('dialog [data-a=sl-del]'); assert.ok(await page.isVisible('[data-f=sl-last]'));
    await page.click('[data-a=undo]'); assert.match(await page.innerText('.hero'), /8 h 10/);
  },
  async 'sleep: times typed for last night survive a tap on how rested it felt'({ page, url, assert }) {
    await open(page, url, 'sleep'); await page.fill('[name=bed]', '23:15'); await page.click('[data-a=sl-rest][data-id="4"]'); assert.equal(await page.inputValue('[name=bed]'), '23:15');
    await page.click('[data-f=sl-last] .main'); assert.deepEqual(await saved(page, 'S => Object.values(S.days).map(x => [x.bed, x.rest])'), [['23:15', 4]]);
  },
  async 'training: progress opened from a workout closes the sheet'({ page, url, assert }) {
    await open(page, url); await page.click('[data-a=tr-starter]'); await page.click('[data-a=tr-start]'); await page.click('[data-a=tr-ex-more]'); await page.click('dialog [data-page=exercise]');
    assert.equal(await page.locator('dialog[open]').count(), 0); assert.match(await main(page), /Bench press/);
  }
};
