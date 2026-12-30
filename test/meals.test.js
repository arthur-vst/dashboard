import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/logic/meals.js';
const goals = M.PRESETS.maintain, t = M.targets(goals, 30, 35), plan = (n = 7, pool = M.RECIPES, r = {}) => M.pickPlan(pool, t.lunch, t.dinner, 45, 1, n, r);

test('every recipe uses known ingredients and has a method', () => {
  assert.equal(new Set(M.RECIPES.map(r => r.id)).size, M.RECIPES.length);
  for (const r of M.RECIPES) { assert.ok(r.steps.length, r.id); assert.ok(r.items.every(x => M.INGREDIENTS[x[0]]), r.id); }
});
test('lunch and dinner targets add up to the daily goal', () => { for (const k of M.KEYS) assert.ok(Math.abs(t.lunch[k] + t.dinner[k] - goals[k]) < 1e-9); });
test('a plan stays close to the goal without repeating a meal', () => {
  for (let i = 0; i < 5; i++) {
    const p = plan(), a = M.average(p); assert.equal(new Set(p.flatMap(d => [d.lunch.recipe.id, d.dinner.recipe.id])).size, 14);
    for (const k of M.KEYS) assert.ok(Math.abs(a[k] / goals[k] - 1) < .1, k + ' ' + a[k]);
  }
});
test('vegetarian plans stay vegetarian', () => { const veg = M.RECIPES.filter(r => r.veg); assert.ok(plan(7, veg).every(d => d.lunch.recipe.veg && d.dinner.recipe.veg && d.lunch.recipe !== d.dinner.recipe)); });
test('a swap always changes the meal, keeps the other one, and walks through new ones', () => {
  const p = plan(), seen = [];
  for (let i = 0; i < 12; i++) { const now = p[2].dinner.recipe.id; seen.push(now); const d = M.swapMeal(M.RECIPES, p, 2, 'dinner', t, 45, 1, {}, seen); assert.ok(!seen.includes(d.dinner.recipe.id)); assert.equal(d.lunch.recipe, p[2].lunch.recipe); p[2] = d; }
});
test('the shopping list adds up portions and people', () => {
  const r = id => M.RECIPES.find(x => x.id === id), p = [{ lunch: { recipe: r('dahl_lentilles'), scale: 2 }, dinner: { recipe: r('chili'), scale: 1 } }], riz = M.shopping(p, 3).find(x => x.id === 'riz');
  assert.equal(riz.qty, (40 * 2 + 60) * 3); assert.ok(Math.abs(riz.price - .756) < 1e-9);
  assert.deepEqual([M.quantity('riz', 420), M.quantity('riz', 1250), M.quantity('lait', 30), M.quantity('oeufs', 210, Math.ceil)], ['420 g', '1.25 kg', '30 ml', '5 (210 g)']);
});
test('answers from Claude are read, and anything unknown is dropped', () => {
  const l = M.readAnswer('Voici:\n```json\n[{"name":"A","veg":true,"items":[["riz",60],["dragon",10],["constructor",5],["lait","x"],["thon",-1]],"steps":["un",2]},{"name":"B","items":[]}]\n``` Bon appétit');
  assert.deepEqual(l, [{ name: 'A', veg: true, items: [['riz', 60]], steps: ['un'] }]);
  for (const s of ['', 'non', '[{"name":', '[{}]', null]) assert.deepEqual(M.readAnswer(s), []);
});
