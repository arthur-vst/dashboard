/* Packaged food: the figures on a label that was photographed, and products of Open Food Facts. Pure: no page, no network. */
import { plain, pos } from '../core/util.js';

const KEYS = ['protein', 'carbs', 'fat'];
/* What the figures weigh up to: 4 kcal a gram of protein or carbs, 9 of fat, 2 of fibre. */
const energy = (o, fibre = 0) => 4 * o.protein + 4 * o.carbs + 9 * o.fat + 2 * fibre;
/* Whether the calories and the macros can be true together. Unknown when one is missing. Alcohol and sweeteners are not on the list, so some room is left. */
export function addsUp(o) {
  if (['kcal', ...KEYS].some(k => o[k] === null || o[k] === undefined)) return null;
  return KEYS.reduce((n, k) => n + o[k], 0) <= 102 && Math.abs(energy(o) - o.kcal) <= Math.max(25, o.kcal * .2);
}

const LINES = {
  fat: /mati\w*\s*gr\w*|lipides?|\bfat\b|\bfett\b|grassi/, carbs: /glucid\w*|carbohydrate\w*|kohlenhydrate|hidratos/, protein: /prot[eé]\w*|eiwei/, fibre: /fibres?\b|fiber|ballaststoffe/
};
/* Readings of one printed amount, the likeliest first. The camera often takes the unit "g" for a 9 or an 8, and loses the comma. */
function readings(text) {
  const s = text.replace(/(\d)\s*[oO](?=[\s,.\dg]|$)/g, '$10').replace(/(^|[\s<])[oO](?=\s*[,.]\s*\d|\s*g)/g, '$10').replace(/(\d)\s*([,.])\s*(\d)/g, '$1$2$3');
  const m = s.match(/(\d+(?:[.,]\d+)?)\s*(g\b|9(?!\d)|q\b)?/); if (!m) return [];
  const out = [], put = v => { if (v !== null && v <= 100 && !out.includes(v)) out.push(v); }, t = m[1];
  const unit = !!m[2], ends = !unit && t.length > 1 && /[89]$/.test(t) && t.replace(/[.,]?[89]$/, '');
  if (ends && /[.,]\d+[89]$/.test(t)) put(pos(t.slice(0, -1)));
  put(pos(t)); if (ends) put(pos(ends));
  if (/^\d{2,4}$/.test(t)) { put(pos(t.slice(0, -1) + '.' + t.slice(-1))); if (ends && ends.length > 1) put(pos(ends.slice(0, -1) + '.' + ends.slice(-1))); }
  return out;
}
/* { kcal, protein, carbs, fat } for 100 g from the text read on a label. null for what was not found. */
export function readLabel(text) {
  const lines = plain(text).split('\n').map(l => l.replace(/[|\[\]{}_]/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean), all = lines.join('\n');
  /* When the portion is printed before the 100 g, the second figure of each line is the one for 100 g. */
  const head = lines.find(l => /100\s?(?:g|9|q|ml)/.test(l) && /portion|serving|par \d|pour \d/.test(l.replace(/(?:pour|par|per)?\s*100\s?(?:g|9|q|ml)/, ' '))) || '';
  const h = head.search(/100\s?(?:g|9|q|ml)/), other = head.search(/portion|serving|(?:par|pour|per) (?!100\b)\d/), second = h >= 0 && other >= 0 && other < h;
  const amounts = l => { const p = l.replace(/%/g, ' % ').split(/(?<=\d\s?g)\s|(?<=\d)\s+(?=<?\s?\d)/).filter(x => /\d/.test(x)); return readings((second && p[1]) || p[0] || ''); };
  const found = {};
  for (const k in LINES) {
    const i = lines.findIndex(l => LINES[k].test(l) && !/^(?:dont|of which|dos|acides)/.test(l)); if (i < 0) continue;
    const rest = lines[i].slice(lines[i].search(LINES[k])).replace(LINES[k], ' '), next = lines[i + 1] || '';
    found[k] = amounts(/\d/.test(rest) ? rest : /^[<\d\s]/.test(next) ? next : '');
  }
  /* Energy is printed twice: kJ is 4.184 times kcal. The two together settle a badly read figure. */
  const number = v => +v.replace(/\D/g, ''), near = re => [...all.matchAll(re)].map(m => number(m[1])).filter(v => v <= 4000), at = l => l[second && l.length > 1 ? 1 : 0] ?? null;
  const kcals = [...near(/(\d{1,3})\s*k?\s?cal/g), ...near(/k\s?j\s?[\/(]\s?(\d{1,3})(?!\d)/g)].filter(v => v <= 950), kjs = near(/(\d{2,4})\s*k\s?[j)1i]/g);
  const from = kjs.map(v => Math.round(v / 4.184)).filter(v => v <= 950), sure = kcals.find((v, i) => (!second || i > 0 || kcals.length < 2) && from.some(w => Math.abs(w - v) <= 3));
  const kcalOptions = [...new Set([sure, at(kcals), at(from), ...kcals, ...from].filter(v => v !== undefined && v !== null))];
  const one = k => (found[k] && found[k].length ? found[k] : [null]);
  let best = null;
  for (const [ei, kcal] of (kcalOptions.length ? kcalOptions : [null]).entries()) for (const [pi, protein] of one('protein').entries()) for (const [ci, carbs] of one('carbs').entries()) for (const [fi, fat] of one('fat').entries()) for (const fibre of one('fibre')) {
    const o = { kcal, protein, carbs, fat }, full = KEYS.every(k => o[k] !== null) && kcal !== null;
    const miss = full ? Math.abs(energy(o, fibre || 0) - kcal) / Math.max(40, kcal) : 0, score = Math.max(0, miss - .06) * 20 + (ei + pi + ci + fi) * .5 + (KEYS.reduce((n, k) => n + (o[k] || 0), 0) > 102 ? 50 : 0);
    if (!best || score < best.score) best = { score, o };
  }
  return best.o;
}

/* ---------- Open Food Facts ---------- */
/* A barcode typed by hand: 8, 12, 13 or 14 digits whose last one checks the others. */
export function barcode(q) {
  const s = String(q).replace(/[\s-]/g, ''); if (!/^(?:\d{8}|\d{12,14})$/.test(s)) return null;
  const sum = [...s.slice(0, -1)].reverse().reduce((n, c, i) => n + c * (i % 2 ? 1 : 3), 0);
  return (10 - sum % 10) % 10 === +s.slice(-1) ? s : null;
}
const figure = (v, top) => { const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? +v : NaN; return Number.isFinite(n) && n >= 0 && n <= top ? Math.round(n * 10) / 10 : null; };
/* One of its products as a food for 100 g, or null without a name or calories. Anyone can edit that database, so nothing is taken on trust. */
export function product(p) {
  if (!p || typeof p !== 'object') return null;
  const n = p.nutriments && typeof p.nutriments === 'object' ? p.nutriments : {}, word = v => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '', code = String(p.code ?? '');
  const title = word(p.product_name_fr) || word(p.product_name), brand = word(Array.isArray(p.brands) ? p.brands[0] : p.brands).split(',')[0].trim();
  const kj = figure(n['energy-kj_100g'] ?? n.energy_100g, 4000), kcal = figure(n['energy-kcal_100g'], 950) ?? (kj === null ? null : Math.round(kj / 4.184));
  if (!title || kcal === null || !/^\d{6,14}$/.test(code)) return null;
  const serving = figure(p.serving_quantity, 2000);
  return { key: 'o:' + code, name: (brand && !plain(title).includes(plain(brand)) ? `${title}, ${brand}` : title).slice(0, 90), kcal, protein: figure(n.proteins_100g, 100), carbs: figure(n.carbohydrates_100g, 100), fat: figure(n.fat_100g, 100), g: 100, ...(serving ? { serving } : {}), fr: true };
}
export const products = list => { const seen = new Set(); return (Array.isArray(list) ? list : []).map(product).filter(p => p && !seen.has(p.key) && seen.add(p.key)); };
