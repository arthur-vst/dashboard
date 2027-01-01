/* The person's data: its shape, reading, saving and undo. Everything lives in S. */
import { iso, today, uid, hm } from './util.js';
import { takeBack } from './merge.js';
import { isObj, list, number, tidy } from './tidy.js';

export const CAT = { perso: 'Perso', travail: 'Travail', famille: 'Famille', fetes: 'Fêtes' };
export const MARK = { perso: 'P', travail: 'T', famille: 'F', fetes: 'Fê' };

/* The whole shape. Add nothing here without a default: shape() fills gaps from it. */
export const blank = () => ({
  v: 2,
  tasks: [],      // see newTask in parse.js
  habits: [],     // { id, name, days: [weekdays, empty means every day], log: { day: 1 } }
  days: {},       // { day: { water: ml, food: [{ id, name, kcal, protein, carbs, fat, fibre?, meal? }], sleep: minutes, rest: 1-5, mood: 1-5, journal: '', caffeine: [{ id, name, mg, at: 'HH:MM' }] } }
  energy: {},     // { day: 5-100 }
  events: [],     // { s, e, cal, title } from the iPhone calendars, replaced by each import
  calMap: {},     // { calendar name: category }
  plans: [],      // workouts: { id, name, days, ex: [{ name, sets, reps, kg }] }
  sessions: [],   // { id, name, s, e, sets: [{ name, kg, reps }], src?, mins? }
  active: null,   // the workout under way
  weights: [],    // { d, kg }, one per day, in order
  accounts: [],   // { id, name, kind: 'cash' | 'invest', hist: [{ d, v }] }
  subs: [],       // subscriptions: { id, name, price, unit: 'week' | 'month' | 'year', next: day, cat, off?: true }
  pots: [],       // savings goals: { id, name, target, saved, by: day | null }
  goals: [],      // { id, title, why, cat, kind: 'number' | 'steps' | 'habit', unit, from, target, by: day | null, log: [{ d, v }], steps: [{ id, text, done: ms | null }], habit: id, done: ms | null }
  people: [],     // { id, name, born: 'YYYY-MM-DD' | 'MM-DD' | null, every: days | null, seen: day | null, note, gifts: [{ id, text, done }] }
  focus: { active: null, log: [] },   // active: { task: id | null, text, mins, s, left?: ms when paused }, log: [{ d, mins, task, text }]
  foods: [],      // saved foods: { id, name, kcal, protein, carbs, fat, fibre?, n: times used }
  settings: { kcal: null, protein: null, carbs: null, fat: null, water: 2000, sleep: 480, hide: false, dayFrom: 8, dayTo: 22, focus: 25, countries: null, caf: 'typical', bed: null },
  meals: { from: 'today', days: 7, people: 1, lunch: 30, dinner: 35, budget: 45, veg: false, plan: null, start: null, got: {}, ratings: {}, extra: [] },
  lastImport: null, // { at, count, bad: [lines], badCount }
  lastCopy: null
});

/* From the first Desk: Health data becomes ordinary entries, so no day is lost. */
function fromV1(o) {
  const n = { ...o, v: 2, days: {} };
  for (const d in o.days || {}) {
    const x = o.days[d] || {}, h = x.health || {}, y = n.days[d] = {};
    y.food = list(x.food);
    if (['kcal', 'protein', 'carbs', 'fat'].some(k => h[k])) y.food.push({ id: 'h' + d, name: 'From Health', ...Object.fromEntries(['kcal', 'protein', 'carbs', 'fat'].map(k => [k, number(h[k], .5) && Math.round(h[k])])) });
    const water = (number(x.water) || 0) + (number(h.water) || 0); if (water) y.water = Math.round(water);
    const s = number((h.sleep && h.sleep.total) || x.sleep, 1); if (s) y.sleep = Math.round(s);
    if (s && h.sleep && h.sleep.from > 0 && h.sleep.to > h.sleep.from) Object.assign(y, { bed: hm(h.sleep.from), up: hm(h.sleep.to) });
  }
  n.sessions = list(o.sessions).map(s => { const { health, ...r } = s; return health ? { ...r, mins: health.mins } : r; });
  const i = o.lastImport; n.lastImport = i && i.got && i.got.event !== undefined ? { at: i.at, count: i.got.event, bad: [], badCount: 0 } : null;
  return n;
}

/* Turns anything saved earlier, or loaded from a file, into a complete and safe state. Null when it is not Desk data. */
export function shape(o) {
  if (!isObj(o) || (o.v !== 1 && o.v !== 2)) return null;
  if (o.v === 1) o = fromV1(o);
  const b = blank();
  for (const k in b) if (o[k] !== undefined && o[k] !== null && (b[k] === null || (Array.isArray(o[k]) === Array.isArray(b[k]) && typeof o[k] === typeof b[k]))) b[k] = o[k];
  b.v = 2;
  b.settings = Object.assign(blank().settings, isObj(o.settings) ? o.settings : {});
  b.meals = Object.assign(blank().meals, isObj(o.meals) ? o.meals : {});
  return tidy(b, blank(), CAT);
}

const KEY = 'desk.v2', OLD = 'desk.v1';
export let S = blank();
export let demo = false, unreadable = false;
let onFail = () => {};
/* What this window last read or wrote, as saved and as it then stood in S. */
let seen = null, base = null;

/* Never lose something we could not read. */
const putAside = raw => { try { localStorage.setItem('desk.unreadable', raw); } catch (e) { /* full */ } };
const parsed = raw => { try { return shape(JSON.parse(raw)); } catch (e) { return null; } };
export function read() {
  let raw = null;
  try { seen = localStorage.getItem(KEY); raw = seen || localStorage.getItem(OLD); if (!raw) return blank(); } catch (e) { unreadable = true; return blank(); }
  const s = parsed(raw); if (s) return s;
  unreadable = true; putAside(raw);
  return blank();
}
export function start({ sample, fail }) { onFail = fail; demo = !!sample; S = sample ? shape(sample()) : read(); base = JSON.stringify(S); }
/* The shortcut opens Desk in a new window each time, and the older ones stay behind with older data. Takes in what another
   window saved since, keeping what is not saved yet here. True when something changed. */
export function catchUp() {
  if (demo) return false;
  let raw; try { raw = localStorage.getItem(KEY); } catch (e) { return false; }
  if (raw === seen || raw === null) return false;
  const now = parsed(raw); seen = raw; if (!now) { putAside(raw); return false; }
  const was = JSON.parse(base); base = JSON.stringify(now); S = takeBack(now, was, S);
  return true;
}
export function save() {
  if (demo) return true;
  try { catchUp(); const raw = JSON.stringify(S); localStorage.setItem(KEY, raw); seen = base = raw; return true; } catch (e) { onFail(); return false; }
}
export function replace(next) { S = next; }
/* Leaves nothing behind, not even what the first Desk saved. */
export function forget() { S = blank(); if (!demo) for (const k of [OLD, 'desk.v1.unreadable', 'desk.unreadable']) try { localStorage.removeItem(k); } catch (e) { /* blocked */ } }
export const byId = (name, id) => S[name].find(x => x.id === id);
/* A day to write to. Use peek() to only look, so empty days are not created. */
export const dayOf = (d = today()) => { const x = S.days[d] = S.days[d] || {}; x.food = x.food || []; x.water = x.water || 0; return x; };
export const peek = d => S.days[d] || {};
export { uid, iso };
