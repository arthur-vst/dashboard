process.env.TZ = 'Europe/Paris';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../js/logic/focus.js';
const M = 6e4, t0 = +new Date(2026, 11, 30, 10);

test('time left comes from the clock', () => {
  const a = F.begin({ mins: 25, text: 'x' }, t0);
  assert.equal(F.left(a, t0), 25 * M); assert.equal(F.left(a, t0 + 10 * M), 15 * M); assert.equal(F.left(a, t0 + 99 * M), 0); assert.equal(F.left(a, t0 - 5 * M), 25 * M);
  assert.equal(F.over(a, t0 + 25 * M - 1), false); assert.equal(F.over(a, t0 + 25 * M), true); assert.equal(F.share(a, t0 + 5 * M).toFixed(3), '0.200');
});
test('pausing stops the clock and resuming goes on from there', () => {
  const p = F.pause(F.begin({ mins: 25 }, t0), t0 + 10 * M); assert.equal(F.left(p, t0 + 500 * M), 15 * M); assert.equal(F.over(p, t0 + 500 * M), false); assert.equal(F.pause(p, t0 + 11 * M), p);
  const r = F.resume(p, t0 + 100 * M); assert.equal(F.paused(r), false); assert.equal(F.left(r, t0 + 105 * M), 10 * M); assert.equal(F.endsAt(r, t0 + 105 * M), t0 + 115 * M);
  assert.equal(F.entry(r, t0 + 105 * M).mins, 15);
});
test('five more minutes, running or paused', () => {
  const a = F.begin({ mins: 25 }, t0); assert.equal(F.left(F.extend(a, 5), t0 + 20 * M), 10 * M);
  assert.equal(F.left(F.extend(F.pause(a, t0 + 20 * M), 5), t0 + 60 * M), 10 * M);
});
test('keeps whole minutes, at most the planned length, on the day it ended', () => {
  const a = F.begin({ task: 'n', mins: 25, text: 'x' }, t0);
  assert.equal(F.entry(a, t0 + 59e3), null); assert.equal(F.entry(a, t0 + 119e3).mins, 1);
  assert.deepEqual(F.entry(a, t0 + 3 * 864e5), { d: '2026-12-30', mins: 25, task: 'n', text: 'x' });
  assert.equal(F.entry(F.begin({ mins: 5, rest: 25 }, t0), t0 + 9 * M), null);
  assert.equal(F.entry(F.begin({ mins: 30 }, +new Date(2026, 11, 30, 23, 50)), +new Date(2026, 11, 31, 9)).d, '2026-12-31');
});
test('odd lengths become usable', () => { assert.deepEqual([0, NaN, 62.5, 5000, -3].map(mins => F.begin({ mins }, t0).mins), [25, 25, 63, 600, 1]); assert.equal(F.usable({ mins: 'x', s: 1 }), false); assert.equal(F.usable(null), false); });
test('the clock text', () => { assert.deepEqual([25 * M, 25 * M - 1, 7000, 0, 65 * M, 60 * M].map(F.clock), ['25:00', '25:00', '0:07', '0:00', '1:05:00', '1:00:00']); });
test('totals, days and notes', () => {
  const T = '2026-12-30', log = [{ d: '2026-12-27', mins: 50, text: 'a' }, { d: '2026-12-28', mins: 25, text: 'b' }, { d: T, mins: 25, task: 'k', text: 'a' }, { d: T, mins: 5, text: '' }];
  assert.deepEqual(F.totals(log, T), { today: 30, week: 55 });
  assert.deepEqual(F.series(log, T, 5).map(x => x.v), [null, 50, 25, 0, 30]); assert.deepEqual(F.series([], T, 2).map(x => x.v), [null, null]);
  assert.deepEqual(F.byNote(log, '2026-12-01').map(x => [x.text, x.mins, x.times, x.task]), [['a', 75, 2, 'k'], ['b', 25, 1, null], ['', 5, 1, null]]); assert.equal(F.byNote(log, T).length, 2);
});
