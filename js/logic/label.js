/* Packaged food: whether the figures typed from a label can be true, and products of Open Food Facts. Pure: no page, no network. */
import { plain, pos } from '../core/util.js';

const KEYS = ['protein', 'carbs', 'fat'];
/* What the figures weigh up to: 4 kcal a gram of protein or carbs, 9 of fat, 2 of fibre. */
const energy = o => 4 * o.protein + 4 * o.carbs + 9 * o.fat + 2 * (o.fibre || 0);
/* Whether the calories and the macros can be true together. Unknown when one is missing. Alcohol and sweeteners are not on the list, so some room is left. */
export function addsUp(o) {
  if (['kcal', ...KEYS].some(k => o[k] === null || o[k] === undefined)) return null;
  return KEYS.reduce((n, k) => n + o[k], o.fibre || 0) <= 102 && Math.abs(energy(o) - o.kcal) <= Math.max(25, o.kcal * .2);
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
  return { key: 'o:' + code, name: (brand && !plain(title).includes(plain(brand)) ? `${title}, ${brand}` : title).slice(0, 90), kcal, protein: figure(n.proteins_100g, 100), carbs: figure(n.carbohydrates_100g, 100), fat: figure(n.fat_100g, 100), fibre: figure(n.fiber_100g, 100), g: 100, ...(serving ? { serving } : {}), fr: true };
}
export const products = list => { const seen = new Set(); return (Array.isArray(list) ? list : []).map(product).filter(p => p && !seen.has(p.key) && seen.add(p.key)); };
