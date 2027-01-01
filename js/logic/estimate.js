/* Calories of a meal described in plain words, in English or French: "big plate of pasta with pesto, 2 eggs". Pure: no page, nothing sent.
   It looks for known foods in the text, reads the amounts beside them, and says which words it did not know. */
import { plain, pos } from '../core/util.js';
import { DISHES } from './dishes.js';

const KEYS = ['kcal', 'protein', 'carbs', 'fat'];
const set = s => new Set(s.split(' '));
const map = s => new Map(s.split(' ').flatMap(p => { const [words, v] = p.split('='); return words.split(',').map(w => [w, isNaN(v) ? v : +v]); }));
const METRIC = { g: 1, ml: 1, kg: 1000, cl: 10, l: 1000 };
const NUMBERS = map('one=1 two,deux=2 three,trois=3 four,quatre=4 five,cinq=5 six=6 seven,sept=7 eight,huit=8 nine,neuf=9 ten,dix=10 dozen,douzaine=12 couple=2');
/* They multiply the amount. */
const SIZES = map('half,demi,demie,moitie=0.5 quarter,quart=0.25 third,tiers=0.33 double=2 triple=3 big,large,grosse,gros,grand,grande,generous,copieux,copieuse,beaucoup,lots,lot,plein=1.4 huge,enorme,giant,geant,geante=1.8 small,petit,petite,little,light,leger,legere,mini=0.7 few,quelques,bit,peu,drizzle,splash,touch,soupcon=0.5');
const UNITS = map('g,gr,gram,gramme=g kg,kilo=kg ml=ml cl=cl l,litre,liter=l kcal,cal,kcals,calorie=kcal slice,tranche,rondelle=slice bowl,bol=bowl plate,assiette,portion,serving,dish,part,pot,tub,barquette,plat,pack,packet,paquet,sachet,bag=portion piece,morceau,unit,unite=piece glass,verre=glass cup,tasse,mug=cup can,canette,tin,boite=can bottle,bouteille=bottle pint,pinte=pint handful,poignee=handful tbsp=tbsp tsp=tsp spoon,spoonful,cuillere,cuilleree=tbsp scoop,boule,dose=scoop square,carre=square');
const AMOUNTS = { slice: 30, handful: 30, tbsp: 15, tsp: 5, scoop: 50, can: 330, pint: 500, bottle: 500, square: 5 };
/* Left out everywhere, also inside the names of foods, so "pain au chocolat" and "pain chocolat" are the same. */
const SMALL = set('a an un une the le la les l de du des d of au aux en in on sur my mon ma mes some s');
/* Words that are no food and are not worth mentioning as unknown. */
const IDLE = set('i j je had have ai ate eaten eat mange manger pris prendre took bu drank drink boisson then and et for pour at to this ce cet cette morning matin midi soir lunch dinner breakfast dejeuner diner petit-dejeuner snack gouter dessert starter entree main meal repas homemade maison fait made from mcdonald mcdo restaurant resto about around environ roughly peu pres presque maybe peut etre like genre type style quite assez tres very really vraiment bien it its was were etait c est y il avait there ou or plus extra more good bon bonne nice fresh frais fraiche hot chaud chaude cold froid froide grilled grille grillee roasted roast roti rotie baked boiled steamed vapeur cooked cuit cuite cru crue raw sauteed saute sautee poele poelee four oven pan whole entier entiere full normal normale classic classique plain nature dry sec red white green rouge blanc blanche vert verte black noir noire full-fat side accompagnement accompanied topped dessus chopped sliced diced melted fondu fondue size taille just juste only seulement also aussi me moi myself we nous on with avec piece that qui que filet mais but salt sel');
const raw = { NOT: 'no sans without not pas ni', LINKS: 'with avec', BREAKS: ', ; + & . ( ) / : then puis' };

/* One form for singular and plural. Both the text and the names go through it, so odd results still meet. */
const stem = w => w.length < 4 || /^\d/.test(w) ? w : w.replace(/ies$/, 'y').replace(/oes$/, 'o').replace(/[sx]$/, '');
/* Without its accent, tea would be the word "the", pâté pasta, and maize the French "but". */
const split = s => plain(String(s).normalize('NFC').replace(/\bth[ée]s?(?![\p{L}])/giu, m => /é/i.test(m) ? 'tea' : m).replace(/pât[ée]s?(?![\p{L}])/giu, m => /é/i.test(m) ? 'rillettes' : m).replace(/maïs/gi, 'corn')).replace(/½/g, ' 1/2 ').replace(/¼/g, ' 1/4 ').replace(/\n/g, ' , ')
  .replace(/\b(?:cuill?\w*\s*(?:a\s+)?soupe|c\.?\s?a\.?\s?s\b\.?|cas\b|table\s?spoons?|tbsps?)/g, ' tbsp ').replace(/\b(?:cuill?\w*\s*(?:a\s+)?cafe|c\.?\s?a\.?\s?c\b\.?|cac\b|tea\s?spoons?|tsps?)/g, ' tsp ')
  .replace(/\b\d+(?:[.,]\d+)?\s?%/g, ' ').replace(/\b\d{1,2}(?:\s?[ap]m|\s?h(?:\s?\d\d)?|:\d\d)\b/g, ' ')
  .replace(/\b(\d+) (?:and a half|et demie?)\b/g, '$1.5').replace(/(\d)\s*[x×]\s/g, '$1 ').replace(/\s[x×]\s*(\d)/g, ' $1').replace(/\b(?:salt (?:and|&) pepper|sel (?:et|&) poivre)\b/g, ' ').replace(/\b(?:and|et)\b/g, '&').replace(/\btacos \d (?=viande)/g, 'tacos ')
  .match(/\d+\/\d+|\d+(?:[.,]\d+)?|\p{L}+|[,;+&.()/:]/gu) || [];
const words = s => split(s).filter(w => !SMALL.has(w)).map(stem);
const NOT = new Set(raw.NOT.split(' ').map(stem)), LINKS = new Set(raw.LINKS.split(' ')), BREAKS = new Set(raw.BREAKS.split(' ').map(stem));
const sameStem = m => new Map([...m].flatMap(([k, v]) => [[k, v], [stem(k), v]]));
const UNCOOKED = new Set('dry dried raw uncooked sec seche cru crue'.split(' '));
const numbers = sameStem(NUMBERS), sizes = sameStem(SIZES), units = sameStem(UNITS), idle = new Set([...IDLE].map(stem));

const index = (list, into = new Map()) => { for (const f of list) for (const w of f.words) { const k = words(w).join(' '); if (k) into.set(k, f); } return into; };
const KNOWN = index(DISHES), byName = new Map(DISHES.map(f => [f.name, f]));

/* At most one letter wrong, missing, extra or swapped. */
export function close(a, b) {
  if (a[0] !== b[0] || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const x = a.slice(i), y = b.slice(i);
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
}

/* Saved foods count as typed by the person: their figures win over the table. */
const own = f => ({ name: f.name, words: [f.name], yours: true, portion: f.g || null, piece: null, u: {}, per: Object.fromEntries(KEYS.map(k => [k, f[k] ?? null])) });
const isNumber = w => /^\d/.test(w) || numbers.has(w);
const valueOf = w => numbers.has(w) ? numbers.get(w) : w.includes('/') ? (([a, b]) => +b ? a / b : 1)(w.split('/')) : pos(w);

/* Grams for what was said. `sure` when it was a weight or a volume. */
function gramsOf(f, q, plural) {
  const n = q.n ?? 1, unit = q.unit, one = f.portion;
  const metric = METRIC[unit];
  if (metric) return { g: n * metric * q.size, sure: true };
  let each;
  if (unit === 'portion') each = one;
  else if (unit === 'piece') each = f.piece || one;
  else if (unit) each = f.u[unit] || (unit === 'glass' ? f.u.ml ? 200 : one : unit === 'cup' ? f.u.ml ? 240 : 160 : unit === 'bowl' ? f.u.ml ? 300 : one : unit === 'can' && !f.u.ml ? one : AMOUNTS[unit]);
  else each = q.n !== null ? f.piece || one : f.piece && !plural && !f.u.many ? f.piece : one;
  return { g: n * each * q.size, sure: false };
}
function figures(f, q, plural) {
  const r1 = n => Math.round(n * 10) / 10;
  let g, sure, out;
  if (f.yours) {
    /* A saved food is one portion. Its weight, when known, lets a typed weight or measure count. */
    const metric = METRIC[q.unit], x = metric && f.portion ? (q.n ?? 1) * metric * q.size / f.portion : (metric ? 1 : q.n ?? 1) * q.size;
    g = f.portion ? r1(f.portion * x) : null; sure = !metric || !!f.portion;
    out = Object.fromEntries(KEYS.map(k => [k, f.per[k] === null ? null : f.per[k] * x]));
  } else {
    ({ g, sure } = gramsOf(f, q, plural)); out = Object.fromEntries(KEYS.map(k => [k, f[k] * g / 100]));
  }
  if (q.kcal !== null) { const x = out.kcal ? q.kcal / out.kcal : null; for (const k of KEYS) out[k] = k === 'kcal' ? q.kcal : x && out[k] !== null ? out[k] * x : null; g = null; sure = true; }
  return { ...out, g, sure };
}

const nothing = () => ({ n: null, unit: null, size: 1, kcal: null, said: false });
/* { items: [{ name, g, ml, kcal, protein, carbs, fat, sure, yours }], unknown: [words], total: { kcal, … }, low, high }.
   total is null when nothing was recognised. A macro is null when one of the foods does not say. */
export function estimate(text, saved = []) {
  const shown = split(text).filter(w => !SMALL.has(w)), t = shown.map(stem);
  const mine = index(saved.filter(f => f.kcal !== null && f.kcal !== undefined).map(own)), longest = Math.max(4, ...[...KNOWN.keys(), ...mine.keys()].map(k => k.split(' ').length));
  const at = (i, n) => { const k = t.slice(i, i + n).join(' '); return mine.get(k) || KNOWN.get(k); };
  const items = [], unknown = [];
  let q = nothing(), run = [], before = [], odd = [], not = false, gap = '';
  /* An amount at the end of a part belongs to the food before it: "rice 150 g". */
  const end = by => {
    /* "Pizza (half)": what the brackets say is about the food before them. */
    const last = run[run.length - 1] || before[before.length - 1];
    if (q.said && last && !last.q.said) last.q = q;
    else if (q.kcal !== null) { items.push({ custom: odd.join(' ') || 'Calories', q }); odd = []; }
    unknown.push(...odd); q = nothing(); before = by === '(' ? run : []; run = []; odd = []; not = false; gap = by === '(' ? 'with' : by;
  };
  for (let i = 0; i < t.length; i++) {
    const w = t[i];
    let n = Math.min(longest, t.length - i), f = null;
    for (; n > 0 && !(f = at(i, n)); n--);
    if (f && (n > 1 || !(sizes.has(w) || units.has(w) && q.n !== null && at(i + 1, 1)))) {
      if (!not) { const it = { f, q, plural: /[sx]$/.test(shown[i + n - 1]) || (n > 1 && /[sx]$/.test(shown[i])), gap }; items.push(it); run.push(it); unknown.push(...odd); }
      q = nothing(); odd = []; not = false; gap = ''; i += n - 1; continue;
    }
    if (LINKS.has(w) || BREAKS.has(w)) { end(w === '(' ? w : LINKS.has(w) || w === ':' ? 'with' : 'and'); continue; }
    if (NOT.has(w)) { not = true; continue; }
    if (isNumber(w)) { const v = valueOf(w); if (v > 0) { q.n = q.n !== null && !q.unit && w.includes('/') ? q.n + v : v; q.said = true; } continue; }
    if (sizes.has(w)) { q.size *= sizes.get(w); q.said = true; continue; }
    if (units.has(w)) {
      const u = units.get(w);
      if (u === 'kcal') { if (q.n !== null) { q.kcal = q.n; q.n = null; } }
      else if (!(q.unit && u === 'portion')) q.unit = u;
      q.said = true;
      /* "Rice 150 g chicken 200 g": a weight right after a food is that food's. */
      const last = run[run.length - 1];
      if (METRIC[u] && last && !last.q.said && !odd.length) { last.q = q; q = nothing(); }
      continue;
    }
    /* "Rice 100 g dry": said after the amount. */
    const said = UNCOOKED.has(w) && !odd.length && (run[run.length - 1] || before[before.length - 1]);
    if (said && said.f.dry) { said.f = byName.get(said.f.dry); continue; }
    if (idle.has(w) || w.length < 2) continue;
    if (not) { not = false; continue; }
    const near = w.length > 4 && [...KNOWN.keys()].find(k => k.length > 4 && !k.includes(' ') && close(w, k));
    if (near) { t[i] = near; i--; continue; }
    odd.push(shown[i]);
  }
  end('');
  const out = items.map((it, i) => {
    if (it.custom) return { name: it.custom[0].toUpperCase() + it.custom.slice(1), kcal: it.q.kcal, protein: null, carbs: null, fat: null, g: null, sure: true };
    const { f, q } = it, next = items[i + 1], was = items[i - 1];
    /* "Chicken sandwich" or "sandwich with ham": the filling is counted by itself, so only the bread is left of the sandwich. */
    const filled = f.u.base && ((next && !next.custom && ['', 'with'].includes(next.gap) && !next.f.u.ml) || (was && !was.custom && it.gap === '' && !was.f.u.ml));
    const b = filled && byName.get(f.u.base.name), use = b ? { ...b, portion: f.u.base.g, piece: f.u.base.g, u: {} } : f;
    return { name: b ? `${f.name}, without the filling` : f.name, ...figures(use, q, it.plural), ...(f.u.ml ? { ml: true } : {}), ...(f.yours ? { yours: true } : {}) };
  });
  const sum = k => out.some(x => x[k] === null) ? null : out.reduce((n, x) => n + x[k], 0), off = out.reduce((n, x) => n + x.kcal * (x.sure ? .1 : .25), 0), kcal = sum('kcal');
  return { items: out, unknown, total: out.length ? Object.fromEntries(KEYS.map(k => [k, sum(k)])) : null, low: kcal === null ? 0 : tens(kcal - off), high: kcal === null ? 0 : tens(kcal + off) };
}
/* An estimate is not known to the calorie. */
export const tens = n => n < 50 ? Math.round(n) : Math.round(n / 10) * 10;
/* What goes into the day, `x` times the estimate. */
export function asFood(text, total, x = 1) {
  const s = text.trim().replace(/\s+/g, ' '), name = s.length > 80 ? s.slice(0, 79).trimEnd() + '…' : s;
  return { name: name[0].toUpperCase() + name.slice(1), kcal: tens(total.kcal * x), ...Object.fromEntries(KEYS.slice(1).map(k => [k, total[k] === null ? null : Math.round(total[k] * x)])) };
}

/* ---------- asking Claude, by sharing and pasting ---------- */
/* `photo`: a picture goes with it. */
export const question = (text, photo) => { const s = text.trim().replace(/\s+/g, ' '); return `Estimate the calories of ${photo ? 'the meal in this photo' + (s ? `. About it: "${s}"` : '') : `this meal: "${s}"`}.
Assume normal portions where the amount is not clear, and do not ask me anything back. Say in one or two lines what you assumed, then end with exactly two lines in this form:
MEAL: short name of the meal
TOTAL: 650 kcal, 35 g protein, 70 g carbs, 22 g fat`; };
/* { name, kcal, protein, carbs, fat } from a pasted answer, or null. */
export function readTotal(answer) {
  const text = String(answer).replace(/[*_`#]/g, ''), s = [...text.matchAll(/total[^\d\n]{0,20}([^\n]+)/gi)].map(m => m[1]).reverse().find(l => /kcal|calorie/i.test(l)); if (!s) return null;
  const k = s.match(/(\d{1,2}[ ,.\u202f\u00a0]\d{3}|\d+(?:[.,]\d+)?)\s*(?:k?cal)/i), of = w => { const m = s.match(new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*g\\s*(?:of\\s+|de\\s+)?(?:${w})`, 'i')); return m ? pos(m[1]) : null; };
  const kcal = k ? /^\d{1,2}\D\d{3}$/.test(k[1]) ? +k[1].replace(/\D/g, '') : pos(k[1]) : null, name = text.match(/^\s*meal\s*:\s*(\S.*)$/im);
  return kcal && kcal <= 1e4 ? { name: name ? name[1].trim() : '', kcal, protein: of('prot'), carbs: of('carb|gluc'), fat: of('fat|lip') } : null;
}
