/* Focus time, always worked out from the clock so it stays right while the phone sleeps. Pure.
   A timer is { task, text, mins, s, left?, rest? }: it ends at s + mins, `left` is what remains when paused, `rest` marks a break
   and holds the length of the focus before it. */
import { addDays, iso, pad, monday, MIN } from '../core/util.js';

export const begin = (o, now) => ({ task: o.task || null, text: o.text || '', mins: Math.max(1, Math.min(600, Math.round(o.mins) || 25)), s: now, ...(o.rest ? { rest: o.rest } : {}) });
export const usable = a => !!a && a.mins > 0 && Number.isFinite(a.s);
export const paused = a => Number.isFinite(a.left);
export const left = (a, now) => Math.max(0, Math.min(a.mins * MIN, paused(a) ? a.left : a.s + a.mins * MIN - now));
export const over = (a, now) => !paused(a) && left(a, now) === 0;
export const pause = (a, now) => paused(a) ? a : { ...a, left: left(a, now) };
export function resume(a, now) { if (!paused(a)) return a; const { left: l, ...r } = a; return { ...r, s: now - (a.mins * MIN - l) }; }
export const extend = (a, m) => ({ ...a, mins: a.mins + m, ...(paused(a) ? { left: a.left + m * MIN } : {}) });
export const share = (a, now) => 1 - left(a, now) / (a.mins * MIN);
export const endsAt = (a, now) => now + left(a, now);

/* What to keep: whole minutes really focused, never more than planned. Null for a break or under a minute. */
export function entry(a, now) {
  const mins = Math.floor((a.mins * MIN - left(a, now)) / MIN);
  return a.rest || mins < 1 ? null : { d: iso(paused(a) ? now : Math.min(now, a.s + a.mins * MIN)), mins, task: a.task, text: a.text };
}
/* 1:05:00, 24:59, 0:07. Rounded up, so it starts on the full length and ends on 0:00. */
export function clock(ms) { const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + pad(m) : m) + ':' + pad(s % 60); }

const sum = l => l.reduce((n, x) => n + x.mins, 0);
export const totals = (log, today) => ({ today: sum(log.filter(x => x.d === today)), week: sum(log.filter(x => x.d >= monday(today) && x.d <= today)) });
/* The last n days. Days before the first focus are unknown, not zero. */
export function series(log, today, n = 14) {
  const first = log.reduce((m, x) => x.d < m ? x.d : m, today);
  return Array.from({ length: n }, (_, i) => { const d = addDays(today, i - n + 1), mins = sum(log.filter(x => x.d === d)); return { d, v: !mins && (d < first || !log.length) ? null : mins }; });
}
export function byNote(log, from) {
  const m = new Map();
  for (const x of log) if (x.d >= from) { const k = x.text || '', e = m.get(k) || { text: k, task: null, mins: 0, times: 0 }; e.mins += x.mins; e.times++; e.task = x.task || e.task; m.set(k, e); }
  return [...m.values()].sort((a, b) => b.mins - a.mins);
}
