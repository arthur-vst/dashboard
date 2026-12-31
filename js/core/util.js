/* Dates, numbers and text. No page access, so it can be tested on its own. */
export const DAY = 864e5, MIN = 6e4;
export const pad = n => String(n).padStart(2, '0');
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const plain = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/gi, 'oe').toLowerCase();
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export const clamp = (v, a, z) => Math.max(a, Math.min(z, v));

/* A day is always the text 'YYYY-MM-DD' in the phone's own time zone. */
export const iso = d => { d = new Date(d); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
export const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const today = () => iso(new Date());
export const addDays = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
/* 31 January plus one month is the last day of February. */
export const addMonths = (s, n) => { const d = day(s), w = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(w, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return iso(d); };
export const daysBetween = (a, b) => Math.round((day(b) - day(a)) / DAY);
export const monday = s => addDays(s, -((day(s).getDay() + 6) % 7));
export const isDay = s => /^\d{4}-\d\d-\d\d$/.test(s || '') && iso(day(s)) === s;
/* 'HH:MM' to minutes after midnight, and back. */
export const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
export const toTime = n => pad(Math.floor(n / 60)) + ':' + pad(Math.round(n % 60));

/* A comma is read as a decimal mark, as on a French iPhone. */
export function parseNum(s) {
  const m = String(s ?? '').match(/-?\d[\d\s\u00a0\u202f.,']*/);
  if (!m) return null;
  let t = m[0].replace(/[\s\u00a0\u202f']/g, '').replace(/[.,]+$/, '');
  const c = t.lastIndexOf(','), p = t.lastIndexOf('.');
  if (c >= 0 && p >= 0) t = c > p ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  else if (c >= 0) t = t.split(',').length > 2 ? t.replace(/,/g, '') : t.replace(',', '.');
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
/* A number typed by the person: null when empty, unreadable or below zero. */
export const pos = v => { const n = parseNum(v); return n === null || n < 0 ? null : n; };

/* How things are written. */
export const dt = (d, o) => (typeof d === 'string' ? day(d) : new Date(d)).toLocaleDateString('en-GB', o);
export const longDay = d => dt(d, { weekday: 'long', day: 'numeric', month: 'long' });
export const shortDay = d => dt(d, { day: 'numeric', month: 'short' });
export const hm = ms => { const d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
export const dur = m => { m = Math.round(m); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + pad(m % 60) : ''); };
export const num = (n, d = 0) => n.toLocaleString('en-GB', { maximumFractionDigits: d });
export const many = (n, one, more) => num(n) + ' ' + (n === 1 ? one : more || one + 's');
export const euro = (n, d = 2) => n.toLocaleString('en-GB', { style: 'currency', currency: 'EUR', minimumFractionDigits: d, maximumFractionDigits: d });
/* Today, Tomorrow, Yesterday, a weekday within the week, or a date. */
export const near = (d, now = today()) => {
  const n = daysBetween(now, d);
  if (n === 0) return 'Today'; if (n === 1) return 'Tomorrow'; if (n === -1) return 'Yesterday';
  if (n > 1 && n < 7) return dt(d, { weekday: 'long' });
  return dt(d, { weekday: 'short', day: 'numeric', month: 'short', ...(d.slice(0, 4) !== now.slice(0, 4) && Math.abs(n) > 180 ? { year: 'numeric' } : {}) });
};
export const inDays = (d, now = today()) => { const n = daysBetween(now, d); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n > 0 ? `in ${n} days` : `${-n} days ago`; };
