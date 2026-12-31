/* Balances, subscriptions, savings goals and bills. Pure: no page, no real date. */
import { addDays, addMonths, daysBetween, isDay, parseNum, pad } from '../core/util.js';

const cents = n => Math.round(n * 100) / 100;
/* An amount typed by the person, or null. "1.234" is a thousand and not 1.23, because money never has three decimals. */
export function amount(text) {
  let t = String(text ?? '').replace(/€|eur(os?)?/gi, '').replace(/[\s']/g, '').replace(/[−–]/g, '-');
  if (!/^[-+]?\d[\d.,]*$/.test(t)) return null;
  if (/^[-+]?[1-9]\d{0,2}([.,]\d{3})+$/.test(t)) t = t.replace(/[.,]/g, '');
  const n = parseNum(t);
  return n === null || Math.abs(n) > 1e11 ? null : cents(n) || 0;
}

/* ---------- balances ---------- */
const known = (a, d) => a.hist.filter(h => h.d <= d);
/* The last balance typed on or before a day, or null. */
export const balance = (a, d) => { const h = known(a, d).pop(); return h ? h.v : null; };
export const isInvest = a => a.kind === 'invest';
/* Together, or null when none of them has a balance yet. */
export function sum(accounts, d) {
  const l = accounts.map(a => balance(a, d)).filter(v => v !== null);
  return l.length ? cents(l.reduce((n, v) => n + v, 0)) : null;
}
/* Sets the balance of a day, keeping the days in order. */
export const put = (hist, d, v) => hist.filter(h => h.d !== d).concat({ d, v }).sort((a, b) => a.d.localeCompare(b.d));
/* The last change of one account: { v, since } or null. */
export function lastChange(a, today) {
  const [p, h] = known(a, today).slice(-2);
  return h ? { v: cents(h.v - p.v), since: p.d } : null;
}

export const RANGE = { '1M': 1, '3M': 3, '1Y': 12, All: 0 };
/* The line and the change over a period. It starts from the last balance typed before the period, or the first one there is.
   An account first entered later counts from its own first balance: typing it in is not a rise. Those are listed in `late`. */
export function period(accounts, today, range) {
  const dates = [...new Set(accounts.flatMap(a => known(a, today).map(h => h.d)))].sort();
  if (!dates.length) return { points: [], from: null, change: null, pct: null, late: [] };
  const cut = RANGE[range] ? addMonths(today, -RANGE[range]) : '', from = dates.filter(d => d <= cut).pop() || dates[0];
  const points = dates.filter(d => d >= from).map(d => ({ d, v: sum(accounts, d) }));
  let base = 0, now = 0; const late = [];
  for (const a of accounts) {
    const h = known(a, today); if (!h.length) continue;
    if (h[0].d > from) late.push({ name: a.name, d: h[0].d });
    base += balance(a, from) ?? h[0].v; now += h[h.length - 1].v;
  }
  const change = points.length > 1 ? cents(now - base) : null;
  return { points, from, change, pct: change !== null && base > 0 ? change / base * 100 : null, late };
}

/* Between two typed balances the money is taken to move evenly, so a month without typing is not a month without change. */
function between(hist, d) {
  if (d < hist[0].d) return null;
  const i = hist.findIndex(h => h.d > d); if (i < 0) return hist[hist.length - 1].v;
  const a = hist[i - 1], b = hist[i]; return a.v + (b.v - a.v) * daysBetween(a.d, d) / daysBetween(a.d, b.d);
}
const median = l => { l = l.slice().sort((a, b) => a - b); const m = l.length >> 1; return l.length % 2 ? l[m] : (l[m - 1] + l[m]) / 2; };
/* The middle monthly change of the last six months: { month, months }, or { why: 'short' | 'old' } when there is too little to go by. */
export function pace(accounts, today) {
  const hists = accounts.map(a => known(a, today)).filter(h => h.length), dates = [...new Set(hists.flatMap(h => h.map(x => x.d)))].sort();
  const first = dates[0], end = dates[dates.length - 1];
  if (dates.length < 3 || addMonths(end, -3) < first) return { why: 'short' };
  if (daysBetween(end, today) > 62) return { why: 'old' };
  const steps = [];
  for (let i = 0; i < 6 && addMonths(end, -i - 1) >= first; i++) {
    const a = addMonths(end, -i - 1), b = addMonths(end, -i);
    steps.push(hists.reduce((n, h) => { const v = between(h, b); return v === null ? n : n + v - (between(h, a) ?? h[0].v); }, 0));
  }
  return { month: cents(median(steps)), months: steps.length };
}

/* ---------- subscriptions ---------- */
/* What it costs per month on average. A paused one costs nothing. */
export const monthly = sub => sub.off ? 0 : sub.price * ({ week: 52 / 12, year: 1 / 12 }[sub.unit] || 1);
const step = (sub, k) => sub.unit === 'week' ? addDays(sub.next, 7 * k) : addMonths(sub.next, k * (sub.unit === 'year' ? 12 : 1));
/* The first payment on or after a day, counted from the day that was typed, so the 31st comes back after February. Null when paused. */
export function nextPayment(sub, today) {
  if (sub.off || !isDay(sub.next)) return null;
  if (sub.next >= today) return sub.next;
  const gone = daysBetween(sub.next, today); let k = Math.floor(gone / ({ week: 7, year: 366 }[sub.unit] || 31));
  while (step(sub, k) < today) k++;
  return step(sub, k);
}
/* Every payment from one day to another, both included, in order: [{ sub, d }]. */
export function payments(subs, from, to) {
  const out = [];
  for (const sub of subs) for (let d = nextPayment(sub, from); d && d <= to; d = nextPayment(sub, addDays(d, 1))) out.push({ sub, d });
  return out.sort((a, b) => a.d.localeCompare(b.d) || a.sub.name.localeCompare(b.sub.name));
}
/* Cash less the subscriptions still to come this month: { cash, due, left, asOf: day of the oldest cash balance }, or null without cash. */
export function endOfMonth(S, today) {
  const l = S.accounts.filter(a => !isInvest(a) && balance(a, today) !== null), cash = sum(l, today); if (cash === null) return null;
  const last = today.slice(0, 8) + pad(new Date(+today.slice(0, 4), +today.slice(5, 7), 0).getDate()), due = payments(S.subs, today, last);
  return { cash, due, left: cents(cash - due.reduce((n, x) => n + x.sub.price, 0)), asOf: l.map(a => known(a, today).pop().d).sort()[0], last };
}

/* ---------- savings goals ---------- */
/* { done, share: 0-1, left, months, month, late }. month is what to put aside each month, rounded up to a whole euro; null without a day. */
export function potState(p, today) {
  const left = cents(Math.max(0, p.target - p.saved)), done = p.target > 0 && !left, share = p.target > 0 ? Math.max(0, Math.min(1, p.saved / p.target)) : 0;
  const late = !done && !!p.by && p.by < today; let months = null;
  if (p.by && !late) for (months = 1; addMonths(today, months) < p.by; months++);
  return { done, share, left, late, months, month: done || months === null ? null : Math.ceil(left / months) };
}

/* ---------- splitting a bill ---------- */
/* own: per person, what they pay themselves before the tip, or null to share the rest. Shares always add up to the total, to the cent.
   Returns { total, shares } or { why: 'over' | 'under', by }. */
export function splitBill(amount, tip, own) {
  const c = Math.round(amount * 100), set = own.map(v => v === null ? null : Math.round(v * 100)), open = set.filter(v => v === null).length;
  const rest = c - set.reduce((n, v) => n + (v || 0), 0);
  if (rest < 0) return { why: 'over', by: -rest / 100 };
  if (!open && rest) return { why: 'under', by: rest / 100 };
  const total = Math.round(c * (1 + tip / 100)), exact = set.map(v => c ? (v === null ? rest / open : v) * total / c : 0), shares = exact.map(v => Math.floor(v + 1e-6)), missing = total - shares.reduce((n, v) => n + v, 0);
  exact.map((v, i) => [v - shares[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, missing).forEach(x => shares[x[1]]++);
  return { total: total / 100, shares: shares.map(v => v / 100) };
}
