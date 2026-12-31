/* Makes a saved or loaded state safe to show: every value a page relies on gets its right type, or goes. Pure.
   Properties it does not know are kept, so a feature that adds one loses nothing. */
import { isDay } from './util.js';
import * as M from '../logic/meals.js';

export const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
export const list = (x, ok = () => true) => (Array.isArray(x) ? x : []).filter(v => isObj(v) && ok(v));
const text = v => ['string', 'number'].includes(typeof v) ? String(v) : '';
/* A number, also when written as text. null when it is none, or out of range. */
export const number = (v, lo = -1e12, hi = 1e12) => { const n = typeof v === 'string' && v.trim() ? +v : v; return typeof n === 'number' && n >= lo && n <= hi ? n : null; };
const date = v => isDay(v) ? v : null, when = v => number(v, 1, 8e15);
const clock = v => /^([01]\d|2[0-3]):[0-5]\d$/.test(v || '') ? v : null;
const weekdays = v => (Array.isArray(v) ? v : []).map(d => number(d, 0, 6)).filter(Number.isInteger);
/* Sets what is there and right, removes what is there and wrong, adds nothing. */
const only = (o, k, v) => { if (k in o) { if (v === null) delete o[k]; else o[k] = v; } };
/* Items with an id and a name. Two with the same id would be changed together, so the second gets its own. */
function named(l, key, fix = x => x) {
  const seen = new Set(), out = [];
  for (const x of list(l, x => text(x.id) && text(x[key]).trim())) {
    let id = text(x.id); for (let i = 2; seen.has(id); i++) id = text(x.id) + '-' + i;
    seen.add(id); out.push(fix({ ...x, id, [key]: text(x[key]) }));
  }
  return out;
}
const byDay = l => l.sort((a, b) => a.d.localeCompare(b.d));

function every(e) {
  if (!isObj(e) || !['day', 'week', 'month', 'year'].includes(e.unit)) return null;
  const o = { ...e, n: Math.round(number(e.n, 1, 999) || 1) };
  if ('wd' in o) o.wd = weekdays(o.wd); only(o, 'dom', number(e.dom, 1, 31)); return o;
}
const sets = l => list(l, x => text(x.name)).map(x => ({ ...x, name: text(x.name), kg: number(x.kg, 0), reps: number(x.reps, 0) || 0 }));
function workout(a) {
  if (!isObj(a) || !Array.isArray(a.ex) || !when(a.s)) return null;
  const o = { ...a, name: text(a.name) || 'Workout', s: when(a.s), ex: list(a.ex, x => text(x.name)).map(x => ({ ...x, name: text(x.name), goal: number(x.goal, 0), sets: list(x.sets).map(s => { const y = { ...s, kg: number(s.kg, 0), reps: number(s.reps, 0), done: !!s.done }; only(y, 'at', when(s.at)); only(y, 'best', text(s.best) || null); return y; }) })) };
  only(o, 'note', text(a.note)); if (!Array.isArray(a.cur) || !(((o.ex[a.cur[0]] || {}).sets || [])[a.cur[1]])) only(o, 'cur', null);
  if (!isObj(a.rest) || !when(a.rest.e) || !number(a.rest.n, 1)) delete o.rest; else o.rest = { ...a.rest, e: when(a.rest.e), n: number(a.rest.n, 1) };
  return o;
}
function timer(a) {
  if (!isObj(a) || !number(a.mins, 1) || !when(a.s)) return null;
  const o = { ...a, mins: number(a.mins, 1), s: when(a.s), text: text(a.text), task: text(a.task) || null };
  only(o, 'left', number(a.left, 0)); only(o, 'rest', number(a.rest, 1)); return o;
}
const FOOD = ['kcal', 'protein', 'carbs', 'fat'];
const food = f => { const o = { ...f }; for (const k of FOOD) if (k in o) o[k] = number(f[k], 0, 1e6); only(o, 'g', number(f.g, 0, 1e6)); only(o, 'n', number(f.n, 0)); only(o, 'meal', text(f.meal) || null); return o; };
function oneDay(x) {
  const o = { ...x, food: named(x.food, 'name', food) };
  only(o, 'water', number(x.water, 0, 1e5)); only(o, 'sleep', number(x.sleep, 0, 1440)); only(o, 'journal', text(x.journal) || null);
  for (const k of ['rest', 'mood']) { const n = number(x[k], 1, 5); only(o, k, Number.isInteger(n) ? n : null); }
  for (const k of ['bed', 'up']) only(o, k, clock(x[k])); return o;
}

/* b has the shape of blank(), cats are the categories. */
export function tidy(b, blank, cats) {
  const cat = c => Object.hasOwn(cats, c) ? c : 'perso', map = (o, fix) => Object.fromEntries(Object.entries(isObj(o) ? o : {}).map(([k, v]) => [k, fix(v, k)]).filter(x => x[1] !== null));
  b.tasks = named(b.tasks, 'text', t => ({ ...t, note: text(t.note), cat: cat(t.cat), date: date(t.date), time: clock(t.time), mins: Math.min(1440, number(t.mins, 1) || 30), imp: !!t.imp, pin: !!t.pin, done: when(t.done), made: when(t.made), every: every(t.every),
    subs: named(t.subs, 'text', x => ({ ...x, done: !!x.done })), slot: isObj(t.slot) && isDay(t.slot.d) && clock(t.slot.at) ? t.slot : null }));
  b.habits = named(b.habits, 'name', h => {
    const o = { ...h, days: weekdays(h.days), log: map(h.log, (v, d) => isDay(d) && number(+v, 1) || null) };
    only(o, 'made', date(h.made)); only(o, 'count', number(h.count, 1, 1000)); only(o, 'off', h.off ? true : null);
    only(o, 'rests', Array.isArray(h.rests) ? h.rests.filter(r => Array.isArray(r) && isDay(r[0]) && (r[1] === null || isDay(r[1]))) : null);
    only(o, 'was', Array.isArray(h.was) ? h.was.filter(r => Array.isArray(r) && isDay(r[0])).map(r => [r[0], weekdays(r[1])]) : null); return o;
  });
  b.days = map(b.days, (x, d) => isDay(d) && isObj(x) ? oneDay(x) : null);
  b.energy = map(b.energy, (v, d) => isDay(d) ? number(v, 0, 100) : null);
  b.calMap = map(b.calMap, v => Object.hasOwn(cats, v) ? v : null);
  b.events = list(b.events).map(e => ({ s: when(e.s), e: when(e.e), cal: text(e.cal), title: text(e.title) })).filter(e => e.s && e.e >= e.s);
  b.plans = named(b.plans, 'name', p => ({ ...p, days: weekdays(p.days), ex: list(p.ex, x => text(x.name)).map(x => ({ ...x, name: text(x.name), sets: Math.round(number(x.sets, 1, 50) || 3), reps: Math.round(number(x.reps, 1, 1000) || 10), kg: number(x.kg, 0) })) }));
  b.sessions = named(list(b.sessions, s => when(s.s)).map(s => ({ ...s, name: text(s.name) || 'Workout' })), 'name', s => { const o = { ...s, s: when(s.s), e: Math.max(when(s.s), when(s.e) || 0), sets: sets(s.sets) }; for (const k of ['mins', 'km']) only(o, k, number(s[k], 0)); only(o, 'note', text(s.note) || null); return o; });
  b.active = workout(b.active);
  b.weights = byDay(list(b.weights, w => isDay(w.d) && number(w.kg, .1)).map(w => ({ ...w, kg: number(w.kg) })));
  b.accounts = named(b.accounts, 'name', a => ({ ...a, kind: a.kind === 'invest' ? 'invest' : 'cash', hist: byDay(list(a.hist, h => isDay(h.d) && number(h.v) !== null).map(h => ({ ...h, v: number(h.v) }))) }));
  b.subs = named(list(b.subs, s => isDay(s.next)), 'name', s => ({ ...s, price: number(s.price, 0) || 0, unit: ['week', 'year'].includes(s.unit) ? s.unit : 'month', cat: cat(s.cat) }));
  b.pots = named(b.pots, 'name', p => ({ ...p, target: number(p.target, 0) || 0, saved: number(p.saved, 0) || 0, by: date(p.by) }));
  b.goals = named(b.goals, 'title', g => {
    const o = { ...g, why: text(g.why), cat: cat(g.cat), kind: ['steps', 'habit'].includes(g.kind) ? g.kind : 'number', unit: text(g.unit), from: number(g.from) || 0, target: number(g.target), by: date(g.by), habit: text(g.habit) || null, done: when(g.done),
      log: byDay(list(g.log, x => isDay(x.d) && number(x.v) !== null).map(x => ({ ...x, v: number(x.v) }))), steps: named(g.steps, 'text', s => ({ ...s, done: when(+s.done) })) };
    if (o.kind === 'number' && o.target === null) o.kind = 'steps';
    only(o, 'made', date(g.made)); only(o, 'off', g.off ? true : null); only(o, 'how', ['add', 'value'].includes(g.how) ? g.how : null); return o;
  });
  b.people = named(b.people, 'name', p => ({ ...p, born: isDay(p.born) || /^\d\d-\d\d$/.test(p.born || '') && isDay('2024-' + p.born) ? p.born : null, every: number(p.every, 1, 36500), seen: date(p.seen), note: text(p.note), gifts: named(p.gifts, 'text', g => ({ ...g, done: !!g.done })) }));
  b.foods = named(b.foods, 'name', food);
  b.focus = { active: timer(b.focus.active), log: list(b.focus.log, x => isDay(x.d) && number(x.mins, 1)).map(x => ({ ...x, mins: number(x.mins), task: text(x.task) || null, text: text(x.text) })) };

  const g = b.settings, was = blank.settings;
  for (const [k, lo, hi] of [['kcal', 1, 1e5], ['protein', 1, 1e4], ['carbs', 1, 1e4], ['fat', 1, 1e4], ['water', 1, 1e5], ['sleep', 1, 1440]]) g[k] = g[k] === null ? null : number(g[k], lo, hi) ?? was[k];
  g.focus = number(g.focus, 1, 600) || was.focus; g.hide = g.hide === true; g.dayFrom = Math.round(number(g.dayFrom, 0, 23) ?? was.dayFrom); g.dayTo = Math.round(number(g.dayTo, 1, 24) ?? was.dayTo);
  if (g.dayTo <= g.dayFrom) { g.dayFrom = was.dayFrom; g.dayTo = was.dayTo; }
  only(g, 'rest', number(g.rest, 0, 3600)); for (const k of ['ritual', 'copyLater']) only(g, k, date(g[k]));
  only(g, 'skipBirthdays', Array.isArray(g.skipBirthdays) ? g.skipBirthdays.filter(x => typeof x === 'string') : null);

  const m = b.meals, old = blank.meals;
  for (const [k, lo, hi] of [['days', 1, 7], ['people', 1, 10], ['lunch', 1, 99], ['dinner', 1, 99], ['budget', 0, 1e5]]) m[k] = number(m[k], lo, hi) ?? old[k];
  m.veg = m.veg === true; m.from = ['today', 'tomorrow', 'monday'].includes(m.from) ? m.from : old.from; m.got = map(m.got, v => v ? 1 : null); m.ratings = map(m.ratings, v => text(v) || null);
  m.extra = list(m.extra, r => typeof r.id === 'string').map(r => { const c = M.clean(r); return c && { id: r.id, origin: r.origin === 'ai' ? 'ai' : 'custom', ...c }; }).filter(Boolean);
  if (!Array.isArray(m.plan) || !m.plan.length || !isDay(m.start) || !m.plan.every(d => d && M.SLOTS.every(s => d[s] && typeof d[s].id === 'string' && typeof d[s].scale === 'number' && d[s].scale > 0))) m.plan = null;
  only(m, 'home', Array.isArray(m.home) ? m.home.filter(x => typeof x === 'string') : null); only(m, 'items', named(m.items, 'text', x => ({ ...x, done: !!x.done })));
  only(m, 'timers', named(list(m.timers, t => when(t.end)), 'name', t => ({ ...t, end: when(t.end), step: number(t.step, 0) || 0, mins: number(t.mins, 0) || 1, scale: number(t.scale, .01) || 1, people: number(t.people, 1) || 1 })));

  const i = b.lastImport; b.lastImport = isObj(i) ? { ...i, at: when(i.at), count: number(i.count, 0) || 0, bad: (Array.isArray(i.bad) ? i.bad : []).map(text), badCount: number(i.badCount, 0) || 0 } : null;
  b.lastCopy = when(b.lastCopy); return b;
}

/* ---------- taking one change back ---------- */
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
/* Lists as [key, item]: by id, by day, or by what an item says when some have neither. The same way for all of them. */
function keyed(lists) {
  const by = ['id', 'd'].find(k => lists.every(l => l.every(x => isObj(x) && x[k] !== undefined) && new Set(l.map(x => x[k])).size === l.length));
  return lists.map(l => { const n = {}; return new Map(l.map(x => { if (by) return [x[by], x]; const s = JSON.stringify(x); n[s] = (n[s] || 0) + 1; return [n[s] + s, x]; })); });
}
/* Undoes only what one change did. before and after are the state around that change, now is the present one:
   whatever was written since stays, and wins where both touched the same thing. */
export function takeBack(before, after, now) {
  if (same(before, after)) return now; if (same(now, after)) return before;
  if (isObj(before ?? {}) && isObj(after) && isObj(now) && before !== null) {
    const was = before || {}, out = {};
    for (const k of new Set([...Object.keys(now), ...Object.keys(was)])) { const v = takeBack(was[k], after[k], now[k]); if (v !== undefined) out[k] = v; }
    return before || Object.keys(out).length ? out : undefined;
  }
  if (Array.isArray(before) && Array.isArray(after) && Array.isArray(now)) {
    const [b, a, n] = keyed([before, after, now]), out = [];
    for (const [k, v] of n) if (b.has(k) || !a.has(k)) out.push([k, takeBack(b.get(k), a.get(k), v)]);
    /* What the change removed goes back behind the item it followed. */
    let last = null;
    for (const [k, v] of b) { if (!a.has(k) && !n.has(k)) out.splice(last === null ? 0 : out.findIndex(x => x[0] === last) + 1, 0, [k, v]); if (out.some(x => x[0] === k)) last = k; }
    return out.map(x => x[1]);
  }
  return now;
}
