/* Workouts and body weight. Pure. A set is { kg: number | null, reps }, null meaning body weight. */
import { iso, addDays, monday, plain, parseNum, clamp, num, many, daysBetween } from '../core/util.js';

/* Exercises are the same when their names are, whatever the case, accents or spaces. */
export const exKey = s => plain(s).trim().replace(/\s+/g, ' ');
export const kgText = kg => num(kg, 2) + ' kg';
export const setText = s => s.kg ? `${kgText(s.kg)} x ${s.reps}` : many(s.reps, 'rep');
/* "60 kg x 8, 8, 7; 65 kg x 5" */
export function setsText(sets) {
  const g = [];
  for (const s of sets) { const l = g[g.length - 1], kg = s.kg || null; if (l && l.kg === kg) l.reps.push(s.reps); else g.push({ kg, reps: [s.reps] }); }
  return g.map(x => x.kg ? `${kgText(x.kg)} x ${x.reps.join(', ')}` : x.reps.join(', ') + (x.reps.length === 1 && x.reps[0] === 1 ? ' rep' : ' reps')).join('; ');
}
const better = (a, b) => !b || (a.kg || 0) > (b.kg || 0) || ((a.kg || 0) === (b.kg || 0) && a.reps > b.reps);
export const bestOf = sets => sets.reduce((b, s) => better(s, b) ? s : b, null);
/* Epley. Beyond 12 reps it says little, so nothing is claimed. */
export const oneRep = s => !s.kg || s.reps < 1 || s.reps > 12 ? null : s.reps === 1 ? s.kg : s.kg * (1 + s.reps / 30);

/* ---------- writing exercises as text ---------- */
/* "Bench press 4x8 60kg". Of a range such as 8-12, the top is what to reach. `guess` is true when no sets were found. */
export function readEx(line) {
  const l = line.trim().replace(/^[-•*]\s+/, ''); if (!l) return null;
  const m = l.match(/^(.*?\S)\s+(\d+)\s*[x×*]\s*(\d+)(?:\s*-\s*(\d+))?(?:\s*(?:reps?)?\s*(?:at |à |@)?\s*(\d+(?:[.,]\d+)?)\s*(?:kg|kilos?)?)?$/i);
  return m ? { name: m[1], sets: clamp(+m[2], 1, 20), reps: clamp(+(m[4] || m[3]), 1, 200), kg: parseNum(m[5]) || null } : { name: l, sets: 3, reps: 10, kg: null, guess: true };
}
export const readPlan = text => String(text).split('\n').map(readEx).filter(Boolean).map(({ guess, ...x }) => x);
export const exLine = x => `${x.name} ${x.sets}x${x.reps}${x.kg ? ' ' + x.kg + 'kg' : ''}`;
export const planned = x => `${many(x.sets, 'set')} of ${x.reps}${x.kg ? ', ' + kgText(x.kg) : ''}`;
/* "62,5x8 60x8" or, for body weight, "12 12 10". */
export const setsLine = sets => sets.map(s => s.kg ? `${s.kg}x${s.reps}` : s.reps).join('  ');
/* "60 kg x 8, 8, 7" is also read, as Desk itself writes it: after a comma, a lone number keeps the weight before it. */
export function readSets(text) {
  text = String(text); let kg = null, end = 0; const out = [];
  for (const m of text.matchAll(/(?:(\d+(?:[.,]\d+)?)\s*(?:kg)?\s*[x×*]\s*)?(\d+)/gi)) {
    kg = m[1] ? parseNum(m[1]) || null : /^\s*,\s*$/.test(text.slice(end, m.index)) ? kg : null; end = m.index + m[0].length;
    if (+m[2] > 0) out.push({ kg, reps: +m[2] });
  }
  return out;
}

/* ---------- looking back ---------- */
export const inOrder = S => S.sessions.slice().sort((a, b) => b.s - a.s);
export const minsOf = s => s.mins || Math.round((s.e - s.s) / 6e4);
/* The sets of a session by exercise, in the order they were done. */
export function byExercise(sets) {
  const g = new Map();
  for (const s of sets) { const k = exKey(s.name); if (!g.has(k)) g.set(k, { name: s.name, sets: [] }); g.get(k).sets.push(s); }
  return [...g.values()];
}
/* Every time an exercise was done, newest first: [{ id, d, sets }] */
export const historyOf = (S, name) => { const k = exKey(name); return inOrder(S).map(s => ({ id: s.id, d: iso(s.s), sets: s.sets.filter(x => exKey(x.name) === k) })).filter(h => h.sets.length); };
/* Every exercise known from sessions and plans, last done first. */
export function exercises(S) {
  const m = new Map();
  for (const s of inOrder(S)) for (const x of s.sets) { const k = exKey(x.name), o = m.get(k) || { name: x.name, times: 0, last: iso(s.s), best: null, in: null }; if (o.in !== s.id) { o.times++; o.in = s.id; } if (better(x, o.best)) o.best = x; m.set(k, o); }
  for (const p of S.plans) for (const x of p.ex) if (!m.has(exKey(x.name))) m.set(exKey(x.name), { name: x.name, times: 0, last: null, best: null });
  return [...m.values()].map(({ in: _, ...o }) => o);
}
export const planFor = (S, name) => { for (const p of S.plans) { const x = p.ex.find(x => exKey(x.name) === exKey(name)); if (x) return x; } return null; };
/* One point per day for the chart: 'kg' heaviest, 'max' estimated one-rep max, 'reps' most repetitions. */
export function pointsOf(history, kind) {
  const m = {};
  for (const h of history) for (const s of h.sets) { const v = kind === 'kg' ? s.kg : kind === 'max' ? oneRep(s) : s.reps; if (v) m[h.d] = Math.max(m[h.d] || 0, Math.round(v * 10) / 10); }
  return Object.keys(m).sort().map(d => ({ d, v: m[d] }));
}

/* ---------- the next step ---------- */
/* What to do next: { kg, reps, up, why }, or null when it was never done. ex: { name, sets, reps }.
   Heavier by 2.5 kg, or by 1 kg below 20 kg where 2.5 would be a big jump. Without weight, one more rep. */
export function suggest(S, ex) {
  const h = historyOf(S, ex.name)[0]; if (!h) return null;
  const goal = ex.reps || Math.max(...h.sets.map(s => s.reps)), n = Math.max(ex.sets || 1, h.sets.length), top = Math.max(...h.sets.map(s => s.kg || 0));
  const up = h.sets.length >= (ex.sets || 1) && h.sets.every(s => s.reps >= goal), all = n === 1 ? 'The set' : n === 2 ? 'Both sets' : `All ${n} sets`;
  if (up) return { kg: top ? top + (top < 20 ? 1 : 2.5) : null, reps: top ? goal : Math.min(...h.sets.map(s => s.reps)) + 1, up, why: `${all} reached ${goal} last time.` };
  return { kg: top || null, reps: goal, up, why: `Same again until ${all.replace(/^[A-Z]/, c => c.toLowerCase())} ${n === 1 ? 'reaches' : 'reach'} ${goal}.` };
}
/* A workout to tick off, filled in from last time. */
export const newActive = (S, name, ex, now) => ({ name, s: now, note: '', ex: ex.map(x => liveEx(S, x)) });
export function liveEx(S, x) {
  const h = historyOf(S, x.name)[0], last = h ? h.sets : [];
  return { name: x.name, goal: x.reps, sets: Array.from({ length: x.sets }, (_, j) => { const l = last[j] || last[last.length - 1]; return { kg: l ? l.kg || null : x.kg || null, reps: l ? l.reps : x.reps, done: false }; }) };
}
/* The set to do after set j of exercise i: this exercise first, then the ones below, then what was skipped. */
export function nextSet(a, i = 0, j = -1) {
  const n = a.ex.length, at = (k, from = 0) => { const s = a.ex[k].sets, f = s.findIndex((x, q) => q >= from && !x.done); return f < 0 ? null : [k, f]; };
  if (!n) return null;
  let r = at(i, j + 1); for (let k = 0; k < n && !r; k++) r = at((i + k) % n);
  return r;
}
export const setsLeft = a => a.ex.reduce((n, x) => n + x.sets.filter(s => !s.done).length, 0);
/* The line to show when a set beats everything before it, or null. Needs something earlier to beat. */
export function record(S, a, i, j) {
  const x = a.ex[i], me = x.sets[j], old = historyOf(S, x.name).flatMap(h => h.sets), was = bestOf(old); if (!was) return null;
  const others = a.ex.filter(y => exKey(y.name) === exKey(x.name)).flatMap(y => y.sets).filter(s => s !== me && s.done);
  return better(me, bestOf(old.concat(others))) ? `Your best yet: ${setText(me)}. Before: ${setText(was)}.` : null;
}
/* Forgetting to press Finish should not make a workout last all night. */
export function finished(a, now, id) {
  const sets = a.ex.flatMap(x => x.sets.filter(s => s.done).map(s => ({ name: x.name, kg: s.kg || null, reps: s.reps || x.goal || 1 }))), last = Math.max(0, ...a.ex.flatMap(x => x.sets.map(s => s.done && s.at || 0)));
  const note = (a.note || '').trim();
  return { id, name: a.name, s: a.s, e: last && now - last > 20 * 6e4 ? Math.max(a.s, last) : now, sets, ...(note ? { note } : {}) };
}

/* ---------- plates ---------- */
export const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
/* The plates for one side. `total` is what they really make: the closest below when `exact` is false. */
export function plates(target, bar) {
  if (target < bar) return { side: [], total: bar, exact: false, below: true };
  let left = (target - bar) / 2; const side = [];
  for (const p of PLATES) while (left >= p - 1e-9) { side.push(p); left -= p; }
  const total = bar + 2 * side.reduce((a, b) => a + b, 0);
  return { side, total, exact: Math.abs(total - target) < 1e-6, below: false };
}

/* ---------- weeks ---------- */
/* [{ d: Monday, sets, days }], oldest first */
export function weeks(S, today, n = 8) {
  const first = addDays(monday(today), -7 * (n - 1)), out = Array.from({ length: n }, (_, i) => ({ d: addDays(first, 7 * i), sets: 0, on: new Set() }));
  for (const s of S.sessions) { const w = out[Math.floor(daysBetween(first, iso(s.s)) / 7)]; if (w) { w.sets += s.sets.length; w.on.add(iso(s.s)); } }
  return out.map(w => ({ d: w.d, sets: w.sets, days: w.on.size }));
}
/* Weeks in a row with a workout. This week only counts once there is one, and does not break the row before that. */
export function weeksInRow(S, today) {
  const on = new Set(S.sessions.map(s => monday(iso(s.s)))); let w = monday(today), n = 0;
  if (!on.has(w)) w = addDays(w, -7);
  for (; on.has(w); w = addDays(w, -7)) n++;
  return n;
}

/* ---------- body weight ---------- */
const mean = l => l.length ? l.reduce((n, x) => n + x.kg, 0) / l.length : null;
const between = (w, a, z) => w.filter(x => x.d >= a && x.d <= z);
/* The average of the 7 days ending on each day that has an entry. */
export const average7 = weights => weights.map(w => ({ d: w.d, v: mean(between(weights, addDays(w.d, -6), w.d)) }));
/* The 7-day average now against the one 30 days earlier. Null when either is missing or the last entry is old. */
export function change30(weights, today) {
  const now = mean(between(weights, addDays(today, -6), today)), then = mean(between(weights, addDays(today, -36), addDays(today, -30)));
  return now === null || then === null ? null : now - then;
}
export const putWeight = (weights, d, kg) => weights.filter(w => w.d !== d).concat({ d, kg }).sort((a, b) => a.d.localeCompare(b.d));
