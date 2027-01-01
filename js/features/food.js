/* What was eaten and drunk. Everything is typed here, so adding must take one or two taps. */
import { S, dayOf, peek } from '../core/store.js';
import { $, ui, on, onForm, onInput, page, card, finder, sample, go, stay, change, toast, open, close, sheet, field, check, danger, iconBtn, row, ul, section, link, meter, esc, uid } from '../core/ui.js';
import { today, addDays, num, many, pos, plain, near, longDay, dur } from '../core/util.js';
import { bars } from '../core/charts.js';
import * as M from '../logic/meals.js';
import * as F from '../logic/food.js';
import { foodOf, waterOf, sleepOf } from '../logic/body.js';
import { DISHES } from '../logic/dishes.js';
import { barcode } from '../logic/label.js';
import { searchProducts, productByCode } from '../core/openfood.js';
import { bodyPart } from './body.js';
import { mealTicks } from './meals.js';

const kcal = n => num(n) + ' kcal', litres = ml => num(ml / 1000, 2) + ' L', cl = ml => num(ml / 10) + ' cl';
/* The day being looked at. Anywhere else, food goes on today. */
export const shown = () => (ui.page === 'food-add' || (ui.page === 'body' && ui.part === 'food')) && ui.at.d && ui.at.d < today() ? ui.at.d : today();
const foodPage = d => ({ id: 'food', ...(d < today() ? { d } : {}) });
const named = f => `<span ${f.fr || f.meal ? 'lang="fr"' : ''}>${esc(f.name)}</span>`;

/* ---------- the Food part of Body ---------- */
/* The back link of "Add food" knows only the page, so the day travels here. Any other way out starts at today again. */
let comeBack = null;
document.addEventListener('click', e => { comeBack = ui.page === 'food-add' && e.target.closest('main > .back') ? shown() : null; }, true);
bodyPart('food', () => {
  if (comeBack) { ui.at = foodPage(comeBack); comeBack = null; }
  const t = today(), d = shown(), g = S.settings, k = foodOf(S, d, 'kcal'), food = peek(d).food || [], before = peek(addDays(d, -1)).food || [], usual = F.usual(S, t);
  const macros = Object.keys(F.MACROS).map(id => { const { v } = F.macroOf(S, d, id); return `<div><span class="soft small">${F.MACROS[id]}</span><span class="num${v === null ? ' soft' : ''}">${v === null ? 'No data' : num(v) + '<span class="unit"> g</span>'}</span>${g[id] ? `<span class="soft small">of ${num(g[id])} g</span>${meter(v || 0, g[id])}` : ''}</div>`; }).join('');
  const vague = food.filter(f => Object.keys(F.MACROS).every(m => f[m] === null || f[m] === undefined)).length;
  return `<div class="foodday">${iconBtn('left', 'Previous day', 'data-a="food-day" data-v="-1"')}<h2 aria-live="polite">${near(d)}</h2>${iconBtn('right', 'Next day', `data-a="food-day" data-v="1" ${d === t ? 'disabled' : ''}`)}</div>
  <p class="hero${k === null ? ' soft' : ''}">${k === null ? 'No food yet' : num(k) + '<span class="unit"> kcal</span>'}</p>
  ${g.kcal ? `<p class="soft foodgoal">${k > g.kcal ? num(k - g.kcal) + ' over' : num(g.kcal - (k || 0)) + ' left of'} your ${link('data-a="go" data-page="settings"', num(g.kcal) + ' goal')}</p>${meter(k || 0, g.kcal)}` : ''}
  ${food.length ? `<div class="macros">${macros}</div>${vague && vague < food.length ? `<p class="soft small gap1">${many(vague, 'entry has', 'entries have')} calories only.</p>` : ''}${fibre(d)}` : ''}
  <div class="row wrap gap2"><button class="btn main" data-a="food-open">Add food</button><button class="btn" data-a="meal-guess">Estimate a meal</button>${before.length ? `<button class="btn" data-a="food-copy">${d === t ? 'Same as yesterday' : 'Same as the day before'}</button>` : ''}</div>
  ${usual.length ? `<div class="strip oftenfood" role="group" aria-label="Eaten often">${usual.map(f => `<button class="chip" data-a="food-now" data-id="${esc(f.key)}" aria-label="Add ${esc(f.name)}, ${kcal(f.kcal)}"><span class="cut">${named(f)}</span><span class="soft">&nbsp;${num(f.kcal)}</span></button>`).join('')}</div>` : ''}
  ${g.kcal ? '' : goalsPanel()}
  ${food.length ? section('Eaten', ul(food.map(f => row(`data-a="food-edit" data-id="${esc(f.id)}" data-d="${d}"`, named(f), [f.g ? num(f.g, 1) + ' g' : '', f.protein ? num(f.protein) + ' g protein' : ''].filter(Boolean).join(', '), f.kcal === null ? 'No data' : kcal(f.kcal || 0))))) : ''}
  ${mealTicks(d) ? section('Planned', mealTicks(d)) : ''}
  ${waterPart(d)}${trends()}`;
});
const fibre = d => { const { v, missing } = F.macroOf(S, d, 'fibre'); return v === null ? '' : `<p class="soft small gap1">Fibre: ${num(v, 1)} g${missing ? `, without ${many(missing, 'food')} that ${missing === 1 ? 'does' : 'do'} not say` : ''}.</p>`; };
const goalsPanel = () => `<section class="panel"><h2>Set a daily goal</h2><p class="gap1">Pick one to start from. You can change every number later.</p>${ul(Object.keys(M.PRESETS).map(k => { const p = M.PRESETS[k]; return row(`data-a="food-goal" data-id="${k}"`, p.label, `${kcal(p.kcal)}, ${p.protein} g protein`); }))}<button class="link" data-a="go" data-page="settings">Set my own numbers</button></section>`;
function waterPart(d) {
  const w = waterOf(S, d), g = S.settings.water, at = d < today() ? ` data-d="${d}"` : '';
  return section('Water', `<p><span class="hero small-hero${w ? '' : ' soft'}">${w ? litres(w) : 'None yet'}</span>${g ? ` <span class="soft">of ${litres(g)}</span>` : ''}</p>${meter(w || 0, g)}
  <div class="row wrap gap2"><button class="btn main" data-a="water" data-ml="250"${at}>Add 25 cl</button><button class="btn" data-a="water" data-ml="500"${at}>Add 50 cl</button><button class="btn" data-a="water-other"${at}>Other amount</button>${w ? `<button class="btn" data-a="water" data-ml="-250"${at}>Take off 25 cl</button>` : ''}</div>`);
}
function trends() {
  const t = today(), last14 = read => Array.from({ length: 14 }, (_, i) => { const d = addDays(t, i - 13); return { d, v: read(d) }; });
  const part = (title, id, read, goal, fmt, name) => {
    const data = last14(read), a = F.averageOf(read, t); if (data.every(x => x.v === null)) return '';
    return section(title, bars({ id, data, goal, fmt, name }) + (a.days ? `<p class="soft small gap1">Average ${fmt(a.v)} a day, from ${a.days === 7 ? 'the last 7 days' : `the ${many(a.days, 'day')} with data out of the last 7`}. Today is not counted.</p>` : ''));
  };
  return part('Two weeks of eating', 'food-kcal', d => foodOf(S, d, 'kcal'), S.settings.kcal, kcal, 'Calories per day') + part('Two weeks of water', 'food-water', d => waterOf(S, d), S.settings.water, litres, 'Water per day');
}
on('food-day', b => { const d = addDays(shown(), +b.dataset.v); if (d <= today()) stay({ id: 'food', d: d < today() ? d : undefined }); });
on('food-goal', b => { const p = M.PRESETS[b.dataset.id]; change(`${p.label}: ${kcal(p.kcal)} a day`, () => { for (const k of M.KEYS) S.settings[k] = p[k]; }); });

/* ---------- adding ---------- */
export const add = (f, x = 1, extra) => { const e = F.entry(f, x); change(`${f.name || 'Calories'} added, ${kcal(e.kcal)}`, () => { dayOf(shown()).food.push(e); if (extra) return extra(); if (online(f)) F.remember(S, f); F.countUse(S, f.name); }); };
/* Products found online, by key, until the page closes. One that is eaten is saved, so it is found without a connection next time. */
const fetched = new Map(), online = f => !!f.key && f.key.startsWith('o:'), foodAt = key => key.startsWith('t:') ? F.common(DISHES, key.slice(2)) : key.startsWith('o:') ? fetched.get(key) || null : F.foodAt(S, key);
on('food-open', () => { const d = shown(); ui.foodFind = ''; go('food-add', d < today() ? { d } : {}); });
page('food-add', { tab: 'body', up: 'body', name: 'Add food', view: () => {
  const d = shown(), k = foodOf(S, d, 'kcal'); ui.part = 'food';
  return `<h1>Add food</h1><p class="soft">${near(d)}, ${k === null ? 'nothing yet' : kcal(k) + ' so far'}</p>
  <form data-f="food-find" class="gap2"><input type="search" name="q" id="foodq" data-i="food-find" value="${esc(ui.foodFind || '')}" placeholder="Banana 105, riz 150 g, barcode" aria-label="Search foods, or type a name and its calories, or a barcode" enterkeyhint="done" autocomplete="off" autocorrect="off"></form>
  <div id="foodways" class="row wrap gap1"${(ui.foodFind || '').trim() ? ' hidden' : ''}><button class="btn" data-a="meal-guess">Estimate a meal</button><button class="btn" data-a="label-open">From a label</button><button class="btn" data-a="food-new">New food</button><button class="btn" data-a="food-kcal">Calories only</button></div>
  <div id="foodfound">${found()}</div>`;
} });
/* One food: tap the row to choose how much, or the plus to add it straight away. */
function foodRow(f) {
  const x = f.x, id = `data-id="${esc(f.key)}"${x ? ` data-x="${x}"` : ''}`, now = x || !'iot'.includes(f.key[0]), amount = f.g ? num(f.g * (x || 1), 1) + ' g' : x && x !== 1 ? num(x, 2) + ' portions' : '';
  return `<li><button class="tap grow" data-a="food-amount" ${id}><span class="t1">${named(f)}</span><span class="line2">${f.as ? esc(f.as) + ', ' : ''}${kcal(f.kcal * (x || 1))}${amount ? (now ? ', ' : ' for ') + amount : ''}</span></button>${now ? iconBtn('plus', 'Add ' + f.name, `data-a="food-now" ${id}`) : '<i class="chev" aria-hidden="true"></i>'}</li>`;
}
function found() {
  const q = (ui.foodFind || '').trim(), t = today(), group = (title, l) => l.length ? section(title, ul(l.map(foodRow))) : '';
  if (!q) {
    const recent = F.eatenBefore(S, t).slice(0, 8), names = new Set(recent.map(f => plain(f.name))), other = F.mostUsed(S).filter(f => !names.has(plain(f.name))), ticks = mealTicks(shown());
    return (ticks ? section('Planned', ticks) : '') + group('Recent', recent) + group('Saved', other) + group('Common foods', F.BASICS.map(n => F.common(DISHES, n))) + (recent.length || other.length || ticks ? '' : `<p class="soft gap2">Type a food and its calories, like "banana 105". Desk remembers it, so next time it is one tap.</p>`);
  }
  if (barcode(q)) return shop(q);
  const r = F.findFood(S, q, t), y = r.typed, common = F.findCommon(DISHES, y.name).map(f => y.g ? { ...f, x: y.g / 100 } : f), ingredients = r.ingredients.filter(f => !F.TWICE.includes(f.key)), none = !r.yours.length && !r.recipes.length && !ingredients.length && !common.length;
  return (y.kcal !== null ? ul([`<li><button class="tap grow" data-a="food-typed"><span class="t1">Add ${y.name ? `"${esc(y.name)}"` : 'calories only'}</span><span class="line2">${kcal(y.kcal)}</span></button>${iconBtn('plus', 'Add what you typed', 'data-a="food-typed"')}</li>`], 'gap1') : '')
    + group('Yours', r.yours) + group('Common foods', common) + group('Recipes', r.recipes) + group('Ingredients', ingredients)
    + (y.kcal === null ? `<div class="gap2">${none ? '<p class="soft">Nothing has that name yet. Add its calories after it, or fill in the details.</p>' : ''}${none && / (?:and|et|with|avec) |,|\+/.test(q) ? '<button class="btn main gap1" data-a="meal-guess" data-id="typed">Estimate this meal</button> ' : ''}<button class="btn gap1" data-a="food-new">New food "${esc(y.name.slice(0, 24))}"</button></div>` : '') + (y.name.length > 1 ? shop(y.name, y.g) : '');
}
/* Products sold in France, from Open Food Facts. Nothing is sent before the button is tapped. */
let asked = null; // { q, state: 'wait' | 'done' | 'failed', list }
function shop(q, g = null) {
  const code = barcode(q), a = asked && asked.q === (code || plain(q)) ? asked : null, credit = '<p class="soft small gap1">From <a class="srclink" href="https://fr.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a>, where anyone can add products. Check the figures when they matter.</p>';
  const button = label => `<button class="btn gap1" data-a="food-shop" data-id="${esc(code || q)}">${label}</button>`;
  return section('Products in France', !a ? `<p class="soft">${code ? 'This looks like a barcode.' : 'Brands and packaged food.'} Only ${code ? 'the barcode' : `"${esc(q)}"`} is sent to Open Food Facts.</p>${button(code ? 'Look up this barcode' : 'Search products')}`
    : a.state === 'wait' ? '<p class="soft" role="status">Searching…</p>'
    : a.state === 'failed' ? `<p role="status">${navigator.onLine === false ? 'You are offline.' : 'Open Food Facts did not answer. Its name search is often busy, and a barcode works more reliably.'}</p>${button('Try again')}`
    : a.list.length ? ul(a.list.map(f => foodRow(g ? { ...f, x: g / f.g } : f))) + credit : `<p class="soft" role="status">${code ? 'This product is not there, or has no calories. Use "From a label" instead.' : 'No product has that name.'}</p>`);
}
async function lookUp(q) {
  const code = barcode(q), a = asked = { q: code || plain(q), state: 'wait', list: [] }, draw = () => { const el = $('#foodfound'); if (el && asked === a) el.innerHTML = found(); };
  draw();
  try { a.list = code ? [await productByCode(code)].filter(Boolean) : await searchProducts(q); a.state = 'done'; for (const f of a.list) fetched.set(f.key, f); } catch (e) { a.state = 'failed'; }
  draw();
}
on('food-shop', b => { lookUp(b.dataset.id); });
/* While something is typed the buttons make room, so the first results are above the keyboard. */
onInput('food-find', el => { ui.foodFind = el.value; $('#foodways').hidden = !!el.value.trim(); $('#foodfound').innerHTML = found(); });
onForm('food-find', v => { if (barcode(v.q)) lookUp(v.q); else if (F.readFood(v.q).kcal !== null) typed(); else if (document.activeElement) document.activeElement.blur(); });
function typed() {
  const y = F.readFood(ui.foodFind || ''); if (y.kcal === null) return; if (y.kcal > 1e4) return toast(badKcal(y.kcal));
  ui.foodFind = ''; add({ name: y.name || 'Calories', kcal: y.kcal, g: y.g }, 1, () => { if (y.name) { if (!S.foods.some(f => plain(f.name) === plain(y.name))) F.remember(S, y); F.countUse(S, y.name); } });
}
on('food-typed', typed);
on('food-now', b => { const f = foodAt(b.dataset.id); if (f) { ui.foodFind = ''; add(f, +b.dataset.x || 1); } });
on('food-kcal', () => open({ title: 'Calories only', html: field('Calories', 'kcal', '', 'inputmode="decimal" autofocus') + field('What it was, if you like', 'name', '', 'autocomplete="off"'), ok: 'Add calories', check: v => badKcal(v.kcal), save: v => add({ name: v.name.trim() || 'Calories', kcal: pos(v.kcal) }) }));
export const badKcal = v => pos(v) === null ? 'Type the calories as a number.' : pos(v) > 1e4 ? 'That is more than 10,000 kcal. Check the number.' : '';

/* How much of a food. `cur` is a copy, never something inside S. */
let cur = null;
const amountOf = v => cur.g ? v / cur.g : v;
const amountText = x => { const e = F.entry(cur, x), m = [...Object.keys(F.MACROS), 'fibre'].filter(k => e[k] !== null && e[k] !== undefined).map(k => `${num(e[k])} g ${(F.MACROS[k] || 'Fibre').toLowerCase()}`); return `<span class="num">${kcal(e.kcal)}</span><span class="soft small">${m.join(', ') || 'Calories only'}</span>`; };
on('food-amount', b => {
  cur = foodAt(b.dataset.id); if (!cur) return;
  const x = +b.dataset.x || 1, v = +((cur.g || 1) * x).toFixed(cur.g ? 1 : 2), egg = cur.key === 'i:oeufs';
  const quick = egg ? [[50, '1 egg'], [100, '2 eggs'], [150, '3 eggs']] : 'iot'.includes(cur.key[0]) ? (cur.serving ? [[cur.serving, `1 portion, ${num(cur.serving, 1)} g`]] : []).concat([50, 100, 150, 200].map(n => [n, n + ' g'])) : [[.5, 'Half'], [1, 'One'], [2, 'Two']].map(([n, l]) => [n * (cur.g || 1), l]);
  open({ title: cur.name, html: `<div class="chips gap2">${quick.map(([n, l]) => `<button type="button" class="chip" data-a="food-set" data-v="${+n.toFixed(1)}" aria-pressed="${Math.abs(n - v) < .05}">${l}</button>`).join('')}</div>${field(cur.g ? 'Grams' : 'Portions', 'n', v, 'inputmode="decimal" data-i="food-n" autocomplete="off"')}<p id="foodsum" class="gap2" aria-live="polite">${amountText(x)}</p>`,
    ok: 'Add to ' + (shown() === today() ? 'today' : longDay(shown())), extra: cur.key.startsWith('s:') ? `<button type="button" class="btn" data-a="food-saved" data-id="${esc(cur.key.slice(2))}">Edit</button>` : '',
    check: f => { const n = pos(f.n); return !n ? 'Type how much you had.' : n > (cur.g ? 5000 : 20) ? `That is a lot. The most is ${cur.g ? '5,000 g' : '20 portions'}.` : ''; },
    save: f => { ui.foodFind = ''; add(cur, amountOf(pos(f.n))); } });
});
const showAmount = v => { const n = pos(v); $('#foodsum').innerHTML = amountText(n && n <= 5000 ? amountOf(n) : 0); sheet.querySelectorAll('[data-a=food-set]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === n)); };
on('food-set', b => { sheet.querySelector('[name=n]').value = b.dataset.v; showAmount(b.dataset.v); });
onInput('food-n', el => showAmount(el.value));

/* ---------- typing a food, changing an entry or a saved food ---------- */
let editing = null; // a copy of the entry being changed, and its day
const figures = (f, g) => `<div class="two">${field('Calories', 'kcal', f.kcal, 'inputmode="decimal"')}${field(g, 'g', f.g, 'inputmode="decimal" data-i="food-g"')}</div><div class="two">${[...Object.keys(F.MACROS), 'fibre'].map(k => field((F.MACROS[k] || 'Fibre') + ', g', k, f[k], 'inputmode="decimal"')).join('')}</div>`;
const readFigures = v => { const o = { name: v.name.trim(), g: pos(v.g) || null }; for (const k of F.FIGURES) o[k] = pos(v[k]); if (o.kcal === null && (o.protein || o.carbs || o.fat)) o.kcal = Math.round((o.protein || 0) * 4 + (o.carbs || 0) * 4 + (o.fat || 0) * 9); return o; };
const badFood = v => !v.name.trim() ? 'Give it a name.' : F.FIGURES.some(k => v[k].trim() && pos(v[k]) === null) || (v.g.trim() && !pos(v.g)) ? 'One of the numbers cannot be read.' : badKcal(readFigures(v).kcal);
on('food-new', () => {
  const y = F.readFood(ui.page === 'food-add' ? ui.foodFind || '' : ''); cur = editing = null;
  open({ title: 'New food', html: field('Name', 'name', y.name, 'autocomplete="off"') + figures({ kcal: y.kcal, g: y.g }, 'Weight, g') + '<p class="soft small gap1">Only the calories are needed. With a weight, you can add it by the gram later.</p>' + check('Remember this food', 'keep', true), ok: 'Add food', check: badFood,
    save: v => { const f = readFigures(v); ui.foodFind = ''; add(f, 1, () => { if (v.keep) { F.remember(S, f); F.countUse(S, f.name); } }); } });
});
on('food-edit', b => {
  const d = b.dataset.d, id = b.dataset.id, f = (peek(d).food || []).find(x => x.id === id); if (!f) return;
  editing = { ...f, d }; cur = null;
  open({ title: 'Change food', html: `<div class="chips gap2">${[[.5, 'Half'], [1, 'As it was'], [2, 'Double']].map(([x, l]) => `<button type="button" class="chip" data-a="food-scale" data-v="${x}" aria-pressed="${x === 1}">${l}</button>`).join('')}</div>${field('Name', 'name', f.name, 'autocomplete="off"')}${figures(f, 'Weight, g')}${S.foods.some(x => plain(x.name) === plain(f.name)) || f.meal ? '' : check('Remember this food', 'keep', false)}`, ok: 'Save',
    extra: danger('food-del', id, 'Remove'), check: badFood,
    save: v => change('Food changed', () => { const o = readFigures(v), e = dayOf(d).food.find(x => x.id === id); if (!e) return; Object.assign(e, o); if (!o.g) delete e.g; if (o.fibre === null) delete e.fibre; if (v.keep) F.remember(S, o); }) });
});
const fill = x => { for (const k of F.FIGURES) if (editing[k] !== null && editing[k] !== undefined) sheet.querySelector(`[name=${k}]`).value = k === 'kcal' ? Math.round(editing[k] * x) : Math.round(editing[k] * x * 10) / 10; };
on('food-scale', b => { const x = +b.dataset.v; fill(x); if (editing.g) sheet.querySelector('[name=g]').value = Math.round(editing.g * x * 10) / 10; sheet.querySelectorAll('[data-a=food-scale]').forEach(c => c.setAttribute('aria-pressed', c === b)); });
/* A new weight for an entry that had one brings its figures along. */
onInput('food-g', el => { const g = pos(el.value); if (editing && editing.g && g) fill(g / editing.g); });
on('food-del', b => { const { d } = editing; close(); change('Food removed', () => { const x = dayOf(d); x.food = x.food.filter(f => f.id !== b.dataset.id); }); });
on('food-saved', b => {
  const id = b.dataset.id, f = S.foods.find(x => x.id === id); if (!f) return;
  editing = null;
  open({ title: 'Saved food', html: field('Name', 'name', f.name, 'autocomplete="off"') + figures(f, 'Weight, g'), ok: 'Save', extra: danger('food-forget', id), check: badFood,
    save: v => change('Saved food changed', () => { const o = readFigures(v), e = S.foods.find(x => x.id === id); if (!e) return; Object.assign(e, o); if (!o.g) delete e.g; if (o.fibre === null) delete e.fibre; }) });
});
on('food-forget', b => { close(); change('Saved food deleted', () => { S.foods = S.foods.filter(f => f.id !== b.dataset.id); }); });
on('food-copy', () => {
  const d = shown(), y = addDays(d, -1), l = (peek(y).food || []).map(f => ({ ...f }));
  open({ title: d === today() ? 'Same as yesterday' : 'Same as the day before', html: `<div class="gap1">${l.map(f => `<label class="check copyfood"><input type="checkbox" name="c-${esc(f.id)}" checked><span class="grow">${named(f)}</span><span class="when">${kcal(f.kcal || 0)}</span></label>`).join('')}</div>`, ok: 'Add these', check: v => l.some(f => v['c-' + f.id]) ? '' : 'Tick at least one food.',
    save: v => { const take = l.filter(f => v['c-' + f.id]); change(many(take.length, 'food') + ' added', () => { for (const f of take) dayOf(d).food.push({ ...f, id: uid() }); }); } });
});

/* ---------- water, also from Today ---------- */
function drink(ml, d = today()) { change(ml > 0 ? 'Added ' + cl(ml) : 'Took off ' + cl(-ml), () => { const x = dayOf(d); x.water = Math.max(0, x.water + ml); }); }
on('water', b => drink(+b.dataset.ml, b.dataset.d));
on('water-other', b => { const d = b.dataset.d; open({ title: 'Add water', html: `<div class="chips gap2">${[[15, 'Cup'], [33, 'Can'], [75, 'Flask'], [100, 'Litre']].map(([n, l]) => `<button type="button" class="chip" data-a="water-set" data-v="${n}">${l}, ${n} cl</button>`).join('')}</div>${field('How much, in cl', 'cl', '', 'inputmode="decimal" autocomplete="off"')}`, ok: 'Add water', check: v => !pos(v.cl) ? 'Type how much you drank, in centilitres.' : pos(v.cl) > 500 ? 'The most at once is 500 cl.' : '', save: v => drink(Math.round(pos(v.cl) * 10), d) }); });
on('water-set', b => { sheet.querySelector('[name=cl]').value = b.dataset.v; });

/* ---------- Today and search ---------- */
card(80, () => {
  const t = today(), s = sleepOf(S, t), k = foodOf(S, t, 'kcal'), w = waterOf(S, t), g = S.settings;
  const fig = (id, name, v, of) => `<button class="tap" data-a="go" data-page="body" data-id="${id}"><span class="soft small">${name}</span><span class="num${v ? '' : ' soft'}">${v || 'No data'}</span>${of ? `<span class="soft small">${of}</span>` : ''}</button>`;
  return section('Body', `<div class="figs bodyfigs"><div>${fig('sleep', 'Slept', s && dur(s), g.sleep && s ? 'of ' + dur(g.sleep) : '')}</div>
  <div>${fig('food', 'Eaten', k !== null && num(k) + ' <span class="unit">kcal</span>', g.kcal ? 'of ' + num(g.kcal) : '')}<button class="btn" data-a="food-open">Add food</button></div>
  <div>${fig('food', 'Water', w && litres(w), g.water ? 'of ' + litres(g.water) : '')}<button class="btn" data-a="water" data-ml="250">Add 25 cl</button></div></div>`);
});
finder('Food', q => { const r = F.findFood(S, q, today()); return r.yours.concat(F.findCommon(DISHES, q), r.ingredients.filter(f => !F.TWICE.includes(f.key))).slice(0, 10).map(f => ({ title: named(f), sub: kcal(f.kcal) + (f.g ? ` for ${num(f.g)} g` : ''), go: `data-a="food-amount" data-id="${esc(f.key)}"` })); });

sample((st, { D, rnd }) => {
  Object.assign(st.settings, { kcal: 2400, protein: 150, carbs: 260, fat: 80, water: 2000 });
  st.foods = [['Café au lait', 65, 3, 6, 3, null, 41], ['Yaourt grec et granola', 310, 18, 34, 11, 250, 33], ['Banane', 105, 1, 27, 0, 120, 26], ['Tartines beurre confiture', 340, 7, 52, 12, null, 14], ['Whey', 120, 24, 3, 2, 30, 19], ['Amandes', 180, 6, 6, 15, 30, 9], ['Pizza du vendredi', 890, 36, 104, 36, null, 4]].map(([name, kcal, protein, carbs, fat, g, n], i) => ({ id: 'sf' + i, name, kcal, protein, carbs, fat, ...(g ? { g } : {}), n }));
  const put = (d, f, x = 1) => { const { n, id, ...r } = f; d.food.push({ ...F.entry(r, x) }); };
  for (let i = 0; i < 42; i++) {
    const d = st.days[D(-i)] = st.days[D(-i)] || {}; if ([6, 11, 12, 23, 30].includes(i)) continue;
    d.food = []; put(d, st.foods[0]); put(d, st.foods[rnd(0, 3) ? 1 : 3]);
    if (!i) { put(d, st.foods[2]); d.water = 750; continue; }
    for (let m = 0; m < 2; m++) { const r = M.RECIPES[rnd(0, M.RECIPES.length - 1)]; put(d, { name: r.name, meal: r.id, ...M.computeTotals(r) }, rnd(13, 19) / 10); }
    for (const n of [2, 4, 5]) if (rnd(0, 2)) put(d, st.foods[n]);
    if (i !== 3 && i !== 17) d.water = rnd(4, 9) * 250;
  }
});
