/* Habits: which days count, streaks, shares. Pure.
   Optional on a habit: count (times a day), made (day it was added), off: true while paused,
   rests: [[from, to | null]], the paused days, `to` not included,
   was: [[until, days]], the weekdays before they were changed, `until` not included. */
import { addDays, day } from '../core/util.js';
import { habitDue } from '../core/plan.js';

export const timesOf = h => Math.max(1, Math.round(+h.count) || 1);
export const amount = (h, d) => Number(h.log[d]) || 0;
export const kept = (h, d) => amount(h, d) >= timesOf(h);
export function resting(h, d) {
  const r = h.rests || [];
  if (h.off && !r.some(x => !x[1])) return true;
  return r.some(([a, z]) => d >= a && (!z || d < z));
}
export const due = (h, d) => { const old = (h.was || []).find(x => d < x[0]); return habitDue(old ? { days: old[1] } : h, d) && !resting(h, d); };
/* New weekdays count from today: they must not turn earlier days off into missed ones, and break a streak. */
export function setDays(h, days, today) {
  if (h.days.slice().sort().join() === days.slice().sort().join()) return;
  if (startOf(h) && startOf(h) < today) h.was = (h.was || []).concat([[today, h.days]]); h.days = days;
}
/* The first day that can count: when it was added, or an earlier day filled in later. */
export const startOf = h => Object.keys(h.log).filter(d => amount(h, d) > 0).concat(h.made || []).reduce((a, b) => a && a < b ? a : b, null);

/* A day in progress never breaks a streak, nor does a day off. */
export function streak(h, today) {
  const first = startOf(h); let n = 0;
  if (first) for (let d = kept(h, today) ? today : addDays(today, -1); d >= first; d = addDays(d, -1)) { if (kept(h, d)) n++; else if (due(h, d)) break; }
  return n;
}
export function best(h, today) {
  const first = startOf(h); let run = 0, top = 0;
  if (first) for (let d = first; d <= today; d = addDays(d, 1)) { if (kept(h, d)) top = Math.max(top, ++run); else if (due(h, d) && d !== today) run = 0; }
  return top;
}
/* Days due and kept in a period. Days before the habit began, and today until it is done, are left out. A day kept without being due counts too. */
export function share(h, from, to, today) {
  const first = startOf(h), out = { due: 0, kept: 0 };
  if (!first) return out;
  if (from < first) from = first; if (to > today) to = today;
  for (let d = from; d <= to; d = addDays(d, 1)) { if (kept(h, d)) { out.due++; out.kept++; } else if (d !== today && due(h, d)) out.due++; }
  return out;
}
/* Newest first: [{ m: 'YYYY-MM', due, kept }] */
export function months(h, today) {
  const first = startOf(h), out = []; if (!first) return out;
  let y = +first.slice(0, 4), m = +first.slice(5, 7);
  for (;;) {
    const k = y + '-' + String(m).padStart(2, '0'); if (k > today.slice(0, 7)) break;
    out.unshift({ m: k, ...share(h, k + '-01', k + '-' + new Date(y, m, 0).getDate(), today) });
    if (++m > 12) { m = 1; y++; }
  }
  return out;
}
/* All habits together on one day. */
export function dayShare(S, d) {
  let n = 0, hit = 0;
  for (const h of S.habits) { const a = startOf(h); if (kept(h, d)) { n++; hit++; } else if (a && a <= d && due(h, d)) n++; }
  return { due: n, kept: hit };
}
export const missed = (S, d) => S.habits.filter(h => { const a = startOf(h); return a && a <= d && due(h, d) && !kept(h, d); });

/* One tap: one more, and back to nothing once the day is full. Returns the new amount. */
export function tap(h, d) {
  const n = kept(h, d) ? 0 : amount(h, d) + 1;
  if (n) h.log[d] = n; else delete h.log[d];
  return n;
}
/* Changing how often a day must not turn kept days into missed ones, nor the reverse. */
export function recount(h, n) {
  n = Math.max(1, Math.round(n) || 1);
  for (const d in h.log) { const v = kept(h, d) ? Math.max(n, 1) : Math.min(amount(h, d), n - 1); if (v > 0) h.log[d] = v; else delete h.log[d]; }
  if (n > 1) h.count = n; else delete h.count;
}
export function pause(h, today) { h.off = true; h.rests = (h.rests || []).concat([[today, null]]); }
export function resume(h, today) { delete h.off; h.rests = (h.rests || []).map(([a, z]) => [a, z || today]).filter(([a, z]) => a < z); if (!h.rests.length) delete h.rests; }
/* Columns of weeks, Monday first, ending with this week: one entry per day, in order. */
export const weeks = (today, n) => { const end = addDays(today, 6 - (day(today).getDay() + 6) % 7); return Array.from({ length: n * 7 }, (_, i) => addDays(end, i - n * 7 + 1)); };
