process.env.TZ = 'Europe/Paris';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/logic/review.js';
import * as F from '../js/logic/search.js';
import { blank } from '../js/core/store.js';
import { addDays, day } from '../js/core/util.js';
const T = '2026-12-30', ms = (d, h = 12) => +day(d) + h * 36e5; // a Wednesday
const note = o => ({ id: Math.random() + '', text: 'x', date: null, time: null, imp: false, done: null, made: null, ...o });

test('nothing recorded is never zero', () => {
  const n = R.numbers(blank(), '2026-12-28', '2027-01-03', T); for (const k in n) assert.equal(n[k], null, k);
  assert.ok(R.rows(blank(), R.period('week', 0, T), T).every(r => r.value === null && r.change === null)); assert.equal(R.firstDay(blank()), null);
});
test('a week in numbers, against the same days before', () => {
  const S = blank(), p = R.period('week', 0, T);
  assert.deepEqual([p.a, p.z, p.pa, p.pz, p.running], ['2026-12-28', '2027-01-03', '2026-12-21', '2026-12-23', true]);
  S.tasks = [note({ done: ms('2026-12-28') }), note({ done: ms(T) }), note({ done: ms('2026-12-22') }), note({ done: ms('2026-12-26') })];
  S.habits = [{ id: 'a', name: 'Read', days: [], log: { '2026-12-22': 1, '2026-12-28': 1 } }, { id: 'b', name: 'Never', days: [], log: {} }];
  S.days = { '2026-12-28': { sleep: 420 }, '2026-12-29': { sleep: 480, mood: 4 }, '2026-12-23': { sleep: 480 } };
  const n = R.numbers(S, p.a, p.z, T); assert.equal(n.done, 2); assert.equal(n.workouts, null); assert.deepEqual(n.habits, { kept: 1, due: 2 }); assert.deepEqual(n.sleep, { avg: 450, n: 2 });
  const r = Object.fromEntries(R.rows(S, p, T).map(x => [x.key, x])); assert.deepEqual(r.done.change, { up: true, text: '+1' }); assert.deepEqual(r.sleep.change, { up: false, text: '−30 min' });
  assert.equal(r.mood.change, null); assert.equal(r.habits.value, '1 of 2'); assert.deepEqual(r.habits.change, { up: null, text: 'no change' });
  assert.equal(R.numbers(S, '2026-12-14', '2026-12-20', T).done, null); assert.match(R.asText(S, p, T), /^This week, 28 Dec to 3 Jan\n\nNotes finished: 2, \+1/);
});
test('months and years', () => {
  let p = R.period('month', -1, '2026-03-31'); assert.deepEqual([p.a, p.z, p.pa, p.pz], ['2026-02-01', '2026-02-28', '2026-01-01', '2026-01-31']);
  p = R.period('month', 0, '2026-03-30'); assert.equal(p.pz, '2026-02-28'); p = R.period('year', 0, T); assert.deepEqual([p.a, p.z, p.pa, p.pz], ['2026-01-01', '2026-12-31', '2025-01-01', '2025-12-30']);
  const S = blank(); S.tasks = [note({ done: ms('2026-03-02') }), note({ done: ms('2026-03-02') })]; S.goals = [{ id: 'g', title: 'Run 10 km', done: ms('2026-03-09') }];
  assert.deepEqual(R.months(S, '2026', T).map(m => [m.a, m.done]), [['2026-03-01', 2]]);
  assert.deepEqual(R.highlights(S, '2026-03-01', '2026-03-31', T), [['Fullest day', 'Monday 2 March, 2 notes finished'], ['Goal reached', 'Run 10 km']]);
});
test('patterns need ten days on each side and a clear difference', () => {
  const S = blank(), get = () => R.patterns(S, T).find(p => p.id === 'sleep-mood'); assert.match(get().text, /^Needs 10 more days after 7 h of sleep or more and 10 more days after less than 7 h\.$/);
  for (let i = 1; i <= 10; i++) S.days[addDays(T, -i)] = { sleep: 450, mood: 4 + i % 2 }; for (let i = 11; i <= 19; i++) S.days[addDays(T, -i)] = { sleep: 330, mood: 2 + i % 2 };
  S.days[T] = { sleep: 330, mood: 1 }; assert.equal(get().state, 'waiting'); assert.equal(get().text, 'Needs 1 more day after less than 7 h.');
  S.days[addDays(T, -20)] = { sleep: 330, mood: 2 }; assert.equal(get().state, 'clear'); assert.equal(get().text, 'Mood averaged 4.5 on the 10 days after 7 h of sleep or more, and 2.5 on the 10 days after less than 7 h.');
  for (let i = 11; i <= 20; i++) S.days[addDays(T, -i)].mood = 4 + i % 2; assert.equal(get().state, 'unclear'); assert.equal(get().lead, '');
  assert.equal(R.compare(Array(10).fill(3), Array(10).fill(3), .4).state, 'unclear');
});
test('the ritual looks at the right week', () => {
  assert.equal(R.weekAhead('2027-01-03'), '2027-01-04'); assert.equal(R.weekAhead('2027-01-04'), '2027-01-04'); assert.equal(R.weekAhead(T), '2027-01-04');
  const S = blank(); S.tasks = [note({ text: 'late', date: '2026-12-29' }), note({ text: 'next', date: '2027-01-05', imp: true }), note({ text: 'any' }), note({ text: 'far', date: '2027-02-05' })];
  assert.deepEqual(R.lateNotes(S, T).map(t => t.text), ['late']); assert.deepEqual(R.choices(S, '2027-01-04').map(t => t.text), ['late', 'next', 'any']); assert.equal(R.chosen(S, '2027-01-04').length, 1);
});
test('a copy is asked for after thirty days, not before and not when empty', () => {
  const S = blank(); assert.equal(R.copyAge(S, T), null); assert.equal(R.copyDue(S, T), false);
  S.tasks = [1, 2, 3, 4, 5].map(() => note({ made: ms('2026-11-30') })); assert.equal(R.copyAge(S, T), 30); assert.equal(R.copyDue(S, T), true);
  S.settings.copyLater = '2027-01-06'; assert.equal(R.copyDue(S, T), false); assert.equal(R.copyDue(S, '2027-01-06'), true); S.lastCopy = ms('2027-01-05'); assert.equal(R.copyDue(S, '2027-01-06'), false);
});
test('words find pages and actions', () => {
  const found = q => F.COMMANDS.filter(c => F.matches(c.words, q)).map(c => c.act);
  assert.deepEqual(found('Dark'), ['dark']); assert.ok(found('backup').includes('copy')); assert.deepEqual(found('add water'), ['water']); assert.deepEqual(found('a'), []); assert.deepEqual(found('zzz'), []); assert.deepEqual(found('réglages'), []);
  assert.ok(F.PAGES.some(p => p.page === 'settings' && F.matches(p.words, 'Réglages')));
  assert.equal(F.raw('L&#39;&#60;b&#62; &amp; x'), "L'<b> & x"); assert.deepEqual(F.remember(['léa', 'gym'], 'Lea'), ['Lea', 'gym']);
});

test('counts are not compared with a period that was hardly recorded', () => {
  const S = blank(); S.tasks = ['2025-12-20', '2026-03-01', '2026-04-01'].map(d => note({ done: ms(d) })); const change = () => R.rows(S, R.period('year', 0, '2026-12-31'), '2026-12-31')[0].change;
  assert.equal(change(), null); S.tasks.push(note({ made: ms('2025-02-01') })); assert.deepEqual(change(), { up: true, text: '+1' });
});
test('the last day and the first day of a year', () => {
  assert.deepEqual((p => [p.a, p.z, p.pz, p.running])(R.period('year', 0, '2026-12-31')), ['2026-01-01', '2026-12-31', '2025-12-31', false]);
  assert.deepEqual((p => [p.a, p.pa, p.pz])(R.period('year', 0, '2027-01-01')), ['2027-01-01', '2026-01-01', '2026-01-01']); assert.deepEqual((p => [p.a, p.z])(R.period('week', 0, '2027-01-01')), ['2026-12-28', '2027-01-03']);
});
test('an average of one day is not compared with a year', () => {
  const S = blank(), mood = () => R.rows(S, R.period('year', 0, T), T).find(r => r.key === 'mood').change; for (let i = 0; i < 9; i++) S.days[addDays(T, -i)] = { mood: 3 };
  S.days['2025-12-20'] = { mood: 5 }; assert.equal(mood(), null); for (let i = 1; i < 5; i++) S.days['2025-11-0' + i] = { mood: 5 }; assert.deepEqual(mood(), { up: false, text: '−2' });
});
