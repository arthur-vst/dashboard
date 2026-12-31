process.env.TZ = 'Europe/Paris';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as U from '../js/core/util.js';
import * as P from '../js/core/parse.js';
import * as Q from '../js/core/plan.js';
import { blank, shape } from '../js/core/store.js';
const L = { ...U, ...P, ...Q }, fresh = blank;
const now = new Date(2026, 11, 30, 18, 0), T = '2026-12-30'; // a Wednesday

test('numbers in French and English form', () => {
  for (const [s, n] of [['350 kcal', 350], ['1 234,5', 1234.5], ['1\u202f234,5 kcal', 1234.5], ['12.75', 12.75], ['1,234.5', 1234.5], ['0,25 L', .25], ['abc', null]]) assert.equal(L.parseNum(s), n, s);
});
test('dates in the forms an iPhone can write', () => {
  const want = +new Date(2026, 11, 30, 8, 12);
  for (const s of ['2026-12-30T08:12:00+01:00', '2026-12-30T08:12:00+0100', '2026-12-30T07:12:00Z', '2026-12-30 08:12', '30 déc. 2026 à 08:12', '30/12/2026 08:12', 'Dec 30, 2026 at 8:12 AM', '30 Dec 2026 at 08:12']) assert.equal(+L.parseDate(s), want, s);
  assert.equal(L.parseDate('1 juil. 2026 à 08:00').getMonth(), 6);
  assert.equal(L.parseDate('1 juin 2026 à 08:00').getMonth(), 5);
  assert.equal(L.parseDate('yesterday'), null);
});
test('calendar: upcoming is replaced, past is kept, titles may contain a bar', () => {
  const st = fresh();
  st.events = [{ s: +new Date(2026, 11, 20, 9), e: +new Date(2026, 11, 20, 10), title: 'old', cal: '' }, { s: +new Date(2027, 0, 2, 9), e: +new Date(2027, 0, 2, 10), title: 'cancelled', cal: '' }, { s: +new Date(2026, 11, 30, 9), e: +new Date(2026, 11, 30, 10), title: 'this morning', cal: '' }];
  L.applyImport(st, L.parsePayload('calendar\nevent | 2026-12-31T00:00:00+01:00 | 2026-12-31T23:59:59+01:00 | Fêtes | Réveillon | chez Léa'), now);
  assert.equal(st.lastImport.count, 1);
  assert.deepEqual(st.events.map(e => e.title), ['old', 'this morning', 'Réveillon | chez Léa']);
  assert.ok(L.allDay(st.events[2])); assert.equal(L.guessCat('Fêtes'), 'fetes');
  assert.equal(L.eventsOn(st.events, '2026-12-31').length, 1); assert.equal(L.eventsOn(st.events, '2027-01-01').length, 0);
});
test('quick notes in English and French', () => {
  const q = s => { const t = L.parseQuick(s, T); return [t.text, t.date, t.time, t.mins, t.imp, t.cat]; };
  assert.deepEqual(q('dentist tue 11am'), ['Dentist', '2027-01-05', '11:00', 30, false, 'perso']);
  assert.deepEqual(q('dentiste mardi 11h'), ['Dentiste', '2027-01-05', '11:00', 30, false, 'perso']);
  assert.deepEqual(q('finish the deck 2h ! #travail'), ['Finish the deck', null, null, 120, true, 'travail']);
  assert.deepEqual(q('text Sam back 5 min'), ['Text Sam back', null, null, 5, false, 'perso']);
  assert.deepEqual(q('appeler mon père demain à 18h30'), ['Appeler mon père', '2026-12-31', '18:30', 30, false, 'perso']);
  assert.deepEqual(q('gym tomorrow 6pm 1h30'), ['Gym', '2026-12-31', '18:00', 90, false, 'perso']);
  assert.deepEqual(q('payer loyer le 3/1'), ['Payer loyer', '2027-01-03', null, 30, false, 'perso']);
  assert.deepEqual(q('buy 3 lemons'), ['Buy 3 lemons', null, null, 30, false, 'perso']);
  /* Words that only begin like a month, and a plain English "a", stay in the note. */
  for (const x of ['Buy 3 decorations', 'Read 4 novels', '2 octopus plushies', 'Buy a 10 pack']) assert.deepEqual(q(x).slice(0, 3), [x, null, null]);
  assert.deepEqual(q('dentist 3 sept. a 18h'), ['Dentist', '2027-09-03', '18:00', 30, false, 'perso']); assert.deepEqual(q('party 5 déc').slice(0, 2), ['Party', '2027-12-05']);
  assert.deepEqual(q('demain'), ['Demain', '2026-12-31', null, 30, false, 'perso']);
});
test('low energy keeps what matters and loses nothing', () => {
  const t = (id, o) => ({ id, date: T, mins: 30, imp: false, time: null, done: null, ...o });
  const all = [t('late', { date: '2026-12-28', mins: 60 }), t('imp', { imp: true }), t('timed', { time: '18:00' }), t('big', { mins: 180 }), t('small', { mins: 10 }), t('future', { date: '2027-01-02' }), t('done', { done: 1 })];
  const ids = e => { const p = L.planDay(all, T, e); return [p.keep.map(x => x.id), p.rest.map(x => x.id)]; };
  assert.deepEqual(ids(100), [['imp', 'timed', 'late', 'big', 'small'], []]);
  assert.deepEqual(ids(15), [['imp', 'timed'], ['small', 'late', 'big']]);
  assert.deepEqual(ids(50)[1], ['big']);
});
test('money total uses the last known balance, and unknown is not zero', () => {
  const a = [{ kind: 'cash', hist: [{ d: '2026-12-01', v: 100 }, { d: '2026-12-20', v: 150 }] }, { kind: 'invest', hist: [{ d: '2026-12-10', v: 1000 }] }];
  assert.equal(L.total(a, '2026-12-15'), 1100); assert.equal(L.total(a, T), 1150); assert.equal(L.total(a, '2026-11-01'), null);
});

test('lines with or without the word event, health lines skipped, bad ones reported', () => {
  const p = L.parsePayload('2026-12-31T10:00:00+01:00 | 2026-12-31T11:00:00+01:00 | Travail | Call\nevent | 31 déc. 2026 à 12:00 | 31 déc. 2026 à 13:00 | Perso | Lunch\nSleep | 2026-12-30T00:10:00+01:00 | 2026-12-30T01:05:00+01:00 | Deep\nDietary Calories | x | y | 3\nmystery | 1');
  assert.deepEqual(p.events.map(e => [e.cal, e.title]), [['Travail', 'Call'], ['Perso', 'Lunch']]); assert.equal(p.health, 2); assert.deepEqual(p.bad, ['mystery | 1']);
  const d = L.parsePayload('2027-01-02 | 2027-01-03 | Famille | Annecy').events[0]; assert.ok(L.allDay(d)); assert.equal(L.eventsOn([d], '2027-01-03').length, 1); assert.equal(L.eventsOn([d], '2027-01-04').length, 0);
});
test('something that is not a calendar never empties the calendar', () => {
  const st = fresh(); st.events = [{ s: +now + 1e6, e: +now + 2e6, title: 'x', cal: '' }];
  for (const t of ['', 'hello', 'Sleep | a | b | c']) L.applyImport(st, L.parsePayload(t), now);
  assert.equal(st.events.length, 1);
  L.applyImport(st, L.parsePayload('calendar'), now); assert.equal(st.events.length, 0);
});
test('repeating notes in English and French', () => {
  const q = s => { const t = L.parseQuick(s, T); return [t.text, t.date, t.time, t.every && L.everyText(t.every)]; };
  assert.deepEqual(q('water the plants every monday'), ['Water the plants', '2027-01-04', null, 'every Monday']);
  assert.deepEqual(q('payer le loyer tous les mois le 3'), ['Payer le loyer', '2027-01-03', null, 'every month']);
  assert.deepEqual(q('sortir les poubelles chaque mercredi à 20h'), ['Sortir les poubelles', T, '20:00', 'every Wednesday']);
  assert.deepEqual(q('vitamins every day 8am'), ['Vitamins', T, '08:00', 'every day']);
  assert.deepEqual(q('call mum every 2 weeks'), ['Call mum', T, null, 'every 2 weeks']);
  assert.deepEqual(q('dentist in 3 weeks'), ['Dentist', '2027-01-20', null, null]);
});
test('next dates: weekdays, two weeks, end of the month', () => {
  assert.equal(L.nextDate({ n: 1, unit: 'week', wd: [1, 4] }, T), '2026-12-31'); assert.equal(L.nextDate({ n: 1, unit: 'week', wd: [1, 4] }, '2026-12-31'), '2027-01-04');
  assert.equal(L.nextDate({ n: 2, unit: 'week', wd: [3] }, T), '2027-01-13'); assert.equal(L.nextDate({ n: 2, unit: 'week', wd: [1, 3] }, '2026-12-28'), T);
  assert.equal(L.nextDate({ n: 1, unit: 'month', dom: 31 }, '2027-01-31'), '2027-02-28'); assert.equal(L.nextDate({ n: 1, unit: 'month', dom: 31 }, '2027-02-28'), '2027-03-31');
  assert.equal(L.nextDate({ n: 1, unit: 'year', dom: 29 }, '2028-02-29'), '2029-02-28');
});
test('finishing a repeating note keeps a finished copy and moves on past today', () => {
  const st = fresh(), t = P.newTask({ text: 'Bins', date: '2026-12-16', every: { n: 1, unit: 'week', wd: [3] }, subs: [{ id: 'a', text: 'x', done: true }] }); st.tasks = [t];
  const c = L.finishTask(st, t, +now); assert.equal(st.tasks.length, 2); assert.equal(t.done, null); assert.equal(t.date, '2027-01-06'); assert.equal(t.subs[0].done, false); assert.equal(c.done, +now); assert.equal(c.every, null); assert.equal(c.subs[0].done, true);
});
test('French public holidays', () => {
  assert.deepEqual(['2027-01-01', '2027-03-29', '2027-05-06', '2027-05-17', '2027-07-14', '2027-07-15'].map(L.holiday), ["Jour de l'an", 'Lundi de Pâques', 'Ascension', 'Lundi de Pentecôte', 'Fête nationale', null]);
});
test('free time and placing notes around what is planned', () => {
  const st = fresh(), at = (h, m = 0) => +new Date(2026, 11, 30, h, m); st.events = [{ s: at(9), e: at(10), title: 'a', cal: '' }, { s: at(9, 30), e: at(11), title: 'b', cal: 'Travail' }, { s: at(18), e: at(19), title: 'c', cal: '' }];
  const items = L.dayItems(st, T), b = L.busy(items); assert.deepEqual(b, [[540, 660], [1080, 1140]]); assert.equal(L.clashes(items).length, 1);
  assert.deepEqual(L.freeSlots(b, 480, 1320, 60), [[480, 540], [660, 1080], [1140, 1320]]);
  assert.deepEqual(L.placeNotes([{ id: 'x', mins: 90 }, { id: 'y', mins: 45 }, { id: 'z', mins: 500 }], b, 480, 1320), { placed: [{ id: 'x', at: '11:00' }, { id: 'y', at: '08:00' }], left: ['z'] });
});
test('data from the first Desk comes along, with Health turned into ordinary entries', () => {
  const s = shape({ v: 1, tasks: [{ id: 'a', text: 'Keep', cat: 'x', date: T, time: null, mins: 30, imp: true, done: null }], habits: [{ id: 'h', name: 'Read', days: [], log: { [T]: 1 } }], events: [{ s: 1, e: 2, cal: 'Perso', title: 'old' }], energy: { [T]: 40 },
    days: { [T]: { water: 250, food: [{ id: 'f', name: 'Banana', kcal: 100 }], health: { kcal: 1200.4, protein: 80, water: 500, sleep: { total: 430 }, hrv: 60 } }, '2026-12-29': { sleep: 400, food: [], water: 0 } },
    sessions: [{ id: 'm', name: 'Push', s: 5, e: 9, sets: [], health: { name: 'x', mins: 50 } }], accounts: [{ id: 'b', name: 'Bourso', kind: 'cash', hist: [{ d: T, v: 10 }] }], settings: { kcal: 2100, hide: true }, lastImport: { at: 5, got: { event: 3 }, bad: [], badCount: 0 } });
  assert.equal(s.v, 2); assert.equal(s.tasks[0].cat, 'perso'); assert.deepEqual(s.tasks[0].subs, []); assert.equal(s.days[T].water, 750); assert.equal(s.days[T].sleep, 430); assert.deepEqual(s.days[T].food.map(f => f.kcal), [100, 1200]); assert.equal(s.days['2026-12-29'].sleep, 400);
  assert.equal(s.sessions[0].mins, 50); assert.equal(s.accounts[0].hist[0].v, 10); assert.equal(s.settings.kcal, 2100); assert.equal(s.settings.hide, true); assert.equal(s.settings.dayFrom, 8); assert.equal(s.lastImport.count, 3); assert.equal(s.energy[T], 40);
  assert.deepEqual(shape(JSON.parse(JSON.stringify(s))), s);
});
test('damaged or foreign files are refused or repaired, never half-loaded', () => {
  for (const x of [null, [], 'x', {}, { v: 3 }]) assert.equal(shape(x), null);
  const s = shape({ v: 2, tasks: [null, { id: 1 }, { id: 'a', text: 'ok', date: 'soon' }], days: { nope: {}, [T]: 5 }, focus: 3, goals: [{ id: 'g', title: 'G' }], people: 'x', meals: null });
  assert.equal(s.tasks.length, 1); assert.equal(s.tasks[0].date, null); assert.deepEqual(s.days, {}); assert.deepEqual(s.focus, { active: null, log: [] }); assert.deepEqual(s.goals[0].log, []); assert.deepEqual(s.people, []);
});
test('the first Desk: sleep keeps its times, and what Health did not say stays unknown', () => {
  const s = shape({ v: 1, days: { [T]: { health: { protein: 80, sleep: { total: 430, from: +new Date(2026, 11, 29, 23, 10), to: +new Date(2026, 11, 30, 7, 2) } } } } }), x = s.days[T];
  assert.deepEqual([x.sleep, x.bed, x.up], [430, '23:10', '07:02']); assert.deepEqual([x.food[0].kcal, x.food[0].protein, x.food[0].fat], [null, 80, null]);
});
test('words where numbers belong never get through', () => {
  const x = '<img src=q>', s = shape({ v: 2, days: { [T]: { food: [{ id: 1, name: 'a', kcal: x, protein: '5' }], water: '750', sleep: x, rest: x, bed: x, journal: 'kept' } }, weights: [{ d: T, kg: '72.5' }, { d: '2026-12-29', kg: [9] }],
    plans: [{ id: 'p', name: 'P', ex: [{ name: 'B', sets: x, reps: x, kg: x }] }], sessions: [{ id: 's', name: 'P', s: 5, e: 9, mins: x, sets: [{ name: 'B', kg: x, reps: x }] }], settings: { kcal: x, water: x, rest: x }, active: { name: x },
    meals: { people: x, budget: x, got: null, ratings: null, home: x, timers: x, items: [1, { id: 'a', text: 't' }] } });
  assert.ok(!JSON.stringify({ ...s, active: null }).includes('<img')); assert.equal(s.active, null);
  assert.deepEqual(s.days[T], { food: [{ id: '1', name: 'a', kcal: null, protein: 5 }], water: 750, journal: 'kept' }); assert.deepEqual(s.weights, [{ d: T, kg: 72.5 }]);
  assert.deepEqual([s.settings.kcal, s.settings.water, s.meals.people, s.meals.budget, s.meals.items.length], [null, 2000, 1, 45, 1]);
  const live = { name: 'P', s: 5, note: 'n', ex: [{ name: 'B', goal: 8, sets: [{ kg: null, reps: 8, done: true, at: 6, best: 'b' }] }], cur: [0, 0], rest: { e: 9, n: 90 } }; assert.deepEqual(shape({ v: 2, active: live }).active, live);
});
