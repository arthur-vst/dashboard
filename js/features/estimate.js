/* A meal described or photographed, and the figures of a label. */
import { S } from '../core/store.js';
import { $, ui, on, onInput, open, sheet, field, area, check, toast, esc } from '../core/ui.js';
import { num, pos, today, longDay } from '../core/util.js';
import * as F from '../logic/food.js';
import * as E from '../logic/estimate.js';
import { addsUp } from '../logic/label.js';
import { pick, small } from '../core/photo.js';
import { add, shown, badKcal } from './food.js';

const kcal = n => num(n) + ' kcal', to = () => 'Add to ' + (shown() === today() ? 'today' : longDay(shown()));
const macros = o => [...Object.keys(F.MACROS), 'fibre'].filter(k => o[k] !== null && o[k] !== undefined).map(k => `${num(o[k])} g ${(F.MACROS[k] || 'Fibre').toLowerCase()}`).join(', ') || 'Calories only';

/* ---------- a meal in words, or in a photo ---------- */
let photo = null, picture = '', size = 1;
const box = () => sheet.querySelector('[name=meal]');
/* What the box holds: Claude's answer when one was pasted, otherwise a description. */
function guess(text) {
  const a = E.readTotal(text); if (a) return { food: { ...E.asFood(a.name || 'Meal', a), kcal: Math.round(a.kcal) }, answer: true };
  const e = E.estimate(text, S.foods); return { e, food: e.total && E.asFood(text, e.total, size) };
}
function result(text) {
  if (!text.trim()) return photo ? '' : '<p class="soft small">For example: big plate of pasta with pesto, 2 eggs, a glass of wine. English or French. Without an amount, Desk assumes a normal portion.</p>';
  const { e, food, answer } = guess(text);
  if (answer) return `<p class="small-hero num">${kcal(food.kcal)}</p><p class="soft small">${macros(food)}. Claude's estimate.</p>`;
  const odd = e.unknown.length ? `<p class="gap1">Not counted, because Desk does not know: ${esc([...new Set(e.unknown)].join(', '))}. Add its calories after it, like "${esc(e.unknown[0])} 200 kcal", or ask Claude.</p>` : '';
  if (!food) return odd || '<p class="soft">No food in there yet.</p>';
  return `<p class="small-hero num">${kcal(food.kcal)}</p><p class="soft small">Likely ${num(E.tens(e.low * size))} to ${num(E.tens(e.high * size))}. ${macros(food)}.</p>${odd}
  <ul class="list gap1 guessed">${e.items.map(i => `<li><span class="grow"><span class="t1">${esc(i.name)}</span>${i.g !== null ? `<span class="line2">${i.sure ? '' : 'about '}${num(i.g * size)} ${i.ml ? 'ml' : 'g'}</span>` : ''}</span><span class="when">${kcal(E.tens(i.kcal * size))}</span></li>`).join('')}</ul>
  <div class="chips gap1" role="group" aria-label="Size of the meal">${[[.7, 'Small'], [1, 'Normal'], [1.4, 'Large']].map(([v, l]) => `<button type="button" class="chip" data-a="meal-size" data-v="${v}" aria-pressed="${v === size}">${l}</button>`).join('')}</div>`;
}
const draw = () => { $('#mealsum').innerHTML = result(box().value); };
const claude = () => photo ? `<img class="mealphoto" src="${picture}" alt="Your meal"><p class="soft small gap1">Desk cannot recognise a photo by itself. Send it to Claude, copy the answer, and paste it in the box above.</p><div class="row wrap gap1"><button type="button" class="btn main" data-a="meal-send">Send to Claude</button><button type="button" class="btn" data-a="meal-photo">Another photo</button></div>`
  : '<div class="row wrap gap1"><button type="button" class="btn" data-a="meal-photo">Take a photo</button><button type="button" class="btn" data-a="meal-library">Choose a photo</button><button type="button" class="btn" data-a="meal-send">Ask Claude</button></div>';
const forget = () => { if (picture) URL.revokeObjectURL(picture); photo = null; picture = ''; };
on('meal-guess', b => {
  forget(); size = 1; const typed = b.dataset.id === 'typed' ? ui.foodFind || '' : '';
  open({ title: 'Estimate a meal', html: `${area('What did you eat?', 'meal', typed, 'rows="3" data-i="meal-text" autofocus')}<div id="mealphoto" class="gap1">${claude()}</div><div id="mealsum" class="gap2" aria-live="polite">${result(typed)}</div>${check('Remember this meal', 'keep', false)}`,
    ok: to(), closed: forget,
    check: v => { const { food } = guess(v.meal); return food ? badKcal(food.kcal) : photo && !v.meal.trim() ? "Send the photo to Claude, then paste its answer in the box." : 'Describe the meal with at least one food Desk knows, or ask Claude.'; },
    save: v => { const { food } = guess(v.meal); ui.foodFind = ''; add(food, 1, () => { if (v.keep) { F.remember(S, food); F.countUse(S, food.name); } }); } });
});
onInput('meal-text', draw);
on('meal-size', b => { size = +b.dataset.v; draw(); const c = sheet.querySelector(`[data-a=meal-size][data-v="${b.dataset.v}"]`); if (c) c.focus(); });
const take = camera => pick(async f => {
  let p; try { p = await small(f); } catch (e) { return toast('This picture cannot be opened.'); }
  if (!$('#mealphoto')) return;
  forget(); photo = p; picture = URL.createObjectURL(p); $('#mealphoto').innerHTML = claude(); draw();
}, camera);
on('meal-photo', () => take(true));
on('meal-library', () => take(false));
/* The question is copied too: some apps take only the picture from the share sheet. */
on('meal-send', async () => {
  const text = box().value; if (!photo && !text.trim()) { box().focus(); return toast('Describe the meal first.'); }
  const q = E.question(E.readTotal(text) ? '' : text, !!photo), copied = navigator.clipboard ? navigator.clipboard.writeText(q).then(() => true, () => false) : Promise.resolve(false);
  const o = photo ? { files: [photo], text: q } : { text: q };
  if (navigator.share && (!navigator.canShare || navigator.canShare(o))) {
    try { await navigator.share(o); toast('Paste the answer in the box. If Claude shows no question, paste it there first.'); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  toast(await copied ? photo ? 'Question copied. Paste it in Claude with the photo.' : 'Question copied. Paste it in Claude.' : 'Your phone refused to share this.');
});

/* ---------- a label, typed in ---------- */
const NAMES = { kcal: 'Calories', ...Object.fromEntries(Object.keys(F.MACROS).map(k => [k, F.MACROS[k] + ', g'])), fibre: 'Fibre, g' }, typed = v => Object.fromEntries(F.FIGURES.map(k => [k, pos(v[k])]));
function eaten() {
  const o = typed(Object.fromEntries(new FormData(sheet.querySelector('form')))), g = pos(sheet.querySelector('[name=g]').value), wrong = addsUp(o) === false ? '<p class="gap1">These figures do not add up. Check them against the label.</p>' : '';
  if (o.kcal === null || !g) return `<p class="soft">${o.kcal === null ? 'Type the calories for 100 g.' : 'Type the weight you ate.'}</p>${wrong}`;
  const e = F.entry({ ...o, name: '', g: 100 }, g / 100); return `<p class="small-hero num">${kcal(e.kcal)}</p><p class="soft small">${macros(e)}</p>${wrong}`;
}
const count = () => { $('#labelsum').innerHTML = eaten(); };
on('label-open', () => {
  const input = (label, k, more = '') => field(label, k, '', `inputmode="decimal" data-i="label-n" autocomplete="off" ${more}`);
  open({ title: 'From a label', html: `<p class="soft gap1">Copy the column for 100 g.</p><div class="two">${F.FIGURES.map((k, i) => input(NAMES[k], k, i ? '' : 'autofocus')).join('')}${input('Weight you ate, g', 'g')}</div>
  <div id="labelsum" class="gap2" aria-live="polite"></div>${field('Name', 'name', '', 'autocomplete="off" placeholder="Granola"')}${check('Remember this food', 'keep', true)}`, ok: to(),
    check: v => F.FIGURES.some(k => v[k].trim() && pos(v[k]) === null) ? 'One of the numbers cannot be read.' : pos(v.kcal) === null ? 'Type the calories for 100 g.' : pos(v.kcal) > 950 ? 'No food has more than 900 kcal for 100 g. Did you take the kJ?' : F.FIGURES.some(k => k !== 'kcal' && pos(v[k]) > 100) ? '100 g cannot hold more than 100 g of something.' : !pos(v.g) ? 'Type the weight you ate.' : pos(v.g) > 5000 ? 'The most is 5,000 g.' : v.keep && !v.name.trim() ? 'Give it a name, so you can find it again.' : '',
    save: v => { const f = { name: v.name.trim() || 'Packaged food', g: 100, ...typed(v) }; add(f, pos(v.g) / 100, () => { if (v.keep) { F.remember(S, f); F.countUse(S, f.name); } }); } });
  count();
});
onInput('label-n', count);
