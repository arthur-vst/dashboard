import test from 'node:test';
import assert from 'node:assert/strict';
import { takeBack } from '../js/core/merge.js';
import { blank } from '../js/core/store.js';
const T = '2026-12-31', step = (s, fn) => { const n = JSON.parse(JSON.stringify(s)); fn(n); return n; };
const was = Object.assign(blank(), { tasks: [{ id: 'a', done: null }, { id: 'b', done: null }], days: { [T]: { food: [], water: 250 } }, events: [{ s: 1, e: 2, cal: '', title: 'old' }], focus: { active: { s: 5, mins: 25, text: 'x' }, log: [] } });

test('undo leaves alone what was done since, also on the same day', () => {
  const b = blank(), after = step(b, s => { s.days[T] = { food: [], water: 250 }; }), now = step(after, s => { s.days[T].journal = 'New'; s.energy[T] = 40; s.events.push({ s: 1, e: 2, cal: '', title: 'x' }); });
  const r = takeBack(b, after, now); assert.deepEqual(r.days[T], { journal: 'New' }); assert.equal(r.energy[T], 40); assert.equal(r.events.length, 1); assert.deepEqual(takeBack(b, after, after), b);
});
/* takeBack(saved by the other window, what this one last read, what this one holds) */
test('two windows: both keep their own changes, and a focus ended in both counts once', () => {
  const e = { d: T, mins: 25, task: null, text: 'x' };
  const other = step(was, s => { s.tasks.shift(); s.tasks.push({ id: 'c', done: null }); s.events = [{ s: 3, e: 4, cal: '', title: 'new' }]; s.focus = { active: null, log: [e] }; });
  const here = step(was, s => { s.tasks[1].done = 7; s.days[T].journal = 'y'; s.focus = { active: null, log: [e] }; }), r = takeBack(other, was, here);
  assert.deepEqual(r.tasks.map(t => [t.id, t.done]).sort(), [['b', 7], ['c', null]]); assert.deepEqual(r.events.map(x => x.title), ['new']); assert.deepEqual(r.days[T], { food: [], water: 250, journal: 'y' }); assert.deepEqual(r.focus, { active: null, log: [e] });
  assert.deepEqual(takeBack(other, was, was), other); assert.deepEqual(takeBack(was, was, here), here);
});
