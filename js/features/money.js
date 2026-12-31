/* Money: balances typed in now and then, subscriptions, savings goals, and a helper to split a bill. */
import { S, CAT, byId } from '../core/store.js';
import { $, $$, page, on, onInput, hubRow, finder, dayExtra, sample, ui, render, go, open, close, commit, change, toast, share, field, select, radios, check, danger, row, ul, section, link, empty, seg, meter, fold } from '../core/ui.js';
import { esc, uid, today, addDays, addMonths, daysBetween, day, dt, near, inDays, shortDay, many, num, euro, plain, clamp, isDay } from '../core/util.js';
import * as L from '../logic/money.js';

/* ---------- how amounts are written ---------- */
const big = v => euro(v, Math.abs(v) >= 1000 || Number.isInteger(v) ? 0 : 2);
const HIDDEN = '<span role="img" aria-label="Amount hidden">••••</span>';
/* As HTML. Every amount on these pages goes through here, so hiding cannot miss one. */
const show = (v, write = big) => S.settings.hide ? HIDDEN : write(v);
const signed = v => (v > 0 ? '+' : '') + big(v);
const tone = v => v < 0 ? 'down' : 'up';
const date = d => dt(d, { day: 'numeric', month: 'long', ...(d.slice(0, 4) !== today().slice(0, 4) ? { year: 'numeric' } : {}) });
const short = d => dt(d, { day: 'numeric', month: 'short', ...(d.slice(0, 4) !== today().slice(0, 4) ? { year: 'numeric' } : {}) });
const ago = d => daysBetween(d, today()) < 7 ? inDays(d) : date(d);
/* A field for an amount. While amounts are hidden it stays empty, and empty keeps what was there. */
const amountField = (label, name, v, attr = '') => field(label, name, v === null || v === undefined || S.settings.hide ? '' : Number.isInteger(v) ? v : v.toFixed(2), `inputmode="decimal" autocomplete="off" ${S.settings.hide && v !== null && v !== undefined ? 'placeholder="Hidden, empty keeps it"' : ''} ${attr}`);
/* undefined when it must be typed again. */
const typed = (text, old) => text.trim() ? L.amount(text) ?? undefined : S.settings.hide ? old ?? undefined : undefined;

/* ---------- the line ---------- */
const drawn = {}, W = 350, H = 160;
/* A line to slide a finger along. The chosen day is written above it, and the total at the top of the page stays today's. */
function chart(id, r, name) {
  const p = r.points, a = +day(p[0].d), z = +day(p[p.length - 1].d), vs = p.map(q => q.v), lo = Math.min(...vs), hi = Math.max(...vs);
  const at = p.map(q => ({ ...q, x: 7 + (day(q.d) - a) / (z - a) * (W - 14), y: hi > lo ? H - 10 - (q.v - lo) / (hi - lo) * (H - 20) : H / 2 }));
  drawn[id] = at; const cur = at.find(q => q.d === ui.pick[id]) || at[at.length - 1], f = q => dt(q.d, { day: 'numeric', month: 'short', ...(p[0].d.slice(0, 4) !== p[p.length - 1].d.slice(0, 4) ? { year: 'numeric' } : {}) });
  return `<div class="mny-chart" data-mny="${id}"><p class="small chartline">${caption(cur)}</p>
  <svg class="chart ${tone(r.change)}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`${name} from ${date(p[0].d)} to ${date(p[p.length - 1].d)}, from ${big(p[0].v)} to ${big(p[p.length - 1].v)}`)}"><line class="mny-at" x1="${cur.x}" x2="${cur.x}" y1="0" y2="${H}"/><path class="mny-ln" d="M${at.map(q => q.x.toFixed(1) + ' ' + q.y.toFixed(1)).join('L')}"/><circle class="mny-pt" cx="${cur.x}" cy="${cur.y}" r="5"/></svg><p class="mny-ends soft" aria-hidden="true"><span>${f(p[0])}</span><span>${f(p[p.length - 1])}</span></p></div>`;
}
const table = (id, p) => fold('mny-' + id, 'See the numbers', `<table>${p.slice().reverse().map(q => `<tr><td>${date(q.d)}</td><td>${euro(q.v)}</td></tr>`).join('')}</table>`);
const caption = q => `<b>${euro(q.v)}</b> <span class="soft">${dt(q.d, { day: 'numeric', month: 'long', year: 'numeric' })}</span>`;
let sliding = null;
function slide(e) {
  const at = drawn[sliding.dataset.mny], svg = $('svg', sliding), box = svg.getBoundingClientRect(), x = (e.clientX - box.left) / box.width * W;
  const q = at.reduce((m, p) => Math.abs(p.x - x) < Math.abs(m.x - x) ? p : m);
  ui.pick[sliding.dataset.mny] = q.d; $('.chartline', sliding).innerHTML = caption(q);
  const l = $('.mny-at', svg), c = $('.mny-pt', svg); l.setAttribute('x1', q.x); l.setAttribute('x2', q.x); c.setAttribute('cx', q.x); c.setAttribute('cy', q.y);
}
addEventListener('pointerdown', e => { const s = e.target.closest && e.target.closest('.mny-chart svg'); if (s) { sliding = s.parentNode; slide(e); } });
addEventListener('pointermove', e => { if (sliding) slide(e); });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { sliding = null; });

/* The large number, its change and the line, for everything together or one account. */
function headline(id, accounts, name) {
  const now = L.sum(accounts, today()), range = ui.mnyRange || '1Y', r = L.period(accounts, today(), range), any = L.period(accounts, today(), 'All').points.length > 1;
  const change = r.change === null || S.settings.hide ? '' : `<p class="mny-change">${r.change ? `<span class="${tone(r.change)}">${r.change < 0 ? 'Down' : 'Up'} ${big(Math.abs(r.change))}${r.pct !== null ? ` (${num(Math.abs(r.pct), 1)}%)` : ''}</span>` : 'No change'} <span class="soft">since ${short(r.from)}</span></p><p class="soft small mny-note">Includes money you put in or took out.</p>`;
  const late = !change || !r.late.length ? '' : `<p class="soft small mny-note">${r.late.length === 1 ? `${esc(r.late[0].name)} counts from its first balance, on ${date(r.late[0].d)}.` : `${r.late.length} accounts count from their first balance, entered later.`}</p>`;
  return `<p class="hero mny-hero">${now === null ? 'No balance yet' : show(now)}</p>${change}${late}${any && !S.settings.hide ? `<div class="gap2">${r.points.length > 1 ? chart(id, r, name) : `<p class="soft">No new balance in this period. The last one is from ${date(r.from)}.</p>`}${seg('money-range', { '1M': '1M', '3M': '3M', '1Y': '1Y', All: 'All' }, range)}${r.points.length > 1 ? table(id, r.points) : ''}</div>` : ''}`;
}
on('money-range', b => { ui.mnyRange = b.dataset.id; delete ui.pick.money; delete ui.pick.account; render(); });
on('money-hide', () => commit(() => { S.settings.hide = !S.settings.hide; }));
const hideLink = () => link('data-a="money-hide"', S.settings.hide ? 'Show amounts' : 'Hide amounts');

/* ---------- the Money page ---------- */
page('money', { tab: 'life', up: 'life', name: 'Money', view: () => {
  const has = S.accounts.length;
  return `<div class="head mny-head"><h1>Money</h1>${hideLink()}</div>${has ? headline('money', S.accounts, 'Total') + `<div class="row wrap gap2">${`<button class="btn main" data-a="money-all">${L.sum(S.accounts, today()) === null ? 'Enter balances' : 'Update balances'}</button><button class="btn" data-a="money-bill">Split a bill</button>`}</div>` + accountLists()
    : `<div class="gap2">${empty('Type in your balances now and then, and Desk draws how your total moves. Banks cannot be connected, because everything stays on this phone.', '<button class="btn main" data-a="money-banks">Add Bourso and Trade Republic</button><button class="btn" data-a="money-account">Add another account</button>')}</div>`}
  ${subsPart()}${potsPart()}${aheadPart()}${has ? '' : '<section><button class="btn" data-a="money-bill">Split a bill</button></section>'}`;
} });

function accountLists() {
  const t = today(), groups = [['Cash', S.accounts.filter(a => !L.isInvest(a))], ['Investments', S.accounts.filter(L.isInvest)]].filter(g => g[1].length).map(([n, l]) => ({ n, l, v: L.sum(l, t) }));
  const split = groups.length === 2 && groups.every(g => g.v > 0), share = split ? clamp(Math.round(groups[0].v / (groups[0].v + groups[1].v) * 100), 1, 99) : 0;
  const bar = split ? `<section><h2>Cash and investments</h2><div class="mny-split" role="img" aria-label="Cash ${share}%, investments ${100 - share}%"><i style="width:${share}%"></i><i></i></div><p class="mny-key" aria-hidden="true"><span>Cash ${share}%</span><span class="soft">Investments ${100 - share}%</span></p></section>` : '';
  const moved = !S.settings.hide && S.accounts.some(a => (L.lastChange(a, t) || {}).v);
  return bar + groups.map(g => section(g.n, ul(g.l.map(a => {
    const h = a.hist[a.hist.length - 1], c = L.lastChange(a, t);
    return row(`data-a="go" data-page="account" data-id="${esc(a.id)}"`, esc(a.name), h ? 'Updated ' + ago(h.d) : 'No balance yet', h ? show(h.v) + (c && c.v && !S.settings.hide ? `<span class="line2"><span class="${tone(c.v)}">${signed(c.v)}</span></span>` : '') : '');
  })), g.v === null || g.l.length < 2 ? '' : `<span class="soft">${show(g.v)}</span>`)).join('') + `${moved ? '<p class="soft small gap1">The small figures are the change since the previous update.</p>' : ''}<button class="btn gap1" data-a="money-account">Add an account</button>`;
}

/* ---------- balances ---------- */
on('money-banks', () => { commit(() => { for (const [name, kind] of [['BoursoBank', 'cash'], ['Trade Republic cash', 'cash'], ['Trade Republic investments', 'invest']]) S.accounts.push({ id: uid(), name, kind, hist: [] }); }); all(); });
on('money-all', () => all());
const selectOnFocus = () => $$('#sheet [inputmode=decimal]').forEach(i => i.addEventListener('focus', () => i.select()));
/* Every account on one sheet. Only what is different from the last balance is saved, on today. */
function all() {
  const last = a => a.hist.length ? a.hist[a.hist.length - 1].v : null, name = a => 'b-' + a.id;
  const changed = v => S.accounts.filter(a => { const text = (v[name(a)] || '').trim(), n = L.amount(text); return text && (n === null || n !== last(a)); });
  open({ title: 'Balances today', ok: 'Save balances',
    html: `<div data-i="money-all">${S.accounts.map(a => { const h = a.hist[a.hist.length - 1]; return amountField(`${esc(a.name)}${h ? `, ${ago(h.d)}` : ''}`, name(a), last(a)); }).join('')}</div>${S.settings.hide ? '' : '<p class="row mny-new"><span class="grow soft">New total</span><b id="mny-new"></b></p>'}<p class="soft small gap1">Change only what moved. For a balance below zero, open the account.</p>`,
    check: v => { const bad = changed(v).find(a => L.amount(v[name(a)]) === null); return bad ? `The balance of ${bad.name} is not a number.` : ''; },
    save: v => {
      const l = changed(v).map(a => [a.id, L.amount(v[name(a)])]); if (!l.length) return toast('Nothing changed');
      change(many(l.length, 'balance') + ' saved', () => l.forEach(([id, n]) => { const a = byId('accounts', id); a.hist = L.put(a.hist, today(), n); }));
    } });
  selectOnFocus(); newTotal();
}
function newTotal() {
  const out = $('#mny-new'); if (!out) return;
  const l = $$('#sheet [data-i="money-all"] input').map(i => i.value.trim() ? L.amount(i.value) : 'none').filter(v => v !== 'none');
  out.textContent = !l.length || l.includes(null) ? '' : euro(l.reduce((a, b) => a + b, 0));
}
onInput('money-all', newTotal);

/* One balance: today's (no day given), a past one, or a wrong one to correct. */
on('money-balance', b => {
  const id = b.dataset.id, a = byId('accounts', id); if (!a) return;
  const d = b.dataset.d, past = d === 'past', old = past ? null : d ? a.hist.find(h => h.d === d) : a.hist[a.hist.length - 1], keep = old ? old.v : null;
  const value = v => { const n = typed(v.v, keep); return n === undefined ? n : v.below ? -Math.abs(n) : n; };
  open({ title: past ? 'Past balance' : d ? 'Correct a balance' : 'Balance', ok: 'Save balance', extra: d && !past ? `<button type="button" class="btn danger" data-a="money-balance-del" data-id="${esc(id)}" data-d="${d}">Delete</button>` : '',
    html: amountField(past ? 'Balance on that day' : d ? 'Balance' : esc(a.name), 'v', keep === null ? null : Math.abs(keep), 'autofocus') + field('Day', 'd', past ? '' : d || today(), `type="date" max="${today()}" required`) + (L.isInvest(a) && !(keep < 0) ? '' : check('Below zero', 'below', keep < 0)),
    check: v => value(v) === undefined ? 'Type the balance, for example 1 234,50.' : !isDay(v.d) ? 'Choose the day.' : v.d > today() ? 'That day has not come yet.' : '',
    save: v => { const n = value(v), was = v.d !== d && v.d !== today() && byId('accounts', id).hist.some(h => h.d === v.d); change(was ? `The balance of ${shortDay(v.d)} was replaced` : 'Balance saved', () => { const x = byId('accounts', id); if (d && !past) x.hist = x.hist.filter(h => h.d !== d); x.hist = L.put(x.hist, v.d, n); }); } });
  selectOnFocus();
});
on('money-balance-del', b => { const { id, d } = b.dataset; close(); change('Balance deleted', () => { const a = byId('accounts', id); a.hist = a.hist.filter(h => h.d !== d); }); });

/* ---------- one account ---------- */
page('account', { tab: 'life', up: 'money', name: 'Account', view: at => {
  const a = byId('accounts', at.id); if (!a) return '<h1>Account</h1><p class="soft gap1">This account is no longer here.</p>';
  const id = esc(a.id), h = a.hist.slice().reverse(), line = (x, i) => { const c = h[i + 1] ? x.v - h[i + 1].v : 0; return row(`data-a="money-balance" data-id="${id}" data-d="${x.d}"`, date(x.d), '', show(x.v, euro) + (c && !S.settings.hide ? `<span class="line2"><span class="${tone(c)}">${signed(c)}</span></span>` : ''), { arrow: false }); };
  return `<h1>${esc(a.name)}</h1><div class="head mny-head"><span class="soft small">${h.length ? 'Updated ' + ago(h[0].d) : L.isInvest(a) ? 'Investments' : 'Cash'}</span>${hideLink()}</div>${headline('account', [a], a.name)}
  <div class="row wrap gap2"><button class="btn main" data-a="money-balance" data-id="${id}">${h.length ? 'Update balance' : 'Enter the balance'}</button><button class="btn" data-a="money-account" data-id="${id}">Edit account</button></div>
  ${section('History', h.length ? ul(h.slice(0, 12).map(line)) + (h.length > 12 ? fold('mny-older', many(h.length - 12, 'older balance'), ul(h.slice(12).map((x, i) => line(x, i + 12)))) : '') + '<p class="soft small gap1">Tap a balance to correct or delete it.</p>' : '<p class="soft">Nothing here yet. Older balances can be added too.</p>', link(`data-a="money-balance" data-id="${id}" data-d="past"`, 'Add a past one'))}`;
} });
on('money-account', b => {
  const id = b.dataset.id, a = id && byId('accounts', id);
  open({ title: a ? 'Edit account' : 'New account', ok: a ? 'Save' : 'Add account', extra: a ? danger('money-account-del', id) : '',
    html: field('Name', 'name', a && a.name, `required maxlength="60" placeholder="Livret A" ${a ? '' : 'autofocus'}`) + `<div class="f"><span>Type</span>${radios(a && L.isInvest(a) ? 'invest' : 'cash', { cash: 'Cash', invest: 'Investments' }, 'kind')}</div>` + (a ? '' : amountField('Balance today, if you know it', 'v')),
    check: v => !v.name.trim() ? 'Give it a name.' : !a && v.v.trim() && L.amount(v.v) === null ? 'Type the balance as a number, or leave it empty.' : '',
    save: v => commit(() => {
      if (a) { const x = byId('accounts', id); if (x) { x.name = v.name.trim(); x.kind = v.kind; } return; }
      const n = L.amount(v.v); S.accounts.push({ id: uid(), name: v.name.trim(), kind: v.kind, hist: n === null ? [] : [{ d: today(), v: n }] });
    }) });
});
on('money-account-del', b => { close(); change('Account and its history deleted', () => { S.accounts = S.accounts.filter(a => a.id !== b.dataset.id); }); go('money'); });

/* ---------- subscriptions ---------- */
const UNIT = { week: 'Weekly', month: 'Monthly', year: 'Yearly' }, IDEAS = ['Netflix', 'Spotify', 'iCloud', 'Phone', 'Internet', 'Gym'];
const ideas = () => { const l = IDEAS.filter(n => !S.subs.some(s => plain(s.name).includes(plain(n)))); return S.subs.length < 6 && l.length ? `<div class="chips gap1">${l.map(n => `<button class="chip" data-a="money-sub" data-v="${n}">${n}</button>`).join('')}</div>` : ''; };
const price = s => s.price ? show(s.price, euro) : 'No price';
const subRow = (s, d) => row(`data-a="money-sub" data-id="${esc(s.id)}"`, esc(s.name), d, price(s));
const subTotals = () => { const m = S.subs.reduce((n, s) => n + L.monthly(s), 0); return { m: show(m, euro), y: show(m * 12) }; };
const firstSubs = () => `<p class="soft gap1">See what leaves your account every month, and on which day. Start with one you have:</p>${ideas()}<button class="btn gap1" data-a="money-sub">Another one</button>`;
function subsPart() {
  const t = today(), on = S.subs.filter(s => !s.off);
  if (!S.subs.length) return section('Subscriptions', firstSubs());
  const next = L.payments(on, t, addMonths(t, 12)).slice(0, 3), sum = subTotals();
  return section('Subscriptions', `<p>${sum.m} <span class="soft">a month,</span> ${sum.y} <span class="soft">a year</span></p>${next.length ? `<p class="soft small gap1">Next payments</p>${ul(next.map(x => subRow(x.sub, near(x.d))))}` : '<p class="soft gap1">All of them are paused.</p>'}`, link('data-a="go" data-page="subscriptions"', 'See all'));
}
page('subscriptions', { tab: 'life', up: 'money', name: 'Subscriptions', view: () => {
  const t = today(), sum = subTotals(), live = S.subs.map(s => ({ s, d: L.nextPayment(s, t) })).filter(x => x.d).sort((a, b) => a.d.localeCompare(b.d)), off = S.subs.filter(s => s.off), more = ideas();
  if (!S.subs.length) return '<h1>Subscriptions</h1>' + firstSubs();
  return `<h1>Subscriptions</h1><p class="hero mny-hero">${sum.m}</p><div class="head mny-head"><span class="soft">a month, ${sum.y} a year</span>${hideLink()}</div><button class="btn main gap1" data-a="money-sub">Add a subscription</button>
  ${live.length ? section('Next payments', ul(live.map(({ s, d }) => subRow(s, `${UNIT[s.unit] || UNIT.month}, ${near(d).replace(/^(Today|Tomorrow)$/, w => w.toLowerCase())}`)))) : ''}
  ${off.length ? section('Paused', ul(off.map(s => subRow(s, 'Not counted')))) : ''}${more ? section('Add another', more) : ''}`;
} });
on('money-sub', b => {
  const id = b.dataset.id, s = id && byId('subs', id), t = today(), due = s ? L.nextPayment({ ...s, off: false }, t) : t, keep = s && s.price ? s.price : null, name = s ? s.name : b.dataset.v || '';
  open({ title: s ? s.name : 'New subscription', ok: s ? 'Save' : 'Add', extra: s ? danger('money-sub-del', id) + `<button type="button" class="btn" data-a="money-sub-off" data-id="${esc(id)}">${s.off ? 'Resume' : 'Pause'}</button>` : '',
    html: field('Name', 'name', name, `required maxlength="60" ${name ? '' : 'autofocus'}`) + amountField('Price, in euros', 'price', keep, name && !s ? 'autofocus' : '') + `<div class="f"><span>Paid</span>${radios(s ? s.unit : 'month', UNIT, 'unit')}</div>` + field('Next payment day', 'next', due, 'type="date" required') + select('Category', 'cat', s ? s.cat : 'perso', CAT),
    check: v => { const p = typed(v.price, keep); return !v.name.trim() ? 'Give it a name.' : p === undefined ? 'Type the price, for example 13,49.' : p <= 0 ? 'The price must be above zero.' : !isDay(v.next) ? 'Choose the next payment day.' : ''; },
    save: v => commit(() => {
      const x = s ? byId('subs', id) : { id: uid() }; if (!x) return;
      /* An untouched day keeps the one typed first: it may be the 31st, shown as 28 February. */
      if (!s || v.next !== due || v.unit !== x.unit) x.next = v.next;
      Object.assign(x, { name: v.name.trim(), price: typed(v.price, keep), unit: v.unit, cat: v.cat }); if (!s) S.subs.push(x);
    }) });
});
on('money-sub-off', b => { const id = b.dataset.id, off = byId('subs', id).off; close(); change(off ? 'Subscription resumed' : 'Subscription paused', () => { const s = byId('subs', id); if (off) delete s.off; else s.off = true; }); });
on('money-sub-del', b => { close(); change('Subscription deleted', () => { S.subs = S.subs.filter(s => s.id !== b.dataset.id); }); });
dayExtra(d => S.subs.filter(s => L.nextPayment(s, d) === d).map(s => ({ kind: 'payment', title: 'Payment: ' + s.name + (s.price && !S.settings.hide ? ', ' + euro(s.price) : ''), cat: CAT[s.cat] ? s.cat : 'perso', go: 'data-a="go" data-page="money"' })));

/* ---------- savings goals ---------- */
function potText(p) {
  const x = L.potState(p, today());
  if (x.done) return '<span class="up">Reached</span>';
  if (x.late) return `${show(x.left)} to go, planned for ${date(p.by)}`;
  if (!p.by) return `${show(x.left)} to go`;
  return x.months === 1 ? `${show(x.left)} to go by ${date(p.by)}` : `${show(x.month, v => euro(v, 0))} a month to be there by ${date(p.by)}`;
}
function potsPart() {
  const l = S.pots.slice().sort((a, b) => L.potState(a, today()).done - L.potState(b, today()).done);
  return section('Savings goals', `<p class="soft small">A label on money already in your accounts. It is not added to the total.</p>${l.length ? ul(l.map(p => { const x = L.potState(p, today()); return `<li><button class="tap mny-pot" data-a="money-pot" data-id="${esc(p.id)}"><span class="row"><span class="grow t1">${esc(p.name)}</span><span class="when">${show(p.saved)} <span class="soft">of ${show(p.target)}</span></span></span>${meterSpan(x.share)}<span class="line2">${potText(p)}</span></button></li>`; })) : ''}<button class="btn gap1" data-a="money-pot-edit">New savings goal</button>`);
}
const meterSpan = share => `<span class="mny-meter"><i style="width:${share * 100}%"></i></span>`;
on('money-pot', b => {
  const id = b.dataset.id, p = byId('pots', id); if (!p) return; const x = L.potState(p, today()), steps = [10, 20, 50, 100];
  const quick = (sign, text) => `<div class="f"><span>${text}</span><div class="mny-quick">${steps.map(n => `<button type="button" class="chip" data-a="money-pot-move" data-id="${esc(id)}" data-v="${sign * n}" aria-label="${text} ${euro(n, 0)}" ${sign < 0 && n > p.saved ? 'disabled' : ''}>${sign < 0 ? '−' : '+'}${n}</button>`).join('')}</div></div>`;
  open({ title: p.name, ok: 'Add', extra: `<button type="button" class="btn" data-a="money-pot-take" data-id="${esc(id)}">Take out</button>`,
    html: `<p class="num">${show(p.saved)} <span class="soft unit">of ${show(p.target)}</span></p>${meter(x.share, 1)}<p class="small soft gap1">${potText(p)}</p>${quick(1, 'Add')}${p.saved > 0 ? quick(-1, 'Take out') : ''}${field('Another amount, in euros', 'v', '', 'inputmode="decimal" autocomplete="off"')}<button type="button" class="link gap1" data-a="money-pot-edit" data-id="${esc(id)}">Edit or delete this goal</button>`,
    check: v => moveError(id, L.amount(v.v)), save: v => move(id, L.amount(v.v)) });
});
const moveError = (id, n, out) => !(n > 0) ? 'Type an amount above zero.' : out && n > byId('pots', id).saved ? 'There is not that much in this goal.' : '';
function move(id, n) {
  const was = byId('pots', id), done = !L.potState(was, today()).done && L.potState({ ...was, saved: was.saved + n }, today()).done;
  change(done ? `${was.name}: reached` : S.settings.hide ? n > 0 ? 'Added' : 'Taken out' : n > 0 ? `${big(n)} added` : `${big(-n)} taken out`, () => { const p = byId('pots', id); p.saved = Math.round((p.saved + n) * 100) / 100; });
}
on('money-pot-move', b => { close(); move(b.dataset.id, +b.dataset.v); });
on('money-pot-take', b => { const n = L.amount($('#sheet [name=v]').value), bad = moveError(b.dataset.id, n, true); if (bad) { $('#sherr').textContent = bad; return; } close(); move(b.dataset.id, -n); });
on('money-pot-edit', b => {
  const id = b.dataset.id, p = id && byId('pots', id);
  open({ title: p ? 'Edit savings goal' : 'New savings goal', ok: p ? 'Save' : 'Add goal', extra: p ? danger('money-pot-del', id) : '',
    html: field('What for', 'name', p && p.name, `required maxlength="60" placeholder="Summer holiday" ${p ? '' : 'autofocus'}`) + `<div class="two">${amountField('Target', 'target', p ? p.target : null)}${amountField('Saved so far', 'saved', p ? p.saved : null, p && S.settings.hide ? '' : 'placeholder="0"')}</div>` + field('By, if there is a day', 'by', p && p.by, 'type="date"'),
    check: v => { const t = typed(v.target, p && p.target), s = v.saved.trim() ? L.amount(v.saved) : 0; return !v.name.trim() ? 'Say what it is for.' : !(t > 0) ? 'Type a target above zero.' : s === null || s < 0 ? 'Type what is saved so far as a number.' : v.by && !isDay(v.by) ? 'Choose the day again.' : ''; },
    save: v => commit(() => {
      const x = p ? byId('pots', id) : { id: uid(), saved: 0 }; if (!x) return;
      Object.assign(x, { name: v.name.trim(), target: typed(v.target, x.target), saved: typed(v.saved, x.saved) ?? 0, by: v.by || null }); if (!p) S.pots.push(x);
    }) });
});
on('money-pot-del', b => { close(); change('Savings goal deleted', () => { S.pots = S.pots.filter(p => p.id !== b.dataset.id); }); });

/* ---------- looking ahead ---------- */
function aheadPart() {
  const t = today(), out = [], m = S.subs.some(s => !s.off) ? L.endOfMonth(S, t) : null, now = L.sum(S.accounts, t); if (now === null) return '';
  if (m) out.push(`<p class="small soft">End of month cash, an estimate</p><p class="num">${show(m.left)}</p><p class="small soft mny-note">${m.due.length ? `Your cash minus ${many(m.due.length, 'subscription payment')} still to come by ${date(m.last)}, today included.` : `No subscription left to pay by ${date(m.last)}.`} It ignores all other spending and income.${daysBetween(m.asOf, t) > 6 ? ` Based on a balance from ${date(m.asOf)}.` : ''}</p>`);
  const p = L.pace(S.accounts, t);
  if (p.why) out.push(`<p class="small soft">If this pace continues</p><p class="mny-note">${p.why === 'old' ? 'Update your balances to see an estimate. The last ones are over two months old.' : 'An estimate appears after three months, with at least three updates.'}</p>`);
  else out.push(`<p class="small soft">If this pace continues, an estimate</p><div class="mny-two">${[[6, 'In 6 months'], [12, 'In a year']].map(([n, w]) => `<p><span class="num">${show(now + n * p.month, v => euro(v, 0))}</span><span class="small soft">${w}</span></p>`).join('')}</div><p class="small soft mny-note">Your total usually goes ${S.settings.hide ? 'up or down' : p.month < 0 ? 'down' : 'up'} by about ${show(Math.abs(p.month), v => euro(v, 0))} a month: the middle of the last ${p.months} months, money put in or taken out included. It is not a forecast.</p>`);
  return section('Looking ahead', out.map(x => `<div class="mny-ahead">${x}</div>`).join(''));
}

/* ---------- splitting a bill: nothing of it is saved ---------- */
let bill;
on('money-bill', () => {
  bill = { people: 2, own: false, rows: [] };
  open({ title: 'Split a bill', ok: 'Share', html: `<div data-i="money-bill">${field('Amount, in euros', 'amount', '', 'inputmode="decimal" autocomplete="off" autofocus')}
    <div class="f mny-people"><span>People</span><div class="row"><button type="button" class="chip" data-a="money-bill-people" data-v="-1" aria-label="One person less">−</button><output id="mny-n">2</output><button type="button" class="chip" data-a="money-bill-people" data-v="1" aria-label="One person more">+</button></div></div>
    <div class="f"><span>Tip</span>${radios('0', { 0: 'None', 5: '5%', 10: '10%', 15: '15%' }, 'tip')}</div><div class="f"><span>Shares</span>${radios('equal', { equal: 'Equal', own: 'Different' }, 'shares')}</div><div id="mny-rows"></div></div><p id="mny-out" class="gap2" role="status"></p>`,
    check: () => { const r = split(); return r.text ? '' : r.why; }, save: () => share('Bill', billText) });
  billDraw();
});
let billText = '';
const value = n => $(`#sheet [name=${n}]`).value;
const person = i => (bill.rows[i] && bill.rows[i].name.trim()) || `Person ${i + 1}`;
/* { text, html } to share and show, or { why } when something is missing. */
function split() {
  const a = L.amount(value('amount')), tip = +value('tip'), rows = Array.from({ length: bill.people }, (_, i) => bill.rows[i] || { name: '', v: '' });
  if (!(a > 0)) return { why: 'Type the amount of the bill.' };
  const own = rows.map(r => bill.own && r.v.trim() ? L.amount(r.v) : null), bad = own.findIndex((v, i) => bill.own && rows[i].v.trim() && !(v >= 0));
  if (bad >= 0) return { why: `The share of ${person(bad)} is not a number.` };
  const r = L.splitBill(a, tip, own);
  if (r.why) return { why: r.why === 'over' ? `The shares are ${euro(r.by)} more than the bill.` : `${euro(r.by)} is not shared yet. Leave one share empty for the rest.` };
  const head = `${euro(r.total)}${tip ? ` with ${tip}% tip` : ''} for ${bill.people}`;
  if (bill.own) { const l = r.shares.map((v, i) => [person(i), euro(v)]); return { text: `${head}\n${l.map(x => x.join(': ')).join('\n')}`, html: `<span class="soft">${head}</span>${l.map(x => `<span class="row mny-share"><span class="grow">${esc(x[0])}</span><b>${x[1]}</b></span>`).join('')}` }; }
  const lo = Math.min(...r.shares), more = r.shares.filter(v => v > lo), each = more.length ? `${bill.people - more.length} × ${euro(lo)}, ${more.length} × ${euro(more[0])}` : `${euro(lo)} each`;
  return { text: `${head}: ${each}`, html: `<span class="num">${each}</span><span class="soft">${head}</span>` };
}
function billDraw() {
  $('#mny-n').textContent = bill.people;
  $('#mny-rows').innerHTML = bill.own ? `<p class="soft small gap1">An empty share takes its part of the rest. Shares are before the tip.</p>${Array.from({ length: bill.people }, (_, i) => { const r = bill.rows[i] || { name: '', v: '' }; return `<div class="mny-who"><input name="n${i}" value="${esc(r.name)}" maxlength="40" autocomplete="off" placeholder="Person ${i + 1}" aria-label="Name of person ${i + 1}"><input name="s${i}" value="${esc(r.v)}" inputmode="decimal" autocomplete="off" placeholder="Rest" aria-label="Share of person ${i + 1}"></div>`; }).join('')}` : '';
  billSum();
}
function billSum() { const r = split(); billText = r.text || ''; $('#mny-out').innerHTML = r.html || (value('amount').trim() ? `<span class="soft">${esc(r.why)}</span>` : ''); $('#sherr').textContent = ''; }
onInput('money-bill', el => {
  const m = el.name.match(/^([ns])(\d+)$/);
  if (m) { const r = bill.rows[m[2]] = bill.rows[m[2]] || { name: '', v: '' }; r[m[1] === 'n' ? 'name' : 'v'] = el.value; }
  if (el.name === 'shares') { bill.own = el.value === 'own'; billDraw(); } else billSum();
});
on('money-bill-people', b => { bill.people = clamp(bill.people + +b.dataset.v, 2, 20); billDraw(); });

/* ---------- elsewhere in Desk ---------- */
hubRow(10, () => {
  const v = L.sum(S.accounts, today()), last = S.accounts.flatMap(a => a.hist.map(h => h.d)).sort().pop();
  return { page: 'money', title: 'Money', sub: last ? 'Updated ' + ago(last) : 'Balances, subscriptions, savings goals', right: v === null ? '' : S.settings.hide ? 'Hidden' : big(v) };
});
finder('Money', q => {
  const amt = v => S.settings.hide ? '' : big(v), join = (...l) => l.filter(Boolean).join(', '), hit = n => plain(n).includes(q);
  return [
    ...S.accounts.filter(a => hit(a.name)).map(a => { const v = L.balance(a, today()); return { title: a.name, sub: join(L.isInvest(a) ? 'Investments' : 'Cash', v !== null && amt(v)), go: `data-a="go" data-page="account" data-id="${esc(a.id)}"` }; }),
    ...S.subs.filter(s => hit(s.name)).map(s => ({ title: s.name, sub: join(s.off ? 'Paused subscription' : 'Subscription', s.price && !S.settings.hide && euro(s.price), !s.off && near(L.nextPayment(s, today()))), go: `data-a="money-sub" data-id="${esc(s.id)}"` })),
    ...S.pots.filter(p => hit(p.name)).map(p => ({ title: p.name, sub: join('Savings goal', amt(p.saved)), go: `data-a="money-pot" data-id="${esc(p.id)}"` })),
    ...[['Money', 'Total, accounts and savings goals', 'data-a="go" data-page="money"'], ['Subscriptions', 'Next payments', 'data-a="go" data-page="subscriptions"'], ['Split a bill', 'Share the amounts as text', 'data-a="money-bill"']].filter(x => hit(x[0])).map(([title, sub, go]) => ({ title, sub, go }))
  ];
});
sample((st, { D, rnd }) => {
  const hist = (v, low, high, first) => Array.from({ length: 29 }, (_, i) => { if (i) v += rnd(low, high); return { d: D(first + i * 15 - (i % 3)), v: v + rnd(0, 99) / 100 }; });
  st.accounts = [{ id: 'm1', name: 'BoursoBank', kind: 'cash', hist: hist(1850, -240, 300, -424) }, { id: 'm2', name: 'Trade Republic cash', kind: 'cash', hist: hist(900, -60, 95, -424) }, { id: 'm3', name: 'Trade Republic investments', kind: 'invest', hist: hist(5200, -190, 390, -424) }];
  st.subs = [['Netflix', 13.49, 'month', 2], ['Spotify', 12.14, 'month', 9], ['iCloud', 2.99, 'month', 16], ['Phone', 15.99, 'month', 5], ['Gym', 29.9, 'month', 0], ['Amazon Prime', 69.9, 'year', 74]].map(([name, price, unit, n], i) => ({ id: 'ms' + i, name, price, unit, next: D(n), cat: 'perso' }));
  st.pots = [{ id: 'mp1', name: 'Summer in Portugal', target: 1800, saved: 760, by: D(190) }, { id: 'mp2', name: 'New headphones', target: 250, saved: 250, by: null }];
});
