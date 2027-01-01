/* What was eaten, the meal plan around the original planner, the shopping list and cooking times. Pure: takes S, never touches the page. */
import { plain, addDays, day, uid, pos, daysBetween } from '../core/util.js';
import * as M from './meals.js';
import { close } from './estimate.js';

export const MACROS = { protein: 'Protein', carbs: 'Carbs', fat: 'Fat' };
const r1 = n => Math.round(n * 10) / 10;
const known = v => v !== null && v !== undefined;

/* ---------- foods ---------- */
/* Something that can be eaten: { key, name, kcal, protein, carbs, fat, g: grams these figures are for | null, meal?: recipe id }.
   The key finds it again: s: saved food, r: recipe, i: ingredient, e: an entry of an earlier day. */
/* Fibre is kept only where it is known: recipes, ingredients and the planner do not have it. */
export const FIGURES = [...M.KEYS, 'fibre'];
const values = o => ({ ...Object.fromEntries(M.KEYS.map(k => [k, known(o[k]) ? o[k] : null])), ...(known(o.fibre) ? { fibre: o.fibre } : {}) });
const saved = f => ({ key: 's:' + f.id, name: f.name, ...values(f), g: f.g || null });
const ofRecipe = r => ({ key: 'r:' + r.id, name: r.name, ...values(M.computeTotals(r)), g: null, meal: r.id, fr: true });
const ofIngredient = id => { const i = M.INGREDIENTS[id]; return { key: 'i:' + id, name: i.name, kcal: i.kcal100, protein: i.protein100, carbs: i.carbs100, fat: i.fat100, g: 100, fr: true }; };
const ofEntry = (d, f) => ({ key: `e:${d}:${f.id}`, name: f.name, ...values(f), g: f.g || null, ...(f.meal ? { meal: f.meal } : {}) });
export function foodAt(S, key) {
  const kind = key.slice(0, 2), id = key.slice(2);
  if (kind === 's:') { const f = S.foods.find(x => x.id === id); return f ? saved(f) : null; }
  if (kind === 'r:') { const r = recipes(S).find(x => x.id === id); return r ? ofRecipe(r) : null; }
  if (kind === 'i:') return Object.hasOwn(M.INGREDIENTS, id) ? ofIngredient(id) : null;
  const d = id.slice(0, 10), f = ((S.days[d] || {}).food || []).find(x => x.id === id.slice(11));
  return f ? ofEntry(d, f) : null;
}
/* An entry for a day, `x` times the food. Unknown macros stay unknown. */
export const entry = (f, x = 1) => ({ id: uid(), name: f.name, ...Object.fromEntries(M.KEYS.map(k => [k, known(f[k]) ? k === 'kcal' ? Math.round(f[k] * x) : r1(f[k] * x) : null])), ...(known(f.fibre) ? { fibre: r1(f.fibre * x) } : {}), ...(f.g ? { g: r1(f.g * x) } : {}), ...(f.meal ? { meal: f.meal } : {}) });

/* Total of a macro on a day, and how many entries do not say. v is null when none does. */
export function macroOf(S, d, k) {
  const f = (S.days[d] || {}).food || [], has = f.filter(x => known(x[k]));
  return { v: has.length ? has.reduce((n, x) => n + x[k], 0) : null, missing: f.length - has.length };
}
/* The mean over the `n` days before `d`, counting only days with something recorded. That day itself is unfinished. */
export function averageOf(read, d, n = 7) {
  const v = Array.from({ length: n }, (_, i) => read(addDays(d, i - n))).filter(known);
  return { v: v.length ? v.reduce((a, b) => a + b, 0) / v.length : null, days: v.length };
}

/* Foods of the last two months, newest first, one per name, with how often each was eaten. */
export function eatenBefore(S, today, days = 60) {
  const seen = new Map();
  for (let i = 0; i <= days; i++) {
    const d = addDays(today, -i);
    for (const f of ((S.days[d] || {}).food || []).slice().reverse()) {
      if (!f.name || f.name === 'Calories' || f.name === 'From Health') continue;
      const k = plain(f.name), was = seen.get(k);
      if (was) was.n++; else seen.set(k, { ...ofEntry(d, f), n: 1 });
    }
  }
  return [...seen.values()];
}
/* The ones eaten most often, for one tap. */
export const usual = (S, today, n = 6) => eatenBefore(S, today, 30).filter(f => f.n > 1).sort((a, b) => b.n - a.n).slice(0, n);

/* "banane 105" has calories, "150 g riz" a weight, "2 oeufs" a count, "250" is only calories. */
export function readFood(q) {
  let name = ' ' + q.trim().replace(/\s+/g, ' ') + ' ', g = null, kcal = null, n = null;
  const take = (re, fn) => { const m = name.match(re); if (m) { fn(pos(m[1])); name = name.replace(m[0], ' '); return true; } return false; };
  /* "1 200" is one number when a unit follows or when it stands alone. */
  const N = '\\s([1-9]\\d? \\d{3}|\\d+(?:[.,]\\d+)?)';
  take(new RegExp(N + '\\s?(?:g|gr|grammes?)(?=\\s)', 'i'), v => { g = v; });
  take(new RegExp(N + '\\s?k?cals?(?=\\s)', 'i'), v => { kcal = v; });
  if (g === null && kcal === null) take(/^\s([1-9]\d? \d{3})\s$/, v => { kcal = v; });
  if (g === null && kcal === null) take(/\s(\d+(?:[.,]\d+)?)(?=\s*$)/, v => { if (v < 20) n = v; else kcal = v; }) || take(/^\s(\d+(?:[.,]\d+)?)(?=\s)/, v => { if (v < 20) n = v; else kcal = v; });
  name = name.trim();
  if (!name && n !== null) { kcal = n; n = null; }
  return { name: name && name[0].toUpperCase() + name.slice(1), g, kcal, n };
}
/* How well a name matches: 0 starts with it, 1 a word starts with it, 2 contains it, -1 not at all. */
function match(name, q) {
  const n = plain(name), words = plain(q).split(/\s+/).filter(Boolean).map(w => w.length > 3 ? w.replace(/s$/, '') : w);
  if (!words.length || !words.every(w => n.includes(w))) return -1;
  return n.startsWith(words[0]) ? 0 : words.every(w => (' ' + n.replace(/[^\p{L}\d]+/gu, ' ')).includes(' ' + w)) ? 1 : 2;
}
/* Everything that fits what is typed: { typed: the reading of it, yours, recipes, ingredients }. Items carry x when an amount was typed. */
export function findFood(S, q, today) {
  const typed = readFood(q), egg = 'i:oeufs';
  const amount = f => { const x = typed.g !== null ? f.g ? typed.g / f.g : null : typed.n !== null && (f.key === egg || f.key[0] !== 'i') ? f.key === egg ? typed.n / 2 : typed.n : null; return x ? { ...f, x } : f; };
  const pick = (list, n) => list.map(f => ({ f, s: Math.max(match(f.name, q), typed.name ? match(f.name, typed.name) : -1) })).filter(a => a.s >= 0).sort((a, b) => a.s - b.s || (b.f.n || 0) - (a.f.n || 0)).slice(0, n).map(a => amount(a.f));
  const own = S.foods.map(f => ({ ...saved(f), n: f.n || 0 })), names = new Set(own.map(f => plain(f.name)));
  const recipeNames = new Set(recipes(S).map(r => plain(r.name)));
  return {
    typed,
    yours: pick(own.concat(eatenBefore(S, today).filter(f => !names.has(plain(f.name)) && !recipeNames.has(plain(f.name)))), 12),
    recipes: pick(recipes(S).map(ofRecipe), 8), ingredients: pick(Object.keys(M.INGREDIENTS).map(ofIngredient), 8)
  };
}
/* Foods of the table in dishes.js, for 100 g as eaten, found by any of their words. */
export const common = (table, name) => { const f = table.find(x => x.name === name); return f ? { key: 't:' + f.name, name: f.name, ...values(f), g: 100, serving: f.portion } : null; };
/* Ingredients of the recipes that the table already has, dry. */
export const TWICE = ['riz', 'pates', 'patesPoisChiche', 'quinoa', 'lentilles', 'haricotsRouges', 'poisChiches'].map(i => 'i:' + i);
/* The food itself comes before dishes made with it: "tomate" finds tomatoes, then tomato sauce. `as` is the word that fitted when the name does not show it. */
const bare = s => plain(s).split(/[^\p{L}\d]+/u).filter(w => w && !/^(?:de|du|des|d|l|la|le|les|a|au|aux|of|the)$/.test(w)).map(w => w.length > 3 ? w.replace(/(?<=o)es$|[sx]$/, '') : w);
export function findCommon(table, q, n = 8) {
  const want = bare(q); if (!want.length) return [];
  const rank = test => table.map(f => {
    let s = 99, as = '';
    for (const [i, w] of [...f.words, f.name].entries()) { const have = bare(w), v = test(have); if (v === null) continue; const at = v * 10 + Math.min(i, 9); if (at < s) { s = at; as = w; } }
    return { f, s, as };
  }).filter(a => a.s < 99).sort((a, b) => a.s - b.s);
  let l = rank(have => have.join(' ') === want.join(' ') ? 0 : !want.every(w => have.some(h => h.startsWith(w))) ? null : have[0].startsWith(want[0]) ? have.length === 1 ? 1 : 2 : 3);
  if (!l.length && want.length === 1 && want[0].length > 3) l = rank(have => have.length === 1 && close(want[0], have[0]) ? 0 : null);
  /* Rice and the like: the dry one goes with the cooked one, before it, unless the cooked one was asked for. */
  if (!want.some(w => /^(?:cuit|cook)/.test(w))) for (const c of l.filter(a => a.f.dry)) {
    const dry = l.find(a => a.f.name === c.f.dry) || { f: table.find(f => f.name === c.f.dry) }; l = l.filter(a => a !== dry); l.splice(l.indexOf(c), 0, { ...dry, as: c.as });
  }
  return l.slice(0, n).map(a => ({ ...common(table, a.f.name), ...(a.as.includes(' ') || plain(a.f.name).includes(bare(a.as)[0]) ? {} : { as: a.as }) }));
}
/* Shown before anything is typed. */
export const BASICS = ['Banana', 'Apple', 'Eggs', 'Rice, dry', 'Rice, cooked', 'Pasta, dry', 'Pasta, cooked', 'Potatoes', 'Chicken breast', 'Bread', 'Yogurt', 'Cheese', 'Milk', 'Salad with dressing'];
export const mostUsed = S => S.foods.slice().sort((a, b) => (b.n || 0) - (a.n || 0) || a.name.localeCompare(b.name)).map(saved);
/* Counts the use of a saved food that was just eaten. */
export function countUse(S, name) { const f = S.foods.find(x => plain(x.name) === plain(name)); if (f) f.n = (f.n || 0) + 1; }
/* Saves a food, or refreshes the one that has this name. */
export function remember(S, f) {
  const o = { name: f.name, ...values(f), ...(f.g ? { g: f.g } : {}) }, was = S.foods.find(x => plain(x.name) === plain(f.name));
  if (was) { delete was.g; delete was.fibre; Object.assign(was, o); } else S.foods.push({ id: uid(), ...o, n: 0 });
}

/* ---------- the plan ---------- */
export const recipes = S => M.RECIPES.concat(S.meals.extra);
export const recipeOf = (S, id) => recipes(S).find(r => r.id === id) || { id, name: 'Deleted recipe', items: [], steps: [] };
export const goalsOf = S => Object.fromEntries(M.KEYS.map(k => [k, S.settings[k] || M.PRESETS.maintain[k]]));
const targetsOf = S => M.targets(goalsOf(S), S.meals.lunch, S.meals.dinner);
const pool = S => recipes(S).filter(r => !S.meals.veg || r.veg);
const both = f => Object.fromEntries(M.SLOTS.map(s => [s, f(s)]));
/* Stored days hold ids; the planner wants whole recipes. */
export const fullPlan = S => (S.meals.plan || []).map(d => both(s => ({ recipe: recipeOf(S, d[s].id), scale: d[s].scale, ...(d[s].lock ? { lock: true } : {}) })));
const slimDay = (d, was) => both(s => ({ id: d[s].recipe.id, scale: d[s].scale, ...(was && was[s].lock && was[s].id === d[s].recipe.id ? { lock: true } : {}) }));
/* Which day of the plan a date is, or -1. */
export function planIndex(S, d) { const m = S.meals; if (!m.plan) return -1; const i = daysBetween(m.start, d); return i >= 0 && i < m.plan.length ? i : -1; }
export const plannedOn = (S, d) => { const i = planIndex(S, d); return i < 0 ? null : fullPlan(S)[i]; };
export const firstDay = (from, today) => addDays(today, from === 'tomorrow' ? 1 : from === 'monday' ? (8 - day(today).getDay()) % 7 || 7 : 0);

/* Where kept meals go in a plan that starts on `start`: on their own date, or on the same weekday when the old plan is over. */
export function keptMeals(S, start) {
  const m = S.meals, out = [];
  if (!m.plan) return out;
  const over = start > addDays(m.start, m.plan.length - 1);
  m.plan.forEach((d, i) => M.SLOTS.forEach(s => {
    if (!d[s].lock) return;
    const n = daysBetween(start, addDays(m.start, i)), at = over ? (n % 7 + 7) % 7 : n, r = recipeOf(S, d[s].id);
    if (at >= 0 && at < m.days && r.items.length && (!m.veg || r.veg) && !out.some(k => k.at === at && k.s === s)) out.push({ at, s, recipe: r, scale: d[s].scale });
  }));
  return out;
}
/* Plans again with the settings in S.meals. Kept meals stay, and the meal beside each is chosen to fit it. */
export function planAgain(S, start) {
  const m = S.meals, t = targetsOf(S), kept = keptMeals(S, start), ids = new Set(kept.map(k => k.recipe.id));
  /* With most recipes kept, too few others are left to plan with, so all of them are used again. */
  const others = pool(S).filter(r => !ids.has(r.id));
  const p = M.pickPlan(others.length > 1 ? others : pool(S), t.lunch, t.dinner, m.budget, m.people, m.days, m.ratings);
  for (const k of kept) p[k.at][k.s] = { recipe: k.recipe, scale: k.scale };
  for (const i of new Set(kept.map(k => k.at))) {
    const l = kept.filter(k => k.at === i); if (l.length > 1) continue;
    p[i] = M.swapMeal(pool(S), p, i, l[0].s === 'lunch' ? 'dinner' : 'lunch', t, m.budget, m.people, m.ratings);
  }
  m.plan = p.map((d, i) => { const x = slimDay(d); for (const k of kept) if (k.at === i) x[k.s].lock = true; return x; });
  m.start = start; m.got = {};
}
/* Something already bought stays ticked unless the new menu needs more of it. */
export function swapSlot(S, i, s, skip = []) {
  const m = S.meals, need = () => Object.fromEntries(M.shopping(fullPlan(S), m.people).map(x => [x.id, x.qty])), before = need();
  m.plan[i] = slimDay(M.swapMeal(pool(S), fullPlan(S), i, s, targetsOf(S), m.budget, m.people, m.ratings, skip), m.plan[i]);
  const after = need(); for (const k in m.got) if (!after[k] || after[k] > before[k] + 1) delete m.got[k];
}

/* ---------- shopping ---------- */
/* In the order of a French supermarket. */
export const AISLES = {
  'Fruits et légumes': ['pdt', 'tomates', 'courgette', 'concombre', 'oignon', 'ail', 'carotte', 'brocoli', 'chouFleur', 'chouKale', 'chouBlanc', 'courgeButternut', 'epinards', 'salade', 'poivron', 'champignons'],
  'Viande et poisson': ['poulet', 'pouletCuisse', 'boeuf', 'dinde', 'porcTravers', 'saucisse', 'lardons', 'jambon', 'saumon', 'cabillaud', 'crevettes'],
  'Crèmerie': ['oeufs', 'lait', 'beurre', 'cremeFraiche', 'fromageBlanc', 'yaourtGrec0', 'fromageRape', 'fromageCottage', 'ricotta', 'mozzarella', 'parmesan', 'feta'],
  'Épicerie': ['riz', 'pates', 'patesPoisChiche', 'quinoa', 'lentilles', 'haricotsRouges', 'poisChiches', 'thon', 'laitCoco', 'olives', 'cornichons', 'huile', 'vinaigre', 'mayonnaise', 'sauceBBQ', 'beurreCacahuete'],
  'Boulangerie': ['pain']
};
export const aisleOf = id => Object.keys(AISLES).find(a => AISLES[a].includes(id)) || 'Épicerie';
/* [{ aisle, items }], aisles without anything left out. */
export const byAisle = items => Object.keys(AISLES).map(aisle => ({ aisle, items: items.filter(x => aisleOf(x.id) === aisle) })).filter(a => a.items.length);
/* The list split into what to buy, what is in the basket and what is at home. `sum` is what the shop will cost. */
export function shoppingList(S) {
  const m = S.meals, all = M.shopping(fullPlan(S), m.people), home = new Set(m.home || []), extra = m.items || [];
  const buy = all.filter(x => !home.has(x.id));
  return { open: buy.filter(x => !m.got[x.id]), got: buy.filter(x => m.got[x.id]), home: all.filter(x => home.has(x.id)), extra: extra.filter(x => !x.done), extraGot: extra.filter(x => x.done), sum: buy.reduce((n, x) => n + x.price, 0) };
}
export function shoppingText(S) {
  const l = shoppingList(S), blocks = byAisle(l.open).map(a => a.aisle + '\n' + a.items.map(x => `- ${x.name}: ${M.quantity(x.id, x.qty, Math.ceil)}`).join('\n'));
  if (l.extra.length) blocks.push('Autres\n' + l.extra.map(x => '- ' + x.text).join('\n'));
  return blocks.join('\n\n');
}
/* Recipes by how much of them is at home: most covered first, then fewest things to buy. */
export function cookable(list, home) {
  const has = new Set(home);
  return list.map(recipe => { const ids = [...new Set(recipe.items.map(x => x[0]))], missing = ids.filter(i => !has.has(i)); return { recipe, missing, share: ids.length ? 1 - missing.length / ids.length : 0 }; })
    .filter(x => x.share > 0).sort((a, b) => b.share - a.share || a.missing.length - b.missing.length || a.recipe.name.localeCompare(b.recipe.name, 'fr'));
}

/* ---------- cooking times ---------- */
/* Times in a French step: "8-10 min" gives { from: 8, to: 10 }, "1 h 30" gives 90. */
export function timesIn(text) {
  const out = [], N = '(\\d+(?:[.,]\\d+)?)', re = new RegExp(`(\\d+)\\s?h(?:eures?)?\\s?(\\d\\d)?(?![\\p{L}\\d])|${N}(?:\\s?(?:-|–|à|ou)\\s?${N})?\\s?(?:min(?:utes?)?|mn)(?![\\p{L}])`, 'giu');
  for (const m of text.matchAll(re)) {
    const from = m[1] ? +m[1] * 60 + +(m[2] || 0) : pos(m[3]), to = m[4] ? pos(m[4]) : from;
    if (from > 0 && from <= 1440 && !out.some(t => t.from === from && t.to === to)) out.push({ from, to: Math.max(from, to) });
  }
  return out;
}
/* Timers are the moment they end, so they stay right while the phone sleeps. Finished ones stay an hour. */
export const liveTimers = (S, now) => (S.meals.timers || []).filter(t => t.end > now - 36e5).sort((a, b) => a.end - b.end);
export const clock = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), p = n => String(n).padStart(2, '0'); return (h ? h + ':' + p(Math.floor(s % 3600 / 60)) : Math.floor(s / 60)) + ':' + p(s % 60); };
