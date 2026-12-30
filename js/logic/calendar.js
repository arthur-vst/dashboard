/* Laying out weeks, finding free time and saying it in words. Pure. */
import { MIN, day, iso, addDays, daysBetween, dt, dur, inDays, pad, plain } from '../core/util.js';
import { allDay } from '../core/parse.js';
import { dayItems, busy, freeSlots } from '../core/plan.js';

/* Events have no id of their own, so this names one. */
export const eventKey = e => [e.s, e.e, e.cal, e.title].join('|');
export const findEvent = (S, key) => S.events.find(e => eventKey(e) === key);
/* The last day an event touches. Ending at midnight does not touch the next day. */
export const lastDay = e => iso(e.e > e.s ? e.e - 1 : e.s);
export const daysLong = e => daysBetween(iso(e.s), lastDay(e)) + 1;

/* The first and last day the received events reach. Anything outside is unknown, not free. */
export function known(S) {
  if (!S.events.length) return null;
  return { from: iso(Math.min(...S.events.map(e => e.s))), until: S.events.map(lastDay).reduce((a, b) => a > b ? a : b) };
}

/* From and to in minutes. In the hour that repeats in October an event can seem to end before it starts: take the whole hour. */
export function span(i) {
  let { from, to } = i; const at = [Math.min(from, to), Math.max(from, to)];
  if (to <= from && i.ev && i.ev.e > i.ev.s) { from = Math.floor(at[0] / 60) * 60; to = Math.ceil((at[1] + 1) / 60) * 60; }
  return [from, Math.max(to, from)];
}

/* Side by side: each item gets its column and how many columns its group needs. Short ones count as `least` minutes, so they stay readable. */
export function sideBySide(items, least = 30) {
  const l = items.filter(i => i.from !== null).map(item => { const [a, b] = span(item), to = Math.min(1440, Math.max(b, a + least)); return { item, from: Math.min(a, to - least), to, col: 0, cols: 1 }; }).sort((a, b) => a.from - b.from || b.to - a.to);
  let group = [], end = -1;
  const seal = () => { const n = Math.max(0, ...group.map(x => x.col)) + 1; for (const x of group) x.cols = n; };
  for (const x of l) {
    if (x.from >= end) { seal(); group = []; end = -1; }
    const taken = new Set(group.filter(y => y.to > x.from).map(y => y.col)); while (taken.has(x.col)) x.col++;
    group.push(x); end = Math.max(end, x.to);
  }
  seal(); return l;
}

/* A week from its Monday: timed blocks per day, and bars for whole days in as few lines as they fit.
   more(day) gives the extra lines of a day; keep(item) decides what shows. */
export function weekLayout(S, start, more = () => [], keep = () => true) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i)), cols = [], bars = [], lanes = [];
  days.forEach((d, n) => {
    const items = dayItems(S, d, { notes: 'timed' }).concat(more(d)).filter(keep);
    cols.push(sideBySide(items));
    for (const item of items.filter(i => i.from === null)) {
      const b = item.ev && bars.find(b => b.item.ev === item.ev && b.to === n);
      if (b) b.to = n + 1; else bars.push({ item, d, from: n, to: n + 1, lane: 0 });
    }
  });
  for (const b of bars.sort((x, y) => x.from - y.from || y.to - x.to)) {
    while ((lanes[b.lane] || 0) > b.from) b.lane++;
    lanes[b.lane] = b.to;
  }
  return { days, cols, bars, lanes: lanes.length };
}
/* The hour a week should open at: just before its first event, and not after now when it is daytime. */
export function firstHour(layout, dayFrom, nowMin = null) {
  const l = layout.cols.flat().map(x => x.from).filter(m => m > 0), a = Math.min(l.length ? Math.min(...l) : dayFrom * 60, nowMin >= 360 ? nowMin : 1440);
  return Math.max(0, Math.min(14, Math.floor((a - 15) / 60)));
}

/* How full a day is, 0 to 1, between the hours the person set. A whole-day event counts as half a day. */
export function fullness(S, d, keep = () => true) {
  const a = S.settings.dayFrom * 60, z = Math.max(a + 60, S.settings.dayTo * 60), items = dayItems(S, d).filter(i => i.kind === 'event' && keep(i));
  const taken = busy(items.filter(i => i.from !== null).map(i => { const [from, to] = span(i); return { from, to }; })).reduce((n, [x, y]) => n + Math.max(0, Math.min(y, z) - Math.max(x, a)), 0);
  const v = taken / (z - a) + (items.some(i => i.allDay) ? .5 : 0);
  return items.length ? Math.max(.05, Math.min(1, v)) : 0;
}
export const shade = v => v <= 0 ? 0 : v < .2 ? 1 : v < .4 ? 2 : v < .65 ? 3 : 4;
export function yearDays(S, y, keep) {
  const out = {}; for (let d = `${y}-01-01`; d.slice(0, 4) === String(y); d = addDays(d, 1)) out[d] = S.events.length ? fullness(S, d, keep) : 0;
  return out;
}

/* The days ahead that hold something. gap is the number of days left out before it. */
export function listDays(S, from, n, more = () => [], keep = () => true, query = '') {
  const q = plain(query).trim(), out = []; let last = addDays(from, -1);
  for (let i = 0, d = from; i < n; i++, d = addDays(d, 1)) {
    const items = dayItems(S, d, { notes: 'all' }).concat(more(d)).filter(keep).filter(x => !q || plain([x.title, x.sub, x.ev && x.ev.cal].join(' ')).includes(q));
    if (!items.length) continue;
    out.push({ d, items, gap: q ? 0 : daysBetween(last, d) - 1 }); last = d;
  }
  return out;
}

/* Other timed events at the same time. The same event in two calendars is not an overlap. */
export const overlapping = (S, ev) => allDay(ev) ? [] : S.events.filter(x => !allDay(x) && x.s < ev.e && x.e > ev.s && !(x.s === ev.s && x.e === ev.e && x.title === ev.title));

const left = ms => { const m = Math.max(1, Math.round(ms / MIN)); return m < 1440 ? dur(m) : null; };
export function countdown(ev, now) {
  const t = iso(now), a = iso(ev.s), z = lastDay(ev);
  if (allDay(ev)) return a > t ? inDays(a, t) : z < t ? 'ended ' + inDays(z, t) : z === t ? 'today' : 'now, ends ' + inDays(z, t);
  if (ev.s > now) return left(ev.s - now) ? 'in ' + left(ev.s - now) : inDays(a, t);
  if (ev.e > now) return 'now, ends ' + (left(ev.e - now) ? 'in ' + left(ev.e - now) : inDays(z, t));
  return 'ended ' + (left(now - ev.e) && z === t ? left(now - ev.e) + ' ago' : inDays(z, t));
}

/* ---------- when am I free ---------- */
const at = (d, m) => { const x = day(d); x.setHours(0, m); return +x; };
/* o: { from, to: days, a, b: minutes after midnight, min: minutes, weekdays, whole: whole-day events count as busy }.
   Timed notes count as busy, notes Desk placed by itself do not. Lengths are real ones, also when the clocks change. */
export function freeDays(S, o, now) {
  const t = iso(now), n = new Date(now), soon = Math.ceil((n.getHours() * 60 + n.getMinutes()) / 15) * 15, out = [];
  for (let d = o.from < t ? t : o.from; d <= o.to; d = addDays(d, 1)) {
    if (o.weekdays && [0, 6].includes(day(d).getDay())) continue;
    const items = dayItems(S, d).filter(i => i.kind === 'event' || (i.kind === 'note' && !i.soft));
    if (items.some(i => i.allDay && (o.whole || !allDay(i.ev)))) continue;
    const taken = busy(items.filter(i => i.from !== null).map(i => { const [from, to] = span(i); return { from, to }; }));
    const slots = freeSlots(taken, d === t ? Math.max(o.a, soon) : o.a, o.b, 1).filter(([x, y]) => at(d, y) - at(d, x) >= o.min * MIN);
    if (slots.length) out.push({ d, slots });
  }
  return out;
}

const clock = {
  en: m => m === 1440 ? 'midnight' : pad(Math.floor(m / 60)) + ':' + pad(m % 60),
  fr: m => m === 1440 ? 'minuit' : Math.floor(m / 60) + 'h' + (m % 60 ? pad(m % 60) : '')
};
export const slotText = ([a, b], lang = 'en') => lang === 'fr' ? `de ${clock.fr(a)} à ${clock.fr(b)}` : `${clock.en(a)} to ${clock.en(b)}`;
const joined = (l, and) => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ` ${and} ` + l[l.length - 1];
export const dayText = (d, lang = 'en') => lang === 'fr' ? day(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/ 1 /, ' 1er ') : dt(d, { weekday: 'long', day: 'numeric', month: 'long' });
/* Ready to send. Only days and hours go in, never what the person is doing. */
export function freeText(days, lang = 'en') {
  if (!days.length) return '';
  const fr = lang === 'fr', lines = days.map(({ d, slots }) => `${dayText(d, lang)}${fr ? ' :' : ':'} ${joined(slots.map(s => slotText(s, lang)), fr ? 'ou' : 'or')}`);
  return [fr ? 'Je suis disponible :' : 'I am free:', ...lines].join('\n');
}

/* ---------- sharing one event ---------- */
export function when(ev) {
  const a = iso(ev.s), z = lastDay(ev), long = d => dt(d, { weekday: 'long', day: 'numeric', month: 'long' }), t = ms => clock.en(new Date(ms).getHours() * 60 + new Date(ms).getMinutes());
  if (allDay(ev)) return a === z ? long(a) + ', all day' : long(a) + ' to ' + long(z);
  return a === z ? `${long(a)}, ${t(ev.s)} to ${t(ev.e)}` : `${long(a)}, ${t(ev.s)} to ${long(iso(ev.e))}, ${t(ev.e)}`;
}
/* A note about an event names it in its details, which is how the event finds it again. */
export const aboutLine = ev => `About “${ev.title}”, ${when(ev)}`;
export const notesAbout = (S, ev) => S.tasks.filter(t => (t.note || '').split('\n').includes(aboutLine(ev)));
/* How many of a day's items there are per kind, for the marks in the month. */
export const marks = items => ({ dots: Math.min(3, items.filter(i => i.kind === 'event' || i.kind === 'note').length), holiday: items.some(i => i.kind === 'holiday'), extra: items.some(i => !['event', 'note', 'holiday'].includes(i.kind)) });

