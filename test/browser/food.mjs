/* Food, water, meals, shopping, recipes and cooking, as a person would use them. */
const food = async (page, url) => { await page.goto(url); await page.click('nav [data-page=body]'); await page.click('[data-a=body-part][data-id=food]'); };
const meals = async page => { await page.click('nav [data-page=body]'); await page.click('[data-a=body-part][data-id=meals]'); };
const main = page => page.innerText('main');
const saved = page => page.evaluate(() => JSON.parse(localStorage['desk.v2']));
const save = page => page.click('dialog .foot .main');
const day = (page, n) => page.evaluate(n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }, n);
const plan = async page => { await meals(page); await page.click('main [data-a=plan-open]'); await save(page); await page.waitForSelector('.mealdays'); };
const quiet = page => { const l = []; page.on('pageerror', e => l.push(e.message)); page.on('console', m => m.type() === 'error' && l.push(m.text())); return l; };

export default {
  'food: type, remember, repeat, change, remove, undo': async ({ page, url, assert }) => {
    const bad = quiet(page); await food(page, url);
    await page.click('[data-a=food-goal][data-id=cut]'); assert.match(await main(page), /1,800 left of your 1,800 goal/);
    await page.click('[data-a=food-open]'); await page.fill('#foodq', 'banane 105'); await page.press('#foodq', 'Enter');
    assert.match(await main(page), /105 kcal so far/); assert.equal((await saved(page)).foods[0].n, 1);
    await page.click('[data-a=food-now]'); assert.match(await main(page), /210 kcal so far/); assert.equal((await saved(page)).foods[0].n, 2);
    await page.click('#toast button'); assert.match(await main(page), /105 kcal so far/);
    await page.fill('#foodq', 'riz 62,5 g'); await page.click('[data-a=food-now][data-id="t:Rice, dry"]'); assert.match(await main(page), /324 kcal so far/);
    await page.click('.back'); assert.match(await main(page), /1,476 left of/); assert.match(await main(page), /Rice, dry\s+62.5 g/);
    await page.click('[data-a=food-edit]:has-text("Banane")'); await page.click('dialog [data-a=food-scale][data-v="2"]'); assert.equal(await page.inputValue('dialog [name=kcal]'), '210'); await page.fill('dialog [name=protein]', '1,5'); await save(page);
    const e = (await saved(page)).days[await day(page, 0)].food[0]; assert.equal(e.kcal, 210); assert.equal(e.protein, 1.5); assert.equal(e.fat, null);
    await page.click('[data-a=food-edit]:has-text("Rice")'); await page.fill('dialog [name=g]', '125'); assert.equal(await page.inputValue('dialog [name=kcal]'), '438'); await page.click('dialog [data-a=food-del]');
    assert.doesNotMatch(await main(page), /Rice/); await page.click('#toast button'); assert.match(await main(page), /Rice/);
    await page.reload(); await page.click('[data-a=body-part][data-id=food]'); assert.match(await main(page), /429 kcal/); assert.deepEqual(bad, []);
  },
  'food: calories only, empty and wrong values, names with code in them': async ({ page, url, assert }) => {
    const bad = quiet(page); await food(page, url); await page.click('[data-a=food-open]');
    await page.click('[data-a=food-kcal]'); await save(page); assert.match(await page.innerText('#sherr'), /number/); await page.fill('dialog [name=kcal]', '62,5'); await save(page); assert.match(await main(page), /63 kcal so far/);
    await page.click('[data-a=food-new]'); await save(page); assert.match(await page.innerText('#sherr'), /name/);
    await page.fill('dialog [name=name]', '<img src=x onerror=document.title=1>'); await page.fill('dialog [name=kcal]', 'abc'); await save(page); assert.match(await page.innerText('#sherr'), /number/);
    await page.fill('dialog [name=kcal]', ''); await page.fill('dialog [name=protein]', '10'); await save(page); assert.match(await main(page), /103 kcal so far/); assert.match(await main(page), /<img src=x/);
    await page.fill('#foodq', '<img'); assert.match(await page.innerText('#foodfound'), /<img src=x/); assert.equal(await page.locator('main img').count(), 0);
    await page.fill('#foodq', 'zzz'); assert.match(await page.innerText('#foodfound'), /Nothing has that name/); assert.deepEqual(bad, []);
  },
  'food: other days, same as yesterday, water': async ({ page, url, assert }) => {
    await food(page, url); assert.equal(await page.isDisabled('[data-a=food-day][data-v="1"]'), true); await page.click('[data-a=food-day][data-v="-1"]'); assert.match(await main(page), /Yesterday/);
    await page.click('[data-a=food-open]'); for (const t of ['skyr 90', 'pomme 80']) { await page.fill('#foodq', t); await page.press('#foodq', 'Enter'); }
    await page.click('.back'); assert.match(await main(page), /Yesterday[^]*170 kcal/); await page.click('main [data-a=water][data-ml="500"]'); assert.equal((await saved(page)).days[await day(page, -1)].water, 500);
    await page.click('[data-a=food-day][data-v="1"]'); assert.match(await main(page), /No food yet/); await page.click('[data-a=food-copy]'); await page.locator('dialog label:has-text("pomme") input').uncheck(); await save(page);
    const t = await day(page, 0); assert.deepEqual((await saved(page)).days[t].food.map(f => f.name), ['Skyr']);
    await page.click('main [data-a=water][data-ml="250"]'); await page.click('[data-a=water-other]'); await page.fill('dialog [name=cl]', '12,5'); await save(page); assert.match(await main(page), /0.38 L/); await page.click('main [data-a=water][data-ml="-250"]'); assert.equal((await saved(page)).days[t].water, 125);
    await page.click('#toast button'); assert.equal((await saved(page)).days[t].water, 375);
  },
  'meals: plan, swap, keep, count as eaten, repeat': async ({ page, url, assert }) => {
    const bad = quiet(page); await page.goto(url); await meals(page); await page.click('[data-a=plan-open]'); await page.click('dialog [data-id=cut]'); assert.equal(await page.inputValue('dialog [name=kcal]'), '1800');
    await page.fill('dialog [name=carbs]', '300'); assert.match(await page.innerText('#mcheck'), /above/); await page.click('dialog [data-id=cut]'); await page.fill('dialog [name=days]', '9'); await save(page); assert.match(await page.innerText('#sherr'), /between 3 and 7/);
    await page.fill('dialog [name=days]', '5'); await page.fill('dialog [name=people]', '2'); await page.fill('dialog [name=budget]', '70,5'); await save(page);
    assert.equal(await page.locator('.mealdays button').count(), 5); assert.match(await main(page), /of 1,800/);
    const a = (await saved(page)).meals; assert.equal(a.budget, 70.5); const seen = [a.plan[0].lunch.id];
    for (let i = 0; i < 4; i++) { await page.click('[data-a=meal-swap][data-id="0,lunch"]'); const p = (await saved(page)).meals.plan[0]; assert.ok(!seen.includes(p.lunch.id)); assert.equal(p.dinner.id, a.plan[0].dinner.id); seen.push(p.lunch.id); }
    await page.click('#toast button'); await page.click('[data-a=meal-lock][data-id="0,lunch"]'); assert.equal(await page.locator('[data-a=meal-swap][data-id="0,lunch"]').count(), 0); const kept = (await saved(page)).meals.plan[0].lunch.id;
    await page.click('main [data-a=plan-open]'); assert.match(await page.innerText('dialog'), /1 meal you kept/); await save(page); assert.equal((await saved(page)).meals.plan[0].lunch.id, kept);
    await page.click('main [data-a=meal-eat]'); assert.equal((await saved(page)).days[await day(page, 0)].food[0].meal, kept); await page.click('main [data-a=meal-eat]'); assert.equal((await saved(page)).days[await day(page, 0)].food.length, 0);
    await page.click('[data-a=plan-repeat]'); await page.click('dialog [data-v=tomorrow]'); await save(page); const b = (await saved(page)).meals; assert.equal(b.start, await day(page, 1)); assert.equal(b.plan[0].lunch.id, kept);
    assert.equal(await page.locator('main [data-a=meal-eat]').count(), 0); assert.deepEqual(bad, []);
  },
  'meals: shopping list, basket, own things, at home, share': async ({ page, url, assert }) => {
    await page.goto(url); await plan(page); await page.evaluate(() => { navigator.share = undefined; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.sent = t; } } }); });
    await page.click('[data-page=shopping]'); assert.match(await main(page), /Fruits et légumes/); assert.match(await main(page), /7 days, 1 person/);
    await page.fill('[data-f=shop-add] input', '<b>Café</b>'); await page.press('[data-f=shop-add] input', 'Enter'); assert.match(await main(page), /Your own\s+<b>Café<\/b>/);
    await page.click('[data-a=shop-got]'); await page.click('[data-a=shop-own]'); assert.equal(await page.locator('.got').count(), 2);
    const id = await page.getAttribute('[data-a=shop-item] >> nth=0', 'data-id'); await page.click('[data-a=shop-item] >> nth=0'); await save(page); assert.match(await main(page), /Already at home/); assert.deepEqual((await saved(page)).meals.home, [id]);
    await page.click('[data-a=shop-share]'); await page.waitForSelector('#toast.on:has-text("Copied")'); const sent = await page.evaluate(() => window.sent); assert.match(sent, /- .+: \d/); assert.doesNotMatch(sent, /Café/);
    await page.click('[data-a=shop-home]'); assert.deepEqual((await saved(page)).meals.home, []); await page.click('.back'); assert.match(await main(page), /That day against your goals/);
  },
  'recipes: search, own, Claude, rate, delete': async ({ page, url, assert }) => {
    await page.goto(url); await meals(page); await page.click('[data-page=recipes]'); await page.click('[data-a=own-edit]'); await page.fill('dialog [name=name]', '<b>Tarte</b> maison'); await save(page); assert.match(await page.innerText('#sherr'), /at least one/);
    await page.selectOption('dialog .recipeitem >> nth=0 >> select', 'oeufs'); await save(page); assert.match(await page.innerText('#sherr'), /weight/); await page.fill('dialog .recipeitem >> nth=0 >> input', '62,5'); await page.fill('dialog [name=steps]', 'Battre\nCuire 10 min'); await save(page);
    await page.fill('[data-i=recipe-find]', 'TARTE'); assert.equal(await page.locator('#recipelist li').count(), 1); assert.match(await main(page), /<b>Tarte<\/b> maison[^]*yours/); await page.fill('[data-i=recipe-find]', 'boeuf'); assert.ok(await page.locator('#recipelist li').count() > 2); await page.fill('[data-i=recipe-find]', '');
    await page.click('[data-a=recipe-ask]'); await page.fill('dialog [name=answer]', 'sorry'); await save(page); assert.match(await page.innerText('#sherr'), /No recipe found/);
    await page.fill('dialog [name=answer]', 'Voici :\n```json\n[{"name":"Saumon vapeur","veg":false,"items":[["saumon",130],["__proto__",9],["riz",60]],"steps":["Cuire"]}]\n```'); await save(page);
    await page.click('#recipelist button:has-text("Saumon vapeur")'); assert.match(await main(page), /Written by Claude/); await page.click('[data-a=recipe-rate][data-v=like]'); assert.equal(Object.values((await saved(page)).meals.ratings)[0], 'like');
    await page.click('[data-a=recipe-people][data-v="1"]'); assert.match(await main(page), /2 people[^]*260 g/); await page.click('[data-a=recipe-shop]'); assert.equal((await saved(page)).meals.items.length, 2);
    await page.click('[data-a=own-edit]'); await page.click('dialog [data-a=own-del]'); assert.doesNotMatch(await main(page), /Saumon vapeur/); await page.click('#toast button'); assert.match(await main(page), /Saumon vapeur/);
    await page.click('#recipelist button >> nth=3'); await page.goBack(); assert.match(await main(page), /^[^]*Recipes[^]*Write a recipe/);
  },
  'cooking: steps, timer that survives a reload, finish; and what can I cook': async ({ page, url, assert }) => {
    const bad = quiet(page); await page.goto(url); await meals(page); await page.click('[data-page=pantry]'); await page.click('[data-a=pantry-pick]'); for (const i of ['poulet', 'riz', 'brocoli']) await page.click(`dialog [data-ing=${i}]`); await save(page);
    assert.match(await main(page), /Poulet, riz et brocoli\s+Missing: Huile d'olive\s+3 of 4/); await page.click('[data-a=recipe-open]'); await page.click('[data-a=cook-start]'); assert.match(await main(page), /Get these ready[^]*Riz\s+70 g/);
    await page.click('[data-a=cook-step]'); await page.click('.cooknav .main'); assert.match(await main(page), /Step 2 of 4/); await page.click('.back'); assert.match(await main(page), /Poulet, riz et brocoli[^]*Start cooking/); await page.goBack(); assert.match(await main(page), /Step 2 of 4/); await page.click('[data-a=cook-timer]'); await page.waitForSelector('#dock [data-dock=cook]'); assert.match(await page.innerText('#dock'), /[78]:\d\d/);
    await page.reload(); await page.waitForSelector('#dock [data-dock=cook]'); assert.match(await main(page), /Step 2 of 4/);
    await page.evaluate(() => { const s = JSON.parse(localStorage['desk.v2']); s.meals.timers[0].end = Date.now() - 1000; localStorage['desk.v2'] = JSON.stringify(s); }); await page.reload(); await page.waitForSelector('#dock :text("Time is up")');
    await page.click('#dock [data-a=timer-more]'); assert.match(await page.innerText('#dock'), /0:5\d|1:00/); await page.click('#dock [data-a=timer-stop]'); assert.equal(await page.locator('#dock [data-dock=cook]').count(), 0);
    await page.click('.cooknav .main'); await page.click('.cooknav .main'); await page.click('[data-a=cook-end]'); assert.match(await main(page), /Plan your meals/); assert.equal((await saved(page)).days[await day(page, 0)].food[0].name, 'Poulet, riz et brocoli'); assert.deepEqual(bad, []);
  },
  'today: water, food and planned meals in one tap': async ({ page, url, assert }) => {
    await page.goto(url); await plan(page); await page.click('nav [data-page=today]'); await page.click('main [data-a=water]'); assert.match(await main(page), /0.25 L/);
    await page.click('main [data-a=meal-eat]'); assert.equal((await saved(page)).days[await day(page, 0)].food.length, 1); assert.equal(await page.getAttribute('main [data-a=meal-eat]', 'aria-pressed'), 'true');
    await page.click('main [data-a=food-open]'); assert.match(await main(page), /Add food/); await page.click('nav [data-page=today]'); await page.click('main [data-a=recipe-open]'); assert.match(await main(page), /Ingredients/); await page.click('.back'); assert.match(await main(page), /That day against your goals/);
  },
  'food: a weight typed for a new food never brings the figures of another one': async ({ page, url, assert }) => {
    await food(page, url); const fresh = async (n, k, g) => { await page.click('[data-a=food-open]'); await page.click('[data-a=food-new]'); for (const [f, v] of [['name', n], ['kcal', k], ['g', g]]) await page.fill(`dialog [name=${f}]`, v); };
    await fresh('Riz', '300', '150'); await save(page); await page.click('.back'); await page.click('[data-a=food-edit]'); await page.click('dialog [data-a=close]'); await fresh('Kiwi', '60', '100'); assert.equal(await page.inputValue('dialog [name=kcal]'), '60');
  },
  'food: a past day comes back only by the back link': async ({ page, url, assert }) => {
    await food(page, url); const past = async () => { await page.click('[data-a=food-day][data-v="-1"]'); await page.click('[data-a=food-open]'); }, title = () => page.innerText('.foodday h2');
    await past(); await page.click('.back'); assert.equal(await title(), 'Yesterday'); await page.click('[data-a=food-open]'); await page.click('nav [data-page=notes]'); await page.click('nav [data-page=body]'); assert.equal(await title(), 'Today');
  },
  'cooking: a slow tap on the timer line is not lost when a second passes': async ({ page, url, assert }) => {
    await page.goto(url); await page.evaluate(() => { localStorage['desk.v2'] = JSON.stringify({ v: 2, meals: { timers: [{ id: 't', mins: 9, end: Date.now() + 5e5, recipe: 'x', name: "L'oeuf", scale: 1, people: 1, step: 1 }] } }); }); await page.reload();
    const b = await page.locator('#dock [data-a=timer-stop]').boundingBox(); await page.mouse.move(b.x + 9, b.y + 9); await page.mouse.down(); await page.waitForTimeout(1200); await page.mouse.up(); assert.equal(await page.locator('#dock [data-dock=cook]').count(), 0);
  }
};
