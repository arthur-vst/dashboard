/* Two charts: bars per day, and a line over dates. Tapping a point shows its value (ui.pick[id]). */
import { esc, dt, day, longDay } from './util.js';
import { ui, on, render } from './ui.js';

on('pick', b => { ui.pick[b.dataset.id] = b.dataset.d; render(); });
const numbers = rows => `<details><summary class="small">See the numbers</summary><table>${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table></details>`;

/* data: [{ d: day, v: number | null }], fmt: value => text */
export function bars({ id, data, goal, fmt, name }) {
  const W = 340, H = 150, n = data.length, slot = W / n, bw = Math.min(16, slot - 4), max = Math.max(goal || 0, ...data.map(d => d.v || 0)) * 1.12 || 1, y = v => H - v / max * H;
  const pick = data.some(d => d.d === ui.pick[id]) ? ui.pick[id] : (data.filter(d => d.v !== null).pop() || {}).d, cur = data.find(d => d.d === pick);
  if (!cur) return '';
  const g = data.map((d, i) => { const x = i * slot + (slot - bw) / 2, top = d.v === null ? H : y(d.v), h = H - top, r = Math.min(4, h, bw / 2); return `<g data-a="pick" data-id="${esc(id)}" data-d="${d.d}"><rect x="${i * slot}" y="0" width="${slot}" height="${H + 20}" class="hit0"/>${d.v ? `<path d="M${x} ${H}V${top + r}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${H}z" class="b${d.d === pick ? ' on' : ''}"/>` : ''}${i % 2 === (n - 1) % 2 ? `<text x="${x + bw / 2}" y="${H + 16}" text-anchor="middle">${+d.d.slice(8)}</text>` : ''}</g>`; }).join('');
  return `<p class="small chartline"><b>${cur.v === null ? 'No data' : fmt(cur.v)}</b> <span class="soft">${longDay(cur.d)}${goal ? ', goal ' + fmt(goal) : ''}</span></p>
  <svg class="chart" viewBox="0 0 ${W} ${H + 20}" role="img" aria-label="${esc(name)}, last ${n} days"><line x1="0" x2="${W}" y1="${H}" y2="${H}" class="axis"/>${g}${goal ? `<line x1="0" x2="${W}" y1="${y(goal)}" y2="${y(goal)}" class="goal"/>` : ''}</svg>
  ${numbers(data.slice().reverse().map(d => [dt(d.d, { weekday: 'short', day: 'numeric', month: 'short' }), d.v === null ? 'No data' : fmt(d.v)]))}`;
}

/* points: [{ d: day, v }] in order, at least two different days. goal draws a dashed line. */
export function line({ id, points: p, fmt, name, goal }) {
  if (p.length < 2) return '';
  const W = 340, H = 150, a = +day(p[0].d), z = +day(p[p.length - 1].d), vs = p.map(x => x.v).concat(goal ?? []), lo = Math.min(...vs), hi = Math.max(...vs), gap = (hi - lo) * .15 || Math.abs(hi) * .1 || 1;
  const x = d => 8 + (day(d) - a) / (z - a || 1) * (W - 16), y = v => H - (v - lo + gap) / (hi - lo + 2 * gap) * H, cur = p.find(q => q.d === ui.pick[id]) || p[p.length - 1], dots = p.length <= 40;
  const end = o => ({ day: 'numeric', month: 'short', ...(p[0].d.slice(0, 4) !== p[p.length - 1].d.slice(0, 4) ? { year: 'numeric' } : {}) });
  return `<p class="small chartline"><b>${fmt(cur.v)}</b> <span class="soft">${dt(cur.d, { day: 'numeric', month: 'long', year: 'numeric' })}</span></p><svg class="chart" viewBox="0 0 ${W} ${H + 22}" role="img" aria-label="${esc(name)}"><line x1="0" x2="${W}" y1="${H}" y2="${H}" class="axis"/>${goal !== undefined && goal !== null ? `<line x1="0" x2="${W}" y1="${y(goal)}" y2="${y(goal)}" class="goal"/>` : ''}<path d="M${p.map(q => x(q.d).toFixed(1) + ' ' + y(q.v).toFixed(1)).join('L')}" class="ln"/>${p.map(q => `<g data-a="pick" data-id="${esc(id)}" data-d="${q.d}"><circle cx="${x(q.d)}" cy="${y(q.v)}" r="${dots ? 16 : 6}" class="hit0"/>${dots || q === cur ? `<circle cx="${x(q.d)}" cy="${y(q.v)}" r="${q === cur ? 6 : 4}" class="pt"/>` : ''}</g>`).join('')}<text x="0" y="${H + 17}">${dt(p[0].d, end())}</text><text x="${W}" y="${H + 17}" text-anchor="end">${dt(p[p.length - 1].d, end())}</text></svg>${numbers(p.slice().reverse().map(q => [dt(q.d, { day: 'numeric', month: 'long', year: 'numeric' }), fmt(q.v)]))}`;
}
