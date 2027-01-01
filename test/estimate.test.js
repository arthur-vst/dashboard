import test from 'node:test';
import assert from 'node:assert/strict';
import { DISHES } from '../js/logic/dishes.js';
import { estimate, asFood, readTotal, question } from '../js/logic/estimate.js';
import { entry } from '../js/logic/food.js';
import { addsUp, barcode, product } from '../js/logic/label.js';
const said = (s, own) => estimate(s, own).items.map(i => [i.name, Math.round(i.g)]);

test('every food in the table is found by each of its words, and its figures add up', () => {
  const drink = /Beer|Cider|Wine|Spirits|Cocktail/;
  for (const f of DISHES) {
    if (!drink.test(f.name)) assert.ok(Math.abs(4 * f.protein + 4 * f.carbs + 9 * f.fat - f.kcal) <= Math.max(8, f.kcal * .1), f.name);
    assert.ok(f.portion > 0, f.name);
    for (const w of f.words) { const r = estimate(w); assert.deepEqual([r.items.map(i => i.name), r.unknown], [[f.name], []], w); }
  }
});
test('amounts are read before or after a food, in both languages', () => {
  assert.deepEqual(said('150 g riz, poulet et brocoli'), [['Rice, cooked', 150], ['Chicken breast', 140], ['Broccoli', 150]]);
  assert.deepEqual(said('riz 150g poulet 200g'), [['Rice, cooked', 150], ['Chicken breast', 200]]);
  assert.deepEqual(said('2 slices of pizza and a beer'), [['Pizza', 200], ['Beer', 330]]);
  assert.deepEqual(said('pizza (half)'), [['Pizza', 200]]);
  assert.deepEqual(said("1 cuillère à soupe d'huile d'olive, 1 1/2 avocado"), [['Olive oil', 13], ['Avocado', 210]]);
  assert.deepEqual(said('2 oeufs, an egg, 25cl de lait'), [['Eggs', 110], ['Eggs', 55], ['Milk', 250]]);
});
test('dry and cooked weights are told apart, and cooked is assumed on a plate', () => {
  for (const s of ['100 g riz cru', 'riz 100g sec', 'dry rice 100 g', '100 g of rice (uncooked)', 'riz basmati cru 100 g']) assert.deepEqual(said(s), [['Rice, dry', 100]], s);
  for (const s of ['100 g riz', '100 g riz cuit', 'cooked rice 100 g']) assert.deepEqual(said(s), [['Rice, cooked', 100]], s);
  assert.deepEqual(said('90 g de pâtes sèches, pesto'), [['Pasta, dry', 90], ['Pesto', 30]]);
});
test('accents, typing slips, things left out and fillings', () => {
  assert.deepEqual(said('thé, pâté, pâtes'), [['Tea', 250], ['Pate', 45], ['Pasta, cooked', 220]]);
  assert.deepEqual(said('spagetti carbonara'), [['Carbonara', 350]]);
  assert.deepEqual(said('café sans sucre'), [['Coffee', 100]]);
  assert.deepEqual(said('ham and cheese sandwich').pop(), ['Sandwich, without the filling', 110]);
  assert.deepEqual(said('chicken, a sandwich').pop(), ['Sandwich', 230]);
});
test('unknown words are named, and nothing known gives no total', () => {
  const r = estimate('zorgon stew with blorp'); assert.deepEqual(r.unknown, ['zorgon', 'blorp']); assert.ok(r.total.kcal > 0);
  assert.equal(estimate('zorgon').total, null); assert.equal(estimate('').total, null); assert.equal(estimate('zorgon 300 kcal').total.kcal, 300); assert.equal(estimate('zorgon 300 kcal').total.protein, null);
});
test('saved foods win over the table', () => {
  const r = estimate('2 café au lait', [{ id: 'a', name: 'Café au lait', kcal: 65, protein: null }]); assert.equal(r.total.kcal, 130); assert.equal(r.total.protein, null);
  assert.equal(estimate('skyr 75 g', [{ id: 'a', name: 'Skyr', kcal: 90, g: 150 }]).total.kcal, 45);
});
test("Claude's answer is read", () => {
  assert.deepEqual(readTotal('Hm.\n**MEAL: Poke**\n**TOTAL:** 1,250 kcal, 35 g protein, 70.5 g carbs, 22 g fat'), { name: 'Poke', kcal: 1250, protein: 35, carbs: 70.5, fat: 22 });
  assert.equal(readTotal('pizza'), null); assert.equal(readTotal(question('pizza')).kcal, 650); assert.equal(asFood('  a  b ', { kcal: 123, protein: null, carbs: 1, fat: 2 }).kcal, 120);
});
test('figures from a label have to add up, and fibre is kept and scaled where known', () => {
  const o = { kcal: 441, protein: 9.9, carbs: 62.5, fat: 15.2, fibre: 7.1 };
  assert.equal(addsUp(o), true); assert.equal(addsUp({ ...o, fat: 52 }), false); assert.equal(addsUp({ ...o, fat: null }), null);
  assert.equal(entry({ name: 'a', ...o, g: 100 }, .45).fibre, 3.2); assert.ok(!('fibre' in entry({ name: 'a', kcal: 1 })));
});
test('barcodes are checked, and products without calories or a name are refused', () => {
  assert.equal(barcode('3017620422003'), '3017620422003'); assert.equal(barcode('3017620422004'), null); assert.equal(barcode('250'), null);
  const p = { code: '3017620422003', product_name: 'X', brands: 'B', nutriments: { energy_100g: 418.4, fat_100g: 'no' } }; assert.deepEqual([product(p).kcal, product(p).fat, product(p).name], [100, null, 'X, B']);
  assert.equal(product({ ...p, nutriments: {} }), null); assert.equal(product({ ...p, product_name: '' }), null); assert.equal(product(null), null);
});
