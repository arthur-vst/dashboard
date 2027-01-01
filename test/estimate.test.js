import test from 'node:test';
import assert from 'node:assert/strict';
import { DISHES } from '../js/logic/dishes.js';
import { estimate, asFood, readTotal, question } from '../js/logic/estimate.js';
import { readLabel, addsUp, barcode, product } from '../js/logic/label.js';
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
test('a label is read, also with the unit taken for a 9, a lost comma or the portion first', () => {
  const o = { kcal: 441, protein: 9.9, carbs: 62.5, fat: 15.2 };
  assert.deepEqual(readLabel('Énergie 1852 kJ / 441 kcal 556 kJ / 132 kcal\nMatières grasses 15,2 g 4,6 g\ndont saturés 2,1 g\nGlucides 62,5 g 18,8 g\ndont sucres 19 g\nFibres 7,1 g\nProtéines 9,9 g 3 g'), o);
  assert.deepEqual(readLabel('Energie 1852 kJ / 441 kcal\nMatieres grasses 15,29\nGlucides 625 g\nFibres 7,1 g\nProteines 9,99'), o);
  assert.deepEqual(readLabel('Par portion 30 g Pour 100 g\nEnergie 556 kJ / 132 kcal 1852 kJ / 441 kcal\nMatieres grasses 4,6 g 15,2 g\nGlucides 18,8 g 62,5 g\nFibres 2,1 g 7,1 g\nProteines 3,0 g 9,9 g'), o);
  assert.deepEqual(readLabel('hello'), { kcal: null, protein: null, carbs: null, fat: null });
  assert.equal(addsUp(o), true); assert.equal(addsUp({ ...o, fat: 52 }), false); assert.equal(addsUp({ ...o, fat: null }), null);
});
test('barcodes are checked, and products without calories or a name are refused', () => {
  assert.equal(barcode('3017620422003'), '3017620422003'); assert.equal(barcode('3017620422004'), null); assert.equal(barcode('250'), null);
  const p = { code: '3017620422003', product_name: 'X', brands: 'B', nutriments: { energy_100g: 418.4, fat_100g: 'no' } }; assert.deepEqual([product(p).kcal, product(p).fat, product(p).name], [100, null, 'X, B']);
  assert.equal(product({ ...p, nutriments: {} }), null); assert.equal(product({ ...p, product_name: '' }), null); assert.equal(product(null), null);
});
