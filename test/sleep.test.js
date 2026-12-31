process.env.TZ = 'Europe/Paris';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as Z from '../js/logic/sleep.js';
import { blank } from '../js/core/store.js';
import { addDays } from '../js/core/util.js';

const T = '2026-06-10';
const state = (...nights) => { const S = blank(); nights.forEach((n, i) => { if (n) S.days[addDays(T, -i)] = n; }); return S; };
const night = (bed, up, rest) => ({ bed, up, sleep: Z.span(bed, up), ...(rest ? { rest } : {}) });
const event = (S, d, h, m, title) => { const s = +new Date(`${d}T${h}:${m}:00`); S.events.push({ s, e: s + 36e5, cal: '', title }); };

test('minutes between two times, across midnight', () => {
  assert.equal(Z.span('23:15', '07:00'), 465);
  assert.equal(Z.span('00:30', '07:00'), 390);
  assert.equal(Z.span('07:00', '07:00'), null);
  assert.equal(Z.span('', '07:00'), null);
});
test('usual times are read around midnight', () => {
  const u = Z.usual(state(night('23:50', '07:00'), night('00:10', '07:30'), night('00:00', '07:10')), T);
  assert.deepEqual(u, { bed: '00:00', up: '07:10', n: 3, off: 7 });
  assert.equal(Z.usual(state({ sleep: 400 }), T).bed, null);
});
test('averages and debt leave out nights without data', () => {
  const S = state({ sleep: 480 }, null, { sleep: 400 }, null, null, null, null, { sleep: 300 });
  assert.deepEqual(Z.averageSleep(S, T), { avg: 440, n: 2 });
  assert.deepEqual(Z.averageSleep(S, addDays(T, -7)), { avg: 300, n: 1 });
  assert.deepEqual(Z.debt(S, T, 480), { mins: 80, n: 2 });
  assert.equal(Z.debt(S, T, 420).mins, 0);
  assert.equal(Z.debt(S, T, null), null);
  assert.equal(Z.averageSleep(blank(), T), null);
});
test('the rested pattern waits for 10 nights with both values', () => {
  const l = Array.from({ length: 9 }, (_, i) => ({ sleep: 360 + i * 15, rest: i > 4 ? 4 : 2 }));
  assert.deepEqual(Z.restPattern(state(...l)), { n: 9, need: 1 });
  const p = Z.restPattern(state(...l, { sleep: 500, rest: 5 }, { sleep: 500 }));
  assert.equal(p.n, 10); assert.equal(p.cut, 435); assert.equal(p.long, 4.2); assert.equal(p.short, 2);
  assert.equal(Z.restPattern(state(...Array.from({ length: 12 }, () => ({ sleep: 420, rest: 3 })))).cut, null, 'all the same length');
});
test('bedtime follows the first event, or the usual wake time when that is earlier', () => {
  const S = state(night('23:00', '07:30')), noon = new Date(`${T}T12:00:00`), next = addDays(T, 1);
  assert.deepEqual(Z.bedtime(S, noon, T), { at: '23:30', wake: '07:30', d: next, event: null, from: null });
  event(S, next, '14', '00', 'Lunch'); assert.equal(Z.bedtime(S, noon, T).event, null);
  event(S, next, '07', '30', 'Train'); assert.deepEqual(Z.bedtime(S, noon, T), { at: '22:30', wake: '06:30', d: next, event: 'Train', from: '07:30' });
  S.settings.sleep = null; assert.equal(Z.bedtime(S, noon, T), null);
});
test('after midnight the coming night is this one', () => {
  const S = blank(); event(S, T, '09', '00', 'Call');
  assert.deepEqual(Z.bedtime(S, new Date(`${T}T00:40:00`), T), { at: '00:00', wake: '08:00', d: T, event: 'Call', from: '09:00' });
  assert.equal(Z.bedtime(S, new Date(`${T}T12:00:00`), T), null);
});
test('the nights when the clocks change are an hour longer or shorter', () => {
  assert.equal(Z.span('23:00', '07:00', '2027-03-28'), 420); assert.equal(Z.span('23:00', '07:00', '2026-10-25'), 540); assert.equal(Z.span('00:30', '08:00', '2027-01-01'), 450); assert.equal(Z.span('23:00', '07:00', '2027-01-01'), 480);
});
