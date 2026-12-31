/* Goals: where one stands and whether it follows the straight line to its date. Pure.
   Optional on a goal: made (its first day), off: true when archived, and for numbers
   how: 'add' (each log is an amount added) or 'value' (each log is where you are now).
   For a habit goal, target is the share of days to keep, in percent. */
import { daysBetween, clamp, num, many, parseNum } from '../core/util.js';
import { share as habitShare } from './habits.js';

const tidy = n => Math.round(n * 1e4) / 1e4;
export const howOf = g => g.how || (g.target < g.from ? 'value' : 'add');
const inOrder = g => (g.log || []).slice().sort((a, b) => a.d.localeCompare(b.d));
const sign = g => g.target < g.from ? -1 : 1;

/* "1 book", "2 books", "75%", "3,000 €" */
export function withUnit(n, unit) {
  unit = (unit || '').trim(); if (!unit) return num(n, 2); if (unit === '%') return num(n, 2) + '%';
  if (Math.abs(n) === 1 && /[^s]s$/i.test(unit) && !/ies$|^fois$/i.test(unit) && unit.length > 3) unit = unit.slice(0, -1);
  return num(n, 2) + ' ' + unit;
}
export function valueOf(g) {
  const l = inOrder(g), from = g.from || 0;
  if (howOf(g) === 'value') return l.length ? l[l.length - 1].v : from;
  return tidy(from + sign(g) * l.reduce((n, x) => n + x.v, 0));
}
/* The value after each log, in order: [{ d, v, by }], `by` being what changed. */
export function series(g) {
  let v = g.from || 0;
  return inOrder(g).map(x => { const was = v; v = howOf(g) === 'value' ? x.v : tidy(v + sign(g) * x.v); return { d: x.d, v, by: tidy(v - was) }; });
}
export const startOf = g => g.made || (g.log && g.log.length ? inOrder(g)[0].d : null);
/* Goals counted in euros follow "Hide amounts" from Money. */
export const secret = (S, g) => !!(S.settings && S.settings.hide) && g.kind === 'number' && /^(€|eur|euros?)$/i.test((g.unit || '').trim());
export const active = g => !g.done && !g.off;

export function progress(S, g, today) {
  let share = null, text = '', step = 0;
  if (g.kind === 'steps') {
    const n = g.steps.length, k = g.steps.filter(s => s.done).length;
    if (n) { share = k / n; text = `${k} of ${many(n, 'step')}`; step = 1 / n; } else text = 'No steps yet';
  } else if (g.kind === 'habit') {
    const h = S.habits.find(x => x.id === g.habit);
    if (!h) return { share: null, text: 'Its habit no longer exists', pace: null };
    const r = habitShare(h, startOf(g) || '0000-01-01', today, today);
    if (!r.due) return { share: null, text: 'No day counted yet', pace: null };
    share = r.kept / r.due; text = `${r.kept} of ${many(r.due, 'day')} kept`;
    /* A share of days has no line to climb: compare it with the share wanted. */
    const want = (g.target || 80) / 100;
    return { share, text, pace: !g.by || g.done || r.due < 7 ? null : share >= Math.min(1, want + .1) ? 'ahead' : share >= want ? 'on track' : 'behind' };
  } else {
    const from = g.from || 0, all = g.target - from, now = valueOf(g);
    share = all ? clamp((now - from) / all, 0, 1) : null;
    text = from || all < 0 ? `${withUnit(now, g.unit)}, aiming for ${withUnit(g.target, g.unit)}` : `${num(now, 2)} of ${withUnit(g.target, g.unit)}`;
    if (secret(S, g)) text = 'Amounts hidden';
    if (single(g)) step = 1 / Math.abs(all);
  }
  return { share, text, pace: paceOf(g, share, today, step) };
}
/* How much of the time has gone, 0 to 1. Null without a date. */
export function expected(g, today) {
  const a = startOf(g); if (!g.by || !a || g.by <= a) return null;
  return clamp(daysBetween(a, today) / daysBetween(a, g.by), 0, 1);
}
/* One book or one step is never enough to be called behind. */
function paceOf(g, share, today, step) {
  const e = expected(g, today); if (share === null || e === null || g.done) return null;
  if (e < .03 || daysBetween(startOf(g), today) < 3) return null;
  const room = Math.max(.05, step) + 1e-9;
  return share < e - room ? 'behind' : share > e + room ? 'ahead' : 'on track';
}

/* Counted one at a time, such as books: gets a +1 button. */
export function single(g) {
  return g.kind === 'number' && howOf(g) === 'add' && Number.isInteger(g.target) && Number.isInteger(g.from || 0) && Math.abs(g.target - (g.from || 0)) <= 100
    && !/^(km|kms|k|m|miles?|kg|kilos?|g|h|hrs?|hours?|heures?|min|mins|minutes?|l|litres?|€|eur|euros?|%)$/i.test((g.unit || '').trim()) && (g.log || []).every(x => Number.isInteger(x.v));
}
/* What is left, spread evenly: "About 2 books a month from here". Empty when it says nothing useful. */
export function toCome(g, today) {
  if (g.kind !== 'number' || !g.by || g.done || howOf(g) === 'value' && !g.log.length) return '';
  const from = startOf(g) > today ? startOf(g) : today, days = daysBetween(from, g.by), left = tidy((g.target - valueOf(g)) * sign(g));
  if (days < 1 || left <= 0) return '';
  if (days <= 14) return `${withUnit(left, g.unit)} to go in ${many(days, 'day')}`;
  const nice = n => n >= 10 ? Math.round(n) : Math.round(n * 10) / 10, week = left / days * 7, month = left / days * 30.4;
  if (nice(week) >= 1) return `About ${withUnit(nice(week), g.unit)} a week from here`;
  if (nice(month) >= 1) return `About ${withUnit(nice(month), g.unit)} a month from here`;
  return `${withUnit(left, g.unit)} to go`;
}

/* One line per day: amounts on the same day add up, a value replaces the earlier one. */
export function logTo(g, d, v) {
  const x = g.log.find(l => l.d === d);
  if (!x) g.log.push({ d, v }); else x.v = howOf(g) === 'value' ? v : tidy(x.v + v);
  g.log = inOrder(g).filter(l => howOf(g) === 'value' || l.v !== 0);
}
/* The amounts used lately, newest first, to log again with one tap. */
export const recent = (g, n = 4) => [...new Set(inOrder(g).reverse().map(l => l.v))].filter(v => v > 0).slice(0, n);

/* For Today: goals under way that are behind, or due within two weeks. At most two.
   Habit goals stay out: their habit is already on Today. So do goals long past their date. */
export function attention(S, today) {
  return S.goals.filter(g => {
    if (!active(g) || g.kind === 'habit' || !g.by || (startOf(g) || today) > today) return false;
    const p = progress(S, g, today), left = daysBetween(today, g.by);
    return p.share !== null && p.share < 1 && left >= -14 && (p.pace === 'behind' || left <= 14);
  }).sort((a, b) => a.by.localeCompare(b.by)).slice(0, 2);
}

/* "Read 24 books" fills in 24 and books. A year in the title is not the target. */
export function readTitle(t) {
  const s = String(t || '').replace(/\b(in|by|before|for|of|en|avant|d'ici|pour) 20\d\d\b/gi, ' '), m = s.match(/(\d[\d\s\u00a0\u202f.,]*)\s*(%|€|[\p{L}]+)?/u);
  if (!m) return null;
  const target = parseNum(m[1]); if (!target) return null;
  const unit = m[2] && !/^(times|fois|x|in|by|a|an|per|and|or|the|de|par)$/i.test(m[2]) ? m[2] : /times|fois/i.test(m[2] || '') ? m[2] : '';
  const level = /^(kg|kilos?|%)$/i.test(unit) && !/\b(lose|perdre|gain)\b/i.test(s) || /\b(weigh|down to|get to|go under|under|below|descendre)\b/i.test(s);
  return { target, unit, how: level ? 'value' : 'add' };
}

/* { share: 0-1, days: left, started } */
export function yearPassed(y, today) {
  const a = y + '-01-01', all = daysBetween(a, (+y + 1) + '-01-01'), n = daysBetween(a, today);
  return { share: clamp(n / all, 0, 1), days: clamp(all - n - 1, 0, all), started: n >= 0, until: -n };
}
export function yearLine(y, today) {
  const p = yearPassed(y, today);
  return p.started ? `${Math.floor(p.share * 100)}% of ${y} has passed` : `${y} starts ${p.until === 1 ? 'tomorrow' : `in ${p.until} days`}`;
}
/* Goals written in the second half of December are for the coming year. */
export const nextStart = (today, y) => today < y + '-01-01' ? y + '-01-01' : today;
export const planYear = (S, today) => { const y = today.slice(0, 4); return today.slice(5) >= '12-15' && !S.goals.some(g => active(g) && g.by && g.by.slice(0, 4) <= y) ? String(+y + 1) : y; };
/* The year a new goal is for: the one being looked at, but never the last days of a year. */
export const newYear = (chosen, today) => { const y = today.slice(0, 4); return chosen > y ? chosen : today.slice(5) >= '12-15' ? String(+y + 1) : y; };
/* Which year's list a goal is in: its due year, or this year when that has gone by. Null without a date. */
export const yearOf = (g, today) => !g.by ? null : active(g) && g.by < today.slice(0, 4) ? today.slice(0, 4) : g.by.slice(0, 4);
