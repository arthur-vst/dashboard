process.env.TZ = 'Europe/Paris';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../js/logic/people.js';
import { blank } from '../js/core/store.js';
const T = '2026-12-30', at = (y, m, d, h = 0) => +new Date(y, m - 1, d, h);
const who = (name, o) => ({ id: name, name, born: null, every: null, seen: null, note: '', gifts: [], ...o });
const with_ = (...people) => Object.assign(blank(), { people });

test('birthdays come in order, across the new year, with the age they turn', () => {
  const S = with_(who('Hugo', { born: '03-15' }), who('Léa', { born: '1997-01-04' }), who('Sam', { born: '1990-12-29' }), who('Zoé', { born: '12-30' }), who('No date'), who('Broken', { born: '1990-02-31' }));
  assert.deepEqual(P.birthdays(S, T).map(b => [b.person.name, b.d, b.age]), [['Zoé', T, null], ['Léa', '2027-01-04', 30], ['Hugo', '2027-03-15', null], ['Sam', '2027-12-29', 37]]);
  assert.equal(P.birthdayTitle(P.birthdays(S, T)[1]), 'Léa turns 30'); assert.equal(P.birthdayTitle(P.birthdays(S, T)[0]), "Zoé's birthday");
  assert.deepEqual(P.birthdaysOn(S, '2027-01-04').map(b => b.age), [30]); assert.equal(P.birthdaysOn(S, '2027-01-05').length, 0);
});
test('29 February falls on the 28th in short years; the day of birth has no age', () => {
  const S = with_(who('Leap', { born: '2000-02-29' }), who('New', { born: T }));
  assert.equal(P.birthdays(S, '2027-01-01')[0].d, '2027-02-28'); assert.equal(P.birthdays(S, '2028-01-01')[0].d, '2028-02-29');
  assert.equal(P.birthdaysOn(S, T)[0].age, null);
});
test('seeing people: due, late, well overdue, never', () => {
  const v = (every, seen) => P.visit(who('x', { every, seen }), T);
  assert.equal(v(null, T), null); assert.deepEqual(v(28, '2026-12-02'), { d: T, late: 0, never: false }); assert.equal(v(28, null).never, true);
  const S = with_(who('A', { every: 28, seen: '2026-11-20' }), who('B', { every: 28, seen: '2026-11-10' }), who('C', { every: 7, seen: '2026-12-16' }), who('D', { every: 14 }), who('E', { born: '01-01' }), who('F'));
  assert.deepEqual(P.overdue(S, T).map(x => x.person.name), ['B', 'C']);
  assert.deepEqual(P.inOrder(S, T).map(x => x.person.name), ['B', 'A', 'C', 'D', 'E', 'F']);
  assert.equal(P.ago('2026-12-30', T), 'today'); assert.equal(P.ago('2026-12-02', T), '4 weeks ago'); assert.equal(P.ago('2026-06-30', T), '6 months ago');
});
test('the birthday form', () => {
  const r = (...a) => P.readBorn(...a, T);
  assert.deepEqual(r('', '', ''), { born: null }); assert.deepEqual(r('4', '1', ''), { born: '01-04' }); assert.deepEqual(r('29', '2', ''), { born: '02-29' }); assert.deepEqual(r('4', '1', '1997'), { born: '1997-01-04' });
  for (const a of [['4', '', ''], ['31', '2', ''], ['29', '2', '1999'], ['4', '1', '97'], ['31', '12', '2026'], ['x', '1', '']]) assert.ok(r(...a).error, a.join());
});
test('names in calendar titles', () => {
  for (const [s, name, age] of [['Anniversaire de Léa', 'Léa'], ["Léa's birthday", 'Léa'], ['Anniv Hugo', 'Hugo'], ["Anniversaire d'Inès 🎂", 'Inès'], ['Anniversaire de Léa Martin (30 ans)', 'Léa Martin', 30], ['Sam’s 40th Birthday', 'Sam', 40], ['Birthday: Zoé', 'Zoé'], ['30e anniversaire de Paul', 'Paul', 30], ["Thomas' birthday", 'Thomas']])
    assert.deepEqual(P.fromTitle(s), { name, age: age || null }, s);
  for (const s of ['Birthday dinner', 'Anniversaire de mariage', 'Anniversaire', 'Birthday', "Léa's birthday party", 'Dîner anniversaire Léa', 'Dentist', 'Cadeau anniversaire Léa', 'Happy birthday']) assert.equal(P.fromTitle(s), null, s);
});
test('suggestions leave out people already there and those refused', () => {
  const S = with_(who('Léa Martin', { born: '1997-01-04' }), who('hugo'));
  const E = (title, d) => ({ s: d, e: d + 864e5, cal: 'Anniversaires', title }); S.settings.skipBirthdays = ['paul'];
  S.events = [E('Anniversaire de Léa', at(2027, 1, 4)), E('Anniv Hugo', at(2027, 1, 9)), E('Anniversaire de Paul', at(2027, 1, 10)), E('Anniversaire de Nina (30 ans)', at(2027, 1, 2)), E('Anniversaire de Nina', at(2026, 1, 2))];
  assert.deepEqual(P.suggestions(S, T).map(x => [x.name, x.born, x.person]), [['Nina', '1997-01-02', null], ['Hugo', '01-09', 'hugo']]);
});
test('gift notes', () => {
  const S = with_(who('Léa', { born: '01-04' })); assert.equal(P.giftDay('2027-01-04', T), '2026-12-31'); assert.equal(P.giftDay('2027-01-01', T), T);
  assert.equal(P.hasGiftNote(S, S.people[0], T), false); S.tasks.push({ text: 'Gift for Léa', date: '2026-12-31', done: null }); assert.equal(P.hasGiftNote(S, S.people[0], T), true);
  S.tasks[0] = { text: 'Gift for Léa', date: '2025-12-31', done: at(2026, 1, 1) }; assert.equal(P.hasGiftNote(S, S.people[0], T), false);
});

test('a birthday on 29 February', () => {
  const p = { id: 'a', name: 'Léa', born: '2000-02-29' }, S = { people: [p] };
  assert.deepEqual(P.birthdaysOn(S, '2027-02-28').map(b => b.age), [27]); assert.equal(P.birthdaysOn(S, '2028-02-28').length, 0); assert.equal(P.birthdaysOn(S, '2028-02-29').length, 1);
  assert.equal(P.yearly(p), 'YEARLY;BYMONTH=2;BYMONTHDAY=-1'); assert.equal(P.yearly({ born: '02-28' }), 'YEARLY');
});
