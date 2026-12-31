process.env.TZ = 'Europe/Paris';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../js/logic/training.js';

const at = (d, h = 18) => +new Date(`${d}T${String(h).padStart(2, '0')}:00:00`);
const ses = (id, d, sets, o) => ({ id, name: 'Push', s: at(d), e: at(d, 19), sets: sets.map(([name, kg, reps]) => ({ name, kg, reps })), ...o });
const state = (sessions = [], plans = []) => ({ sessions, plans });
const bench = (d, ...reps) => ses('b' + d, d, reps.map(r => ['Bench press', 60, r]));

test('exercise lines are read, written back, and guesses are flagged', () => {
  assert.deepEqual(T.readEx('Bench press 4x8 60kg'), { name: 'Bench press', sets: 4, reps: 8, kg: 60 });
  assert.equal(T.readEx('Développé couché 4 × 8 62,5 kg').kg, 62.5);
  assert.deepEqual(T.readEx('- Dips 3x12'), { name: 'Dips', sets: 3, reps: 12, kg: null });
  assert.equal(T.readEx('Row 3x8-12 @40').reps, 12);
  assert.equal(T.readEx('Row 3x8-12 @40').kg, 40);
  assert.equal(T.readEx('Stretching').guess, true);
  assert.equal(T.readEx('Squat 0x5').sets, 1);
  assert.equal(T.readEx('  '), null);
  assert.deepEqual(T.readPlan('Dips 3x12\n\nPlank'), [{ name: 'Dips', sets: 3, reps: 12, kg: null }, { name: 'Plank', sets: 3, reps: 10, kg: null }]);
  assert.equal(T.exLine(T.readEx('Bench press 4x8 62,5')), 'Bench press 4x8 62.5kg');
});
test('sets are written shortly and read back', () => {
  const l = [{ kg: 62.5, reps: 8 }, { kg: 62.5, reps: 7 }, { kg: null, reps: 5 }];
  assert.equal(T.setsText(l), '62.5 kg x 8, 7; 5 reps');
  assert.deepEqual(T.readSets(T.setsLine(l)), l);
  assert.deepEqual(T.readSets('62,5x8, 60 kg x 8'), [{ kg: 62.5, reps: 8 }, { kg: 60, reps: 8 }]);
  assert.deepEqual(T.readSets('12, 12,10'), [12, 12, 10].map(reps => ({ kg: null, reps })));
  assert.deepEqual(T.readSets('nothing'), []);
  const mixed = [[60, 8], [60, 8], [60, 7], [62.5, 5], [null, 12], [null, 10]].map(([kg, reps]) => ({ kg, reps })); assert.deepEqual(T.readSets(T.setsText(mixed)), mixed, 'the way sets are shown can be typed too');
});
test('names compare without case, accents or double spaces', () => {
  const S = state([ses('a', '2026-05-01', [['Développé couché', 60, 8]])]);
  assert.equal(T.historyOf(S, ' developpe  COUCHE ').length, 1);
});
test('estimated one-rep max only from 1 to 12 reps', () => {
  assert.equal(T.oneRep({ kg: 60, reps: 10 }), 80);
  assert.equal(T.oneRep({ kg: 60, reps: 1 }), 60);
  assert.equal(T.oneRep({ kg: 60, reps: 13 }), null);
  assert.equal(T.oneRep({ kg: null, reps: 8 }), null);
});
test('the next step is heavier only when every planned set reached its reps', () => {
  const ex = { name: 'bench press', sets: 3, reps: 8 };
  assert.equal(T.suggest(state(), ex), null);
  let s = T.suggest(state([bench('2026-05-01', 8, 8, 9)]), ex); assert.equal(s.kg, 62.5); assert.equal(s.up, true); assert.equal(s.why, 'All 3 sets reached 8 last time.');
  s = T.suggest(state([bench('2026-05-01', 8, 8, 7)]), ex); assert.equal(s.kg, 60); assert.equal(s.up, false); assert.equal(s.why, 'Same again until all 3 sets reach 8.');
  assert.equal(T.suggest(state([bench('2026-05-01', 8, 8)]), ex).up, false, 'one set short');
  assert.equal(T.suggest(state([bench('2026-05-01', 8, 8, 8), bench('2026-05-08', 6, 6, 6)]), ex).up, false, 'only the last time counts');
  assert.equal(T.suggest(state([ses('x', '2026-05-01', [['Lateral raise', 8, 12]])]), { name: 'Lateral raise', sets: 1, reps: 12 }).kg, 9);
  s = T.suggest(state([ses('x', '2026-05-01', [['Dips', null, 12], ['Dips', null, 13]])]), { name: 'Dips', sets: 2, reps: 12 }); assert.equal(s.kg, null); assert.equal(s.reps, 13);
});
test('a workout is filled in from last time, set by set', () => {
  const S = state([ses('x', '2026-05-01', [['Bench press', 60, 8], ['Bench press', 57.5, 6]])]);
  const a = T.newActive(S, 'Push', [{ name: 'Bench press', sets: 3, reps: 8, kg: 50 }, { name: 'Dips', sets: 1, reps: 12, kg: null }], 5);
  assert.deepEqual(a.ex[0].sets.map(s => [s.kg, s.reps]), [[60, 8], [57.5, 6], [57.5, 6]]);
  assert.deepEqual(a.ex[1].sets, [{ kg: null, reps: 12, done: false }]);
  assert.equal(T.setsLeft(a), 4);
});
test('the next set stays in the exercise, goes down, then returns to what was skipped', () => {
  const s = (...d) => ({ name: 'x', sets: d.map(done => ({ done: !!done })) });
  assert.deepEqual(T.nextSet({ ex: [s(0, 1, 0), s(0)] }, 0, 1), [0, 2]);
  assert.deepEqual(T.nextSet({ ex: [s(0, 1, 1), s(0)] }, 0, 2), [0, 0]);
  assert.deepEqual(T.nextSet({ ex: [s(0), s(1), s(1)] }, 1, 0), [0, 0]);
  assert.equal(T.nextSet({ ex: [s(1)] }, 0, 0), null);
  assert.equal(T.nextSet({ ex: [] }), null);
});
test('a record needs something to beat, and is only told once', () => {
  const live = (kg, reps) => ({ ex: [{ name: 'BENCH press', sets: [{ kg, reps, done: true }, { kg, reps, done: true }] }] });
  assert.equal(T.record(state(), live(60, 8), 0, 0), null);
  const S = state([bench('2026-05-01', 8, 7)]);
  assert.equal(T.record(S, live(60, 8), 0, 0), null);
  const a = live(62.5, 6); a.ex[0].sets[1].done = false;
  assert.equal(T.record(S, a, 0, 0), 'Your best yet: 62.5 kg x 6. Before: 60 kg x 8.');
  a.ex[0].sets[1].done = true; assert.equal(T.record(S, a, 0, 1), null);
});
test('finishing keeps ticked sets, and ends at the last one when Finish was forgotten', () => {
  const now = at('2026-05-01', 23), a = { name: 'Push', s: at('2026-05-01'), note: ' good ', ex: [{ name: 'Dips', goal: 12, sets: [{ kg: 0, reps: null, done: true, at: at('2026-05-01', 19) }, { kg: 5, reps: 5, done: false }] }] };
  assert.deepEqual(T.finished(a, now, 'id'), { id: 'id', name: 'Push', s: a.s, e: at('2026-05-01', 19), sets: [{ name: 'Dips', kg: null, reps: 12 }], note: 'good' });
  assert.equal(T.finished(a, at('2026-05-01', 19) + 6e4, 'id').e, at('2026-05-01', 19) + 6e4);
});
test('plates for one side', () => {
  assert.deepEqual(T.plates(62.5, 20), { side: [20, 1.25], total: 62.5, exact: true, below: false });
  assert.deepEqual(T.plates(142.5, 20).side, [25, 25, 10, 1.25]);
  assert.deepEqual(T.plates(20, 20), { side: [], total: 20, exact: true, below: false });
  const p = T.plates(61, 20); assert.equal(p.exact, false); assert.equal(p.total, 60);
  assert.equal(T.plates(15, 20).below, true);
});
test('weeks: sets, days, and weeks in a row across the change of hour', () => {
  const S = state([bench('2026-03-23', 8), bench('2026-03-29', 8, 8), bench('2026-03-30', 8), bench('2026-04-08', 8)]);
  const w = T.weeks(S, '2026-04-08', 3);
  assert.deepEqual(w, [{ d: '2026-03-23', sets: 3, days: 2 }, { d: '2026-03-30', sets: 1, days: 1 }, { d: '2026-04-06', sets: 1, days: 1 }]);
  assert.equal(T.weeksInRow(S, '2026-04-08'), 3);
  assert.equal(T.weeksInRow(S, '2026-04-13'), 3, 'a new week does not break the row');
  assert.equal(T.weeksInRow(S, '2026-04-20'), 0);
});
test('chart points take the best of each day', () => {
  const h = T.historyOf(state([bench('2026-05-01', 8, 15), { ...bench('2026-05-01', 5), id: 'z' }, bench('2026-05-04', 10)]), 'Bench press');
  assert.deepEqual(T.pointsOf(h, 'reps'), [{ d: '2026-05-01', v: 15 }, { d: '2026-05-04', v: 10 }]);
  assert.deepEqual(T.pointsOf(h, 'max'), [{ d: '2026-05-01', v: 76 }, { d: '2026-05-04', v: 80 }]);
});
test('exercises come from sessions and plans', () => {
  const l = T.exercises(state([bench('2026-05-01', 8, 7), bench('2026-05-04', 9)], [{ ex: [{ name: 'BENCH PRESS' }, { name: 'Dips' }] }]));
  assert.deepEqual(l, [{ name: 'Bench press', times: 2, last: '2026-05-04', best: { name: 'Bench press', kg: 60, reps: 9 } }, { name: 'Dips', times: 0, last: null, best: null }]);
});
test('body weight: averages, 30 days, one entry per day', () => {
  const w = [{ d: '2026-05-01', kg: 74 }, { d: '2026-05-03', kg: 72 }, { d: '2026-06-02', kg: 71 }];
  assert.deepEqual(T.average7(w).map(x => x.v), [74, 73, 71]);
  assert.equal(T.change30(w, '2026-06-02'), -2);
  assert.equal(T.change30(w, '2026-07-02'), null);
  assert.equal(T.change30([], '2026-07-02'), null);
  assert.deepEqual(T.putWeight(w, '2026-05-02', 73).map(x => x.kg), [74, 73, 72, 71]);
  assert.deepEqual(T.putWeight(w, '2026-05-03', 70).map(x => x.kg), [74, 70, 71]);
});
