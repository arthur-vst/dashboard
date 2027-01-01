process.env.TZ = 'Europe/Paris';
import test from 'node:test';
import assert from 'node:assert/strict';
import { blank, shape } from '../js/core/store.js';
import { takeBack } from '../js/core/merge.js';
import { newTask } from '../js/core/parse.js';
const T = '2026-12-31', ms = +new Date(2026, 11, 31, 9), again = x => JSON.parse(JSON.stringify(x));

/* A feature that adds an optional property writes it here: a copy must bring it back. */
test('every optional property survives a copy', () => {
  const s = Object.assign(blank(), {
    tasks: [{ ...newTask({ id: 't', text: 'Rent', date: T, time: '09:30', every: { n: 1, unit: 'month', dom: 31 }, note: 'a\nb' }), subs: [{ id: 'x', text: 'y', done: true }] }, newTask({ id: 'w', text: 'W', every: { n: 2, unit: 'week', wd: [1, 0] }, slot: { d: T, at: '10:00' } })],
    habits: [{ id: 'h', name: 'Read', days: [1, 0], log: { [T]: 2 }, made: T, count: 3, off: true, rests: [['2026-12-01', '2026-12-04'], [T, null]], was: [['2026-12-03', [2]]] }],
    days: { [T]: { water: 250, food: [{ id: 'f', name: 'Riz', kcal: 130, protein: null, carbs: 2.5, fat: 0, g: 100, meal: 'curry_poulet' }], sleep: 450, bed: '23:30', up: '07:00', rest: 4, mood: 5, journal: ' two\nlines ', caffeine: [{ id: 'c', name: 'Pill', mg: 200, at: '08:00' }] } }, energy: { [T]: 60 },
    events: [{ s: ms, e: ms, cal: 'Perso', title: 'x' }], calMap: { Yoga: 'famille' },
    plans: [{ id: 'p', name: 'Push', days: [1], ex: [{ name: 'Bench', sets: 3, reps: 8, kg: 62.5 }] }], sessions: [{ id: 's', name: 'Push', s: ms, e: ms + 9e5, sets: [{ name: 'Bench', kg: null, reps: 8 }], mins: 50, km: 5.2, note: 'Good', src: 'health' }],
    active: { name: 'Pull', s: ms, note: '', ex: [{ name: 'Row', goal: 8, sets: [{ kg: 40, reps: null, done: true, at: ms, best: 'Best' }] }], cur: [0, 0], rest: { e: ms, n: 90 } }, weights: [{ d: T, kg: 70.5 }],
    accounts: [{ id: 'a', name: 'B', kind: 'invest', hist: [{ d: T, v: -12.5 }] }], subs: [{ id: 'u', name: 'N', price: 9.99, unit: 'year', next: '2024-02-29', cat: 'fetes', off: true }], pots: [{ id: 'o', name: 'P', target: 10, saved: 2, by: T }],
    goals: [{ id: 'g', title: '72 kg', why: 'w', cat: 'perso', kind: 'number', unit: 'kg', from: 77, target: 72, how: 'value', made: T, off: true, by: '2027-12-31', log: [{ d: T, v: 76.5 }], steps: [], habit: null, done: ms }, { id: 'k', title: 'S', why: '', cat: 'perso', kind: 'steps', unit: '', from: 0, target: null, by: null, log: [], steps: [{ id: '1', text: 'a', done: ms }, { id: '2', text: 'b', done: null }], habit: null, done: null }],
    people: [{ id: 'l', name: 'Léa', born: '02-29', every: 28, seen: T, note: 'n', gifts: [{ id: 'i', text: 'Pot', done: true }] }], focus: { active: { task: 't', text: 'x', mins: 25, s: ms, left: 5000, rest: 25 }, log: [{ d: T, mins: 25, task: null, text: '' }] }, foods: [{ id: 'q', name: 'Bar', kcal: 200, protein: 9, carbs: null, fat: null, n: 3, g: 60 }],
    lastImport: { at: ms, count: 1, bad: ['x'], badCount: 1 }, lastCopy: ms
  });
  Object.assign(s.settings, { kcal: 2100, sleep: null, hide: true, dayFrom: 6, dayTo: 24, rest: 0, ritual: '2027-01-04', copyLater: '2027-01-06', skipBirthdays: ['hugo'], caf: 'fast', bed: '23:30' });
  const slot = { id: 'curry_poulet', scale: 1.2 };
  Object.assign(s.meals, { plan: [{ lunch: slot, dinner: { ...slot, lock: true } }], start: T, got: { riz: 1 }, ratings: { curry_poulet: 'like' }, extra: [{ id: 'custom_1', origin: 'custom', name: 'R', veg: true, items: [['riz', 100]], steps: ['a'] }], home: ['ail'], items: [{ id: 'm', text: 'Bags', done: true }], timers: [{ id: 'z', mins: 5, end: ms, recipe: 'r', name: 'Riz', scale: 1, people: 2, step: 1 }] });
  assert.deepEqual(shape(again(s)), again(s));
});
test('a hostile copy holds only values of the right type', () => {
  const x = '"><img src=x>';
  const s = shape({ v: 2, habits: [{ id: 1, name: 5, days: ['1', 9], log: { [T]: '1', x: 1 }, rests: [3], made: x, count: x }], days: { [T]: { water: '250', sleep: x, bed: x, mood: x, journal: {}, caffeine: [{ id: 1, name: x, mg: x, at: '08:00' }, { id: 2, name: 'y', mg: 80, at: x }], food: [{ id: 1, name: 2, kcal: x }] } }, energy: { [T]: x }, active: 'x', weights: [{ d: T, kg: '70' }, { d: T, kg: x }],
    accounts: [{ id: 1, name: 'A', hist: [{ d: T, v: '5' }] }, { id: '1', name: 'B' }], subs: [{ id: 5, name: 'N', price: '9.5', unit: x, next: T, cat: 'constructor' }], pots: [{ id: 6, name: 'P', by: x }], goals: [{ id: 7, title: 'G', kind: x, by: 7, target: x, done: x }], people: [{ id: 8, name: 'L', born: 5, every: x, seen: x, gifts: 3 }],
    focus: { active: { mins: x }, log: [{ d: T, mins: '25' }] }, settings: { caf: x, bed: x, kcal: x, dayFrom: 20, dayTo: 8, hide: 'no', skipBirthdays: 'x' }, meals: { got: 3, ratings: null, home: 'x', people: x }, lastImport: { badCount: x }, lastCopy: x, calMap: { a: x, b: 'toString', c: 'perso' } });
  assert.ok(!JSON.stringify(s).includes('<img')); assert.deepEqual(s.habits[0], { id: '1', name: '5', days: [1], log: { [T]: 1 }, rests: [] }); assert.deepEqual(s.days[T], { water: 250, food: [{ id: '1', name: '2', kcal: null }], caffeine: [] });
  assert.deepEqual(s.accounts.map(a => a.id), ['1', '1-2']); assert.equal(s.subs[0].cat, 'perso'); assert.equal(s.goals[0].by, null); assert.equal(s.active, null); assert.equal(s.focus.log[0].mins, 25); assert.equal(s.lastCopy, null); assert.deepEqual(s.calMap, { c: 'perso' }); assert.equal(s.settings.dayTo, 22); assert.equal(s.settings.caf, 'typical'); assert.equal(s.settings.bed, null);
});
test('water written as text in the first Desk is added, not joined', () => {
  assert.equal(shape({ v: 1, days: { [T]: { water: '250', health: { water: 500 } } } }).days[T].water, 750);
});
test('undo takes back its own change and nothing done since', () => {
  const b = Object.assign(blank(), { tasks: [{ id: 'a', done: null }, { id: 'b', done: null }, { id: 'c', done: null }], habits: [{ id: 'h', log: {} }], days: { [T]: { journal: 'x' } }, accounts: [{ id: 'm', hist: [{ d: T, v: 5 }] }] }), step = (s, fn) => { const n = again(s); fn(n); return n; };
  let a = step(b, s => s.tasks.splice(1, 1)), n = step(a, s => { s.habits[0].log[T] = 1; s.days[T].journal = 'xy'; s.tasks[0].done = 1; s.tasks.push({ id: 'd' }); s.energy[T] = 40; });
  let r = takeBack(b, a, n); assert.deepEqual(r.tasks.map(t => t.id), ['a', 'b', 'c', 'd']); assert.equal(r.tasks[0].done, 1); assert.equal(r.habits[0].log[T], 1); assert.equal(r.days[T].journal, 'xy'); assert.equal(r.energy[T], 40);
  assert.deepEqual(takeBack(b, a, a), b);
  /* Water on a new day, then a line in the journal. */
  a = step(b, s => { s.days['2027-01-01'] = { food: [], water: 250 }; }); n = step(a, s => { s.days['2027-01-01'].journal = 'New'; }); assert.deepEqual(takeBack(b, a, n).days['2027-01-01'], { journal: 'New' });
  /* A replaced balance comes back, a later one on another day stays. */
  a = step(b, s => { s.accounts[0].hist = [{ d: T, v: 9 }]; }); n = step(a, s => s.accounts[0].hist.push({ d: '2027-01-01', v: 7 })); assert.deepEqual(takeBack(b, a, n).accounts[0].hist, [{ d: T, v: 5 }, { d: '2027-01-01', v: 7 }]);
  /* Lists without ids: the same focus twice is two of them. */
  const f = { d: T, mins: 25, task: null, text: '' }; b.focus.log = [f]; a = step(b, s => s.focus.log.push(f)); n = step(a, s => s.focus.log.push({ ...f, mins: 5 })); assert.deepEqual(takeBack(b, a, n).focus.log.map(x => x.mins), [25, 5]);
});
