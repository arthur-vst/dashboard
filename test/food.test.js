process.env.TZ = 'Europe/Paris';
import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, shape } from '../js/core/store.js';
import * as M from '../js/logic/meals.js';
import * as F from '../js/logic/food.js';
const T = '2026-12-30', f = (id, name, kcal, o) => ({ id, name, kcal, protein: 1, carbs: 2, fat: 3, ...o });
const state = o => Object.assign(blank(), o);
const planned = (o = {}) => { const S = blank(); Object.assign(S.meals, o); F.planAgain(S, T); return S; };

test('typed foods are read with calories, a weight or a count', () => {
  const r = q => { const { name, kcal, g, n } = F.readFood(q); return [name, kcal, g, n]; };
  assert.deepEqual(r('banane 105'), ['Banane', 105, null, null]);
  assert.deepEqual(r('150 g riz'), ['Riz', null, 150, null]);
  assert.deepEqual(r('riz 62,5g'), ['Riz', null, 62.5, null]);
  assert.deepEqual(r('2 oeufs'), ['Oeufs', null, null, 2]);
  assert.deepEqual(r('250'), ['', 250, null, null]);
  assert.deepEqual(r('12'), ['', 12, null, null]);
  assert.deepEqual(r('pizza 890 kcal'), ['Pizza', 890, null, null]);
  assert.deepEqual(r('  '), ['', null, null, null]);
  assert.deepEqual(r('coca 33cl'), ['Coca 33cl', null, null, null]);
});
test('searching finds your foods, recipes and ingredients, with the typed amount', () => {
  const S = state({ foods: [f('a', 'Banane', 105, { n: 3 }), f('b', 'Pain à la banane', 300, { n: 9 })] });
  assert.deepEqual(F.findFood(S, 'banane', T).yours.map(x => x.name), ['Banane', 'Pain à la banane']);
  const riz = F.findFood(S, 'riz 150 g', T).ingredients[0]; assert.equal(riz.key, 'i:riz'); assert.equal(F.entry(riz, riz.x).kcal, 525); assert.equal(F.entry(riz, riz.x).g, 150);
  const eggs = F.findFood(S, '3 oeufs', T).ingredients[0]; assert.equal(F.entry(eggs, eggs.x).g, 150);
  assert.ok(F.findFood(S, 'poulet', T).recipes.length > 3);
  assert.equal(F.findFood(S, 'riz 2', T).ingredients[0].x, undefined);
});
test('recent foods are one per name, newest first, and usual ones by count', () => {
  const S = state({ days: { '2026-12-30': { food: [f('1', 'Café', 60), f('9', 'Calories', 300)] }, '2026-12-29': { food: [f('2', 'cafe', 50), f('3', 'Pomme', 80)] }, '2026-09-01': { food: [f('4', 'Vieux', 1)] } } });
  assert.deepEqual(F.eatenBefore(S, T).map(x => [x.name, x.n]), [['Café', 2], ['Pomme', 1]]);
  assert.deepEqual(F.usual(S, T).map(x => x.name), ['Café']);
  assert.equal(F.foodAt(S, 'e:2026-12-29:3').name, 'Pomme');
  for (const k of ['e:2026-12-29:zz', 's:no', 'r:no', 'i:constructor']) assert.equal(F.foodAt(S, k), null);
});
test('unknown macros stay unknown, and averages count only days with data', () => {
  const e = F.entry({ name: 'x', kcal: 100, protein: null }, 1.5); assert.equal(e.kcal, 150); assert.equal(e.protein, null);
  const S = state({ days: { [T]: { food: [e] }, '2026-12-29': { food: [f('1', 'a', 10), e] } } });
  assert.deepEqual(F.macroOf(S, T, 'protein'), { v: null, missing: 1 }); assert.deepEqual(F.macroOf(S, '2026-12-29', 'protein'), { v: 1, missing: 1 });
  const v = { '2026-12-29': 2000, '2026-12-25': 1000, [T]: 9 }; assert.deepEqual(F.averageOf(d => v[d] ?? null, T), { v: 1500, days: 2 });
  assert.deepEqual(F.averageOf(() => null, T), { v: null, days: 0 });
});
test('a remembered food is refreshed, not doubled', () => {
  const S = blank(); F.remember(S, { name: 'Skyr', kcal: 90, g: 150 }); F.remember(S, { name: 'skyr', kcal: 95 }); F.countUse(S, 'SKYR');
  assert.equal(S.foods.length, 1); assert.equal(S.foods[0].kcal, 95); assert.equal(S.foods[0].g, undefined); assert.equal(S.foods[0].n, 1);
});
test('planning again keeps locked meals on their date and fits the other meal', () => {
  for (let i = 0; i < 5; i++) {
    const S = planned(); S.meals.plan[2].dinner.lock = true; const keep = S.meals.plan[2].dinner.id; S.meals.plan[0].lunch.lock = true; const gone = S.meals.plan[0].lunch.id;
    F.planAgain(S, '2026-12-31');
    assert.equal(S.meals.plan[1].dinner.id, keep); assert.equal(S.meals.plan[1].dinner.lock, true); assert.ok(!S.meals.plan.some(d => d.lunch.id === gone && d.lunch.lock));
    assert.equal(new Set(S.meals.plan.flatMap(d => [d.lunch.id, d.dinner.id])).size, 14);
    const kcal = M.average([F.fullPlan(S)[1]]).kcal; assert.ok(Math.abs(kcal / 2200 - 1) < .15, 'kcal ' + kcal);
  }
});
test('kept meals of a finished plan come back on the same weekday, and never break vegetarian', () => {
  const S = planned(); S.meals.plan[1].lunch = { id: 'chili', scale: 1, lock: true };
  assert.deepEqual(F.keptMeals(S, '2027-01-06').map(k => [k.at, k.s, k.recipe.id]), [[1, 'lunch', 'chili']]);
  assert.deepEqual(F.keptMeals(S, '2027-01-08').map(k => k.at), [6]);
  S.meals.veg = true; assert.deepEqual(F.keptMeals(S, T), []);
});
test('a swap changes the meal, keeps the lock of the other one and unticks what needs more', () => {
  const S = planned(); S.meals.plan[0].dinner.lock = true; const was = S.meals.plan[0].lunch.id, dinner = S.meals.plan[0].dinner.id;
  for (const x of F.shoppingList(S).open) S.meals.got[x.id] = 1;
  const before = Object.fromEntries(M.shopping(F.fullPlan(S), 1).map(x => [x.id, x.qty])); F.swapSlot(S, 0, 'lunch');
  assert.notEqual(S.meals.plan[0].lunch.id, was); assert.equal(S.meals.plan[0].dinner.id, dinner); assert.equal(S.meals.plan[0].dinner.lock, true);
  for (const x of M.shopping(F.fullPlan(S), 1)) assert.equal(!!S.meals.got[x.id], x.qty <= (before[x.id] || -9) + 1, x.id);
});
test('extra properties survive saving', () => {
  const S = planned(); S.meals.plan[0].lunch.lock = true; S.meals.items = [{ id: 'a', text: 'Café', done: false }]; S.meals.home = ['riz'];
  const back = shape(JSON.parse(JSON.stringify(S))); assert.equal(back.meals.plan[0].lunch.lock, true); assert.equal(back.meals.items[0].text, 'Café'); assert.deepEqual(back.meals.home, ['riz']);
});
test('every ingredient has one aisle, and the list splits into buy, basket and home', () => {
  const all = Object.values(F.AISLES).flat(); assert.deepEqual(all.slice().sort(), Object.keys(M.INGREDIENTS).sort());
  const S = blank(); S.meals.start = T; S.meals.plan = [{ lunch: { id: 'dahl_lentilles', scale: 1 }, dinner: { id: 'chili', scale: 1 } }]; S.meals.home = ['huile']; S.meals.got = { riz: 1 }; S.meals.items = [{ id: 'a', text: 'Café', done: false }, { id: 'b', text: 'Sel', done: true }];
  const l = F.shoppingList(S); assert.deepEqual(l.home.map(x => x.id), ['huile']); assert.deepEqual(l.got.map(x => x.id), ['riz']); assert.ok(l.sum > 0);
  assert.deepEqual(F.byAisle(l.open).map(a => a.aisle), ['Fruits et légumes', 'Viande et poisson', 'Épicerie']);
  const t = F.shoppingText(S); assert.match(t, /^Fruits et légumes\n- /); assert.match(t, /Autres\n- Café$/); assert.doesNotMatch(t, /Riz|Sel|Huile/);
  assert.equal(F.shoppingText(blank()), '');
});
test('recipes are ranked by what is at home', () => {
  const l = F.cookable(M.RECIPES, ['pates', 'champignons', 'cremeFraiche', 'oignon', 'lait']); assert.equal(l[0].recipe.id, 'champignons_creme'); assert.deepEqual(l[0].missing, []);
  assert.ok(l.every((x, i) => !i || x.share <= l[i - 1].share)); assert.deepEqual(F.cookable(M.RECIPES, []), []);
});
test('minutes are found in French steps', () => {
  const t = s => F.timesIn(s).map(x => [x.from, x.to]);
  assert.deepEqual(t('à la poêle, 3-4 min de chaque côté, ou au four 12-15 min à 180°C.'), [[3, 4], [12, 15]]);
  assert.deepEqual(t('Enfournez 45 min à 190°C'), [[45, 45]]); assert.deepEqual(t('mijoter 1 h 30, puis 10 à 12 minutes'), [[90, 90], [10, 12]]); assert.deepEqual(t('2 heures'), [[120, 120]]);
  assert.deepEqual(t('Coupez 3 tomates, 200 g, 5 minces tranches'), []);
  assert.ok(M.RECIPES.flatMap(r => r.steps).filter(s => /\d\s?min/.test(s)).every(s => F.timesIn(s).length));
});
test('timers count down from the clock and old ones go away', () => {
  const S = blank(); assert.deepEqual(F.liveTimers(S, 1e9), []);
  S.meals.timers = [{ id: 'a', end: 2e9 }, { id: 'b', end: 1e9 - 10 }, { id: 'c', end: 1e9 - 36e5 }]; assert.deepEqual(F.liveTimers(S, 1e9).map(x => x.id), ['b', 'a']);
  assert.deepEqual([F.clock(61e3), F.clock(-5), F.clock(3661e3), F.clock(500)], ['1:01', '0:00', '1:01:01', '0:01']);
});
test('first days', () => { assert.deepEqual(['today', 'tomorrow', 'monday'].map(x => F.firstDay(x, T)), [T, '2026-12-31', '2027-01-04']); assert.equal(F.firstDay('monday', '2027-01-04'), '2027-01-11'); });
test('a space inside a thousand is read when a unit follows or nothing else does', () => {
  assert.deepEqual(['pizza 1 200 kcal', '1 200', 'riz 1 000 g', '2 oeufs 180'].map(F.readFood).map(x => [x.name, x.g, x.kcal, x.n]), [['Pizza', null, 1200, null], ['', null, 1200, null], ['Riz', 1000, null, null], ['2 oeufs', null, 180, null]]);
});
test('planning again works when nearly every vegetarian recipe is kept', () => {
  const s = blank(); s.meals.veg = true; F.planAgain(s, T); for (const d of s.meals.plan) for (const k of M.SLOTS) d[k].lock = true;
  const was = s.meals.plan.map(d => [d.lunch.id, d.dinner.id]); F.planAgain(s, T); assert.deepEqual(s.meals.plan.map(d => [d.lunch.id, d.dinner.id]), was);
});
