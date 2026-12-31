/* What a week, a month or a year held, and what went together. Null means nothing was recorded. Pure. */
import { iso, day, addDays, addMonths, daysBetween, monday, dt, dur, num, many, longDay } from '../core/util.js';
import { share, kept as wasKept, startOf } from './habits.js';
import { waterOf, sleepOf } from './body.js';

const mean = a => a.length ? a.reduce((n, x) => n + x, 0) / a.length : null;
const range = (a, z) => { const out = []; for (let d = a; d <= z; d = addDays(d, 1)) out.push(d); return out; };
const least = a => a.reduce((x, y) => x === null || y < x ? y : x, null);
const recorded = x => !!(x && (x.water || x.sleep || x.rest || x.mood || x.journal || (x.food || []).length));

/* The first day each kind of thing was recorded: before that there is no data, rather than none done. */
export function firsts(S) {
  return {
    done: least(S.tasks.flatMap(t => [t.made && iso(t.made), t.done && iso(t.done)]).filter(Boolean)),
    focus: least(S.focus.log.map(x => x.d)), workouts: least(S.sessions.map(x => iso(x.s))),
    days: least(Object.keys(S.days).filter(d => recorded(S.days[d])))
  };
}
export const firstDay = S => least([...Object.values(firsts(S)), ...S.habits.map(startOf)].filter(Boolean));

/* A habit counts from the day it began. Today counts only once it is ticked, since the day is not over. */
export function habitsKept(S, ds, today) {
  let kept = 0, due = 0;
  for (const h of S.habits) { const x = share(h, ds[0], ds[ds.length - 1], today); kept += x.kept; due += x.due; }
  return due ? { kept, due } : null;
}
/* Everything between two days, both included. Days still to come are left out. */
export function numbers(S, a, z, today) {
  if (z > today) z = today;
  const ds = range(a, z), f = firsts(S), count = (from, n) => !from || z < from ? null : n, inside = ms => { const d = iso(ms); return d >= a && d <= z; };
  const avg = fn => { const v = ds.map(fn).filter(x => x !== null && x !== undefined && x > 0); return v.length ? { avg: mean(v), n: v.length } : null; };
  return {
    done: count(f.done, S.tasks.filter(t => t.done && inside(t.done)).length),
    focus: count(f.focus, S.focus.log.filter(x => x.d >= a && x.d <= z).reduce((n, x) => n + x.mins, 0)),
    workouts: count(f.workouts, S.sessions.filter(x => inside(x.s)).length),
    habits: habitsKept(S, ds, today),
    sleep: avg(d => sleepOf(S, d)), mood: avg(d => (S.days[d] || {}).mood), water: avg(d => waterOf(S, d))
  };
}

/* ---------- periods ---------- */
/* n is 0 for now, -1 for the one before. While a period is under way it is compared with the same days of the one before. */
export function period(view, n, today) {
  let a, z, pa, pz;
  if (view === 'week') { a = addDays(monday(today), 7 * n); z = addDays(a, 6); pa = addDays(a, -7); pz = addDays(a, -1); }
  else { const step = view === 'year' ? 12 : 1; a = addMonths(view === 'year' ? today.slice(0, 4) + '-01-01' : today.slice(0, 8) + '01', n * step); z = addDays(addMonths(a, step), -1); pa = addMonths(a, -step); pz = addDays(a, -1); }
  const running = a <= today && z > today;
  if (running) { const same = view === 'week' ? addDays(today, -7) : addMonths(today, view === 'year' ? -12 : -1); if (same < pz) pz = same; }
  const title = view === 'year' ? a.slice(0, 4) : view === 'month' ? dt(a, { month: 'long', year: 'numeric' }) : n === 0 ? 'This week' : n === -1 ? 'Last week' : 'Week of ' + dt(a, { day: 'numeric', month: 'short', ...(a.slice(0, 4) !== today.slice(0, 4) ? { year: 'numeric' } : {}) });
  const short = d => dt(d, { day: 'numeric', month: 'short' });
  return { view, a, z, pa, pz, running, title, dates: view === 'week' ? `${short(a)} to ${short(z)}` : '', against: running ? `the same days ${view === 'week' ? 'of the week before' : view === 'month' ? 'of the month before' : 'of the year before'}` : `the ${view} before` };
}
const ROWS = [
  ['done', 'Notes finished', v => num(v), v => v, x => num(x)],
  ['focus', 'Focus', v => dur(v), v => v, x => dur(x)],
  ['workouts', 'Workouts', v => num(v), v => v, x => num(x)],
  ['habits', 'Habits kept', v => `${v.kept} of ${v.due}`, v => v.kept / v.due * 100, x => many(Math.round(x), 'point')],
  ['sleep', 'Average sleep', v => dur(v.avg), v => v.avg, x => dur(x), v => many(v.n, 'night')],
  ['mood', 'Average mood', v => num(v.avg, 1) + ' of 5', v => v.avg, x => num(x, 1), v => many(v.n, 'day')],
  ['water', 'Average water', v => num(v.avg / 1000, 1) + ' L', v => v.avg / 1000, x => num(x, 1) + ' L', v => many(v.n, 'day')]
];
/* [{ key, label, value: text or null, sub, change: { up: true | false | null, text } or null }] */
export function rows(S, p, today) {
  const now = numbers(S, p.a, p.z, today), old = numbers(S, p.pa, p.pz, today), f = firsts(S), days = daysBetween(p.pa, p.pz) + 1;
  /* Counting from the middle of a period makes it look poor: compare only when two thirds of it could be counted. */
  for (const k of ['done', 'focus', 'workouts']) if (f[k] && (daysBetween(f[k], p.pz) + 1) * 3 < days * 2) old[k] = null;
  return ROWS.map(([key, label, text, size, diff, on]) => {
    const v = now[key], w = old[key]; let change = null;
    /* Over a month or a year, an average of one or two days says nothing about the whole. */
    const thin = p.view !== 'week' && v && w && v.avg && Math.min(v.n, w.n) < 5;
    if (v !== null && w !== null && !thin) {
      const n = size(v) - size(w), said = diff(Math.abs(n)), none = said === diff(0);
      change = none ? { up: null, text: 'no change' } : { up: n > 0, text: (n > 0 ? '+' : '−') + said };
    }
    return { key, label, value: v === null ? null : text(v), sub: v !== null && on ? 'on ' + on(v) : key === 'habits' && v !== null ? num(v.kept / v.due * 100) + '%' : '', change };
  });
}

/* The things worth remembering in a month or a year, as [label, value]. */
export function highlights(S, a, z, today) {
  if (z > today) z = today;
  const out = [], inside = d => d >= a && d <= z, top = o => Object.entries(o).sort((x, y) => y[1] - x[1])[0], tally = l => l.reduce((o, k) => { o[k] = (o[k] || 0) + 1; return o; }, Object.create(null));
  const done = S.tasks.filter(t => t.done && inside(iso(t.done))), best = top(tally(done.map(t => iso(t.done))));
  if (best && best[1] > 1) out.push(['Fullest day', `${longDay(best[0])}, ${many(best[1], 'note')} finished`]);
  const kept = S.habits.map(h => [h.name, Object.keys(h.log).filter(d => inside(d) && wasKept(h, d)).length]).filter(x => x[1]).sort((x, y) => y[1] - x[1])[0];
  if (kept) out.push(['Habit kept most', `${kept[0]}, ${many(kept[1], 'day')}`]);
  const gym = top(tally(S.sessions.filter(s => inside(iso(s.s))).map(s => s.name))); if (gym) out.push(['Workout done most', `${gym[0]}, ${gym[1] === 1 ? 'once' : many(gym[1], 'time')}`]);
  const w = S.weights.filter(x => inside(x.d)); if (w.length > 1) out.push(['Weight', `${num(w[0].kg, 1)} to ${num(w[w.length - 1].kg, 1)} kg`]);
  const wrote = Object.keys(S.days).filter(d => inside(d) && S.days[d].journal).length; if (wrote) out.push(['Journal', `written on ${many(wrote, 'day')}`]);
  const goals = S.goals.filter(g => g.done && inside(iso(g.done))).map(g => g.title); if (goals.length) out.push([goals.length > 1 ? 'Goals reached' : 'Goal reached', goals.join(', ')]);
  return out;
}
/* A year, month by month, newest first, leaving out months with nothing recorded. */
export function months(S, year, today) {
  const out = [];
  for (let m = 0; m < 12; m++) {
    const a = addMonths(year + '-01-01', m); if (a > today) break;
    const n = numbers(S, a, addDays(addMonths(a, 1), -1), today); if (n.done || n.workouts || n.sleep) out.unshift({ a, ...n });
  }
  return out;
}
export function asText(S, p, today) {
  const l = rows(S, p, today).filter(r => r.value !== null).map(r => `${r.label}: ${r.value}${r.sub ? ` (${r.sub})` : ''}${r.change ? ', ' + r.change.text : ''}`);
  const h = p.view === 'week' ? [] : highlights(S, p.a, p.z, today).map(x => x.join(': '));
  return [p.title + (p.dates ? ', ' + p.dates : ''), '', ...l, ...(l.some(x => /, (\+|−|no change)/.test(x)) ? [`Changes are against ${p.against}.`] : []), ...(h.length ? ['', ...h] : [])].join('\n');
}

/* ---------- what went together ---------- */
export const ENOUGH = 10;
const variance = (a, m) => a.reduce((n, x) => n + (x - m) ** 2, 0) / (a.length - 1);
/* Two groups of days. Clear means bigger than `least` and well beyond what chance gives (Welch t of 2.6, about 1 in 100). */
export function compare(yes, no, smallest) {
  const a = mean(yes), b = mean(no), r = { a, b, na: yes.length, nb: no.length };
  if (yes.length < ENOUGH || no.length < ENOUGH) return { ...r, state: 'waiting' };
  const se = Math.sqrt(variance(yes, a) / yes.length + variance(no, b) / no.length), d = Math.abs(a - b);
  return { ...r, state: d >= smallest && (se === 0 || d / se >= 2.6) ? 'clear' : 'unclear' };
}
/* Each one: title, the thing measured, the two kinds of day, and what each day says. */
export function patterns(S, today) {
  const f = firsts(S), done = {}, trained = new Set(S.sessions.map(s => iso(s.s))), first = firstDay(S);
  for (const t of S.tasks) if (t.done) { const d = iso(t.done); done[d] = (done[d] || 0) + 1; }
  const mood = d => (S.days[d] || {}).mood || null, notes = d => f.done && d >= f.done ? done[d] || 0 : null, slept = d => { const n = sleepOf(S, d); return n === null ? null : n >= 420; };
  const energy = d => S.energy[d] ?? null, habits = d => { const k = habitsKept(S, [d], today); return k ? k.kept / k.due > .5 : null; };
  const LIST = [
    ['sleep-mood', 'Sleep and mood', 'Mood', 'after 7 h of sleep or more', 'after less than 7 h', slept, mood, .4, 1],
    ['habits-mood', 'Habits and mood', 'Mood', 'with most habits kept', 'with half of them or fewer', habits, mood, .4, 1],
    ['workout-mood', 'Workouts and mood', 'Mood', 'with a workout', 'without one', d => f.workouts && d >= f.workouts ? trained.has(d) : null, mood, .4, 1],
    ['sleep-energy', 'Sleep and energy', 'Energy', 'after 7 h of sleep or more', 'after less than 7 h', slept, energy, 8, 0],
    ['energy-notes', 'Energy and notes', 'Notes finished', 'with energy at 60 or more', 'with energy under 60', d => energy(d) === null ? null : energy(d) >= 60, notes, .5, 1]
  ];
  /* Today is not over, so it is left out. A year is plenty and keeps this quick. */
  const from = first && daysBetween(first, today) > 365 ? addDays(today, -365) : first, ds = from ? range(from, addDays(today, -1)) : [];
  return LIST.map(([id, title, what, yes, no, split, value, smallest, digits]) => {
    const g = { true: [], false: [] };
    for (const d of ds) { const s = split(d), v = value(d); if (s !== null && v !== null) g[s].push(v); }
    const r = compare(g.true, g.false, smallest), n = x => num(x, digits);
    const text = r.state === 'waiting'
      ? 'Needs ' + [[r.na, yes], [r.nb, no]].filter(x => x[0] < ENOUGH).map(x => `${many(ENOUGH - x[0], 'more day')} ${x[1]}`).join(' and ') + '.'
      : `${what} averaged ${n(r.a)} on the ${r.na} days ${yes}, and ${n(r.b)} on the ${r.nb} days ${no}.`;
    return { id, title, state: r.state, text, lead: r.state === 'clear' ? `${r.a > r.b ? 'Higher' : 'Lower'} ${what === 'Notes finished' ? 'number of notes finished' : what.toLowerCase()} went together with days ${yes}.` : '' };
  });
}

/* ---------- the Sunday ritual ---------- */
/* The week to prepare: the one that starts today on a Monday, otherwise the next one. */
export const weekAhead = today => day(today).getDay() === 1 ? today : addDays(monday(today), 7);
export const lateNotes = (S, today) => S.tasks.filter(t => !t.done && t.date && t.date < today).sort((a, b) => a.date.localeCompare(b.date) || b.imp - a.imp);
/* Notes to choose from: those of that week first, then the ones without a date. */
export const choices = (S, from) => S.tasks.filter(t => !t.done && (!t.date || t.date <= addDays(from, 6)))
  .sort((a, b) => (a.date || '9').localeCompare(b.date || '9') || (a.time || '99').localeCompare(b.time || '99') || a.text.localeCompare(b.text));
export const chosen = (S, from) => S.tasks.filter(t => !t.done && t.imp && t.date >= from && t.date <= addDays(from, 6));

/* ---------- a copy of the data ---------- */
/* How many things the person entered. Calendar events come back by themselves, so they do not count. */
export const entries = S => S.tasks.length + S.habits.length + S.sessions.length + S.accounts.length + S.goals.length + S.people.length + S.plans.length + S.weights.length + S.subs.length + S.pots.length + S.foods.length + S.meals.extra.length + Object.values(S.days).filter(recorded).length;
/* Days since the last copy, or since the first entry when there is none. Null when there is nothing to lose. */
export function copyAge(S, today) { const from = S.lastCopy ? iso(S.lastCopy) : firstDay(S); return entries(S) && from ? Math.max(0, daysBetween(from, today)) : null; }
export const copyDue = (S, today) => entries(S) >= 5 && copyAge(S, today) >= 30 && !(S.settings.copyLater > today);
