process.env.TZ = 'Europe/Paris';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../js/logic/goals.js';
const goal = o => ({ id: 'g', title: 'G', why: '', cat: 'perso', kind: 'number', unit: 'books', from: 0, target: 24, by: '2027-12-31', made: '2027-01-01', log: [], steps: [], habit: null, done: null, ...o }), S = { goals: [], habits: [] };
const pace = (g, d) => G.progress(S, g, d).pace, books = n => [{ d: '2027-01-05', v: n }];

test('counting up: share, words and pace against the straight line', () => {
  const g = goal({ log: books(12) }), p = G.progress(S, g, '2027-07-02'); assert.equal(p.share, .5); assert.equal(p.text, '12 of 24 books'); assert.equal(p.pace, 'on track');
  assert.equal(pace(goal({ log: books(8) }), '2027-07-02'), 'behind'); assert.equal(pace(goal({ log: books(16) }), '2027-07-02'), 'ahead'); assert.equal(G.progress(S, goal({ log: books(30) }), '2027-07-02').share, 1);
});
test('no pace without a date, at the very start, before the start, or once finished', () => {
  assert.equal(pace(goal({ by: null }), '2027-07-02'), null); assert.equal(pace(goal(), '2027-01-05'), null); assert.equal(pace(goal(), '2026-12-30'), null); assert.equal(pace(goal({ done: 1 }), '2027-07-02'), null);
});
test('one item late is not behind', () => { assert.equal(pace(goal({ target: 12 }), '2027-01-30'), 'on track'); assert.equal(pace(goal({ target: 12 }), '2027-03-30'), 'behind'); });
test('going down: values are where you are, not amounts', () => {
  const g = goal({ unit: 'kg', from: 82, target: 75, log: [{ d: '2027-03-01', v: 80 }, { d: '2027-02-01', v: 81 }] }), p = G.progress(S, g, '2027-04-01');
  assert.equal(G.valueOf(g), 80); assert.ok(Math.abs(p.share - 2 / 7) < 1e-9); assert.equal(p.text, '80 kg, aiming for 75 kg'); assert.equal(G.progress(S, goal({ unit: 'kg', from: 82, target: 75, log: [{ d: '2027-02-01', v: 84 }] }), '2027-04-01').share, 0);
  assert.equal(G.valueOf(goal({ unit: '€', from: 3000, target: 0, how: 'add', log: [{ d: '2027-02-01', v: 500 }] })), 2500);
});
test('steps', () => {
  const g = goal({ kind: 'steps', target: null, steps: [{ id: 1, text: 'a', done: 5 }, { id: 2, text: 'b', done: null }] }); assert.deepEqual(G.progress(S, g, '2027-07-02'), { share: .5, text: '1 of 2 steps', pace: 'on track' });
  assert.equal(G.progress(S, goal({ kind: 'steps', steps: [] }), '2027-07-02').share, null);
});
test('a habit goal counts due days since it began', () => {
  const log = {}; for (let i = 1; i <= 9; i++) log['2027-01-0' + i] = 1; const s = { goals: [], habits: [{ id: 'h', name: 'H', days: [], log }] }, g = goal({ kind: 'habit', habit: 'h', target: 80, made: '2027-01-02' });
  const p = G.progress(s, g, '2027-01-12'); assert.equal(p.text, '8 of 10 days kept'); assert.equal(p.pace, 'on track'); assert.equal(G.progress(s, g, '2027-01-20').pace, 'behind'); assert.equal(G.progress(s, { ...g, habit: 'x' }, '2027-01-12').share, null);
});
test('logs of one day add up, values replace, decimals stay tidy', () => {
  const g = goal({ unit: 'km', target: 500 }); G.logTo(g, '2027-01-03', 5.1); G.logTo(g, '2027-01-02', 3); G.logTo(g, '2027-01-03', 5.2); assert.deepEqual(g.log, [{ d: '2027-01-02', v: 3 }, { d: '2027-01-03', v: 10.3 }]);
  assert.deepEqual(G.series(g).map(x => [x.v, x.by]), [[3, 3], [13.3, 10.3]]); const w = goal({ from: 82, target: 75 }); G.logTo(w, '2027-01-03', 81); G.logTo(w, '2027-01-03', 80.5); assert.deepEqual(w.log, [{ d: '2027-01-03', v: 80.5 }]);
});
test('+1 is offered for things counted one by one', () => { assert.ok(G.single(goal())); assert.ok(!G.single(goal({ unit: 'km' }))); assert.ok(!G.single(goal({ target: 500 }))); assert.ok(!G.single(goal({ from: 82, target: 75 }))); });
test('what is left, spread out', () => {
  assert.equal(G.toCome(goal(), '2026-12-30'), 'About 2 books a month from here'); assert.equal(G.toCome(goal({ target: 500, unit: 'km' }), '2027-01-01'), 'About 9.6 km a week from here'); assert.equal(G.toCome(goal({ log: books(23) }), '2027-12-21'), '1 book to go in 10 days'); assert.equal(G.toCome(goal({ log: books(24) }), '2027-03-01'), '');
});
test('Today shows at most two goals, only when they need it', () => {
  const s = { habits: [], goals: [goal({ id: 1 }), goal({ id: 2 }), goal({ id: 3, by: '2027-07-05', log: books(23) }), goal({ id: 4, off: true }), goal({ id: 5, done: 1 }), goal({ id: 6, by: null })] };
  assert.deepEqual(G.attention(s, '2027-07-02').map(g => g.id), [3, 1]); assert.deepEqual(G.attention(s, '2026-12-30'), []); assert.deepEqual(G.attention({ habits: [], goals: [goal({ by: '2027-06-01' })] }, '2027-07-02'), []);
});
test('titles fill in the number', () => {
  const r = t => { const x = G.readTitle(t); return x && [x.target, x.unit, x.how]; };
  assert.deepEqual(r('Read 24 books'), [24, 'books', 'add']); assert.deepEqual(r('Lire 24 livres en 2027'), [24, 'livres', 'add']); assert.deepEqual(r('Get to 72,5 kg'), [72.5, 'kg', 'value']); assert.deepEqual(r('Lose 5 kg'), [5, 'kg', 'add']); assert.deepEqual(r('Run 1 000 km by 2027'), [1000, 'km', 'add']);
  assert.equal(r('Learn to swim in 2027'), null); assert.equal(r(''), null);
});
test('years', () => {
  assert.equal(G.yearLine('2027', '2026-12-30'), '2027 starts in 2 days'); assert.equal(G.yearLine('2027', '2027-07-02'), '49% of 2027 has passed'); assert.equal(G.yearLine('2026', '2026-12-31'), '99% of 2026 has passed'); assert.equal(G.yearLine('2026', '2028-01-01'), '100% of 2026 has passed');
  assert.equal(G.planYear(S, '2026-12-30'), '2027'); assert.equal(G.planYear(S, '2026-12-01'), '2026'); assert.equal(G.planYear({ goals: [goal({ by: '2026-12-31' })] }, '2026-12-30'), '2026');
  assert.equal(G.yearOf(goal({ by: '2026-06-01' }), '2027-01-02'), '2027'); assert.equal(G.nextStart('2026-12-30', '2027'), '2027-01-01'); assert.equal(G.withUnit(1, 'books'), '1 book'); assert.equal(G.withUnit(1, 'fois'), '1 fois');
});

test('a goal written in the last days of a year is for the next one', () => {
  assert.equal(G.newYear('2026', '2026-12-31'), '2027'); assert.equal(G.newYear('2026', '2026-06-01'), '2026'); assert.equal(G.newYear('2028', '2026-06-01'), '2028'); assert.equal(G.newYear('2026', '2027-01-01'), '2027');
});
test('amounts in euros hide with the other amounts', () => {
  const g = { kind: 'number', from: 0, target: 3000, unit: '€', log: [{ d: '2026-12-01', v: 1200 }], steps: [] }, S = hide => ({ settings: { hide }, habits: [] });
  assert.equal(G.progress(S(false), g, '2026-12-31').text, '1,200 of 3,000 €'); assert.equal(G.progress(S(true), g, '2026-12-31').text, 'Amounts hidden'); assert.ok(!G.secret(S(true), { ...g, unit: 'books' }));
});
