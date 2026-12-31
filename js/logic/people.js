/* Birthdays, and when it is time to see someone again. Pure. */
import { addDays, daysBetween, day, iso, isDay, pad, plain, many, dt } from '../core/util.js';
import { nextYearly } from '../core/plan.js';

const okBorn = b => isDay(b) || /^\d\d-\d\d$/.test(b || '') && isDay('2024-' + b);
export const yearOf = p => isDay(p.born) ? +p.born.slice(0, 4) : null;
const ageOn = (p, d) => { const y = yearOf(p), n = y === null ? 0 : +d.slice(0, 4) - y; return n > 0 ? n : null; };

/* Each person's next birthday, soonest first: [{ person, d, age: the age they turn, or null }] */
export const birthdays = (S, today) => S.people.filter(p => okBorn(p.born))
  .map(person => { const d = nextYearly(person.born, today); return { person, d, age: ageOn(person, d) }; })
  .sort((a, b) => a.d.localeCompare(b.d) || a.person.name.localeCompare(b.person.name));
export const birthdaysOn = (S, d) => birthdays(S, d).filter(b => b.d === d);
export const birthdayTitle = b => b.age ? `${b.person.name} turns ${b.age}` : `${b.person.name}'s birthday`;

/* { d: the day to see them by, late: days past it (0 or less when there is time), never: true when no visit is noted } or null */
export function visit(p, today) {
  if (!(p.every > 0)) return null;
  if (!isDay(p.seen)) return { d: today, late: 0, never: true };
  const d = addDays(p.seen, p.every); return { d, late: daysBetween(d, today), never: false };
}
/* Well overdue: a week late, or half as long again as intended. */
export const overdue = (S, today) => S.people.map(person => ({ person, ...visit(person, today) })).filter(v => v.late >= Math.max(7, v.person.every / 2)).sort((a, b) => b.late - a.late);

/* Everyone, by what comes next. People with nothing coming go last, by name. */
export function inOrder(S, today) {
  const born = new Map(birthdays(S, today).map(b => [b.person.id, b]));
  return S.people.map(person => {
    const birthday = born.get(person.id) || null, see = visit(person, today), ds = [birthday && birthday.d, see && see.d].filter(Boolean).sort();
    return { person, birthday, see, next: ds[0] || null };
  }).sort((a, b) => (a.next || '9').localeCompare(b.next || '9') || a.person.name.localeCompare(b.person.name));
}

/* "3 weeks", "2 months": how long ago, or how often. */
export const span = n => n < 14 ? many(n, 'day') : n < 70 ? many(Math.round(n / 7), 'week') : n < 700 ? many(Math.round(n / 30.4), 'month') : many(Math.round(n / 365), 'year');
export const ago = (d, today) => { const n = daysBetween(d, today); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : span(n) + ' ago'; };
export const bornText = p => !okBorn(p.born) ? '' : yearOf(p) ? dt(p.born, { day: 'numeric', month: 'long', year: 'numeric' }) : dt('2024-' + p.born, { day: 'numeric', month: 'long' });

/* From the three fields of the form: { born } or { error }. The year may be left out. */
export function readBorn(d, m, y, today) {
  d = String(d ?? '').trim(); m = String(m ?? '').trim(); y = String(y ?? '').trim();
  if (!d && !m && !y) return { born: null };
  if (!d || !m) return { error: 'Give both the day and the month, or leave the birthday empty.' };
  const md = pad(+m) + '-' + pad(+d);
  if (!/^\d{1,2}$/.test(d) || !okBorn(md)) return { error: 'That day does not exist. Check the birthday.' };
  if (!y) return { born: md };
  const full = y + '-' + md;
  if (!/^\d{4}$/.test(y) || +y < 1900 || full > today) return { error: 'Write the year with four digits, or leave it empty.' };
  return isDay(full) ? { born: full } : { error: `There was no 29 February in ${y}.` };
}

/* Words that make it a party or an anniversary of something else, not somebody's birthday. */
const NOT = /\b(dinner|lunch|brunch|party|drinks?|cake|gifts?|presents?|card|mariage|wedding|diner|dejeuner|soiree|fete|repas|gateau|cadeaux?|resto|restaurant|surprise|rencontre|entreprise|societe|company|work)\b/;
/* "Anniversaire de Léa", "Anniv Hugo", "Léa's 30th birthday": { name, age } or null. */
export function fromTitle(title) {
  let s = String(title || '').replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, '').replace(/\s+/g, ' ').trim(), age = null, m;
  s = s.replace(/[\s(,–-]*\b(\d{1,3})\s*(?:ans|years?(?: old)?|yo)\b\)?/i, (_, n) => { age = +n; return ''; }).trim();
  if ((m = s.match(/^(?:(\d{1,3})\s*(?:e|è|ème|eme|er)?\s+)?(?:anniversaire|anniv)\b\.?\s*:?\s*(?:de la |de l['’]|du |des |de |d['’])?\s*(.+)$/iu))) { age = age || +m[1] || null; s = m[2]; }
  else if ((m = s.match(/^(.+?)(?:['’]s|['’])?\s+(?:(\d{1,3})(?:st|nd|rd|th)\s+)?(?:birthday|bday|b-day)$/iu))) { age = age || +m[2] || null; s = m[1]; }
  else if ((m = s.match(/^(?:birthday|bday)\s*(?::|of|-|–)\s*(.+)$/iu))) s = m[1];
  else return null;
  s = s.replace(/^[\s:,–-]+|[\s:,.!–-]+$/g, '');
  if (s.length < 2 || s.length > 60 || NOT.test(plain(s)) || !/\p{L}/u.test(s) || /^(my|mon|ma|happy|the|joyeux)$/i.test(s)) return null;
  return { name: s, age };
}
/* Birthdays found in the calendars that are not in People yet: [{ key, name, born, d, person: id to complete, or null }] */
export function suggestions(S, today) {
  const out = new Map(), skip = Array.isArray(S.settings.skipBirthdays) ? S.settings.skipBirthdays : [];
  for (const ev of S.events) {
    const f = fromTitle(ev.title); if (!f) continue;
    const key = plain(f.name), d = iso(ev.s), md = d.slice(5), known = S.people.find(p => plain(p.name) === key);
    if (skip.includes(key) || (known && okBorn(known.born))) continue;
    /* "Léa" in the calendar and "Léa Martin" here, on the same date, are the same person. */
    if (S.people.some(p => okBorn(p.born) && p.born.slice(-5) === md && plain(p.name).split(' ')[0] === key.split(' ')[0])) continue;
    const born = f.age > 0 && f.age < 120 && isDay(+d.slice(0, 4) - f.age + '-' + md) ? +d.slice(0, 4) - f.age + '-' + md : md;
    const had = out.get(key); if (!had || (had.born.length < born.length)) out.set(key, { key, name: f.name, born, d, person: known ? known.id : null });
  }
  return [...out.values()].sort((a, b) => nextYearly(a.born, today).localeCompare(nextYearly(b.born, today)));
}

/* The yearly repeat for a calendar file: a 29 February falls on the last day of February each year. */
export const yearly = p => p.born.slice(-5) === '02-29' ? 'YEARLY;BYMONTH=2;BYMONTHDAY=-1' : 'YEARLY';

/* A note to find a gift, four days ahead, or today when it is closer than that. */
export const giftText = p => 'Gift for ' + p.name;
export const giftDay = (d, today) => { const x = addDays(d, -4); return x < today ? today : x; };
export const hasGiftNote = (S, p, today) => S.tasks.some(t => t.text === giftText(p) && (t.done ? iso(t.done) : t.date || today) > addDays(today, -60));
