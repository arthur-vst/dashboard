process.env.TZ = 'Europe/Paris';
import test from 'node:test';
import assert from 'node:assert/strict';
import { newTask, nextDate, parseQuick } from '../js/core/parse.js';
import { finishTask } from '../js/core/plan.js';
import * as N from '../js/logic/notes.js';
const T = '2026-12-30'; /* a Wednesday */

test('a given day fills in only what the line leaves out', () => {
  const r = (l, o) => N.readLine(l, { today: T, on: '2027-01-15', ...o });
  assert.equal(r('call Léa').date, '2027-01-15');
  const g = r('gym 18h 1h30'); assert.deepEqual([g.date, g.time, g.mins, g.text], ['2027-01-15', '18:00', 90, 'Gym']);
  assert.equal(r('gym tomorrow 18h').date, '2026-12-31'); assert.equal(r('gym today 18h').date, T); assert.equal(r('dentist 5 jan').date, '2027-01-05');
  assert.equal(r('bins every monday').date, '2027-01-18');
  assert.deepEqual([r('rent every month').date, r('rent every month').every.dom], ['2027-01-15', 15]);
  assert.equal(r('buy 7 lemons').text, 'Buy 7 lemons');
  assert.equal(N.readLine('call Léa', { today: T }).date, null);
});
test('a category is used unless one was typed', () => {
  assert.equal(N.readLine('x', { today: T, cat: 'travail' }).cat, 'travail');
  assert.equal(N.readLine('x #famille', { today: T, cat: 'travail' }).cat, 'famille');
});
test('several lines, with the marks of a pasted list', () => {
  assert.deepEqual(N.readLines('- milk\n\n• bread demain\n[ ] eggs\n-5 degrees', { today: T }).map(t => t.text), ['Milk', 'Bread', 'Eggs', '-5 degrees']);
});
test('says when a note is due', () => {
  const w = o => N.when(newTask(o), T).join(', ');
  assert.equal(w({}), 'No day, 30 min'); assert.equal(w({ date: '2026-12-31', time: '18:00', mins: 90 }), 'Tomorrow at 18:00, 1 h 30');
  assert.equal(w({ date: '2026-12-29' }), 'Since yesterday, 30 min'); assert.equal(w({ date: T, slot: { d: T, at: '10:00' } }), 'Today, planned at 10:00, 30 min');
  assert.equal(w({ date: '2027-01-01', every: { n: 1, unit: 'week', wd: [5] } }), 'Friday, 30 min, every Friday');
});
test('groups: pinned, today and late, waiting, ahead, any time, finished', () => {
  const t = (text, o) => newTask({ id: text, text, ...o });
  const S = { tasks: [t('pin', { pin: true, date: T }), t('late', { date: '2026-12-20', mins: 10 }), t('long', { date: T, mins: 300 }), t('imp', { date: T, imp: true, mins: 60 }), t('next', { date: '2027-01-03' }), t('soon', { date: '2026-12-31' }), t('old', { made: 1 }), t('new', { made: 2 }), t('w', { cat: 'travail' }), t('d1', { done: 5 }), t('d2', { done: 9 })] };
  const g = (o) => Object.fromEntries(Object.entries(N.groups(S, { today: T, ...o })).map(([k, l]) => [k, l.map(x => x.id)]));
  assert.deepEqual(g({ energy: 50, cat: 'perso' }), { pinned: ['pin'], today: ['imp', 'late'], wait: ['long'], ahead: ['soon', 'next'], any: ['new', 'old'], done: ['d2', 'd1'] });
  assert.deepEqual(g({}).wait, []); assert.deepEqual(g({ cat: 'travail' }).any, ['w']);
});
test('moving a note, and only this turn of a repeating one', () => {
  assert.equal(N.nextWeek(T), '2027-01-04'); assert.equal(N.nextWeek('2027-01-04'), '2027-01-11'); assert.equal(N.nextWeek('2027-01-03'), '2027-01-04');
  const a = N.moved(newTask({ date: T, time: '10:00', slot: { d: T, at: '09:00' } }), '2026-12-31'); assert.deepEqual([a.date, a.time, a.slot], ['2026-12-31', '10:00', null]);
  assert.deepEqual([N.moved(a, null).date, N.moved(a, null).time], [null, null]);
  const w = N.moved(newTask({ date: T, every: { n: 1, unit: 'week' } }), '2027-01-01'); assert.equal(nextDate(w.every, w.date), '2027-01-06');
  const m = N.moved(newTask({ date: '2027-01-31', every: { n: 1, unit: 'month' } }), '2027-02-01'); assert.equal(m.every.dom, 31);
});
test('lengths as people type them', () => {
  assert.deepEqual(['45', '1h30', '1 h', '2h', '62,5', '', 'abc', '0', '9999', '90 min'].map(N.minutes), [45, 90, 60, 120, 63, null, null, null, 1440, 90]);
});
test('repeats round trip through the sheet', () => {
  for (const l of ['x every day', 'x every weekday', 'x every tuesday', 'x every 3 days', 'x every month on the 31', 'x every year', 'x every 2 weeks']) {
    const t = parseQuick(l, T), k = N.repeatKind(t.every), r = N.repeatFrom({ kind: k, n: t.every.n, wd: t.every.wd || [], date: t.date }, t, T);
    assert.equal(r.date, t.date, l); assert.equal(nextDate(r.every, r.date), nextDate(t.every, t.date), l);
  }
});
test('choosing a repeat gives the note its first day', () => {
  const t = newTask({ text: 'x' }), r = (o, x = t) => N.repeatFrom({ n: 1, wd: [], date: null, ...o }, x, T);
  assert.deepEqual(r({ kind: 'none' }), { every: null, date: null });
  assert.equal(r({ kind: 'week', wd: [1] }).date, '2027-01-04'); assert.deepEqual(r({ kind: 'week' }), { every: { n: 1, unit: 'week', wd: [3] }, date: T });
  assert.equal(r({ kind: 'month' }).every.dom, 30); assert.equal(r({ kind: 'day', n: NaN }).every.n, 1);
  const tue = newTask({ date: '2027-01-05', every: { n: 1, unit: 'week', wd: [2] } });
  assert.equal(r({ kind: 'week', wd: [3], date: '2027-01-05' }, tue).date, T); /* now Wednesdays */
  assert.equal(r({ kind: 'week', wd: [3], date: '2027-01-07' }, tue).date, '2027-01-07'); /* the person chose a day */
});
test('an edit keeps what was not typed and drops empty steps', () => {
  const t = newTask({ id: 'a', text: 'Old', date: T, slot: { d: T, at: '09:00' }, imp: true });
  const n = N.edited(t, { text: '  ', note: ' hi ', cat: 'travail', date: T, time: '', mins: '', repeat: 'none' }, { subs: [{ id: '1', text: ' a ', done: true }, { id: '2', text: ' ' }] }, T);
  assert.deepEqual([n.id, n.text, n.note, n.cat, n.mins, n.imp, n.slot.at], ['a', 'Old', 'hi', 'travail', 30, false, '09:00']); assert.deepEqual(n.subs, [{ id: '1', text: 'a', done: true }]);
  const m = N.edited(t, { text: 'New\nline', date: '', time: '08:15', repeat: 'none' }, {}, T); assert.deepEqual([m.text, m.date, m.time, m.slot], ['New line', T, '08:15', null]);
});
test('a finished repeat comes back unticked', () => {
  const S = { tasks: [parseQuick('plants every friday', T)] }; S.tasks[0].subs = [{ id: '1', text: 'a', done: true }];
  finishTask(S, S.tasks[0], +new Date(2026, 11, 30, 12)); assert.equal(S.tasks[0].date, '2027-01-08'); assert.equal(S.tasks[0].subs[0].done, false); assert.equal(S.tasks[1].subs[0].done, true);
});
test('says when a repeating note comes back', () => {
  const t = newTask({ text: 'Plants', date: T, every: { n: 1, unit: 'day' } }); assert.equal(N.doneText(t, T), 'Done: Plants. Back tomorrow'); assert.equal(t.date, T);
  assert.equal(N.doneText({ ...t, every: { n: 1, unit: 'week', wd: [5] } }, T), 'Done: Plants. Back on Friday'); assert.equal(N.doneText({ ...t, every: null }, T), 'Done: Plants');
});
test('repeat rules for the iPhone calendar', () => {
  assert.equal(N.rule(null), undefined); assert.equal(N.rule({ n: 2, unit: 'week', wd: [2, 4] }), 'WEEKLY;INTERVAL=2;BYDAY=TU,TH');
  assert.equal(N.rule({ n: 1, unit: 'month', dom: 3 }), 'MONTHLY'); assert.equal(N.rule({ n: 1, unit: 'month', dom: 31 }), 'MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1'); assert.equal(N.rule({ n: 1, unit: 'year', dom: 31 }), 'YEARLY');
});
test('search looks in details and steps, open notes first', () => {
  const S = { tasks: [newTask({ id: 'a', text: 'Été', done: 3 }), newTask({ id: 'b', text: 'x', note: 'cet été' }), newTask({ id: 'c', text: 'y', subs: [{ id: '1', text: 'ÉTÉ' }] }), newTask({ id: 'd', text: 'no' })] };
  assert.deepEqual(N.find(S, 'ete').map(t => t.id), ['b', 'c', 'a']);
});
test('a note as text', () => { assert.equal(N.asText(newTask({ text: 'A', date: T, note: 'n', subs: [{ id: 1, text: 's', done: true }] }), T), 'A\nToday\nn\n[x] s'); });
