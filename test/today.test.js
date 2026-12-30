process.env.TZ = 'Europe/Paris';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic/today.js';
import { dayItems, clashes } from '../js/core/plan.js';
import { newTask } from '../js/core/parse.js';
import { blank } from '../js/core/store.js';

const T = '2026-12-30', at = (h, m = 0, d = 30, mo = 11, y = 2026) => +new Date(y, mo, d, h, m);
const ev = (s, e, title, cal = 'Perso') => ({ s, e, title, cal });
const desk = (events = [], tasks = [], o = {}) => Object.assign(blank(), { events, tasks: tasks.map(t => newTask({ date: T, ...t })), ...o });
const note = (id, o = {}) => ({ id, text: id, ...o });

test('ribbon: usual day, places in percent, overlaps share the height', () => {
  const S = desk([ev(at(9), at(10), 'a'), ev(at(9, 30), at(11), 'b'), ev(at(10, 30), at(11, 30), 'c'), ev(at(15), at(16), 'd')]), items = dayItems(S, T), span = L.range(S, items);
  assert.deepEqual(span, [480, 1320]);
  const r = L.ribbon(items, span, 15 * 60 + 30), by = Object.fromEntries(r.blocks.map(b => [b.item.title, b]));
  assert.deepEqual(['a', 'b', 'c', 'd'].map(k => [by[k].lane, by[k].lanes]), [[0, 2], [1, 2], [0, 2], [0, 1]]);
  assert.equal(by.d.left, 50); assert.ok(Math.abs(by.d.width - 100 / 14) < 1e-9);
  assert.deepEqual(['a', 'd'].map(k => by[k].past), [true, false]); assert.ok(r.now > 53 && r.now < 54);
  assert.ok(r.hours.length >= 4 && r.hours.length <= 6); assert.equal(L.ribbon(items, span, 420).now, null);
});
test('ribbon: widens for what lies outside, but not back to midnight for last night', () => {
  const early = desk([ev(at(6, 40), at(7), 'train')]); assert.deepEqual(L.range(early, dayItems(early, T)), [360, 1320]);
  const S = desk([ev(at(22, 0, 29), at(0, 30), 'party'), ev(at(21), at(1, 0, 31), 'concert')]), items = dayItems(S, T), span = L.range(S, items);
  assert.deepEqual(span, [480, 1440]); const r = L.ribbon(items, span, 600);
  assert.deepEqual(r.blocks.map(b => b.item.title), ['concert']); assert.equal(Math.round(r.blocks[0].left + r.blocks[0].width), 100);
  const night = desk([ev(at(22, 0, 29), at(10), 'night shift')]), n = dayItems(night, T); assert.deepEqual(L.range(night, n), [480, 1320]); assert.equal(L.ribbon(n, [480, 1320]).blocks[0].left, 0);
  assert.equal(L.hoursText(items.find(i => i.title === 'party'), T), 'until 00:30'); assert.equal(L.hoursText(items.find(i => i.title === 'concert'), T), '21:00 to 01:00');
});
test('ribbon: an empty day, whole days and odd settings', () => {
  const S = desk([ev(at(0), at(0, 0, 2, 0, 2027), 'Annecy')]), items = dayItems(S, T);
  assert.deepEqual(L.ribbon(items, L.range(S, items), 600).blocks, []); assert.equal(L.untilText(items[0], T), 'until Friday');
  assert.equal(L.untilText(items[0], '2026-12-31', T), 'until Friday'); assert.equal(L.untilText(items[0], '2026-12-31'), 'until tomorrow');
  S.settings.dayFrom = 20; S.settings.dayTo = 8; assert.deepEqual(L.range(S, []), [1200, 1260]);
  assert.equal(L.freeText(desk(), [], 600), 'Nothing at a set time today.');
});
test('the sentence about free time', () => {
  const S = desk([ev(at(12, 30), at(14, 15), 'lunch'), ev(at(18), at(18, 45), 'gym')]), i = dayItems(S, T);
  assert.equal(L.freeText(S, i, 13 * 60), 'Free from 14:15 to 18:00, 2 h 30 planned in all.');
  assert.equal(L.freeText(S, i, 15 * 60), 'Free until 18:00, 2 h 30 planned in all.');
  assert.equal(L.freeText(S, i, 7 * 60), 'Free from 08:00 to 12:30, 2 h 30 planned in all.');
  assert.equal(L.freeText(S, i, 18 * 60), 'Free from 18:45 on, 2 h 30 planned in all.');
  assert.equal(L.freeText(S, i, 20 * 60), 'Free for the rest of the day, 2 h 30 planned in all.');
  assert.equal(L.freeText(S, i, 21 * 60 + 45), 'No free half hour left, 2 h 30 planned in all.');
  assert.equal(L.freeText(S, i, 23 * 60), '');
  const full = desk([ev(at(8), at(22), 'fair')]); assert.equal(L.freeText(full, dayItems(full, T)), 'No free half hour, 14 h planned in all.');
});
test('next events: countdown, now, past midnight, overlaps', () => {
  const S = desk([ev(at(20, 0, 29), at(0, 30), 'last night'), ev(at(9), at(10, 30), 'now'), ev(at(10, 55), at(11, 30), 'next'), ev(at(11), at(11, 15), 'after'), ev(at(0), at(0, 0, 31), 'whole day')]);
  const l = L.remaining(S, T, at(10, 30) - 5 * 6e4);
  assert.deepEqual(l.map(i => [i.title, i.on, i.wait]), [['now', true, ''], ['next', false, 'in 30 min'], ['after', false, '']]);
  assert.equal(L.remaining(S, T, at(0, 10))[0].title, 'last night'); assert.deepEqual(L.remaining(S, T, at(12)), []);
  assert.equal(L.countdown(at(10), at(11), at(10)), 'now'); assert.equal(L.countdown(at(10), at(11), at(7, 55)), 'in 2 h 05'); assert.equal(L.countdown(at(10), at(11), at(12)), '');
  assert.equal(L.overlapText(clashes(dayItems(S, T))[0], 1), 'next and after overlap from 11:00 to 11:15, and 1 more overlap.');
  const items = dayItems(S, T); assert.equal(L.upNext(items, 600).title, 'now'); assert.equal(L.upNext(items, 645).title, 'next'); assert.equal(L.upNext(items, 1200), null);
});
test('days when the clocks change', () => {
  /* 28 March 2027: 02:00 becomes 03:00. 25 October 2026: 03:00 becomes 02:00. */
  const spring = desk([ev(at(1, 30, 28, 2, 2027), at(3, 30, 28, 2, 2027), 'flight'), ev(at(10, 0, 28, 2, 2027), at(11, 0, 28, 2, 2027), 'brunch')]), s = dayItems(spring, '2027-03-28');
  assert.deepEqual(L.ribbon(s, [480, 1320]).blocks.map(b => [b.item.title, b.a, b.z]), [['brunch', 600, 660]]);
  assert.equal(L.countdown(at(10, 0, 28, 2, 2027), at(11, 0, 28, 2, 2027), at(1, 0, 28, 2, 2027)), 'in 8 h');
  const e = Date.UTC(2026, 9, 25, 0, 45), autumn = desk([ev(e, e + 30 * 6e4, 'back in time')]), a = dayItems(autumn, '2026-10-25');
  const r = L.ribbon(a, L.range(autumn, a)); assert.equal(r.blocks.length, 1); assert.ok(r.blocks[0].width > 0);
});
test('planning: important first, then the longest, around what is fixed', () => {
  const S = desk([ev(at(10), at(11), 'call')], [note('short', { mins: 10 }), note('long', { mins: 90 }), note('imp', { mins: 30, imp: true }), note('timed', { time: '14:00' }), note('huge', { mins: 900 }), note('old', { date: '2026-12-28', time: '09:00', mins: 20 }), note('later', { date: '2027-01-02' })]);
  const r = L.planSlots(S, T, 9 * 60 + 4);
  assert.deepEqual(r.placed, [{ id: 'imp', at: '09:15' }, { id: 'long', at: '11:00' }, { id: 'old', at: '12:40' }, { id: 'short', at: '13:10' }]); assert.deepEqual(r.left, ['huge']);
  assert.deepEqual(L.planSlots(S, T, 23 * 60).placed, []);
  S.energy[T] = 15; assert.deepEqual(L.planSlots(S, T, 540).placed.map(p => p.id), ['imp', 'old']);
});
test('a plan holds until something changes', () => {
  const S = desk([ev(at(10), at(11), 'call')], [note('a', { mins: 60, imp: true }), note('b', { mins: 45 }), note('huge', { mins: 900 })]), plan = now => { const r = L.planSlots(S, T, now); for (const t of S.tasks) if (!r.stay.includes(t.id)) t.slot = null; for (const x of r.placed) S.tasks.find(t => t.id === x.id).slot = { d: T, at: x.at }; };
  assert.equal(L.planState(S, T, 540).any, false); plan(540);
  assert.deepEqual(S.tasks.map(t => t.slot && t.slot.at), ['09:00', '11:00', null]);
  let s = L.planState(S, T, 545); assert.deepEqual([s.any, s.stale, s.stay], [true, false, ['a']]);
  assert.equal(L.planState(S, T, 605).stale, true, 'an hour went by without finishing it');
  S.events.push(ev(at(11, 15), at(12), 'new')); assert.equal(L.planState(S, T, 545).stale, true, 'something came in its place');
  plan(545); assert.deepEqual(S.tasks.map(t => t.slot && t.slot.at), ['09:00', '12:00', null]); assert.equal(L.planState(S, T, 545).stale, false);
  S.tasks.push(newTask(note('c', { date: T }))); assert.equal(L.planState(S, T, 545).stale, true); plan(545); assert.equal(L.planState(S, T, 545).stale, false);
  S.energy[T] = 10; assert.equal(L.planState(S, T, 545).stale, true, 'too little energy for some of it');
});
test('every plan settles: planning again never asks for another plan', () => {
  let seed = 3; const rnd = n => (seed = seed * 16807 % 2147483647) % n;
  for (let k = 0; k < 300; k++) {
    const S = desk(Array.from({ length: rnd(5) }, () => { const s = at(8 + rnd(12), rnd(60)); return ev(s, s + (5 + rnd(150)) * 6e4, 'e'); }), Array.from({ length: rnd(9) }, (_, i) => note('t' + i, { mins: 5 + rnd(200), imp: !rnd(3) }))), now = 480 + rnd(700);
    for (const x of L.planSlots(S, T, now).placed) S.tasks.find(t => t.id === x.id).slot = { d: T, at: x.at };
    assert.equal(L.planState(S, T, now).stale, false, 'round ' + k);
  }
});
test('moving to tomorrow keeps the rhythm of repeating notes', () => {
  const t = (date, every) => newTask({ text: 'x', date, every, slot: { d: date, at: '10:00' } });
  const w = t(T, { n: 1, unit: 'week' }); assert.ok(L.canMove(w, '2026-12-31')); L.moveTo(w, '2026-12-31'); assert.deepEqual([w.date, w.slot, w.every.wd], ['2026-12-31', null, [3]]);
  assert.ok(L.canMove(t(T, { n: 1, unit: 'day' }), '2026-12-31')); assert.ok(L.canMove(t(T, null), '2026-12-31')); assert.ok(L.canMove(t(T, { n: 1, unit: 'week', wd: [1, 2, 3, 4, 5] }), '2026-12-31'));
  assert.equal(L.canMove(t('2027-01-31', { n: 1, unit: 'month', dom: 31 }), '2027-02-01'), false);
  assert.equal(L.canMove(t('2027-01-03', { n: 2, unit: 'week', wd: [0] }), '2027-01-04'), false);
  assert.ok(L.canMove(t('2027-01-05', { n: 1, unit: 'month' }), '2027-01-06'));
});
test('battery words, evening, calendar news, untouched desk', () => {
  const S = desk([], [note('a', { mins: 300 }), note('b', { imp: true })]);
  assert.match(L.energyText(S, T), /^How much energy/); S.energy[T] = 50; assert.equal(L.energyText(S, T), '1 note can wait until tomorrow. What matters or has an hour stays.');
  assert.deepEqual([100, 80, 75, 40, 20, 10].map(L.charge), ['battery high', 'battery high', 'battery', 'battery low', 'battery low weak', 'battery low empty']);
  assert.deepEqual([L.evening(S, 1199), L.evening(S, 1200)], [false, true]);
  const news = o => { S.lastImport = o; const n = L.calendarNews(S, at(12)); return n && [n.act, n.text]; };
  assert.equal(news(null)[0], 'guide'); assert.equal(news({ at: at(8), badCount: 0 }), null); assert.deepEqual(news({ at: at(8), badCount: 2 }), ['lines', '2 calendar lines could not be read.']);
  assert.deepEqual(news({ at: at(8, 0, 25), badCount: 0 }), ['update', 'Calendar last updated Fri 25 Dec.']); assert.equal(news({ at: null, badCount: 1 })[0], 'lines');
  assert.ok(L.untouched(blank())); assert.ok(!L.untouched(S));
});
