/* A meal described or photographed, and a label read by the camera. */
import { S } from '../core/store.js';
import { $, on, onInput, open, sheet, field, area, check, toast, esc } from '../core/ui.js';
import { num, pos, today, longDay } from '../core/util.js';
import * as F from '../logic/food.js';
import * as E from '../logic/estimate.js';
import { readLabel, addsUp } from '../logic/label.js';
import { pick, small, readText } from '../core/photo.js';
import { add, shown, badKcal } from './food.js';

const kcal = n => num(n) + ' kcal', to = () => 'Add to ' + (shown() === today() ? 'today' : longDay(shown()));
const macros = o => Object.keys(F.MACROS).filter(k => o[k] !== null).map(k => `${num(o[k])} g ${F.MACROS[k].toLowerCase()}`).join(', ') || 'Calories only';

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
on('meal-guess', () => {
  forget(); size = 1;
  open({ title: 'Estimate a meal', html: `${area('What did you eat?', 'meal', '', 'rows="3" data-i="meal-text" autofocus')}<div id="mealphoto" class="gap1">${claude()}</div><div id="mealsum" class="gap2" aria-live="polite">${result('')}</div>${check('Remember this meal', 'keep', false)}`,
    ok: to(), closed: forget,
    check: v => { const { food } = guess(v.meal); return food ? badKcal(food.kcal) : photo && !v.meal.trim() ? "Send the photo to Claude, then paste its answer in the box." : 'Describe the meal with at least one food Desk knows, or ask Claude.'; },
    save: v => { const { food } = guess(v.meal); add(food, 1, () => { if (v.keep) { F.remember(S, food); F.countUse(S, food.name); } }); } });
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

/* ---------- a label ---------- */
let scan = 0;
const FIELDS = ['kcal', ...Object.keys(F.MACROS)];
const readFields = () => Object.fromEntries(FIELDS.map(k => [k, pos(sheet.querySelector(`[name=${k}]`).value)]));
function eaten() {
  const o = readFields(), g = pos(sheet.querySelector('[name=g]').value), wrong = addsUp(o) === false ? '<p class="gap1">These figures do not add up. Check them against the label.</p>' : '';
  if (o.kcal === null || !g) return `<p class="soft">${o.kcal === null ? 'The calories for 100 g are missing.' : 'Type the weight you ate.'}</p>${wrong}`;
  const e = F.entry({ ...o, name: '', g: 100 }, g / 100); return `<p class="small-hero num">${kcal(e.kcal)}</p><p class="soft small">${macros(e)}</p>${wrong}`;
}
const count = () => { $('#labelsum').innerHTML = eaten(); };
const say = t => { const el = $('#labelsay'); if (el) el.textContent = t; };
function photographLabel(camera) {
  pick(async f => {
    const mine = ++scan; say('Reading the label. The first time takes longer.');
    let o; try { o = readLabel(await readText(f)); } catch (e) { if (mine === scan) say('The label reader could not start. Check your connection, or type the figures.'); return; }
    if (mine !== scan || !$('#labelsay')) return;
    for (const k of FIELDS) sheet.querySelector(`[name=${k}]`).value = o[k] ?? '';
    const got = FIELDS.filter(k => o[k] !== null).length;
    say(!got ? 'Nothing could be read. Try again closer, flat and in good light, or type the figures.' : got < FIELDS.length ? 'Some figures could not be read. Fill them in from the label.' : 'Compare these with the label before you add it.'); count();
  }, camera);
}
on('label-scan', () => {
  scan++;
  open({ title: 'Scan a label', html: `<p id="labelsay" class="soft gap1" role="status">Photograph the nutrition table, close and flat.</p>
  <div class="row wrap gap1"><button type="button" class="btn" data-a="label-photo">Take a photo</button><button type="button" class="btn" data-a="label-library">Choose a photo</button></div>
  <h3 class="gap2">For 100 g on the label</h3><div class="two">${field('Calories', 'kcal', '', 'inputmode="decimal" data-i="label-n" autocomplete="off"')}${Object.keys(F.MACROS).map(k => field(F.MACROS[k] + ', g', k, '', 'inputmode="decimal" data-i="label-n" autocomplete="off"')).join('')}</div>
  ${field('Weight you ate, g', 'g', '', 'inputmode="decimal" data-i="label-n" autocomplete="off"')}<div id="labelsum" class="gap2" aria-live="polite"></div>${field('Name', 'name', '', 'autocomplete="off" placeholder="Granola"')}${check('Remember this food', 'keep', true)}`,
    ok: to(), closed: () => { scan++; },
    check: v => FIELDS.some(k => v[k].trim() && pos(v[k]) === null) ? 'One of the numbers cannot be read.' : pos(v.kcal) === null ? 'Type the calories for 100 g.' : pos(v.kcal) > 950 ? 'No food has more than 900 kcal for 100 g. Did you take the kJ?' : Object.keys(F.MACROS).some(k => pos(v[k]) > 100) ? '100 g cannot hold more than 100 g of something.' : !pos(v.g) ? 'Type the weight you ate.' : pos(v.g) > 5000 ? 'The most is 5,000 g.' : v.keep && !v.name.trim() ? 'Give it a name, so you can find it again.' : '',
    save: v => { const f = { name: v.name.trim() || 'Packaged food', g: 100, ...Object.fromEntries(FIELDS.map(k => [k, pos(v[k])])) }; add(f, pos(v.g) / 100, () => { if (v.keep) { F.remember(S, f); F.countUse(S, f.name); } }); } });
  count(); photographLabel(true);
});
on('label-photo', () => photographLabel(true));
on('label-library', () => photographLabel(false));
onInput('label-n', count);
