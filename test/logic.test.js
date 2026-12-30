process.env.TZ = 'Europe/Paris';
const test = require('node:test'), assert = require('node:assert/strict'), L = require('../logic.js');
const fresh = () => ({ days: {}, sessions: [], events: [] });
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
test('food and water add up, repeats do not count twice', () => {
  const st = fresh(), line = 'kcal | 2026-12-30T08:00:00+01:00 | 2026-12-30T08:00:00+01:00 | 420 kcal';
  L.applyImport(st, L.parsePayload([line, line, 'kcal | 2026-12-30T13:00:00+01:00 | 2026-12-30T13:00:00+01:00 | 610,5', 'water | 2026-12-30T09:00:00+01:00 | 2026-12-30T09:00:00+01:00 | 0,25', 'water | 2026-12-30T10:00:00+01:00 | 500 mL'].join('\n')), now);
  assert.equal(st.days[T].health.kcal, 1030.5); assert.equal(st.days[T].health.water, 750);
});
test('importing twice changes nothing, and a cut-off oldest day never shrinks', () => {
  const st = fresh(), f = (d, h, v) => `protein | ${d}T${h}:00:00+01:00 | ${d}T${h}:00:00+01:00 | ${v}`;
  const full = [f('2026-12-28', '08', 30), f('2026-12-28', '20', 50), f(T, '08', 20)].join('\n');
  L.applyImport(st, L.parsePayload(full), now); L.applyImport(st, L.parsePayload(full), now);
  assert.equal(st.days['2026-12-28'].health.protein, 80);
  L.applyImport(st, L.parsePayload([f('2026-12-28', '20', 50), f(T, '08', 20), f(T, '12', 40)].join('\n')), now);
  assert.equal(st.days['2026-12-28'].health.protein, 80); assert.equal(st.days[T].health.protein, 60);
});
test('a night counts on the wake-up day, overlaps merge, awake is left out', () => {
  const s = (a, b, v) => `sleep | ${a}:00+01:00 | ${b}:00+01:00 | ${v}`, st = fresh();
  L.applyImport(st, L.parsePayload([s('2026-12-29T23:00', '2026-12-29T23:50', 'Core'), s('2026-12-29T23:50', '2026-12-30T01:00', 'Profond'), s('2026-12-30T01:00', '2026-12-30T01:20', 'Éveillé'), s('2026-12-30T01:20', '2026-12-30T03:00', 'Paradoxal'), s('2026-12-29T23:00', '2026-12-30T01:00', 'Asleep'), s('2026-12-29T22:30', '2026-12-30T07:00', 'Au lit')].join('\n')), now);
  const n = st.days[T].health.sleep;
  assert.deepEqual([n.total, n.deep, n.rem, n.core, n.awake], [220, 70, 100, 50, 20]);
  assert.equal(st.days['2026-12-29'], undefined);
});
test('bad lines are reported, not guessed', () => {
  const p = L.parsePayload('kcal | nonsense | x | 3\nkcal | 2026-12-30 08:00 | 2026-12-30 08:00 |\nmystery | 1');
  assert.equal(p.bad.length, 3); assert.deepEqual(p.samples, {});
});
test('calendar: upcoming is replaced, past is kept, titles may contain a bar', () => {
  const st = fresh();
  st.events = [{ s: +new Date(2026, 11, 20, 9), e: +new Date(2026, 11, 20, 10), title: 'old', cal: '' }, { s: +new Date(2027, 0, 2, 9), e: +new Date(2027, 0, 2, 10), title: 'cancelled', cal: '' }, { s: +new Date(2026, 11, 30, 9), e: +new Date(2026, 11, 30, 10), title: 'this morning', cal: '' }];
  L.applyImport(st, L.parsePayload('calendar\nevent | 2026-12-31T00:00:00+01:00 | 2026-12-31T23:59:59+01:00 | Fêtes | Réveillon | chez Léa'), now);
  assert.deepEqual(st.events.map(e => e.title), ['old', 'this morning', 'Réveillon | chez Léa']);
  assert.ok(L.allDay(st.events[2])); assert.equal(L.guessCat('Fêtes'), 'fetes');
  assert.equal(L.eventsOn(st.events, '2026-12-31').length, 1); assert.equal(L.eventsOn(st.events, '2027-01-01').length, 0);
});
test('a Health workout overlapping one logged here is not listed twice', () => {
  const st = fresh(); st.sessions = [{ id: 'a', name: 'Push', s: +new Date(2026, 11, 30, 9), e: +new Date(2026, 11, 30, 10), sets: [] }];
  const p = L.parsePayload('workout | 2026-12-30T09:05:00+01:00 | 2026-12-30T10:02:00+01:00 | Musculation\nworkout | 2026-12-29T18:00:00+01:00 | 2026-12-29T18:30:00+01:00 | Course');
  L.applyImport(st, p, now); L.applyImport(st, p, now);
  assert.equal(st.sessions.length, 2); assert.equal(st.sessions[0].health.mins, 57);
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
test('streaks skip days off and survive an unfinished today', () => {
  const h = { days: [1, 3, 5], log: { '2026-12-28': 1, '2026-12-25': 1, '2026-12-23': 1 } };
  assert.equal(L.streak(h, T), 3); h.log[T] = 1; assert.equal(L.streak(h, T), 4);
});
test('money total uses the last known balance, and unknown is not zero', () => {
  const a = [{ kind: 'cash', hist: [{ d: '2026-12-01', v: 100 }, { d: '2026-12-20', v: 150 }] }, { kind: 'invest', hist: [{ d: '2026-12-10', v: 1000 }] }];
  assert.equal(L.total(a, '2026-12-15'), 1100); assert.equal(L.total(a, T), 1150); assert.equal(L.total(a, '2026-11-01'), null);
});

test('accepts the full Health names from a list in the shortcut', () => {
  const t = '2026-12-30T12:30:00+01:00', names = { 'Dietary Calories': 'kcal', Protein: 'protein', Carbohydrates: 'carbs', 'Total Fat': 'fat', Water: 'water', Sleep: 'sleep', 'Resting Heart Rate': 'resting', 'Heart Rate Variability': 'hrv' };
  const p = L.parsePayload(Object.keys(names).map(n => `${n} | ${t} | ${t} | ${n === 'Sleep' ? 'Deep' : '42'}`).join('\n'));
  assert.deepEqual(p.bad, []);
  assert.deepEqual(Object.keys(p.samples).sort(), Object.values(names).sort());
});
