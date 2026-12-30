process.env.TZ = 'Europe/Paris';
import test from 'node:test';
import assert from 'node:assert/strict';
import { blank } from '../js/core/store.js';
import { newTask, parsePayload } from '../js/core/parse.js';
import { dayItems } from '../js/core/plan.js';
import * as C from '../js/logic/calendar.js';

const at = (d, h = 0, m = 0) => { const [y, mo, x] = d.split('-').map(Number); return +new Date(y, mo - 1, x, h, m); };
const ev = (d, h, m, mins, title = 'x', cal = 'Perso') => ({ s: at(d, h, m), e: at(d, h, m) + mins * 6e4, cal, title });
const span = (d, z, title = 'trip') => ({ s: at(d), e: at(z), cal: 'Perso', title });
const make = (events, o = {}) => ({ ...blank(), events, ...o });
const free = (S, o, now = at('2026-12-01')) => C.freeDays(S, { from: '2027-01-04', to: '2027-01-04', a: 540, b: 1080, min: 60, weekdays: false, whole: true, ...o }, now).map(x => [x.d, x.slots]);

test('overlapping events sit side by side, later ones get the full width again', () => {
  const S = make([ev('2027-01-04', 9, 0, 120, 'a'), ev('2027-01-04', 9, 30, 60, 'b'), ev('2027-01-04', 10, 30, 60, 'c'), ev('2027-01-04', 12, 0, 60, 'd'), ev('2027-01-04', 13, 0, 5, 'e')]);
  const l = C.sideBySide(dayItems(S, '2027-01-04'));
  assert.deepEqual(l.map(x => [x.item.title, x.col, x.cols]), [['a', 0, 2], ['b', 1, 2], ['c', 1, 2], ['d', 0, 1], ['e', 0, 1]]);
  assert.equal(l[4].to - l[4].from, 30);
  const late = C.sideBySide(dayItems(make([ev('2027-01-04', 23, 50, 10)]), '2027-01-04'))[0]; assert.deepEqual([late.from, late.to], [1410, 1440]);
});
test('a week: one bar for several whole days, extra lines, overnight events in two parts', () => {
  const S = make([span('2027-01-05', '2027-01-08'), ev('2027-01-06', 22, 0, 240, 'night')]);
  const w = C.weekLayout(S, '2027-01-04', d => d === '2027-01-05' ? [{ kind: 'birthday', title: 'Léa', cat: 'fetes', from: null, to: null, allDay: true }] : []);
  assert.deepEqual(w.bars.map(b => [b.item.title, b.from, b.to, b.lane]), [['trip', 1, 4, 0], ['Léa', 1, 2, 1]]); assert.equal(w.lanes, 2);
  assert.deepEqual(w.cols[2].map(x => [x.from, x.to]), [[1320, 1440]]); assert.deepEqual(w.cols[3].map(x => [x.from, x.to]), [[0, 120]]);
  assert.equal(C.firstHour(w, 8), 14); assert.equal(C.firstHour(w, 8, 600), 9);
  assert.equal(C.weekLayout(S, '2027-01-04', undefined, i => i.kind !== 'event').bars.length, 0);
});
test('free time: around events, at least so long, weekdays only, never in the past', () => {
  const S = make([ev('2027-01-04', 10, 0, 60), ev('2027-01-04', 11, 30, 60), ev('2027-01-04', 17, 30, 120)]);
  assert.deepEqual(free(S), [['2027-01-04', [[540, 600], [750, 1050]]]]);
  assert.deepEqual(free(S, { min: 30 })[0][1], [[540, 600], [660, 690], [750, 1050]]);
  assert.deepEqual(free(S, { min: 480 }), []);
  assert.deepEqual(free(make([]), { to: '2027-01-11', weekdays: true }).map(x => x[0]), ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-11']);
  assert.deepEqual(free(S, { from: '2027-01-01' }, at('2027-01-04', 12, 50)), [['2027-01-04', [[780, 1050]]]]);
  assert.deepEqual(free(S, {}, at('2027-01-05')), []);
});
test('free time: whole days, trips and notes', () => {
  const S = make([span('2027-01-04', '2027-01-06')]);
  assert.deepEqual(free(S, { to: '2027-01-06' }).map(x => x[0]), ['2027-01-06']);
  assert.deepEqual(free(S, { to: '2027-01-06', whole: false }).length, 3);
  /* A timed event that covers the middle day is busy either way. */
  assert.deepEqual(free(make([{ s: at('2027-01-03', 20), e: at('2027-01-05', 10), cal: '', title: 'drive' }]), { to: '2027-01-05', whole: false }), [['2027-01-05', [[600, 1080]]]]);
  const notes = make([], { tasks: [newTask({ text: 'call', date: '2027-01-04', time: '10:00', mins: 60 }), newTask({ text: 'placed', date: '2027-01-04', slot: { d: '2027-01-04', at: '14:00' } })] });
  assert.deepEqual(free(notes), [['2027-01-04', [[540, 600], [660, 1080]]]]);
});
test('days when the clocks change', () => {
  /* 28 March 2027 has no 02:00 to 03:00, so 01:00 to 04:00 is two real hours. */
  const o = { from: '2027-03-28', to: '2027-03-28', a: 60, b: 240 };
  assert.equal(free(make([]), { ...o, min: 120 }).length, 1); assert.equal(free(make([]), { ...o, min: 180 }).length, 0);
  assert.equal(free(make([]), { ...o, from: '2027-10-31', to: '2027-10-31', min: 240 }).length, 1);
  assert.deepEqual(free(make([ev('2027-03-28', 10, 0, 60)]), { ...o, a: 540, b: 1080, min: 60 })[0][1], [[540, 600], [660, 1080]]);
  const S = make([span('2027-03-27', '2027-03-29')]), w = C.weekLayout(S, '2027-03-22');
  assert.deepEqual(w.bars.map(b => [b.from, b.to]), [[5, 7]]); assert.equal(C.daysLong(S.events[0]), 2); assert.equal(C.lastDay(S.events[0]), '2027-03-28');
  /* 02:30 to 02:30 an hour later, in the hour that repeats. */
  const twice = at('2027-10-31', 2, 30), r = C.sideBySide(dayItems(make([{ s: twice, e: twice + 36e5, cal: '', title: 'x' }]), '2027-10-31'))[0];
  assert.deepEqual([r.from, r.to], [120, 180]);
  assert.equal(Object.keys(C.yearDays(S, 2027)).length, 365);
});
test('the text to send, in English and French, holds no titles', () => {
  const S = make([ev('2027-01-01', 12, 0, 90, 'Secret', 'Private')]), days = C.freeDays(S, { from: '2027-01-01', to: '2027-01-02', a: 540, b: 1440, min: 60 }, at('2026-12-01'));
  assert.equal(C.freeText(days, 'en'), 'I am free:\nFriday 1 January: 09:00 to 12:00 or 13:30 to midnight\nSaturday 2 January: 09:00 to midnight');
  assert.equal(C.freeText(days, 'fr'), 'Je suis disponible :\nvendredi 1er janvier : de 9h à 12h ou de 13h30 à minuit\nsamedi 2 janvier : de 9h à minuit');
  assert.ok(!/Secret|Private/.test(C.freeText(days))); assert.equal(C.freeText([]), '');
});
test('how full a day is', () => {
  const S = make([ev('2027-01-04', 9, 0, 420), ev('2027-01-04', 10, 0, 60), ev('2027-01-04', 23, 0, 30), span('2027-01-06', '2027-01-07'), ev('2027-01-07', 6, 0, 30)]);
  assert.equal(C.fullness(S, '2027-01-04'), .5); assert.equal(C.fullness(S, '2027-01-05'), 0); assert.equal(C.fullness(S, '2027-01-06'), .5);
  assert.equal(C.fullness(S, '2027-01-07'), .05); assert.equal(C.fullness(S, '2027-01-04', () => false), 0);
  assert.deepEqual([0, .05, .3, .5, 1].map(C.shade), [0, 1, 2, 3, 4]);
});
test('how far the calendar is known', () => {
  assert.equal(C.known(make([])), null);
  assert.deepEqual(C.known(make([ev('2027-01-04', 9, 0, 60), span('2027-01-02', '2027-01-10')])), { from: '2027-01-02', until: '2027-01-09' });
});
test('the list skips empty days and searches without accents', () => {
  const S = make([ev('2027-01-05', 9, 0, 60, 'Réunion'), ev('2027-01-09', 9, 0, 60, 'Lunch')]);
  assert.deepEqual(C.listDays(S, '2027-01-04', 120).slice(0, 2).map(x => [x.d, x.gap]), [['2027-01-05', 1], ['2027-01-09', 3]]);
  assert.deepEqual(C.listDays(S, '2027-01-04', 120, undefined, undefined, 'REUNION').map(x => [x.d, x.gap]), [['2027-01-05', 0]]);
});
test('countdown, times and overlaps', () => {
  const now = at('2027-01-04', 10), c = e => C.countdown(e, now), a = ev('2027-01-04', 13, 20, 60, 'a');
  assert.equal(c(a), 'in 3 h 20'); assert.equal(c(ev('2027-01-04', 9, 30, 60)), 'now, ends in 30 min'); assert.equal(c(ev('2027-01-04', 8, 0, 60)), 'ended 1 h ago');
  assert.equal(c(ev('2027-01-08', 9, 0, 60)), 'in 4 days'); assert.equal(c(ev('2027-01-03', 9, 0, 60)), 'ended yesterday');
  assert.equal(c(span('2027-01-04', '2027-01-05')), 'today'); assert.equal(c(span('2027-01-02', '2027-01-07')), 'now, ends in 2 days'); assert.equal(c(span('2027-01-05', '2027-01-07')), 'tomorrow');
  const S = make([a, { ...a, cal: 'Travail' }, ev('2027-01-04', 14, 0, 60, 'b'), ev('2027-01-04', 14, 20, 60, 'c'), span('2027-01-04', '2027-01-05')]);
  assert.deepEqual(C.overlapping(S, a).map(e => e.title), ['b']);
  assert.equal(C.when(a), 'Monday 4 January, 13:20 to 14:20'); assert.equal(C.when(span('2027-01-04', '2027-01-05')), 'Monday 4 January, all day'); assert.equal(C.when(span('2027-01-04', '2027-01-07')), 'Monday 4 January to Wednesday 6 January');
  assert.equal(C.findEvent(S, C.eventKey(a)), S.events[0]);
  S.tasks = [newTask({ text: 'Bring papers', note: C.aboutLine(a) })]; assert.equal(C.notesAbout(S, a).length, 1); assert.equal(C.notesAbout(S, S.events[2]).length, 0);
});
test('what the hand-built shortcut sends', () => {
  const p = parsePayload('2027-01-04T09:00:00+01:00 | 2027-01-04T10:00:00+01:00 | Travail | Call | with Léa\nsecond line of a title\n2027-01-05T00:00:00+01:00 | 2027-01-06T00:00:00+01:00 | Fêtes | Day');
  assert.deepEqual(p.events.map(e => e.title), ['Call | with Léa', 'Day']); assert.deepEqual(p.bad, ['second line of a title']);
});
