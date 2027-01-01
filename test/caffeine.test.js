process.env.TZ = 'Europe/Paris';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/logic/caffeine.js';
import { blank } from '../js/core/store.js';
import { hm } from '../js/core/util.js';
const T = '2026-06-10', ms = (t, d = T) => +new Date(`${d}T${t}:00`);
const state = days => { const S = blank(); let n = 0; for (const d in days) S.days[d] = { caffeine: days[d].map(([mg, at]) => ({ id: String(n++), name: 'x', mg, at })) }; return S; };
const one = n => Math.round(n * 10) / 10;

test('the amounts at bedtime match the published calculator', () => {
  const bed = (...l) => one(C.summary(state({ [T]: l }), ms('12:00')).atBed);
  assert.equal(bed([126, '07:30']), 14.7); assert.equal(bed([126, '07:30'], [140, '13:00']), 49.7); assert.equal(bed([200, '13:00'], [200, '08:00'], [200, '05:30']), 92.7);
});
test('the last call matches it too', () => {
  const at = mg => hm(C.lastCall([], mg, ms('23:00'), 5));
  assert.deepEqual([63, 126, 95, 140, 230, 80].map(at), ['21:20', '16:20', '18:22', '15:34', '12:00', '19:37']);
  assert.equal(at(47), '23:00', 'a small one fits until bed');
  assert.equal(C.lastCall([{ mg: 200, ms: ms('20:00') }], 63, ms('23:00'), 5), null, 'no room left');
});
test('only what was taken counts now, and the days before are included', () => {
  const S = state({ '2026-06-09': [[200, '23:00']], [T]: [[80, '09:00'], [160, '18:00']] }), s = C.summary(S, ms('09:00'));
  assert.equal(one(s.now), one(200 / 4 + 80)); assert.equal(s.total, 240); assert.equal(C.total(S, '2026-06-08'), null);
});
test('a drink after midnight belongs to the evening before', () => {
  const S = state({ '2026-06-11': [[63, '01:30'], [80, '08:00']], [T]: [[63, '22:00']] });
  assert.equal(C.dayFor(ms('01:45', '2026-06-11')), T); assert.equal(C.total(S, T), 126); assert.equal(C.total(S, '2026-06-11'), 80);
  assert.equal(C.dateOf(T, '01:30'), '2026-06-11'); assert.equal(C.dateOf(T, '04:00'), T);
});
test('bedtime: set, else the usual one, else 23:00, also after midnight', () => {
  const S = blank(); assert.equal(C.bedOf(S, T), '23:00'); S.days[T] = { sleep: 420, bed: '00:30', up: '07:30' }; assert.equal(C.bedOf(S, T), '00:30'); S.settings.bed = '22:15'; assert.equal(C.bedOf(S, T), '22:15');
  assert.equal(C.bedAt(T, '00:30'), ms('00:30', '2026-06-11'));
});
test('when it falls under 50 mg, and how speed changes it', () => {
  assert.equal(C.clearAt([{ mg: 200, ms: ms('08:00') }], ms('09:00'), 5), ms('18:00')); assert.equal(C.clearAt([{ mg: 200, ms: ms('08:00') }], ms('19:00'), 5), null);
  const S = state({ [T]: [[200, '08:00']] }); S.settings.caf = 'fast'; assert.equal(C.summary(S, ms('11:30')).now, 100); S.settings.caf = 'slow'; assert.equal(C.summary(S, ms('15:00')).now, 100);
});
test('the night the clocks change lasts an hour more', () => { const S = state({ '2026-10-24': [[200, '23:00']] }); assert.equal(C.summary(S, +new Date('2026-10-25T04:00:00+01:00')).now, 200 * 2 ** (-6 / 5)); });
