/* Notes: reading what was typed, grouping, moving and repeating. Pure. */
import { addDays, day, dur, near, plain } from '../core/util.js';
import { parseQuick, nextDate, everyText } from '../core/parse.js';
import { planDay, finishTask } from '../core/plan.js';

/* Lines pasted from another app often start with a dash or a box. */
const lines = text => String(text || '').split('\n').map(l => l.replace(/^\s*(?:[-*•–]|\[ ?\])\s+/, '').trim()).filter(Boolean);
const HASH = /(^|\s)#\p{L}/u;

/* A given day or category only fills in what the line does not say itself. */
export function readLine(line, { on = null, cat = null, today }) {
  let t = parseQuick(line, today);
  if (on) {
    /* A date added at the end is only taken when the line holds none of its own. */
    const spoken = parseQuick(line + ' 7 jan', today).text !== t.text;
    if (!spoken) { t = parseQuick(line, on); t.date = t.date || on; }
  }
  if (cat && !HASH.test(line)) t.cat = cat;
  return t;
}
export const readLines = (text, o) => lines(text).map(l => readLine(l, o));

const low = s => /^(Today|Tomorrow|Yesterday)$/.test(s) ? s.toLowerCase() : s;
export const nearLow = (d, today) => low(near(d, today));
/* What was understood, or when a note is due: ['Tomorrow at 18:00', '1 h 30', 'every Friday']. */
export function when(t, today) {
  const late = t.date && t.date < today && !t.done, soft = t.slot && t.slot.d === today ? t.slot.at : null;
  const d = !t.date ? 'No day' : late ? 'Since ' + nearLow(t.date, today) : near(t.date, today);
  return [d + (t.time ? ' at ' + t.time : soft ? ', planned at ' + soft : ''), dur(t.mins), everyText(t.every)].filter(Boolean);
}

const backOn = (d, today) => { const n = nearLow(d, today); return n === near(d, today) ? 'on ' + n : n; };
/* The message for a finished note; a repeating one says when it comes back. */
export function doneText(t, today) {
  const next = { ...t }; finishTask({ tasks: [] }, next, +day(today) + 432e5);
  return 'Done: ' + t.text + (t.every ? '. Back ' + backOn(next.date, today) : '');
}

/* The order of the wall. `wait` holds what low energy pushes to tomorrow. */
export function groups(S, { today, energy = 100, cat = null }) {
  const show = t => !cat || t.cat === cat, open = S.tasks.filter(t => !t.done && show(t)), free = open.filter(t => !t.pin);
  const p = planDay(S.tasks, today, energy), mine = l => l.filter(t => !t.pin && show(t));
  const byDay = (a, b) => (a.date || '9').localeCompare(b.date || '9') || (a.time || '99').localeCompare(b.time || '99') || b.imp - a.imp;
  return {
    pinned: open.filter(t => t.pin).sort(byDay), today: mine(p.keep), wait: mine(p.rest),
    ahead: free.filter(t => t.date && t.date > today).sort(byDay),
    any: free.filter(t => !t.date).sort((a, b) => b.imp - a.imp || (b.made || 0) - (a.made || 0)),
    done: S.tasks.filter(t => t.done && show(t)).sort((a, b) => b.done - a.done)
  };
}

/* "Next week" is the coming Monday, as when it is typed. */
export const nextWeek = today => addDays(today, (8 - day(today).getDay()) % 7 || 7);
export const choices = today => [['Today', today], ['Tomorrow', addDays(today, 1)], ['Next week', nextWeek(today)], ['No day', null]];

/* Moves one turn of a note. A repeating note keeps its own weekday or date for the turns after. */
export function moved(t, to) {
  const every = t.every && t.date ? anchored(t.every, t.date) : t.every;
  return { ...t, every, date: to, time: to ? t.time : null, slot: null };
}
const anchored = (e, d) => e.unit === 'week' && !(e.wd && e.wd.length) ? { ...e, wd: [day(d).getDay()] } : (e.unit === 'month' || e.unit === 'year') && !e.dom ? { ...e, dom: +d.slice(8) } : e;

/* "45", "1h30", "1 h", "62,5". Null when there is no usable length. */
export function minutes(s) {
  const m = plain(s).match(/^\s*(\d{1,2})\s?h[a-z]*\s?(\d{1,2})?/), n = m ? +m[1] * 60 + +(m[2] || 0) : Math.round(parseFloat(String(s ?? '').replace(',', '.')));
  return n > 0 ? Math.min(n, 1440) : null;
}

/* ---------- repeating, as shown in the edit sheet ---------- */
export const REPEAT = { none: 'Never', day: 'Daily', weekdays: 'Weekdays', week: 'Weekly', month: 'Monthly', year: 'Yearly' };
const FIVE = [1, 2, 3, 4, 5];
export const repeatKind = e => !e ? 'none' : e.unit === 'week' && e.n === 1 && e.wd && e.wd.length === 5 && FIVE.every(d => e.wd.includes(d)) ? 'weekdays' : e.unit;
/* o: { kind, n, wd: [weekdays], date } typed now, t: the note before. Returns { every, date }. */
export function repeatFrom({ kind, n, wd, date }, t, today) {
  if (kind === 'none' || !REPEAT[kind]) return { every: null, date };
  n = Math.max(1, Math.min(99, Math.round(n) || 1));
  let every;
  if (kind === 'weekdays') every = { n: 1, unit: 'week', wd: FIVE.slice() };
  else if (kind === 'week') every = { n, unit: 'week', wd: wd.length ? wd.slice() : [day(date || today).getDay()] };
  else if (kind === 'day') every = { n, unit: 'day' };
  else every = { n, unit: kind, dom: date === t.date && t.every && t.every.unit === kind && t.every.dom || +(date || today).slice(8) };
  const was = JSON.stringify(((t.every || {}).wd || []).slice().sort()), first = () => every.wd ? nextDate({ ...every, n: 1 }, addDays(today, -1)) : today;
  /* New weekdays move the note to the first of them, unless a day was chosen at the same time. */
  if (!date || (t.every && date === t.date && every.wd && !every.wd.includes(day(date).getDay()) && JSON.stringify(every.wd.slice().sort()) !== was)) date = first();
  return { every, date };
}

/* The note after the edit sheet. v holds what was typed, subs the steps in order. */
export function edited(t, v, { wd = [], subs = [] }, today) {
  const time = /^\d\d:\d\d/.test(v.time || '') ? v.time.slice(0, 5) : null;
  const r = repeatFrom({ kind: v.repeat, n: parseFloat(v.n), wd, date: v.date || (time ? today : null) }, t, today);
  const same = r.date === t.date && time === t.time;
  return { ...t, text: String(v.text || '').replace(/\s+/g, ' ').trim() || t.text, note: String(v.note || '').trim(), cat: v.cat || t.cat, date: r.date, time, every: r.every,
    mins: minutes(v.mins) || 30, imp: !!v.imp, pin: !!v.pin, slot: same ? t.slot : null, subs: subs.filter(x => x.text.trim()).map(x => ({ id: x.id, text: x.text.trim(), done: !!x.done })) };
}

/* ---------- sending a note out ---------- */
const CODE = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
/* The repeat as the iPhone's Calendar writes it, after "RRULE:FREQ=". A 31st falls on the last day of short months. */
export function rule(e) {
  if (!e) return undefined;
  const last = e.unit !== 'day' && e.unit !== 'week' && e.dom > 28 ? ';BYMONTHDAY=' + Array.from({ length: e.dom - 27 }, (_, i) => 28 + i).join(',') + ';BYSETPOS=-1' : '';
  return { day: 'DAILY', week: 'WEEKLY', month: 'MONTHLY', year: 'YEARLY' }[e.unit] + (e.n > 1 ? ';INTERVAL=' + e.n : '') + (e.unit === 'week' && e.wd && e.wd.length ? ';BYDAY=' + e.wd.map(d => CODE[d]).join(',') : '') + (e.unit === 'month' ? last : '');
}
export const asText = (t, today) => [t.text, t.date ? when({ ...t, slot: null }, today)[0] : '', t.note, t.subs.map(x => (x.done ? '[x] ' : '[ ] ') + x.text).join('\n')].filter(Boolean).join('\n');

export function find(S, q) {
  const has = s => plain(s).includes(q);
  return S.tasks.filter(t => has(t.text) || has(t.note) || (t.subs || []).some(x => has(x.text))).sort((a, b) => !!a.done - !!b.done || (b.done || 0) - (a.done || 0) || (a.date || '9').localeCompare(b.date || '9'));
}
