/* Estimating a meal, products of Open Food Facts (answers made up here) and reading a label with the camera. */
const open = async (page, url) => { await page.goto(url); await page.click('nav [data-page=body]'); await page.click('[data-a=body-part][data-id=food]'); };
const saved = page => page.evaluate(() => JSON.parse(localStorage['desk.v2']));
const eaten = async page => Object.values((await saved(page)).days).flatMap(d => d.food || []);
const save = page => page.click('dialog .foot .main');
const label = `<body style="margin:0;padding:30px;background:#fff;font:26px Arial;width:620px"><b>Valeurs nutritionnelles moyennes</b><table style="width:100%;border-collapse:collapse;font-size:25px">${[['', 'Pour 100 g', 'Par portion (30 g)'], ['Énergie', '1852 kJ / 441 kcal', '556 kJ / 132 kcal'], ['Matières grasses', '15,2 g', '4,6 g'], ['dont acides gras saturés', '2,1 g', '0,6 g'], ['Glucides', '62,5 g', '18,8 g'], ['dont sucres', '19,8 g', '5,9 g'], ['Fibres alimentaires', '7,1 g', '2,1 g'], ['Protéines', '9,9 g', '3,0 g'], ['Sel', '0,35 g', '0,11 g']].map(r => `<tr>${r.map(c => `<td style="border-bottom:1px solid #999;padding:7px 4px">${c}</td>`).join('')}</tr>`).join('')}</table>`;
const shot = async (context, html) => { const p = await context.newPage(); await p.setViewportSize({ width: 680, height: 560 }); await p.setContent(html); const b = await p.screenshot(); await p.close(); return b; };
const choose = async (page, tap, buffer) => { const [c] = await Promise.all([page.waitForEvent('filechooser'), tap()]); await c.setFiles({ name: 'p.png', mimeType: 'image/png', buffer }); };

export default {
  'common foods are in the search, by their French name too, as eaten': async ({ page, url, assert }) => {
    await open(page, url); await page.click('[data-a=food-open]'); await page.fill('#foodq', 'riz 150 g'); const t = await page.innerText('#foodfound'); assert.match(t, /Common foods\s+Rice, cooked\s+195 kcal, 150 g/); assert.match(t, /raw or dry weight\s+Riz\s+525 kcal/);
    await page.fill('#foodq', 'skyr'); await page.click('[data-a=food-amount]'); await page.click('dialog [data-a=food-set]:has-text("1 portion")'); await save(page); const [e] = await eaten(page); assert.deepEqual([e.name, e.kcal, e.g], ['Skyr', 93, 150]);
  },
  'a described meal: figures, unknown words, size, remember': async ({ page, url, assert }) => {
    await open(page, url); await page.click('[data-a=meal-guess]'); await save(page); assert.match(await page.innerText('#sherr'), /Describe the meal/);
    await page.fill('dialog textarea', '150 g riz, poulet et <b>zorgon</b>'); const t = await page.innerText('#mealsum');
    assert.match(t, /420 kcal/); assert.match(t, /Likely \d+ to \d+/); assert.match(t, /does not know: .*zorgon/); assert.match(t, /Rice, cooked\s+150 g/); assert.match(t, /about 140 g/);
    await page.click('[data-a=meal-size][data-v="1.4"]'); assert.match(await page.innerText('#mealsum'), /590 kcal/);
    await page.check('dialog [name=keep]'); await save(page); const [e] = await eaten(page); assert.equal(e.kcal, 590); assert.ok(e.protein > 50); assert.equal((await saved(page)).foods.length, 1); assert.equal(await page.locator('main b:has-text("zorgon")').count(), 0);
  },
  'a photographed meal: shared with the question, answer pasted': async ({ page, url, assert, context }) => {
    await open(page, url); await page.evaluate(() => { navigator.canShare = () => true; navigator.share = async o => { window.sent = { text: o.text, type: o.files[0].type, size: o.files[0].size }; }; });
    await page.click('[data-a=meal-guess]'); await choose(page, () => page.click('[data-a=meal-photo]'), await shot(context, '<h1>Plate</h1>')); await page.waitForSelector('.mealphoto');
    await save(page); assert.match(await page.innerText('#sherr'), /Send the photo/);
    await page.click('[data-a=meal-send]'); const sent = await page.waitForFunction(() => window.sent).then(h => h.jsonValue()); assert.equal(sent.type, 'image/jpeg'); assert.ok(sent.size > 500); assert.match(sent.text, /this photo/);
    await page.fill('dialog textarea', 'I assumed a normal plate.\nMEAL: Salmon and rice\nTOTAL: 1,050 kcal, 42 g protein, 90 g carbs, 51.5 g fat'); assert.match(await page.innerText('#mealsum'), /1,050 kcal/); await save(page);
    const [e] = await eaten(page); assert.deepEqual([e.name, e.kcal, e.protein, e.fat], ['Salmon and rice', 1050, 42, 52]);
  },
  'a label: read on the phone, weight, exact figures': async ({ page, url, assert, context }) => {
    await open(page, url); await page.click('[data-a=food-open]'); await choose(page, () => page.click('[data-a=label-scan]'), await shot(context, label));
    await page.waitForSelector('#labelsay:has-text("Compare these")', { timeout: 60000 });
    for (const [k, v] of [['kcal', '441'], ['protein', '9.9'], ['carbs', '62.5'], ['fat', '15.2']]) assert.equal(await page.inputValue(`dialog [name=${k}]`), v, k);
    await save(page); assert.match(await page.innerText('#sherr'), /weight/); await page.fill('dialog [name=g]', '45'); assert.match(await page.innerText('#labelsum'), /198 kcal/);
    await page.fill('dialog [name=fat]', '52'); assert.match(await page.innerText('#labelsum'), /do not add up/); await page.fill('dialog [name=fat]', '15,2');
    await page.fill('dialog [name=name]', 'Granola'); await save(page); const [e] = await eaten(page); assert.deepEqual([e.name, e.kcal, e.protein, e.carbs, e.fat, e.g], ['Granola', 198, 4.5, 28.1, 6.8, 45]); assert.equal((await saved(page)).foods[0].g, 100);
  },
  'open food facts: by name, by barcode, when it fails; nothing before the tap': async ({ page, url, assert }) => {
    const calls = []; let status = 200;
    await page.route('https://world.openfoodfacts.org/**', r => { const u = r.request().url(); calls.push(u); const p = { code: '3017620422003', product_name_fr: 'Pâte <i>à</i> tartiner', brands: 'Nutella,Ferrero', serving_quantity: '15', nutriments: { 'energy-kcal_100g': 539, proteins_100g: 6.3, carbohydrates_100g: 57.5, fat_100g: 30.9 } };
      return r.fulfill({ status, headers: { 'access-control-allow-origin': '*' }, json: u.includes('/api/') ? { product: p } : { products: [p, { code: 'x' }] } }); });
    await open(page, url); await page.click('[data-a=food-open]'); await page.fill('#foodq', 'pate a tartiner'); assert.equal(calls.length, 0);
    await page.click('[data-a=food-shop]'); await page.waitForSelector('#foodfound :text("Nutella")'); assert.match(calls[0], /search_terms=Pate\+a\+tartiner.*tag_0=france/); assert.equal(await page.locator('main i:not(.chev)').count(), 0);
    await page.click('[data-a=food-amount][data-id="o:3017620422003"]'); await page.click('dialog [data-a=food-set]:has-text("1 portion")'); await save(page); const [e] = await eaten(page); assert.deepEqual([e.kcal, e.g], [81, 15]); assert.equal((await saved(page)).foods[0].kcal, 539);
    await page.fill('#foodq', '3017620422003'); await page.press('#foodq', 'Enter'); await page.waitForSelector('#foodfound :text("Nutella")'); assert.match(calls[1], /api\/v2\/product\/3017620422003/); assert.equal((await eaten(page)).length, 1);
    status = 200; await page.unroute('https://world.openfoodfacts.org/**'); await page.route('https://world.openfoodfacts.org/**', r => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, body: 'busy' })); await page.fill('#foodq', 'skyr'); await page.click('[data-a=food-shop]'); await page.waitForSelector('#foodfound :text("did not answer")');
  }
};
