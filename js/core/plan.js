/* What a day holds, what is free, and what fits. Pure. */
import { addDays, day, iso, hm, toMin, toTime, daysBetween } from './util.js';
import { eventsOn, allDay, guessCat, nextDate } from './parse.js';

export const catOf = (S, ev) => S.calMap[ev.cal] || guessCat(ev.cal);

/* Everything on a day, in order. `from`/`to` are minutes after midnight, null when it has no hour.
   { kind: 'event' | 'note' | 'holiday' | anything a feature adds, title, cat, from, to, allDay, id?, ev?, until? } */
export function dayItems(S, d, { notes = 'timed' } = {}) {
  const a = +day(d), z = +day(addDays(d, 1)), out = [];
  for (const h of [holiday(d)]) if (h) out.push({ kind: 'holiday', title: h, cat: 'fetes', from: null, to: null, allDay: true });
  for (const ev of eventsOn(S.events, d)) {
    const whole = allDay(ev) || (ev.s <= a && ev.e >= z);
    out.push({ kind: 'event', title: ev.title, cat: catOf(S, ev), ev, allDay: whole, starts: ev.s >= a, ends: ev.e <= z,
      from: whole ? null : ev.s < a ? 0 : toMin(hm(ev.s)), to: whole ? null : ev.e >= z ? 1440 : toMin(hm(ev.e)) });
  }
  for (const t of S.tasks) {
    if (t.done || t.date !== d) { if (!(t.slot && t.slot.d === d && !t.done)) continue; }
    const at = t.time && t.date === d ? t.time : t.slot && t.slot.d === d ? t.slot.at : null;
    if (!at && notes !== 'all') continue;
    out.push({ kind: 'note', title: t.text, cat: t.cat, id: t.id, soft: !!at && !(t.time && t.date === d), allDay: false, from: at ? toMin(at) : null, to: at ? Math.min(1440, toMin(at) + t.mins) : null });
  }
  return out.sort((x, y) => (y.allDay - x.allDay) || (x.from ?? 9999) - (y.from ?? 9999) || (x.to ?? 0) - (y.to ?? 0));
}

/* Merged [from, to] minutes that are taken. */
export function busy(items) {
  const r = [];
  for (const i of items.filter(i => i.from !== null).sort((a, b) => a.from - b.from)) {
    const l = r[r.length - 1], to = Math.max(i.to, i.from + 5);
    if (l && i.from <= l[1]) l[1] = Math.max(l[1], to); else r.push([i.from, to]);
  }
  return r;
}
export function freeSlots(taken, from, to, min = 30) {
  const out = []; let at = from;
  for (const [a, b] of taken) { if (a - at >= min && at < to) out.push([at, Math.min(a, to)]); at = Math.max(at, b); }
  if (to - at >= min) out.push([at, to]);
  return out.filter(x => x[1] - x[0] >= min);
}
/* Pairs of events that overlap on a day. */
export function clashes(items) {
  const l = items.filter(i => i.kind === 'event' && i.from !== null).sort((a, b) => a.from - b.from), out = [];
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length && l[j].from < l[i].to; j++) out.push([l[i], l[j]]);
  return out;
}

/* Low energy: important and timed notes stay, then the shortest ones that fit. */
export function planDay(tasks, today, energy) {
  const due = tasks.filter(t => !t.done && t.date && t.date <= today);
  const order = (a, b) => b.imp - a.imp || (a.time || '99').localeCompare(b.time || '99') || a.date.localeCompare(b.date);
  if (energy >= 90) return { keep: due.sort(order), rest: [] };
  const fixed = due.filter(t => t.imp || t.time), keep = fixed.slice(), rest = [];
  let left = energy <= 20 ? 0 : energy / 100 * 360 - fixed.reduce((n, t) => n + t.mins, 0);
  for (const t of due.filter(t => !t.imp && !t.time).sort((a, b) => a.mins - b.mins))
    if (t.mins <= left) { keep.push(t); left -= t.mins; } else rest.push(t);
  return { keep: keep.sort(order), rest };
}
/* Puts notes that have no hour into the free gaps of a day. Returns { placed: [{ id, at: 'HH:MM' }], left: [ids] }. */
export function placeNotes(notes, taken, from, to, gap = 10) {
  const slots = freeSlots(taken, from, to, 5).map(s => s.slice()), placed = [], left = [];
  for (const t of notes) {
    const s = slots.find(s => s[1] - s[0] >= t.mins);
    if (!s) { left.push(t.id); continue; }
    placed.push({ id: t.id, at: toTime(s[0]) }); s[0] = Math.ceil((s[0] + t.mins + gap) / 5) * 5;
  }
  return { placed, left };
}
/* Finishing a repeating note files a finished copy and moves the note to its next day. Returns the finished one. */
export function finishTask(S, t, now = Date.now()) {
  if (!t.every) { t.done = now; return t; }
  const copy = { ...t, id: t.id + '-' + now.toString(36), done: now, every: null, slot: null, subs: (t.subs || []).map(x => ({ ...x })) };
  const d = iso(now); let next = nextDate(t.every, t.date || d);
  for (let i = 0; next <= d && i < 4000; i++) next = nextDate(t.every, next);
  t.date = next; t.slot = null; t.subs = (t.subs || []).map(x => ({ ...x, done: false }));
  S.tasks.push(copy); return copy;
}

/* ---------- French public holidays ---------- */
const easter = y => { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = b >> 2, e = b % 4, g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30, i = c >> 2, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 19 * l) / 433), mo = Math.floor((h + l - 7 * m + 90) / 25), da = (h + l - 7 * m + 33 * mo + 19) % 32; return iso(new Date(y, mo - 1, da)); };
const FIXED = { '01-01': "Jour de l'an", '05-01': 'Fête du Travail', '05-08': 'Victoire 1945', '07-14': 'Fête nationale', '08-15': 'Assomption', '11-01': 'Toussaint', '11-11': 'Armistice', '12-25': 'Noël' };
const moving = {};
export function holiday(d) {
  const y = d.slice(0, 4);
  if (!moving[y]) { const e = easter(+y); moving[y] = { [addDays(e, 1)]: 'Lundi de Pâques', [addDays(e, 39)]: 'Ascension', [addDays(e, 50)]: 'Lundi de Pentecôte' }; }
  return FIXED[d.slice(5)] || moving[y][d] || null;
}

/* ---------- habits and money ---------- */
export const habitDue = (h, d) => !h.days || !h.days.length || h.days.includes(day(d).getDay());
export function streak(h, today) {
  let n = 0, d = today;
  if (!h.log[d]) d = addDays(d, -1);
  for (let i = 0; i < 1000; i++, d = addDays(d, -1)) { if (h.log[d]) n++; else if (habitDue(h, d)) break; }
  return n;
}
export function total(accounts, d, kind) {
  let sum = 0, any = false;
  for (const a of accounts) {
    if (kind && a.kind !== kind) continue;
    const h = a.hist.filter(x => x.d <= d).pop();
    if (h) { sum += h.v; any = true; }
  }
  return any ? sum : null;
}
/* The next time a yearly date ('MM-DD' or 'YYYY-MM-DD') comes round. 29 February falls on the 28th in short years. */
export function nextYearly(md, today) {
  md = md.slice(-5);
  const on = y => { const last = new Date(y, +md.slice(0, 2), 0).getDate(); return `${y}-${md.slice(0, 3)}${String(Math.min(+md.slice(3), last)).padStart(2, '0')}`; };
  const y = +today.slice(0, 4), d = on(y); return d >= today ? d : on(y + 1);
}
export { daysBetween };
