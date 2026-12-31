/* Puts right what the Body part reads: a loaded file can hold words where numbers belong, and those must never reach a sum or the page. Pure. */
import * as M from './meals.js';

const isObj = x => x && typeof x === 'object' && !Array.isArray(x);
const number = v => { const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN; return Number.isFinite(n) && n >= 0 ? n : null; };
const list = x => (Array.isArray(x) ? x : []).filter(isObj);
/* Numbers of `o` under these names. What cannot be read becomes `none`, or goes away without one. Names that are absent stay absent. */
function fix(o, keys, none) {
  for (const k of keys) if (o[k] !== undefined && o[k] !== null) { const n = number(o[k]); if (n !== null) o[k] = n; else if (none === undefined) delete o[k]; else o[k] = none; }
  return o;
}
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
const food = f => { const x = fix(fix({ ...f, id: String(f.id), name: String(f.name || 'Food') }, M.KEYS, null), ['g', 'n']); if (x.meal !== undefined) x.meal = String(x.meal); return x; };
const set = s => ({ ...s, kg: number(s.kg) || null, reps: number(s.reps) });

function live(a) {
  if (!isObj(a) || !Array.isArray(a.ex) || !number(a.s)) return null;
  const ex = list(a.ex).filter(x => x.name).map(x => ({ ...fix({ ...x }, ['goal']), name: String(x.name), sets: list(x.sets).map(s => { const y = fix({ ...set(s), done: !!s.done }, ['at']); if (y.best !== undefined) y.best = String(y.best); return y; }) }));
  const x = { ...a, name: String(a.name || 'Workout'), s: number(a.s), ex };
  if (x.cur && !(Array.isArray(x.cur) && x.cur.length === 2 && x.cur.every(Number.isInteger))) x.cur = null;
  if (x.rest && !(number(x.rest.e) && number(x.rest.n))) delete x.rest;
  return x;
}

export function tidy(b, blank) {
  for (const d in b.days) {
    const x = fix(b.days[d], ['water', 'sleep', 'rest', 'mood']); x.food = x.food.map(food);
    for (const k of ['bed', 'up']) if (x[k] !== undefined && !CLOCK.test(x[k])) delete x[k];
  }
  b.foods = b.foods.map(food);
  b.weights = b.weights.map(w => ({ ...w, kg: number(w.kg) })).filter(w => w.kg);
  b.plans = b.plans.map(p => ({ ...p, id: String(p.id), name: String(p.name), days: p.days.map(Number).filter(n => n >= 0 && n < 7), ex: p.ex.map(x => ({ ...x, name: String(x.name), sets: number(x.sets) || 3, reps: number(x.reps) || 10, kg: number(x.kg) || null })) }));
  b.sessions = b.sessions.map(s => fix({ ...s, id: String(s.id), s: +s.s, e: +s.e, sets: s.sets.map(x => ({ ...set(x), name: String(x.name), reps: number(x.reps) || 0 })) }, ['mins', 'km'])).filter(s => Number.isFinite(s.s) && Number.isFinite(s.e));
  b.active = live(b.active);
  const own = ['kcal', 'protein', 'carbs', 'fat', 'water', 'sleep']; for (const k of own) if (b.settings[k] !== null) b.settings[k] = number(b.settings[k]) ?? blank.settings[k];
  fix(b.settings, ['rest']);
  const m = b.meals; for (const k of ['days', 'people', 'lunch', 'dinner', 'budget']) m[k] = number(m[k]) || blank.meals[k];
  for (const k of ['got', 'ratings']) if (!isObj(m[k])) m[k] = {};
  if (m.home) m.home = (Array.isArray(m.home) ? m.home : []).filter(id => Object.hasOwn(M.INGREDIENTS, id));
  if (m.items) m.items = list(m.items).filter(x => x.id && x.text).map(x => ({ ...x, id: String(x.id), text: String(x.text) }));
  if (m.timers) m.timers = list(m.timers).filter(t => t.id && number(t.end)).map(t => ({ ...fix({ ...t }, ['end', 'mins', 'scale', 'people', 'step'], 1), id: String(t.id) }));
  if (m.plan) m.plan = m.plan.map(d => Object.fromEntries(M.SLOTS.map(s => [s, { id: String(d[s].id), scale: number(d[s].scale) || 1, ...(d[s].lock ? { lock: true } : {}) }])));
  return b;
}
