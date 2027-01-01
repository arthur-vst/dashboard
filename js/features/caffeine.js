/* Caffeine: one tap per drink, how much is still there now and at bedtime, and until when another one fits. */
import { S, dayOf } from '../core/store.js';
import { on, page, card, sample, ui, render, change, commit, open, close, sheet, field, radios, row, ul, section, fold, facts, esc, uid } from '../core/ui.js';
import { addDays, num, pos, hm } from '../core/util.js';
import { bars } from '../core/charts.js';
import * as C from '../logic/caffeine.js';

const mg = n => num(n) + '\u00a0mg', unit = n => num(n) + '<span class="unit"> mg</span>';
const SPEEDS = { slow: 'Slow, 7 h', typical: 'Typical, 5 h', fast: 'Fast, 3.5 h' };

/* ---------- entering ---------- */
const put = (d, x) => { const o = dayOf(C.dateOf(d, x.at)); (o.caffeine = o.caffeine || []).push(x); };
const drop = (k, id) => { const o = S.days[k]; if (!o || !o.caffeine) return; o.caffeine = o.caffeine.filter(x => x.id !== id); if (!o.caffeine.length) delete o.caffeine; };
on('caf-add', b => { const p = C.PRESETS.find(x => x.id === b.dataset.id), now = Date.now(); change(`${p.name} added, ${mg(p.mg)}`, () => put(C.dayFor(now), { id: uid(), name: p.name, mg: p.mg, at: hm(now) })); });
const bad = v => !pos(v.mg) ? 'Type the caffeine in mg.' : pos(v.mg) > 2000 ? 'That is more than 2,000 mg. Check the number.' : !/^\d\d:\d\d$/.test(v.at) ? 'Enter the time.' : '';
const read = v => ({ name: v.name.trim() || 'Caffeine', mg: Math.round(pos(v.mg) * 10) / 10, at: v.at });
const fields = x => `${field('What it was', 'name', x.name, 'autocomplete="off" placeholder="Filter coffee, tea"')}<div class="two">${field('Caffeine, mg', 'mg', x.mg, 'inputmode="decimal" autocomplete="off"')}${field('Time', 'at', x.at, 'type="time" required')}</div>`;
on('caf-other', () => { const d = C.dayFor(Date.now()); open({ title: 'Other caffeine', html: fields({ name: '', mg: '', at: hm(Date.now()) }) + '<p class="soft small gap1">A time later today works too, to see what it would do.</p>', ok: 'Add', check: bad, save: v => change(`${read(v).name} added, ${mg(read(v).mg)}`, () => put(d, { id: uid(), ...read(v) })) }); });
on('caf-edit', b => {
  const { d: k, id } = b.dataset, x = ((S.days[k] || {}).caffeine || []).find(x => x.id === id); if (!x) return;
  const d = +x.at.slice(0, 2) < C.START ? addDays(k, -1) : k;
  open({ title: 'Change this', html: fields(x), ok: 'Save', extra: `<button type="button" class="btn danger" data-a="caf-del" data-id="${esc(id)}" data-d="${k}">Remove</button>`, check: bad, save: v => change('Caffeine changed', () => { const now = ((S.days[k] || {}).caffeine || []).find(y => y.id === id); if (!now) return; const o = { ...now, ...read(v) }; if (C.dateOf(d, o.at) === k) Object.assign(now, o); else { drop(k, id); put(d, o); } }) });
});
on('caf-del', b => { const { d, id } = b.dataset; close(); change('Caffeine removed', () => drop(d, id)); });
on('caf-set', () => open({ title: 'Bedtime and speed', html: `${field('Bedtime', 'bed', C.bedOf(S, C.dayFor(Date.now())), 'type="time" required')}<div class="f"><span>Time for half of it to leave your body</span>${radios(S.settings.caf, SPEEDS, 'caf')}</div><p class="soft small gap1">Typical fits most adults. Pick slow if an afternoon coffee keeps you awake.</p>`, ok: 'Save', check: v => /^\d\d:\d\d$/.test(v.bed) ? '' : 'Enter your bedtime.',
  save: v => commit(() => { /* An untouched bedtime keeps following the nights entered in Sleep. */ if (v.bed !== C.bedOf(S, C.dayFor(Date.now()))) S.settings.bed = v.bed; S.settings.caf = v.caf; }) }));

/* ---------- showing ---------- */
function chart(s, now) {
  const W = 340, H = 150, { a, z, points } = C.curve(s.list, s.d, s.bed, s.half), max = Math.max(C.NOTICE * 2, ...points.map(p => p[1])) * 1.1;
  const x = t => (t - a) / (z - a) * W, y = v => H - v / max * H, path = points.map(p => x(p[0]).toFixed(1) + ' ' + y(p[1]).toFixed(1)).join('L');
  const hours = []; for (let t = a; t <= z; t += C.HOUR) hours.push(t);
  const cur = hours.includes(+ui.pick.caf) ? +ui.pick.caf : Math.min(now, z), v = C.level(s.list, cur, s.half), w = W / (hours.length - 1);
  const label = hours.filter(t => new Date(t).getHours() % 6 === 0);
  return `<p class="small chartline"><b>${mg(v)}</b> <span class="soft">${cur === now ? 'now' : 'at ' + hm(cur)}</span></p>
  <svg class="chart caf-chart" viewBox="0 0 ${W} ${H + 20}" role="img" aria-label="Caffeine from ${hm(a)} to ${hm(z)}. ${mg(s.now)} now, ${mg(s.atBed)} at ${s.bedTime}."><path d="M0 ${H}L${path}L${W} ${H}z" class="area"/><line x1="0" x2="${W}" y1="${H}" y2="${H}" class="axis"/><line x1="0" x2="${W}" y1="${y(C.NOTICE)}" y2="${y(C.NOTICE)}" class="goal"/><line x1="${x(s.bed)}" x2="${x(s.bed)}" y1="0" y2="${H}" class="bed"/><text x="${x(s.bed) - 5}" y="11" text-anchor="end">Bed</text><path d="M${path}" class="ln"/><circle cx="${x(cur)}" cy="${y(v)}" r="5" class="pt"/>
  ${label.map(t => `<text x="${x(t)}" y="${H + 16}" text-anchor="middle">${hm(t)}</text>`).join('')}${hours.map(t => `<rect data-a="pick" data-id="caf" data-d="${t}" x="${(x(t) - w / 2).toFixed(1)}" y="0" width="${w.toFixed(1)}" height="${H + 20}" class="hit0"/>`).join('')}</svg>
  <p class="soft small gap0">The dashed line is ${mg(C.NOTICE)}, which many people still notice.</p>
  ${fold('caf-numbers', 'See the numbers', facts(hours.filter((t, i) => i % 2 === 0).map(t => [hm(t), mg(C.level(s.list, t, s.half))])))}`;
}
function presets(s, now) {
  const fits = p => { if (now >= s.bed) return ''; const t = C.lastCall(s.list, p.mg, s.bed, s.half); return t === null || t < now ? 'Too late for tonight' : t >= s.bed ? 'Any time' : 'Until ' + hm(t); };
  return `<div class="caf-presets">${C.PRESETS.map(p => `<button data-a="caf-add" data-id="${p.id}"><b>${p.name}</b><span>${[mg(p.mg), p.size].filter(Boolean).join(', ')}</span><span class="soft small">${fits(p)}</span></button>`).join('')}</div>
  ${now < s.bed ? `<p class="soft small gap1">The times keep you at ${mg(C.NOTICE)} or less at ${s.bedTime}.</p>` : ''}<button class="btn gap1" data-a="caf-other">Other amount or time</button>`;
}
const history = d => { const data = Array.from({ length: 14 }, (_, i) => addDays(d, i - 13)).map(k => ({ d: k, v: C.total(S, k) })); return data.filter(x => x.v !== null).length > 1 ? section('Two weeks', bars({ id: 'caf-days', data, goal: C.LIMIT, fmt: mg, name: 'Caffeine per day' }).replace(', goal ', ', limit ')) : ''; };
page('caffeine', { tab: 'body', up: 'body', name: 'Caffeine', view: () => {
  const now = Date.now(), s = C.summary(S, now), any = s.list.length > 0; ui.part = 'food';
  const fig = (name, v, sub = '') => `<div><span class="soft small">${name}</span><span class="num">${v}</span>${sub ? `<span class="soft small">${sub}</span>` : ''}</div>`;
  return `<h1>Caffeine</h1>
  ${any ? `<p class="soft gap2">In you now, about</p><p class="hero">${unit(s.now)}</p>
  <div class="macros">${fig('At ' + s.bedTime, unit(s.atBed))}${fig('Today', s.total === null ? 'None' : unit(s.total), 'of ' + mg(C.LIMIT))}${fig(`Under ${mg(C.NOTICE)}`, s.clear === null ? 'Now' : C.clockText(s.clear, now))}</div>
  ${s.total > C.LIMIT ? `<p class="gap1" role="note">${mg(s.total)} today is above ${mg(C.LIMIT)}, the daily amount considered safe for healthy adults.</p>` : ''}` : '<p class="soft gap1">Tap what you had. Desk shows how much is left now and at bedtime.</p>'}
  ${section('Add', presets(s, now))}
  ${any ? section('The day', chart(s, now)) : ''}
  ${s.today.length ? section('Taken', ul(s.today.map(x => row(`data-a="caf-edit" data-id="${esc(x.id)}" data-d="${x.d}"`, esc(x.name), x.at + (x.ms > now ? ', planned' : ''), mg(x.mg))))) : ''}
  ${section('Your settings', ul([row('data-a="caf-set"', 'Bedtime and speed', `${s.bedTime}, half gone in ${num(s.half, 1)} h`)]))}
  ${history(s.d)}
  ${fold('caf-how', 'How this is worked out', `<p class="soft small">Each drink counts in full when you take it, then halves every ${num(s.half, 1)} hours. What is left from the days before is included. In reality it takes 30 to 60 minutes to peak, and bodies differ a lot, so read it as an estimate and not as medical advice.</p><p class="soft small gap1">${mg(C.LIMIT)} a day is the European food agency's figure for healthy adults. In pregnancy it is 200 mg. Espresso is an average; cans vary by country, so check yours.</p>`)}`;
} });
/* The way in, from Today and from Food. */
export const caffeineRow = () => { const now = Date.now(), s = C.summary(S, now); return ul([row('data-a="go" data-page="caffeine"', 'Caffeine', s.list.length ? `${mg(s.atBed)} left at ${s.bedTime}` : 'Espresso, Red Bull, Monster, pill', s.list.length ? mg(s.now) + ' now' : 'None yet')]); };
card(81, caffeineRow);

/* What is left changes by the minute. */
const minute = () => { if (ui.page === 'caffeine' && !document.hidden && !sheet.open) render(); };
setInterval(minute, 6e4); document.addEventListener('visibilitychange', minute);

sample((st, { D }) => {
  for (let i = 0; i < 14; i++) {
    if (i === 5) continue;
    const x = st.days[D(-i)] = st.days[D(-i)] || {}, e = (n, at) => { const p = C.PRESETS[n]; return { id: 'cf' + i + n + at.slice(0, 2), name: p.name, mg: p.mg, at }; };
    x.caffeine = [e(0, '08:10'), ...(i % 3 ? [e(0, '13:20')] : [e(1, '14:30')]), ...(i % 6 === 4 ? [e(2, '16:00')] : [])];
  }
});
