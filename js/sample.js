/* Made-up data for the ?demo address. It is never saved. Features add their own with sample(). */
import { blank } from './core/store.js';
import { newTask } from './core/parse.js';
import { today, day, addDays, uid } from './core/util.js';

export function sampleState(samples) {
  const st = blank(), T = today(), D = n => addDays(T, n), at = (d, h, m = 0) => { const x = day(d); x.setHours(h, m); return +x; };
  /* The same "random" numbers every time. */
  let seed = 7; const rnd = (a, b) => { seed = seed * 16807 % 2147483647; return a + Math.floor(seed / 2147483647 * (b - a + 1)); };
  const t = (text, cat, date, o) => newTask({ text, cat, date, ...o });
  st.energy[T] = 60;
  st.tasks = [t('Send the video brief', 'travail', T, { imp: true, mins: 45 }), t('Call the plumber', 'perso', T, { time: '14:00', mins: 10 }), t('Buy candles', 'fetes', T, { mins: 15 }), t('Sort the holiday photos', 'famille', T, { mins: 120 }), t('Deep clean the kitchen', 'perso', T, { mins: 90 }), t('Renew the passport', 'perso', D(3), { subs: [{ id: 'a', text: 'New photos', done: true }, { id: 'b', text: 'Birth certificate', done: false }, { id: 'c', text: 'Book the town hall', done: false }] }), t('Gift for Mum', 'famille', D(5), { imp: true }), t('Water the plants', 'perso', D(1), { mins: 10, every: { n: 1, unit: 'week', wd: [day(D(1)).getDay()] } }), t('Pay the rent', 'perso', D(4), { mins: 5, every: { n: 1, unit: 'month', dom: +D(4).slice(8) } }), t('Ideas for the next video', 'travail', null, { pin: true, note: 'Clay city at night\nOne minute, no words' }), t('Book a table for eight', 'fetes', null, { mins: 10 }), t('Return the parcel', 'perso', D(-1), { done: at(D(-1), 9) })];
  const E = (n, h, m, len, cal, title) => st.events.push({ s: at(D(n), h, m), e: at(D(n), h, m) + len * 6e4, cal, title });
  E(0, 9, 30, 60, 'Travail', 'Team call'); E(0, 12, 30, 60, 'Perso', 'Lunch with Sam'); E(0, 18, 0, 90, 'Perso', 'Gym'); E(0, 20, 30, 120, 'Famille', 'Dinner at my parents'); E(1, 11, 0, 45, 'Perso', 'Dentist'); E(1, 11, 30, 60, 'Travail', 'Budget call'); E(1, 21, 0, 180, 'Fêtes', 'Party at Hugo and Inès'); E(3, 10, 0, 60, 'Travail', 'Client review'); E(6, 12, 30, 90, 'Famille', 'Lunch with Grandma'); E(9, 19, 0, 120, 'Fêtes', 'Birthday dinner');
  for (let i = -20; i < 28; i += 3) E(i, 9 + rnd(0, 7), 0, 60, ['Travail', 'Perso', 'Famille'][rnd(0, 2)], ['Workshop', 'Coffee with Léa', 'School meeting', 'Editing session'][rnd(0, 3)]);
  st.events.push({ s: at(D(12), 0), e: at(D(15), 0), cal: 'Famille', title: 'Weekend in Annecy' }); st.events.sort((a, b) => a.s - b.s);
  st.lastImport = { at: Date.now() - 24e5, count: st.events.filter(e => e.s > Date.now()).length, bad: [], badCount: 0 };
  for (const f of samples) f(st, { T, D, at, uid, rnd });
  return st;
}
