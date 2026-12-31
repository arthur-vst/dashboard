/* Lunch and dinner planned to the goals, the shopping list, recipes and cooking. The planner itself is the person's own, in logic/meals.js. */
import { S, dayOf, peek } from '../core/store.js';
import { $, $$, ui, on, onForm, onInput, page, card, finder, sample, go, stay, commit, change, toast, open, close, sheet, dock, share, field, area, radios, check, danger, tick, row, ul, section, link, empty, fold, meter, esc, uid } from '../core/ui.js';
import { today, addDays, num, many, pos, parseNum, plain, near, longDay, dt, clamp, euro } from '../core/util.js';
import * as M from '../logic/meals.js';
import * as F from '../logic/food.js';
import { bodyPart } from './body.js';

const SLOT = { lunch: 'Lunch', dinner: 'Dinner' }, FROM = { today: 'Today', tomorrow: 'Tomorrow', monday: 'Next Monday' };
const fr = s => `<span lang="fr">${esc(s)}</span>`, facts = t => `${num(t.kcal)} kcal, ${num(t.protein)} g protein, ${euro(t.price)}`;
const budget = n => euro(n, n % 1 ? 2 : 0), toMeals = () => go('body', { id: 'meals' });
/* Meals already swapped away in this visit, so swapping walks through new ones. Never saved. */
let skip = {};

/* ---------- counting as eaten ---------- */
const hasEaten = (d, id) => (peek(d).food || []).some(f => f.meal === id);
function eat(d, r, scale) {
  if (hasEaten(d, r.id)) change('Not counted any more', () => { const x = dayOf(d); x.food = x.food.filter(f => f.meal !== r.id); });
  else { const t = M.computeTotals(r, scale); change(`${r.name} counted, ${num(t.kcal)} kcal`, () => { dayOf(d).food.push(F.entry({ ...t, name: r.name, meal: r.id })); }); }
}
const recipeBtn = (r, scale, from = 'body') => `data-a="recipe-open" data-id="${esc(r.id)}" data-scale="${scale}" data-from="${from}"`;
/* The planned meals of a day with a round tick to count each as eaten, or '' when nothing is planned. */
export function mealTicks(d) {
  const p = F.plannedOn(S, d); if (!p) return '';
  return ul(M.SLOTS.map(s => { const { recipe: r, scale } = p[s]; return row(recipeBtn(r, scale), fr(r.name), `${SLOT[s]}, ${num(M.computeTotals(r, scale).kcal)} kcal`, '', { left: r.items.length ? tick('meal-eat', `${d},${s}`, hasEaten(d, r.id), `${SLOT[s]} eaten: ${r.name}`) : '' }); }));
}
on('meal-eat', b => { const [d, s] = b.dataset.id.split(','), p = F.plannedOn(S, d); if (p) eat(d, p[s].recipe, p[s].scale); });
card(60, () => { const l = mealTicks(today()); return l && section('Meals', l, link('data-a="go" data-page="body" data-id="meals"', 'All meals')); });

/* ---------- the Meals part of Body ---------- */
bodyPart('meals', () => {
  const m = S.meals, t = today(), g = F.goalsOf(S), l = F.shoppingList(S), left = l.open.length + l.extra.length;
  const more = `<section>${ul([row('data-a="go" data-page="shopping"', 'Shopping list', left ? many(left, 'thing') + ' to buy' : m.plan ? 'Everything is in the basket' : 'Add what you need', m.plan ? euro(l.sum) : ''), row('data-a="go" data-page="recipes"', 'Recipes', 'Browse them or add your own', num(F.recipes(S).length)), row('data-a="go" data-page="pantry"', 'What can I cook?', 'From what you have at home')])}</section>`;
  if (!m.plan) return `<section class="panel"><h2>Plan your meals</h2><p class="gap1">Lunch and dinner for up to seven days, sized to your goals and your budget, with the shopping list.</p><button class="btn main gap1" data-a="plan-open">Plan my meals</button></section>${more}`;
  const p = F.fullPlan(S), i = clamp(ui.meal ?? Math.max(0, F.planIndex(S, t)), 0, p.length - 1), d = addDays(m.start, i), last = addDays(m.start, p.length - 1), one = M.average([p[i]]), avg = M.average(p);
  return `<section>${last < t ? `<div class="panel plan-over"><p>This plan ended on ${longDay(last)}.</p><div class="row wrap gap1"><button class="btn main" data-a="plan-open">Plan the next days</button><button class="btn" data-a="plan-repeat">Repeat it</button></div></div>` : ''}
  <div class="mealdays">${p.map((_, j) => { const x = addDays(m.start, j); return `<button data-a="meal-day" data-id="${j}" aria-pressed="${j === i}" aria-label="${longDay(x)}">${dt(x, { weekday: 'short' })}<b>${+x.slice(8)}</b></button>`; }).join('')}</div>
  <h2 class="gap2">${d === t ? 'Today' : longDay(d)}</h2>${ul(M.SLOTS.map(s => mealItem(p[i][s], i, s, d)))}</section>
  ${section('That day against your goals', `<p><span class="num inl">${num(one.kcal)}<span class="unit"> kcal</span></span> <span class="soft">of ${num(g.kcal)}</span></p>${meter(one.kcal, g.kcal)}<div class="macros">${Object.keys(F.MACROS).map(k => `<div><span class="soft small">${F.MACROS[k]}</span><span class="num">${num(one[k])}<span class="unit"> g</span></span><span class="soft small">of ${num(g[k])} g</span>${meter(one[k], g[k])}</div>`).join('')}</div><p class="soft small gap2">Average over the plan: ${num(avg.kcal)} kcal, ${num(avg.protein)} g protein, ${num(avg.carbs)} g carbs, ${num(avg.fat)} g fat a day.</p>`)}
  ${more}<div class="row wrap gap2"><button class="btn" data-a="plan-open">Plan again</button>${last < t ? '' : '<button class="btn" data-a="plan-repeat">Repeat this plan</button>'}</div>
  <p class="soft small gap1">A kept meal stays when you plan again. Prices and nutrition are averages, not live store prices.</p>`;
});
function mealItem({ recipe: r, scale, lock }, i, s, d) {
  const id = `${i},${s}`, done = hasEaten(d, r.id);
  return `<li class="mealitem"><button class="tap row" ${recipeBtn(r, scale)}><span class="grow"><span class="line2">${SLOT[s]}</span><span class="t1">${fr(r.name)}</span><span class="line2">${facts(M.computeTotals(r, scale))}</span></span><i class="chev" aria-hidden="true"></i></button>
  <span class="chips">${d <= today() && r.items.length ? `<button class="chip" data-a="meal-eat" data-id="${d},${s}" aria-pressed="${done}" aria-label="${SLOT[s]} eaten">${done ? 'Eaten' : 'Mark eaten'}</button>` : ''}${lock ? '' : `<button class="chip" data-a="meal-swap" data-id="${id}" aria-label="Swap ${s}">Swap</button>`}<button class="chip" data-a="meal-lock" data-id="${id}" aria-pressed="${!!lock}" aria-label="Keep ${s} when planning again">${lock ? 'Kept' : 'Keep'}</button></span></li>`;
}
on('meal-day', b => { ui.meal = +b.dataset.id; stay({}); });
on('meal-swap', b => { const [i, s] = b.dataset.id.split(','), seen = skip[b.dataset.id] = skip[b.dataset.id] || []; seen.push(S.meals.plan[i][s].id); change(SLOT[s] + ' swapped, portions refitted', () => F.swapSlot(S, +i, s, seen)); });
on('meal-lock', b => { const [i, s] = b.dataset.id.split(','); commit(() => { const x = S.meals.plan[i][s]; if (x.lock) delete x.lock; else x.lock = true; }); });

/* ---------- planning ---------- */
const LIMITS = { kcal: ['Calories', 1200, 4500], protein: ['Protein', 30, 300], carbs: ['Carbs', 0, 600], fat: ['Fat', 20, 200], days: ['Days', 3, 7], people: ['People', 1, 10], lunch: ['The lunch share', 10, 90], dinner: ['The dinner share', 10, 90], budget: ['The budget', 5, 800] };
const macroCheck = v => { const sum = v.protein * 4 + v.carbs * 4 + v.fat * 9, off = v.kcal ? Math.round((sum / v.kcal - 1) * 100) : 0; return `<span class="${Math.abs(off) > 5 ? 'down' : 'soft'}">Protein, carbs and fat add up to ${num(sum)} kcal${off ? `, ${Math.abs(off)}% ${off > 0 ? 'above' : 'below'} your calories` : ', which matches'}.</span>`; };
const typedGoals = () => Object.fromEntries(M.KEYS.map(k => [k, pos(sheet.querySelector(`[name=${k}]`).value) || 0]));
const presetOf = g => Object.keys(M.PRESETS).find(k => M.KEYS.every(x => M.PRESETS[k][x] === g[x]));
const showGoals = () => { const g = typedGoals(), on = presetOf(g); $('#mcheck').innerHTML = macroCheck(g); $$('[data-a=plan-preset]', sheet).forEach(x => x.setAttribute('aria-pressed', x.dataset.id === on)); };
function newMenu(msg, fn) { change(msg, fn); skip = {}; ui.meal = null; toMeals(); }
on('plan-open', () => {
  const m = S.meals, g = F.goalsOf(S), on = presetOf(g), kept = (m.plan || []).flatMap(d => M.SLOTS.filter(s => d[s].lock)).length, n = (label, k) => field(label, k, m[k], 'inputmode="numeric"');
  open({ title: 'Plan my meals', html: `<div data-i="plan-goals"><div class="f"><span>Daily goals</span><div class="chips">${Object.keys(M.PRESETS).map(k => `<button type="button" class="chip" data-a="plan-preset" data-id="${k}" aria-pressed="${k === on}">${M.PRESETS[k].label}</button>`).join('')}</div></div>
    <div class="two">${field('Calories', 'kcal', g.kcal, 'inputmode="numeric"')}${Object.keys(F.MACROS).map(k => field(F.MACROS[k] + ', g', k, g[k], 'inputmode="numeric"')).join('')}</div><p class="small gap1" id="mcheck">${macroCheck(g)}</p></div>
    <div class="f"><span>First day</span>${radios(m.from, FROM, 'from')}</div>
    <div class="two">${n('Days, 3 to 7', 'days')}${n('People', 'people')}${n('Lunch share, %', 'lunch')}${n('Dinner share, %', 'dinner')}</div>${field('Budget for these days, in euros', 'budget', m.budget, 'inputmode="decimal"')}${check('Vegetarian only', 'veg', m.veg)}
    <p class="soft small gap1">Lunch and dinner together cover your whole daily goal. If the goal and the budget disagree, the goal wins.${m.plan ? ` Planning again replaces your current plan${kept ? `, except the ${many(kept, 'meal')} you kept` : ''}.` : ''}</p>`,
    ok: 'Plan my meals',
    check: v => { for (const k in LIMITS) { const [name, a, z] = LIMITS[k], x = parseNum(v[k]); if (v[k].trim() && (x === null || x < a || x > z)) return `${name} must be between ${num(a)} and ${num(z)}.`; } return ''; },
    save: v => newMenu('Meals planned', () => {
      const get = (k, was) => parseNum(v[k]) ?? was, o = S.meals, goal = F.goalsOf(S);
      for (const k of M.KEYS) S.settings[k] = get(k, goal[k]) || null;
      Object.assign(o, { from: v.from, days: Math.round(get('days', 7)), people: Math.round(get('people', 1)), lunch: get('lunch', 30), dinner: get('dinner', 35), budget: get('budget', 45), veg: !!v.veg });
      F.planAgain(S, F.firstDay(v.from, today()));
    }) });
});
on('plan-preset', b => { const p = M.PRESETS[b.dataset.id]; for (const k of M.KEYS) sheet.querySelector(`[name=${k}]`).value = p[k]; showGoals(); });
onInput('plan-goals', showGoals);
on('plan-repeat', () => open({ title: 'Repeat this plan', html: `<p class="soft gap1">The same meals and portions again, with a fresh shopping list.</p><div class="f"><span>First day</span>${radios('today', FROM, 'from')}</div>`, ok: 'Repeat the plan', save: v => newMenu('Plan repeated', () => { S.meals.start = F.firstDay(v.from, today()); S.meals.got = {}; }) }));

/* ---------- shopping ---------- */
page('shopping', { tab: 'body', up: 'body', name: 'Shopping list', view: () => {
  ui.part = 'meals'; const m = S.meals, l = F.shoppingList(S), left = m.budget - l.sum, any = l.open.length + l.extra.length;
  const li = x => `<li class="${m.got[x.id] ? 'got' : ''}">${tick('shop-got', x.id, m.got[x.id], 'In the basket: ' + x.name)}<button class="tap row grow" data-a="shop-item" data-id="${x.id}"><span class="grow"><span class="t1">${fr(x.name)}</span><span class="line2">${M.quantity(x.id, x.qty, Math.ceil)}</span></span><span class="when">${euro(x.price)}</span></button></li>`;
  const own = x => `<li class="${x.done ? 'got' : ''}">${tick('shop-own', x.id, x.done, 'In the basket: ' + x.text)}<span class="grow t1">${esc(x.text)}</span><button class="link" data-a="shop-own-del" data-id="${esc(x.id)}" aria-label="Remove ${esc(x.text)}">Remove</button></li>`;
  return `<h1>Shopping list</h1>${m.plan ? `<p class="hero gap2">${euro(l.sum)}</p><p class="foodgoal">${left < 0 ? `<span class="down">${euro(-left)} over</span> <span class="soft">` : `${euro(left)} left <span class="soft">of `}your ${budget(m.budget)} budget</span></p><p class="soft small">Lunch and dinner, ${many(m.plan.length, 'day')}, ${many(m.people, 'person', 'people')}</p>` : '<p class="soft gap1">Plan your meals and the ingredients appear here. You can add anything else yourself.</p>'}
  <div class="row wrap gap2">${any ? '<button class="btn main" data-a="shop-share">Share the list</button>' : ''}${m.plan ? '' : `<button class="btn${any ? '' : ' main'}" data-a="plan-open">Plan my meals</button>`}</div>
  <form data-f="shop-add" class="row gap2"><input name="text" data-i="shop-draft" value="${esc(ui.shopDraft || '')}" placeholder="Coffee, bin bags" aria-label="Add something else to buy" autocomplete="off" enterkeyhint="done"><button class="btn">Add</button></form>
  ${l.extra.length ? section('Your own', ul(l.extra.map(own))) : ''}
  ${F.byAisle(l.open).map(a => section(fr(a.aisle), ul(a.items.map(li)))).join('')}
  ${!any && l.got.length + l.extraGot.length ? '<p class="gap2">Everything is in the basket.</p>' : ''}
  ${l.got.length || l.extraGot.length ? section('In the basket', ul([...l.got.map(li), ...l.extraGot.map(own)])) : ''}
  ${l.home.length ? section('Already at home', ul(l.home.map(x => `<li><span class="grow"><span class="t1">${fr(x.name)}</span><span class="line2">${M.quantity(x.id, x.qty, Math.ceil)}, not counted</span></span><button class="btn" data-a="shop-home" data-id="${x.id}" aria-label="Buy ${esc(x.name)}">Buy it</button></li>`))) : ''}
  ${m.plan ? '<p class="soft small gap2">Tap an ingredient if you already have it. Prices are averages, not live store prices.</p>' : ''}`;
} });
on('shop-got', b => commit(() => { const g = S.meals.got, id = b.dataset.id; if (g[id]) delete g[id]; else g[id] = 1; }));
on('shop-own', b => commit(() => { const x = S.meals.items.find(i => i.id === b.dataset.id); if (x) x.done = !x.done; }));
on('shop-own-del', b => change('Removed from the list', () => { S.meals.items = S.meals.items.filter(i => i.id !== b.dataset.id); }));
const addItems = l => { S.meals.items = (S.meals.items || []).concat(l.map(text => ({ id: uid(), text, done: false }))); };
/* Half typed when something is ticked, it is still there afterwards. */
onInput('shop-draft', el => { ui.shopDraft = el.value; });
onForm('shop-add', v => { ui.shopDraft = ''; const text = v.text.trim().slice(0, 120); if (text) commit(() => addItems([text])); $('[data-f=shop-add] input').focus(); });
const setHome = (id, on) => { const h = (S.meals.home || []).filter(x => x !== id); S.meals.home = on ? h.concat(id) : h; };
on('shop-item', b => {
  const id = b.dataset.id, x = M.shopping(F.fullPlan(S), S.meals.people).find(i => i.id === id); if (!x) return;
  const uses = F.fullPlan(S).flatMap((d, i) => M.SLOTS.filter(s => d[s].recipe.items.some(q => q[0] === id)).map(s => `<li><span class="grow"><span class="t1">${fr(d[s].recipe.name)}</span><span class="line2">${near(addDays(S.meals.start, i))}, ${s}</span></span></li>`));
  open({ title: x.name, html: `<p class="soft gap1">${M.quantity(id, x.qty, Math.ceil)}, about ${euro(x.price)}</p>${ul(uses, 'gap1')}`, ok: 'I have it at home', save: () => change('Marked as at home', () => setHome(id, true)) });
});
on('shop-home', b => change('Back on the list', () => setHome(b.dataset.id, false)));
on('shop-share', () => share('Shopping list', F.shoppingText(S)));

/* ---------- what can I cook ---------- */
page('pantry', { tab: 'body', up: 'body', name: 'What can I cook?', view: () => {
  ui.part = 'meals'; const home = (S.meals.home || []).filter(id => M.INGREDIENTS[id]), l = F.cookable(F.recipes(S).filter(r => !S.meals.veg || r.veg), home).slice(0, 15);
  if (!home.length) return `<h1>What can I cook?</h1><div class="gap2">${empty('Tick what is in your fridge and cupboards. Desk lists the recipes that need the fewest other things.', '<button class="btn main" data-a="pantry-pick">Choose ingredients</button>')}</div>`;
  return `<h1>What can I cook?</h1><p class="soft gap1">With <span lang="fr">${esc(home.map(id => M.INGREDIENTS[id].name).sort((a, b) => a.localeCompare(b, 'fr')).join(', '))}</span></p><button class="btn gap1" data-a="pantry-pick">Change ingredients</button>
  <section>${l.length ? ul(l.map(x => row(recipeBtn(x.recipe, 1, 'pantry'), fr(x.recipe.name), x.missing.length ? `Missing: <span lang="fr">${esc(x.missing.slice(0, 4).map(id => M.INGREDIENTS[id].name).join(', '))}</span>${x.missing.length > 4 ? ` and ${x.missing.length - 4} more` : ''}` : 'You have everything', `${x.recipe.items.length - x.missing.length} of ${x.recipe.items.length}`))) : '<p class="soft">No recipe uses these. Add a few more ingredients.</p>'}</section>
  <p class="soft small gap2">What you have at home is also left out of the shopping list.</p>`;
} });
on('pantry-pick', () => {
  const home = S.meals.home || [];
  open({ title: 'At home', html: Object.keys(F.AISLES).map(a => `<div class="f"><span lang="fr">${a}</span><div class="chips" lang="fr">${F.AISLES[a].map(id => `<button type="button" class="chip" data-a="toggle" data-ing="${id}" aria-pressed="${home.includes(id)}">${esc(M.INGREDIENTS[id].name)}</button>`).join('')}</div></div>`).join(''), ok: 'Show recipes', save: () => { const l = $$('[data-ing][aria-pressed=true]', sheet).map(b => b.dataset.ing); commit(() => { S.meals.home = l; }); } });
});

/* ---------- recipes ---------- */
page('recipes', { tab: 'body', up: 'body', name: 'Recipes', view: () => {
  ui.part = 'meals';
  return `<h1>Recipes</h1><div class="row wrap gap2"><button class="btn main" data-a="own-edit">Write a recipe</button><button class="btn" data-a="recipe-ask">Ask Claude for ideas</button></div>
  <input type="search" class="gap2" data-i="recipe-find" value="${esc(ui.recipeFind || '')}" placeholder="Search recipes" aria-label="Search recipes" enterkeyhint="search" autocomplete="off">
  <div class="chips gap1">${Object.entries({ veg: 'Vegetarian', like: 'Liked', own: 'Yours' }).map(([k, n]) => `<button class="chip" data-a="recipe-filter" data-id="${k}" aria-pressed="${(ui.recipeSet || {})[k] || false}">${n}</button>`).join('')}</div><div id="recipelist" class="gap1">${recipeList()}</div>`;
} });
function recipeList() {
  const q = plain((ui.recipeFind || '').trim()), f = ui.recipeSet || {}, rate = S.meals.ratings, mark = { like: 'liked', dislike: 'suggested less' }, from = { ai: 'from Claude', custom: 'yours' };
  const l = F.recipes(S).filter(r => (!f.veg || r.veg) && (!f.like || rate[r.id] === 'like') && (!f.own || r.origin) && q.split(' ').every(w => plain(r.name + ' ' + r.items.map(x => (M.INGREDIENTS[x[0]] || {}).name).join(' ')).includes(w))).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  return l.length ? ul(l.map(r => row(recipeBtn(r, 1, 'recipes'), fr(r.name), [facts(M.computeTotals(r)), r.veg && 'vegetarian', from[r.origin], mark[rate[r.id]]].filter(Boolean).join(', ')))) : `<p class="soft gap1">${f.own && !q ? 'You have not written a recipe yet.' : 'No recipe matches. Try another word, or write your own.'}</p>`;
}
onInput('recipe-find', el => { ui.recipeFind = el.value; $('#recipelist').innerHTML = recipeList(); });
on('recipe-filter', b => { const f = ui.recipeSet = ui.recipeSet || {}; f[b.dataset.id] = !f[b.dataset.id]; stay({}); });
finder('Recipes', q => F.recipes(S).filter(r => plain(r.name).includes(q)).slice(0, 6).map(r => ({ title: fr(r.name), sub: `${num(M.computeTotals(r).kcal)} kcal${r.veg ? ', vegetarian' : ''}`, go: `data-a="go" data-page="recipe" data-id="${esc(r.id)}"` })));

/* The portion comes from the link; without one, from today's plan. */
function shownRecipe() {
  const at = ui.at, r = F.recipeOf(S, at.id), p = F.plannedOn(S, today()), slot = p && M.SLOTS.find(s => p[s].recipe.id === r.id);
  return { r, scale: at.scale || (slot ? p[slot].scale : 1), people: at.people || S.meals.people };
}
on('recipe-open', b => go('recipe', { id: b.dataset.id, scale: +b.dataset.scale || 1, from: b.dataset.from }));
page('recipe', { tab: 'body', get up() { return ['recipes', 'pantry'].includes(ui.at.from) ? ui.at.from : 'body'; }, name: 'Recipe', view: () => {
  /* The back link of the cooking page knows only the page, so the recipe is put back here. */
  if (!ui.at.id && cooking) ui.at = cooking;
  const { r, scale, people } = shownRecipe(), t = M.computeTotals(r, scale), rate = S.meals.ratings[r.id], own = !!r.origin, eaten = hasEaten(today(), r.id), home = S.meals.home || [], id = esc(r.id); ui.part = 'meals';
  if (!r.items.length) return '<h1>Recipe</h1><p class="gap1">This recipe was deleted.</p>';
  const src = r.source ? `<p class="soft small gap2">Inspired by <a href="${esc(r.sourceUrl)}" target="_blank" rel="noopener" class="srclink">The Meal Prep Manual</a>${/reconstitu/.test(r.source) ? ', rebuilt from its public description' : ''}.</p>` : r.origin === 'ai' ? '<p class="soft small gap2">Written by Claude and not checked by anyone.</p>' : '';
  return `<h1 lang="fr">${esc(r.name)}</h1><p class="soft gap1">${num(t.kcal)} kcal, ${num(t.protein)} g protein, ${num(t.carbs)} g carbs, ${num(t.fat)} g fat and ${euro(t.price)} per person.${Math.abs(scale - 1) > .05 ? ` The portion is ${num(scale, 1)} times the base recipe, to fit your goals.` : ''}</p>
  <div class="row wrap gap2">${r.steps.length ? '<button class="btn main" data-a="cook-start">Start cooking</button>' : ''}<button class="btn" data-a="recipe-eat">${eaten ? 'Take off today' : 'Count as eaten'}</button></div>${eaten ? '<p class="soft small gap1">Counted in what you ate today.</p>' : ''}
  <div class="chips gap1"><button class="chip" data-a="recipe-rate" data-id="${id}" data-v="like" aria-pressed="${rate === 'like'}">I like it</button><button class="chip" data-a="recipe-rate" data-id="${id}" data-v="dislike" aria-pressed="${rate === 'dislike'}">Suggest less</button></div>
  <section><div class="head"><h2>Ingredients</h2><div class="row people"><button class="btn" data-a="recipe-people" data-v="-1" aria-label="One person less" ${people <= 1 ? 'disabled' : ''}>−</button><span aria-live="polite">${many(people, 'person', 'people')}</span><button class="btn" data-a="recipe-people" data-v="1" aria-label="One person more" ${people >= 10 ? 'disabled' : ''}>+</button></div></div>
  ${amounts(r, scale, people)}<button class="btn gap1" data-a="recipe-shop">${home.length ? 'Shop for what is missing' : 'Add to the shopping list'}</button></section>
  ${r.steps.length ? section('Method', `<ol class="steps" lang="fr">${r.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>`) : ''}${src}
  ${own ? `<button class="btn gap2" data-a="own-edit" data-id="${id}">Edit recipe</button>` : ''}`;
} });
const amounts = (r, scale, people) => `<table lang="fr">${r.items.filter(x => M.INGREDIENTS[x[0]]).map(([id, q]) => `<tr><td>${esc(M.INGREDIENTS[id].name)}</td><td>${M.quantity(id, q * scale * people)}</td></tr>`).join('')}</table>`;
on('recipe-people', b => stay({ people: clamp(shownRecipe().people + +b.dataset.v, 1, 10) }));
on('recipe-eat', () => { const { r, scale } = shownRecipe(); eat(today(), r, scale); });
on('recipe-rate', b => commit(() => { const r = S.meals.ratings, { id, v } = b.dataset; if (r[id] === v) delete r[id]; else r[id] = v; }));
on('recipe-shop', () => {
  const { r, scale, people } = shownRecipe(), home = S.meals.home || [], l = r.items.filter(x => M.INGREDIENTS[x[0]] && !home.includes(x[0])).map(([id, q]) => `${M.INGREDIENTS[id].name}, ${M.quantity(id, q * scale * people, Math.ceil)}`);
  if (l.length) change(many(l.length, 'thing') + ' added to the shopping list', () => addItems(l)); else toast('You have everything at home.');
});

/* ---------- own recipes ---------- */
const NAMES = () => Object.keys(M.INGREDIENTS).sort((a, b) => M.INGREDIENTS[a].name.localeCompare(M.INGREDIENTS[b].name, 'fr'));
const itemRow = (id, q) => `<div class="recipeitem"><select aria-label="Ingredient" lang="fr"><option value="">Ingredient</option>${NAMES().map(k => `<option value="${k}" ${k === id ? 'selected' : ''}>${esc(M.INGREDIENTS[k].name)}</option>`).join('')}</select><label><input inputmode="decimal" aria-label="Grams" value="${q || ''}"><span aria-hidden="true">g</span></label></div>`;
on('own-edit', b => {
  const id = b.dataset.id, r = id ? S.meals.extra.find(x => x.id === id) : null; if (id && !r) return;
  const read = v => M.clean({ name: v.name, veg: !!v.veg, items: $$('.recipeitem', sheet).map(x => [$('select', x).value, pos($('input', x).value)]), steps: v.steps.split('\n').map(s => s.trim()).filter(Boolean) });
  let ready = null;
  open({ title: r ? 'Edit recipe' : 'New recipe', html: `${field('Name', 'name', r && r.name, 'autocomplete="off"')}<div class="f"><span>Ingredients for one person</span><div id="recipeitems">${(r ? r.items : [[], [], []]).map(x => itemRow(x[0], x[1])).join('')}</div><button type="button" class="link" data-a="own-item">Add an ingredient</button></div>${area('Method, one step per line', 'steps', r ? r.steps.join('\n') : '', 'rows="5"')}${check('Vegetarian', 'veg', r && r.veg)}`, ok: 'Save recipe', extra: r ? danger('own-del', id) : '',
    check: v => { const half = $$('.recipeitem', sheet).some(x => !$('select', x).value !== !$('input', x).value.trim()); ready = read(v); return !v.name.trim() ? 'Give the recipe a name.' : half ? 'Each ingredient needs its weight in grams.' : $$('.recipeitem', sheet).some(x => { const q = $('input', x).value.trim(); return q && !(pos(q) > 0 && pos(q) <= 2000); }) ? 'Weights go up to 2,000 g, in numbers.' : v.steps.split('\n').filter(s => s.trim()).length > 20 ? 'A recipe holds up to 20 steps. Join a few lines.' : ready ? '' : 'Add at least one ingredient with its weight, up to 2,000 g.'; },
    save: () => change(r ? 'Recipe changed' : 'Recipe saved', () => { const x = r && S.meals.extra.find(y => y.id === id); if (x) Object.assign(x, ready); else S.meals.extra.push({ id: 'custom_' + uid(), origin: 'custom', ...ready }); }) });
});
on('own-item', () => $('#recipeitems').insertAdjacentHTML('beforeend', itemRow()));
on('own-del', b => {
  const id = b.dataset.id; close(); if (ui.page === 'recipe') go('recipes');
  change('Recipe deleted', () => {
    const m = S.meals; m.extra = m.extra.filter(r => r.id !== id); delete m.ratings[id];
    if (m.plan) m.plan.forEach((_, i) => M.SLOTS.forEach(s => { if (m.plan[i][s].id === id) F.swapSlot(S, i, s); }));
  });
});
on('recipe-ask', () => open({ title: 'Ask Claude for ideas', html: `<p class="soft gap1">Desk never sends anything itself. Copy the request, send it in the Claude app, then paste the answer here.</p>${area('An idea, if you have one', 'idea', '', 'rows="2" placeholder="Something light with salmon"')}<button type="button" class="btn gap1" data-a="recipe-ask-copy">Copy the request</button>${area("Claude's answer", 'answer', '', 'rows="5"')}`, ok: 'Add to my recipes',
  check: v => M.readAnswer(v.answer).length ? '' : "No recipe found in that text. Copy all of Claude's answer and paste it again.",
  save: v => { const l = M.readAnswer(v.answer); change(l.length === 1 ? 'Added: ' + l[0].name : l.length + ' recipes added', () => { S.meals.extra.push(...l.map(x => ({ id: 'ai_' + uid(), origin: 'ai', ...x }))); }); } }));
on('recipe-ask-copy', async b => { try { await navigator.clipboard.writeText(M.request(F.recipes(S).map(r => r.name), sheet.querySelector('[name=idea]').value.trim(), S.meals.veg)); b.textContent = 'Copied, now send it to Claude'; } catch (e) { b.textContent = 'Copying was refused. Try again'; } });

/* ---------- cooking, one step at a time ---------- */
on('cook-start', () => { const { r, scale, people } = shownRecipe(); go('cook', { id: r.id, scale, people, step: 0 }); });
let cooking = null;
page('cook', { tab: 'body', up: 'recipe', name: 'Cooking', view: at => {
  cooking = { id: at.id, scale: at.scale, people: at.people };
  const { r, scale, people } = shownRecipe(), n = r.steps.length, i = clamp(at.step || 0, 0, n), step = r.steps[i - 1]; ui.part = 'meals';
  if (!n) return '<h1>Cooking</h1><p class="gap1">This recipe has no method.</p>';
  const last = i === n, eaten = hasEaten(today(), r.id);
  return `<div class="cook"><p class="soft" lang="fr">${esc(r.name)}</p><div class="cookbar" role="img" aria-label="${i ? `Step ${i} of ${n}` : 'Before you start'}">${r.steps.map((_, j) => `<i class="${j < i ? 'on' : ''}"></i>`).join('')}</div>
  <h1 class="gap2">${i ? `Step ${i} <span class="soft">of ${n}</span>` : 'Get these ready'}</h1>
  <div class="cookbody" aria-live="polite">${i ? `<p class="cookstep" lang="fr">${esc(step)}</p>${timerBtns(step, i)}` : `<p class="soft">For ${many(people, 'person', 'people')}</p>${amounts(r, scale, people)}`}</div>
  <div class="row cooknav">${i ? `<button class="btn" data-a="cook-step" data-v="${i - 1}">Back</button>` : ''}${last ? `<button class="btn main grow" data-a="cook-end">${eaten ? 'Finish' : 'Finish and count as eaten'}</button>` : `<button class="btn main grow" data-a="cook-step" data-v="${i + 1}">${i ? 'Next step' : 'Start'}</button>`}</div>
  ${last && !eaten ? '<button class="link" data-a="cook-leave">Finish without counting it</button>' : ''}
  ${i ? fold('cook-items', `Ingredients for ${many(people, 'person', 'people')}`, amounts(r, scale, people)) : ''}<p class="soft small" id="awake">${awakeText()}</p></div>`;
} });
const timerBtns = (step, i) => { const l = F.timesIn(step); return l.length ? `<div class="chips gap2">${l.map(t => `<button class="btn" data-a="cook-timer" data-v="${t.from}" data-step="${i}">Start ${t.from === t.to ? `${num(t.from, 1)} min` : `${num(t.from, 1)} to ${num(t.to, 1)} min`}</button>`).join('')}</div>${l.some(t => t.from !== t.to) ? '<p class="soft small gap1">The timer rings at the shorter time. You can add minutes then.</p>' : ''}` : ''; };
on('cook-step', b => { stay({ step: +b.dataset.v }); scrollTo(0, 0); });
on('cook-leave', toMeals);
on('cook-end', () => { const { r, scale } = shownRecipe(); toMeals(); if (!hasEaten(today(), r.id)) eat(today(), r, scale); });

/* Timers live in the saved data, so they survive the phone closing Desk. */
let sound = null; const rung = new Set();
const ready = () => { try { sound = sound || new (window.AudioContext || window.webkitAudioContext)(); /* a call or the lock screen leaves an iPhone on 'interrupted' */ if (sound.state !== 'running') sound.resume(); } catch (e) { sound = null; } };
function ring() {
  if (!sound) return;
  try { for (let i = 0; i < 6; i++) { const o = sound.createOscillator(), g = sound.createGain(), t = sound.currentTime + i * .4; o.frequency.value = 880; g.gain.setValueAtTime(.3, t); g.gain.exponentialRampToValueAtTime(.001, t + .3); o.connect(g).connect(sound.destination); o.start(t); o.stop(t + .3); } } catch (e) { /* silent phones still show the line */ }
}
const setTimers = fn => { commit(() => { S.meals.timers = fn(F.liveTimers(S, Date.now())); }); pulse(); };
on('cook-timer', b => { ready(); const { r, scale, people } = shownRecipe(), mins = +b.dataset.v; setTimers(l => l.concat({ id: uid(), mins, end: Date.now() + mins * 6e4, recipe: r.id, name: r.name, scale, people, step: +b.dataset.step })); });
on('timer-more', b => { ready(); setTimers(l => l.map(t => t.id === b.dataset.id ? { ...t, end: Math.max(t.end, Date.now()) + 6e4 } : t)); if (sheet.open) timerSheet(); });
on('timer-stop', b => { setTimers(l => l.filter(t => t.id !== b.dataset.id)); if (sheet.open) { if (F.liveTimers(S, Date.now()).length) timerSheet(); else close(); } });
on('timer-open', b => { const l = F.liveTimers(S, Date.now()), t = l.find(x => x.id === b.dataset.id); if (l.length > 1) timerSheet(); else if (t) go('cook', { id: t.recipe, scale: t.scale, people: t.people, step: t.step }); });
const timeLeft = (t, now) => t.end > now ? F.clock(t.end - now) : 'Time is up';
const timerSheet = () => { const now = Date.now(); open({ title: 'Timers', html: ul(F.liveTimers(S, now).map(t => `<li><span class="grow"><span class="num" data-timer="${esc(t.id)}">${timeLeft(t, now)}</span><span class="line2">${fr(t.name)}, step ${t.step}</span></span><button type="button" class="btn" data-a="timer-more" data-id="${esc(t.id)}">+1 min</button><button type="button" class="btn" data-a="timer-stop" data-id="${esc(t.id)}">Stop</button></li>`)) }); };
/* Once a second: draws the line above the tab bar, rings, and holds the screen on while cooking. */
function pulse() {
  const now = Date.now(), l = F.liveTimers(S, now), t = l[0];
  for (const x of l) if (x.end <= now && !rung.has(x.id + x.end)) { rung.add(x.id + x.end); if (now - x.end < 6e4) ring(); }
/* Drawn again only when a timer comes, goes or ends. A button replaced every second loses taps. */
  const drawn = t ? [t.id, t.step, t.end <= now, l.length].join() : null, el = $('[data-dock="cook"]');
  if (!t || !el || el.dataset.drawn !== drawn) { const x = dock('cook', t ? `<button class="cookline" data-a="timer-open" data-id="${esc(t.id)}" aria-label="Cooking timer, ${esc(t.name)}, step ${t.step}"><span data-left></span><span class="cut">${l.length > 1 ? `and ${l.length - 1} more` : `step ${t.step}`}</span></button>${t.end <= now ? `<button data-a="timer-more" data-id="${esc(t.id)}">+1 min</button>` : ''}<button data-a="timer-stop" data-id="${esc(t.id)}">Stop</button>` : null); if (x) x.dataset.drawn = drawn; }
  if (t) $('[data-dock="cook"] [data-left]').textContent = timeLeft(t, now);
  for (const e of $$('[data-timer]', sheet)) { const x = l.find(y => y.id === e.dataset.timer); if (x) e.textContent = timeLeft(x, now); }
  keepAwake();
}
let lock = null, asked = false;
const awakeText = () => lock ? 'The screen stays on while you cook.' : '';
/* Tried once per visit to the page, and again when the person comes back to it. The phone drops the lock by itself when Desk is hidden. */
async function keepAwake() {
  if (ui.page !== 'cook') { asked = false; if (lock) { const l = lock; lock = null; l.release().catch(() => {}); } return; }
  if (lock || asked || document.hidden || !navigator.wakeLock) return;
  asked = true;
  try { const l = await navigator.wakeLock.request('screen'); l.addEventListener('release', () => { if (lock === l) { lock = null; asked = false; } }); if (ui.page === 'cook') lock = l; else l.release().catch(() => {}); } catch (e) { /* low power mode refuses */ }
  const p = $('#awake'); if (p) p.textContent = awakeText();
}
setInterval(pulse, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { asked = false; pulse(); } });

sample((st, { D }) => {
  Object.assign(st.meals, { days: 7, people: 1, budget: 50, start: D(-2), got: { riz: 1 }, ratings: { curry_poulet: 'like' }, home: ['huile', 'ail'], items: [{ id: 'mi1', text: 'Coffee', done: false }, { id: 'mi2', text: 'Bin bags', done: true }] });
  const t = M.targets(Object.fromEntries(M.KEYS.map(k => [k, st.settings[k] || M.PRESETS.maintain[k]])), 30, 35), slot = m => ({ id: m.recipe.id, scale: m.scale });
  st.meals.plan = M.pickPlan(M.RECIPES, t.lunch, t.dinner, 50, 1, 7, {}).map(d => ({ lunch: slot(d.lunch), dinner: slot(d.dinner) }));
  st.meals.plan[4].dinner.lock = true;
});
