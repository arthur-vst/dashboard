process.env.TZ = 'Europe/Paris';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../js/logic/habits.js';
import { addDays } from '../js/core/util.js';
const T = '2026-12-30', log = (...d) => Object.fromEntries(d.map(x => ['2026-12-' + x, 1])), h = (l, o) => ({ id: 'a', name: 'A', days: [], log: l, ...o });

test('a streak forgives today and days off, and stops at a missed day', () => {
  assert.equal(H.streak(h(log(27, 28, 29)), T), 3); assert.equal(H.streak(h(log(27, 28, 29, 30)), T), 4); assert.equal(H.streak(h(log(26, 28, 29)), T), 2); assert.equal(H.streak(h({}), T), 0);
  /* Monday to Friday: the weekend of 26 and 27 December is skipped. */
  assert.equal(H.streak(h(log(24, 25, 28, 29), { days: [1, 2, 3, 4, 5] }), T), 4);
});
test('the best streak is kept', () => { assert.equal(H.best(h(log(10, 11, 12, 13, 28, 29)), T), 4); assert.equal(H.best(h({}), T), 0); });
test('several times a day: a day counts when it reaches the count', () => {
  const x = h({ '2026-12-28': 3, '2026-12-29': 2 }, { count: 3 }); assert.ok(H.kept(x, '2026-12-28')); assert.ok(!H.kept(x, '2026-12-29')); assert.equal(H.streak(x, T), 0);
  assert.deepEqual([H.tap(x, T), H.tap(x, T), H.tap(x, T), H.tap(x, T)], [1, 2, 3, 0]); assert.equal(x.log[T], undefined);
});
test('changing the count keeps kept days kept and missed days missed', () => {
  const x = h({ '2026-12-28': 1, '2026-12-29': 1 }); H.recount(x, 3); assert.deepEqual(x.log, { '2026-12-28': 3, '2026-12-29': 3 });
  x.log[T] = 2; H.recount(x, 2); assert.equal(x.log[T], 1); assert.ok(H.kept(x, '2026-12-28')); H.recount(x, 1); assert.equal(x.count, undefined); assert.equal(x.log[T], undefined);
});
test('a pause does not break a streak or lower a share', () => {
  const x = h(log(18, 19, 20)); H.pause(x, '2026-12-21'); assert.ok(!H.due(x, '2026-12-25')); assert.equal(H.streak(x, T), 3); H.resume(x, T); assert.equal(x.off, undefined);
  assert.ok(H.due(x, T)); assert.equal(H.streak(x, T), 3); assert.deepEqual(H.share(x, '2026-12-01', T, T), { due: 3, kept: 3 });
  const y = h(log(20)); H.pause(y, T); H.resume(y, T); assert.equal(y.rests, undefined);
});
test('shares leave out the days before the habit began and today until it is done', () => {
  assert.deepEqual(H.share(h(log(27, 29)), '2026-12-01', T, T), { due: 3, kept: 2 }); assert.deepEqual(H.share(h({}, { made: '2026-12-28' }), '2026-01-01', T, T), { due: 2, kept: 0 });
  assert.deepEqual(H.months(h({ '2026-11-30': 1, '2026-12-01': 1 }), '2026-12-02').map(m => [m.m, m.due, m.kept]), [['2026-12', 1, 1], ['2026-11', 1, 1]]);
});
test('all habits of a day, and the ones missed', () => {
  const S = { habits: [h(log(28, 29)), h(log(28), { id: 'b' }), h({}, { id: 'c', made: T })] };
  assert.deepEqual(H.dayShare(S, '2026-12-29'), { due: 2, kept: 1 }); assert.deepEqual(H.missed(S, '2026-12-29').map(x => x.id), ['b']);
});
test('weeks end with this Sunday', () => { const w = H.weeks(T, 13); assert.equal(w.length, 91); assert.equal(w[90], '2027-01-03'); assert.equal(w[84], '2026-12-28'); });

test('new weekdays do not turn earlier days off into missed ones', () => {
  const h = { id: 'h', name: 'Run', days: [1, 2, 3, 4, 5], made: '2026-12-01', log: {} }; for (let d = '2026-12-01'; d < '2026-12-31'; d = addDays(d, 1)) if (H.due(h, d)) h.log[d] = 1;
  const n = H.streak(h, '2026-12-31'), s = H.share(h, '2026-12-01', '2026-12-30', '2026-12-31'); H.setDays(h, [], '2026-12-31');
  assert.equal(H.streak(h, '2026-12-31'), n); assert.deepEqual(H.share(h, '2026-12-01', '2026-12-30', '2026-12-31'), s); assert.ok(H.due(h, '2027-01-02')); assert.ok(!H.due(h, '2026-12-26'));
  H.setDays(h, [0], '2026-12-31'); assert.equal(H.streak(h, '2026-12-31'), n); assert.ok(!H.due(h, '2026-12-31'));
});
