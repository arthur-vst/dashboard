/* Caffeine in the body, estimated. Each drink counts in full from the moment it is taken, then halves every few hours. Pure.
   A day runs from 04:00 to 04:00, so a drink at 01:00 still belongs to the evening before it. */
import { addDays, day, iso, hm, DAY } from '../core/util.js';
import { usual } from './sleep.js';

export const PRESETS = [{ id: 'espresso', name: 'Espresso', mg: 63 }, { id: 'redbull', name: 'Red Bull', mg: 80, size: '250\u00a0ml' }, { id: 'monster', name: 'Monster', mg: 160, size: '500\u00a0ml' }, { id: 'pill', name: 'Pill', mg: 200 }];
/* Hours for half of it to be gone. */
export const SPEED = { slow: 7, typical: 5, fast: 3.5 };
/* NOTICE: what many people still notice at bedtime. LIMIT: a day's amount that raises no concern for healthy adults (EFSA, 2015). */
export const NOTICE = 50, LIMIT = 400, START = 4, HOUR = 36e5;

const at = (d, t) => day(d).setHours(...t.split(':'));
export const dayFor = ms => { const x = new Date(ms); return x.getHours() < START ? addDays(iso(x), -1) : iso(x); };
/* The calendar day that a time belongs to, within the day d that starts at 04:00. */
export const dateOf = (d, t) => +t.slice(0, 2) < START ? addDays(d, 1) : d;
const from = d => day(d).setHours(START);
/* Everything taken from day d - back to day d, in order: [{ id, name, mg, at, d: calendar day, ms }]. */
export function doses(S, d, back = 0) {
  const a = from(addDays(d, -back)), z = from(addDays(d, 1)), out = [];
  for (let i = -back; i <= 1; i++) { const k = addDays(d, i); for (const x of (S.days[k] || {}).caffeine || []) { const ms = at(k, x.at); if (ms >= a && ms < z) out.push({ ...x, d: k, ms }); } }
  return out.sort((x, y) => x.ms - y.ms);
}
/* Null when nothing was entered. */
export const total = (S, d) => { const l = doses(S, d); return l.length ? l.reduce((n, x) => n + x.mg, 0) : null; };
export const halfLife = S => SPEED[S.settings.caf] || SPEED.typical;
export const level = (list, ms, half) => list.reduce((n, x) => x.ms > ms ? n : n + x.mg * 2 ** (-(ms - x.ms) / HOUR / half), 0);
/* Bed time set by the person, or the usual one from Sleep, or 23:00. */
export const bedOf = (S, today) => S.settings.bed || usual(S, today).bed || '23:00';
/* When day d ends in bed. Before noon means the morning after. */
export const bedAt = (d, bed) => at(bed < '12:00' ? addDays(d, 1) : d, bed);
/* The latest moment for mg more that still leaves NOTICE or less at bedtime. Null when there is no room left at all. */
export function lastCall(list, mg, bed, half) {
  const room = NOTICE - level(list, bed, half); if (room <= 0) return null;
  return Math.round((bed - Math.max(0, Math.log2(mg / room)) * half * HOUR) / 6e4) * 6e4;
}
/* When it falls to NOTICE after the last drink, or null when it is there already. */
export function clearAt(list, now, half) {
  const t = Math.max(now, ...list.map(x => x.ms)), n = level(list, t, half);
  return n > NOTICE ? t + Math.log2(n / NOTICE) * half * HOUR : null;
}
/* Everything the page shows for the moment `now`. */
export function summary(S, now) {
  const d = dayFor(now), half = halfLife(S), list = doses(S, d, 3), bedTime = bedOf(S, d), bed = bedAt(d, bedTime);
  return { d, half, list, today: doses(S, d), total: total(S, d), now: level(list, now, half), bed, bedTime, atBed: level(list, bed, half), clear: clearAt(list, now, half) };
}
/* The curve for day d: points [ms, mg] every quarter of an hour, with both sides of each drink, until 04:00 or two hours after bed. */
export function curve(list, d, bed, half) {
  const a = from(d), z = Math.max(from(addDays(d, 1)), bed + 2 * HOUR), p = [];
  for (let t = a; t <= z; t += HOUR / 4) p.push([t, level(list, t, half)]);
  for (const x of list) if (x.ms > a && x.ms <= z) p.push([x.ms - 1, level(list, x.ms - 1, half)], [x.ms, level(list, x.ms, half)]);
  return { a, z, points: p.sort((x, y) => x[0] - y[0]) };
}
/* "04:10", with the day when it is not within the next one. */
export const clockText = (ms, now) => hm(ms) + (ms - now >= DAY ? ', in ' + Math.round((ms - now) / DAY) + ' d' : '');
