/* Nights. A night belongs to the day of waking up. Pure. */
import { addDays, day, toMin, toTime } from '../core/util.js';
import { dayItems } from '../core/plan.js';
import { sleepOf } from './body.js';

/* Minutes from falling asleep to getting up, across midnight. Null when a time is missing or both are the same.
   With the day of waking up, the nights when the clocks change are an hour longer or shorter. */
export function span(bed, up, d) {
  if (!/^\d\d:\d\d$/.test(bed || '') || !/^\d\d:\d\d$/.test(up || '')) return null;
  const m = (toMin(up) - toMin(bed) + 1440) % 1440; if (!m || !d) return m || null;
  const at = (x, t) => day(x).setHours(...t.split(':'));
  return Math.round((at(d, up) - at(toMin(bed) > toMin(up) ? addDays(d, -1) : d, bed)) / 6e4) || null;
}
/* Sorted around a turning point, so 23:50 and 00:10 are neighbours. */
const around = (times, pivot) => times.map(t => (toMin(t) - pivot + 1440) % 1440).sort((a, b) => a - b);
const middle = l => { const h = l.length >> 1; return l.length % 2 ? l[h] : (l[h - 1] + l[h]) / 2; };
const NOON = 720, EVENING = 1080;
const nights = (S, today, n) => Array.from({ length: n }, (_, i) => ({ d: addDays(today, -i), ...(S.days[addDays(today, -i)] || {}) }));
/* Usual bed and wake times over four weeks, to 5 minutes: { bed, up, n, off }. `off` is how far bed time usually is from it, in minutes.
   `bed` and `up` are null until a night has times. */
export function usual(S, today) {
  const l = nights(S, today, 28).filter(x => span(x.bed, x.up)); if (!l.length) return { bed: null, up: null, n: 0, off: null };
  const beds = around(l.map(x => x.bed), NOON), ups = around(l.map(x => x.up), EVENING), b = middle(beds), five = (v, pivot) => toTime(Math.round((v + pivot) / 5) * 5 % 1440);
  return { bed: five(b, NOON), up: five(middle(ups), EVENING), n: l.length, off: Math.round(beds.reduce((n, x) => n + Math.abs(x - b), 0) / l.length) };
}
/* The average of n nights ending on day d: { avg, n } or null. */
export function averageSleep(S, d, n = 7) {
  const l = nights(S, d, n).map(x => sleepOf(S, x.d)).filter(Boolean);
  return l.length ? { avg: l.reduce((a, b) => a + b, 0) / l.length, n: l.length } : null;
}
/* Minutes missing from the goal over the last week. Long nights make up for short ones; nights without data count for nothing. */
export function debt(S, today, goal) {
  const a = averageSleep(S, today); return a && goal ? { mins: Math.max(0, Math.round((goal - a.avg) * a.n)), n: a.n } : null;
}
/* How rested the longer and the shorter half of the nights felt, or null below 10 nights with both values. */
export function restPattern(S) {
  const l = Object.keys(S.days).map(d => ({ m: sleepOf(S, d), r: S.days[d].rest })).filter(x => x.m && x.r >= 1 && x.r <= 5);
  if (l.length < 10) return { n: l.length, need: 10 - l.length };
  const cut = Math.round(middle(l.map(x => x.m).sort((a, b) => a - b)) / 15) * 15, mean = x => x.reduce((n, y) => n + y.r, 0) / x.length;
  const long = l.filter(x => x.m >= cut), short = l.filter(x => x.m < cut);
  if (long.length < 3 || short.length < 3) return { n: l.length, need: 0, cut: null };
  return { n: l.length, need: 0, cut, long: mean(long), short: mean(short) };
}
/* When to be asleep for the coming night: { at: 'HH:MM', wake: 'HH:MM', d, event: title | null }.
   Up an hour before the first event, or at the usual time when that is earlier. Null without a goal, or without anything to go by. */
export const READY = 60;
export function bedtime(S, now, today) {
  const goal = S.settings.sleep; if (!goal) return null;
  /* In the small hours the coming night is already this one. */
  const d = now.getHours() < 4 ? today : addDays(today, 1), u = usual(S, today).up;
  const first = dayItems(S, d).find(i => i.from !== null && i.starts !== false && !i.soft && i.from >= 240);
  const early = first ? first.from - READY : null, habit = u ? toMin(u) : null;
  if (early === null && habit === null) return null;
  const event = early !== null && (habit === null || early < habit), wake = event ? early : habit;
  return { at: toTime((wake - goal + 2880) % 1440), wake: toTime(wake), d, event: event ? first.title : null, from: event ? toTime(first.from) : null };
}
