/* What Today shows: the ribbon, the sentences, what comes next, and a plan for the notes without an hour. Pure. */
import { MIN, addDays, day, hm, iso, toMin, toTime, dur, many, near } from '../core/util.js';
import { nextDate } from '../core/parse.js';
import { dayItems, busy, freeSlots, planDay, placeNotes } from '../core/plan.js';

export const energyOf = (S, d) => S.energy[d] ?? 100;
export const minuteOf = now => toMin(hm(now));
/* The last two hours of the day belong to tomorrow. */
export const evening = (S, min) => min >= S.settings.dayTo * 60 - 120;
/* Nothing written, nothing connected: the moment to explain Desk. */
export const untouched = S => !S.lastImport && !S.meals.plan && !Object.keys(S.days).length && ['tasks', 'habits', 'events', 'plans', 'sessions', 'weights', 'accounts', 'subs', 'pots', 'goals', 'people', 'foods'].every(k => !S[k].length);
/* Green from 80 up, yellow from 20 down, red from 10 down. "low" moves the number out of the fill. */
export const charge = e => 'battery' + (e < 45 ? ' low' : '') + (e >= 80 ? ' high' : e <= 10 ? ' empty' : e <= 20 ? ' weak' : '');
export function energyText(S, d) {
  const e = energyOf(S, d), p = planDay(S.tasks, d, e);
  if (S.energy[d] === undefined) return 'How much energy do you have? Slide the battery.';
  if (!p.keep.length && !p.rest.length) return e <= 20 ? 'Nothing is due today. Take it slowly.' : 'Nothing is due today.';
  if (!p.rest.length) return e >= 90 ? 'Full day. Everything stays on.' : 'Everything due today still fits.';
  return `${many(p.rest.length, 'note')} can wait until tomorrow.${p.keep.length ? ' What matters or has an hour stays.' : ''}`;
}

/* ---------- the ribbon ---------- */
const clock = n => n >= 1440 ? 'midnight' : toTime(n);
/* Minutes the ribbon covers. Something that began yesterday is cut off, it does not stretch the ribbon back to midnight. */
export function range(S, items) {
  let from = S.settings.dayFrom * 60, to = Math.max(from + 60, S.settings.dayTo * 60);
  for (const i of items) if (i.from !== null && i.starts !== false) { from = Math.min(from, Math.floor(i.from / 60) * 60); to = Math.max(to, Math.ceil(Math.max(i.to, i.from + 5) / 60) * 60); }
  return [from, Math.min(1440, to)];
}
export const keyOf = i => i.kind === 'note' ? 'n' + i.id : i.ev ? 'e' + i.ev.s + i.title : 'x' + i.title;
/* Places in percent. Things that overlap share the height: `lane` of `lanes`. `now` is in minutes, or null on another day. */
export function ribbon(items, [from, to], now = null) {
  const pct = m => (m - from) / (to - from) * 100, blocks = [];
  let group = [], end = -1;
  const settle = () => { const lanes = Math.max(0, ...group.map(b => b.lane + 1)); for (const b of group) b.lanes = lanes; group = []; };
  /* When the clocks go back an event can seem to end before it starts. */
  for (const item of items.filter(i => i.from !== null).map(i => ({ ...i, to: Math.max(i.to, i.from) })).sort((a, b) => a.from - b.from || b.to - a.to)) {
    const a = Math.max(from, item.from), z = Math.min(to, Math.max(item.to, item.from + 5)); if (z <= a) continue;
    if (a >= end) settle();
    let lane = 0; while (group.some(b => b.lane === lane && b.z > a)) lane++;
    const b = { item, key: keyOf(item), a, z, left: pct(a), width: pct(z) - pct(a), lane, past: now !== null && item.to <= now };
    group.push(b); blocks.push(b); end = Math.max(end, z);
  }
  settle();
  const step = [1, 2, 3, 4, 6].find(h => (to - from) / 60 / h <= 5) || 6, hours = [];
  for (let h = Math.ceil(from / 60 / step) * step; h * 60 <= to; h += step) hours.push({ text: h === 24 ? '00:00' : toTime(h * 60), left: pct(h * 60) });
  return { blocks, hours, now: now !== null && now >= from && now <= to ? pct(now) : null };
}
/* "Free from 14:15 to 18:00, 2 h 30 planned in all." `now` is null on another day. */
export function freeText(S, items, now = null) {
  const from = S.settings.dayFrom * 60, to = Math.max(from + 60, S.settings.dayTo * 60), start = Math.max(from, now ?? from), taken = busy(items);
  if (start >= to) return '';
  const sum = taken.reduce((n, [a, b]) => n + b - a, 0), all = sum ? `, ${dur(sum)} planned in all.` : '.', s = freeSlots(taken, start, to)[0];
  if (!sum) return now === null ? 'Nothing at a set time.' : 'Nothing at a set time today.';
  if (!s) return (now === null ? 'No free half hour' : 'No free half hour left') + all;
  const [a, b] = s, open = now !== null && a <= now;
  return (b >= to ? open ? 'Free for the rest of the day' : `Free from ${clock(a)} on` : open ? `Free until ${clock(b)}` : `Free from ${clock(a)} to ${clock(b)}`) + all;
}
/* When something on day d ends: "until 00:30", "until Friday" for whole days. Empty for a single whole day. `seen` is the day it is read on. */
export function untilText(i, d, seen = d) {
  if (i.from === null && !i.ev) return '';
  if (!i.ev) return 'until ' + (i.to >= 1440 ? '00:00' : toTime(i.to));
  const last = iso(i.allDay ? i.ev.e - 1 : i.ev.e), n = near(last, seen).replace('Tomorrow', 'tomorrow');
  if (i.allDay) return last > d ? 'until ' + n : '';
  return `until ${hm(i.ev.e)}${last > addDays(d, 1) ? ' on ' + n : ''}`;
}
export const hoursText = (i, d, seen = d) => i.from === null || i.starts === false ? untilText(i, d, seen) : i.ev && i.ev.s === i.ev.e ? hm(i.ev.s) : untilText(i, d, seen).replace('until', toTime(i.from) + ' to');

/* ---------- what comes next ---------- */
/* Real time, so it stays right on the nights the clocks change. */
export function countdown(s, e, now) {
  if (now >= s && now < e) return 'now';
  const m = Math.ceil((s - now) / MIN);
  return m <= 0 ? '' : 'in ' + dur(m);
}
/* Events of day d that are not over. The first that has not begun carries its countdown. */
export function remaining(S, d, now) {
  let told = false;
  return dayItems(S, d).filter(i => i.kind === 'event' && !i.allDay && (i.ev.e > now || i.ev.s >= now)).map(i => {
    const on = i.ev.s <= now, wait = on || told ? '' : countdown(i.ev.s, i.ev.e, now); if (!on) told = true;
    return { ...i, on, wait };
  });
}
/* What is on now or comes next, notes with an hour included. */
export const upNext = (items, now) => { const l = items.filter(i => i.from !== null && Math.max(i.to, i.from + 1) > now); return l.find(i => i.from > now && i.from - now <= 15) || l.find(i => i.from <= now) || l[0] || null; };
/* Two events at once, unless that is already behind us. */
export const overlapText = ([a, b], more = 0) => `${a.title} and ${b.title} overlap from ${toTime(b.from)} to ${clock(Math.min(a.to, b.to))}${more ? `, and ${many(more, 'more overlap')}` : ''}.`;

/* ---------- planning the day ---------- */
const GAP = 10, up5 = n => Math.ceil(n / 5) * 5;
const slotOn = (t, d) => t.slot && t.slot.d === d && !(t.time && t.date === d);
/* Important first, then the longest, which are the hardest to fit. What is under way stays where it is. */
export function planSlots(S, d, now) {
  const to = S.settings.dayTo * 60, from = Math.max(S.settings.dayFrom * 60, Math.ceil(now / 15) * 15), keep = planDay(S.tasks, d, energyOf(S, d)).keep.filter(t => !(t.time && t.date === d));
  const running = t => slotOn(t, d) && toMin(t.slot.at) <= now && now < toMin(t.slot.at) + t.mins;
  const fixed = dayItems(S, d).filter(i => !i.soft), stay = keep.filter(running), notes = keep.filter(t => !running(t)).sort((a, b) => b.imp - a.imp || b.mins - a.mins || a.date.localeCompare(b.date));
  const taken = busy([...fixed.map(i => ({ from: i.from, to: i.to === null ? null : up5(i.to) })), ...stay.map(t => ({ from: toMin(t.slot.at), to: up5(toMin(t.slot.at) + t.mins + GAP) }))]);
  const r = from < to ? placeNotes(notes, taken, from, to, GAP) : { placed: [], left: notes.map(t => t.id) };
  return { ...r, stay: stay.map(t => t.id), taken, from, to, notes };
}
/* Whether the plan of day d still holds: { any: slots exist, stale: planning again would help }. */
export function planState(S, d, now) {
  const r = planSlots(S, d, now), slots = S.tasks.filter(t => !t.done && slotOn(t, d)), any = slots.length > 0;
  if (!any) return { any, stale: false, ...r };
  const movable = new Set(r.notes.map(t => t.id)), moved = slots.filter(t => !r.stay.includes(t.id)), span = t => [toMin(t.slot.at), toMin(t.slot.at) + t.mins];
  const fixed = busy(dayItems(S, d).filter(i => !i.soft));
  const broken = moved.some(t => { const [a, b] = span(t); return b <= now || !movable.has(t.id) || fixed.some(([x, y]) => a < y && x < b); });
  /* A new note counts only when it fits between what is already planned. */
  const loose = r.notes.filter(t => !slotOn(t, d)), taken = busy([...r.taken.map(([from, to]) => ({ from, to })), ...moved.map(t => ({ from: span(t)[0], to: up5(span(t)[1] + GAP) }))]);
  const fits = r.from < r.to && placeNotes(loose, taken, r.from, r.to, GAP).placed.length > 0;
  return { any, stale: broken || fits, ...r };
}

/* ---------- moving to tomorrow ---------- */
/* A repeating note keeps its rhythm: its own weekday or day of the month is written down first. */
const anchored = t => { const e = t.every; return !e ? null : e.unit === 'week' && !(e.wd && e.wd.length) ? { ...e, wd: [day(t.date).getDay()] } : ['month', 'year'].includes(e.unit) && !e.dom ? { ...e, dom: +t.date.slice(8) } : e; };
/* False when moving would skip or shift a later turn, such as a monthly note on the 31st. It then simply stays due. */
export function canMove(t, to) {
  if (!t.every || t.every.unit === 'day') return true;
  const e = anchored(t); let n = t.date; for (let i = 0; n <= to && i < 4000; i++) n = nextDate(e, n);
  return nextDate(e, to) === n;
}
export function moveTo(t, to) { t.every = anchored(t); t.date = to; t.slot = null; }

/* ---------- the calendars ---------- */
/* { text, act: 'guide' | 'update' | 'lines' } when the person should know something, otherwise null. */
export function calendarNews(S, now) {
  const i = S.lastImport, bad = i && i.badCount;
  if (!i || !i.at) return bad ? { text: 'Your calendars arrived, but could not be read.', act: 'lines' } : { text: 'Your calendars are not connected yet.', act: 'guide' };
  if (now - i.at > 3 * 864e5) return { text: `Calendar last updated ${near(iso(i.at), iso(now)).replace('Yesterday', 'yesterday')}.`, act: 'update' };
  return bad ? { text: `${many(bad, 'calendar line')} could not be read.`, act: 'lines' } : null;
}
