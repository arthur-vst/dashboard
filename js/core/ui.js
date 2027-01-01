/* The page: navigation, sheets, messages, and small pieces of HTML that every feature shares. */
import { S, save, replace, demo, CAT, MARK } from './store.js';
import { takeBack } from './merge.js';
import { esc, today, uid, near, longDay, dt, addDays, pad } from './util.js';

export const $ = (s, root = document) => root.querySelector(s);
export const $$ = (s, root = document) => [...root.querySelectorAll(s)];

/* ---------- what features register ---------- */
const actions = {}, forms = {}, inputs = {}, pages = {}, cards = [], hub = [], finders = [], samples = [], extras = [];
/* on('name', (el, event) => …) runs when something with data-a="name" is tapped. */
export const on = (name, fn) => { if (actions[name]) throw Error('Two actions named ' + name); actions[name] = fn; };
/* onForm('name', (values, form) => …) runs when <form data-f="name"> is sent. */
export const onForm = (name, fn) => { if (forms[name]) throw Error('Two forms named ' + name); forms[name] = fn; };
/* onInput('name', (el, event) => …) runs while something with data-i="name" changes. */
export const onInput = (name, fn) => { if (inputs[name]) throw Error('Two inputs named ' + name); inputs[name] = fn; };
/* page('id', { tab: 'today' | 'notes' | 'calendar' | 'body' | 'life', up: 'parent page id' (sub-pages only), name: 'title for the back link', view: params => html }) */
export const page = (id, o) => { if (pages[id]) throw Error('Two pages named ' + id); pages[id] = o; };
/* A block on Today: card(order, () => html, or '' to stay out). */
export const card = (order, view) => { cards.push({ order, view }); cards.sort((a, b) => a.order - b.order); };
/* A row on the Life tab: hubRow(order, () => ({ page, title, sub, right })) */
export const hubRow = (order, view) => { hub.push({ order, view }); hub.sort((a, b) => a.order - b.order); };
/* Search: finder('People', query => [{ title, sub, go: 'data-a="…" data-id="…"' }]). query is lower case without accents. */
export const finder = (name, find) => finders.push({ name, find });
/* Made-up data for ?demo: sample((st, { D, at, uid }) => { st.goals = … }) */
export const sample = fn => samples.push(fn);
/* Extra lines on a calendar day (birthdays, payments): dayExtra(day => [{ kind, title, cat, sub?, go? }]) */
export const dayExtra = fn => extras.push(fn);
export const extrasOn = d => extras.flatMap(f => f(d) || []).map(x => ({ from: null, to: null, allDay: true, ...x }));
export const parts = { actions, forms, inputs, pages, cards, hub, finders, samples };

/* ---------- view state, never saved ---------- */
export const ui = { page: 'today', at: {}, open: {}, pick: {}, filter: null };

/* ---------- navigation ---------- */
const TABS = [['today', 'Today'], ['notes', 'Notes'], ['calendar', 'Calendar'], ['body', 'Body'], ['life', 'Life']];
const place = () => ({ desk: 1, page: ui.page, at: ui.at, y: scrollY });
/* Stays where one is, as a step of its own: used when going back was refused, or the address changed. */
export const stepHere = push => history[push ? 'pushState' : 'replaceState'](place(), '');
/* go('money'), go('person', { id }): opens a page. The iPhone's swipe back returns to the previous one. */
export function go(id, at = {}) {
  if (!pages[id]) id = 'today';
  history.replaceState(place(), '');
  const same = ui.page === id && JSON.stringify(ui.at) === JSON.stringify(at);
  ui.page = id; ui.at = at; if (!same) history.pushState(place(), '');
  render(true);
}
export function back() { const p = pages[ui.page]; go(p && p.up ? p.up : 'today'); }
on('go', b => { if (sheet.open) sheet.close(); go(b.dataset.page, b.dataset.id ? { id: b.dataset.id } : {}); });
/* Changes the current page's parameters without adding a step to go back through. */
export function stay(at) { ui.at = { ...ui.at, ...at }; history.replaceState(place(), ''); render(); }

export let notice = '';
export const setNotice = html => { notice = html; };
export function render(top) {
  const v = $('#view'), y = scrollY, f = document.activeElement, p = pages[ui.page] || pages.today;
  const key = f && v.contains(f) && f.dataset.a ? `[data-a="${f.dataset.a}"]${['id', 'd', 'v'].map(k => f.dataset[k] !== undefined ? `[data-${k}="${CSS.escape(f.dataset[k])}"]` : '').join('')}` : null;
  v.innerHTML = (demo ? '<p class="banner small">Made-up data, nothing is saved</p>' : notice) + (p.up ? `<button class="link back" data-a="go" data-page="${p.up}"><i class="chev" aria-hidden="true"></i>${esc(pages[p.up].name)}</button>` : '') + p.view(ui.at);
  $('#nav').innerHTML = TABS.map(([k, n]) => `<button data-a="go" data-page="${k}" ${p.tab === k ? 'aria-current="page"' : ''}>${svg(k)}${n}</button>`).join('');
  if (top === true) { scrollTo(0, 0); v.focus({ preventScroll: true }); return; }
  scrollTo(0, y); if (key) { const n = v.querySelector(key); if (n) n.focus({ preventScroll: true }); }
}

/* ---------- changing data ---------- */
/* commit(() => { S.x = … }): change, save, draw. */
export const commit = fn => { fn(); save(); render(); };
/* change('Note deleted', () => …): the same, with a message and an Undo button. Use it for anything that removes or finishes something. */
export const REFUSED = 'Your phone refused to save this. Save a copy from Settings.';
export function change(msg, fn) {
  const before = JSON.stringify(S); fn(); const after = JSON.stringify(S), kept = save(); render();
  /* Only this change goes back: what was done since, here or in another window, stays. */
  toast(kept ? msg : REFUSED, () => { replace(takeBack(JSON.parse(before), JSON.parse(after), S)); save(); render(); });
}
let timer, undo; const bubble = $('#toast');
export function toast(msg, takeBack) {
  undo = takeBack; const t = bubble; (sheet.open ? sheet : document.body).append(t); /* a sheet hides everything outside it */ t.innerHTML = `<span>${esc(msg)}</span>${takeBack ? '<button data-a="undo">Undo</button>' : ''}`; t.classList.add('on');
  clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), takeBack ? 6000 : 4500);
}
on('undo', () => { const u = undo; undo = null; bubble.classList.remove('on'); if (u) u(); });

/* ---------- sheets ---------- */
export const sheet = $('#sheet'); let now = null, opener = null, touched = false;
/* Something was typed or chosen in the open sheet and not sent yet. */
export const unsent = () => sheet.open && touched && !!now && !!now.ok;
export const UNSENT = 'Save or cancel this first.';
/* open({ title, html, ok: 'Save', save: values => …, check: values => 'message' or '', extra: html beside the button, closed: () => … }).
   Values come from the fields' names. Without `ok` it only shows something. */
export function open(o) {
  if (!sheet.open) opener = document.activeElement;
  now = o; touched = false; document.body.append(bubble);
  sheet.innerHTML = `<form data-f="sheet"><div class="head"><h2>${esc(o.title)}</h2><button type="button" class="link" data-a="close">${o.ok ? 'Cancel' : 'Close'}</button></div>${o.html}<p id="sherr" class="down small" role="alert"></p>${o.ok || o.extra ? `<div class="foot">${o.extra || ''}${o.ok ? `<button class="btn main">${esc(o.ok)}</button>` : ''}</div>` : ''}</form>`;
  sheet.setAttribute('aria-label', o.title);
  if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
}
export const close = () => sheet.close();
on('close', close);
sheet.addEventListener('input', () => { touched = true; });
/* A tap outside the sheet closes it. Its own padding is not outside. */
sheet.addEventListener('click', e => { const r = sheet.getBoundingClientRect(); if (e.target !== sheet || (e.clientY >= r.top && e.clientX >= r.left && e.clientX <= r.right)) return; if (unsent()) toast(UNSENT); else close(); });
sheet.addEventListener('close', () => { if (sheet.open) return; /* another one opened meanwhile */ document.body.append(bubble); const o = now; now = null; if (o && o.closed) o.closed(); if (opener && opener.isConnected) opener.focus({ preventScroll: true }); });
onForm('sheet', v => {
  const o = now, bad = o && o.check && o.check(v);
  if (bad) { $('#sherr').textContent = bad; $('#sherr').scrollIntoView({ block: 'nearest' }); return; }
  now = null; close(); if (o && o.save) o.save(v);
});
/* ask('Erase everything?', 'This removes…', 'Erase', () => …) */
export const ask = (title, text, ok, fn) => open({ title, html: `<p class="gap1">${text}</p>`, ok, save: fn });

/* Fields. attr is extra HTML such as 'inputmode="decimal" required'. */
export const field = (label, name, v, attr = '') => `<label class="f"><span>${label}</span><input name="${name}" value="${esc(v ?? '')}" ${attr}></label>`;
export const area = (label, name, v, attr = 'rows="3"') => `<label class="f"><span>${label}</span><textarea name="${name}" ${attr}>${esc(v ?? '')}</textarea></label>`;
export const select = (label, name, cur, map) => `<label class="f"><span>${label}</span><select name="${name}">${Object.keys(map).map(k => `<option value="${esc(k)}" ${String(cur) === k ? 'selected' : ''}>${esc(map[k])}</option>`).join('')}</select></label>`;
export const check = (label, name, v) => `<label class="check"><input type="checkbox" name="${name}" ${v ? 'checked' : ''}>${label}</label>`;
/* One choice from { key: 'Label' }, sent under `name`. */
export const radios = (cur, map, name) => `<div class="chips" data-radio>${Object.keys(map).map(k => `<button type="button" class="chip" data-a="radio" data-v="${esc(k)}" aria-pressed="${String(cur) === k}">${map[k]}</button>`).join('')}<input type="hidden" name="${name}" value="${esc(cur ?? '')}"></div>`;
on('radio', b => { const g = b.closest('[data-radio]'); $$('button', g).forEach(x => x.setAttribute('aria-pressed', x === b)); const i = $('input', g); i.value = b.dataset.v; i.dispatchEvent(new Event('input', { bubbles: true })); });
/* Weekday buttons; read them with picked(). */
export const dayPick = (days, label = 'Days') => `<div class="f"><span>${label}</span><div class="chips tight">${[1, 2, 3, 4, 5, 6, 0].map(i => `<button type="button" class="chip plain" data-a="toggle" data-wd="${i}" aria-pressed="${days.includes(i)}" aria-label="${dt(addDays('2026-11-01', i), { weekday: 'long' })}">${dt(addDays('2026-11-01', i), { weekday: 'narrow' })}</button>`).join('')}</div></div>`;
on('toggle', b => { touched = true; b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); });
export const picked = () => $$('[data-wd][aria-pressed=true]', sheet).map(b => +b.dataset.wd);
/* A red Delete button for a sheet's `extra`. */
export const danger = (action, id, label = 'Delete') => `<button type="button" class="btn danger" data-a="${action}" data-id="${esc(id)}">${label}</button>`;

/* ---------- pieces ---------- */
const ICON = {
  today: '<rect x="3" y="7" width="15" height="10" rx="2.5"/><path d="M21 10.5v3M6.5 10.5v3M10 10.5v3"/>', notes: '<path d="M4 4h16v10l-6 6H4z"/><path d="M14 20v-6h6"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>', body: '<path d="M7 8v8M4 10v4M17 8v8M20 10v4M7 12h10"/>',
  life: '<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>', gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>', play: '<path d="M8 5l11 7-11 7z"/>', pause: '<path d="M8 5v14M16 5v14"/>', plus: '<path d="M12 5v14M5 12h14"/>', left: '<path d="M15 5l-7 7 7 7"/>', right: '<path d="M9 5l7 7-7 7"/>', share: '<path d="M12 15V4M8 7.5L12 4l4 3.5M6 12v8h12v-8"/>', refresh: '<path d="M19 12a7 7 0 1 1-2-5M19 4v4h-4"/>'
};
export const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
export const iconBtn = (icon, label, attrs) => `<button type="button" class="icon" ${attrs} aria-label="${esc(label)}">${svg(icon)}</button>`;
/* A round checkbox. on('…') decides what ticking does. */
export const tick = (action, id, isOn, label) => `<button type="button" class="tick" data-a="${action}" data-id="${esc(id)}" aria-pressed="${!!isOn}" aria-label="${esc(label)}"><i></i></button>`;
export const badge = cat => `<i class="badge" aria-hidden="true">${MARK[cat] || '·'}</i>`;
/* A list row that opens something. title and sub are HTML: escape what the person wrote. */
export const row = (attrs, title, sub, right, { arrow = true, left = '' } = {}) => `<li>${left}<button type="button" class="tap row grow" ${attrs}><span class="grow"><span class="t1">${title}</span>${sub ? `<span class="line2">${sub}</span>` : ''}</span>${right ? `<span class="when">${right}</span>` : ''}${arrow ? '<i class="chev" aria-hidden="true"></i>' : ''}</button></li>`;
export const ul = (rows, cls = '') => `<ul class="list ${cls}">${rows.join('')}</ul>`;
export const section = (title, html, right = '') => `<section>${title ? right ? `<div class="head"><h2>${title}</h2>${right}</div>` : `<h2>${title}</h2>` : ''}${html}</section>`;
export const link = (attrs, text) => `<button type="button" class="link" ${attrs}>${text}</button>`;
export const empty = (text, buttons = '') => `<div class="panel"><p>${text}</p>${buttons ? `<div class="row wrap gap1">${buttons}</div>` : ''}</div>`;
export const seg = (action, map, cur) => `<div class="seg${Object.keys(map).length > 4 ? ' five' : ''}">${Object.keys(map).map(k => `<button data-a="${action}" data-id="${k}" aria-pressed="${String(cur) === k}">${map[k]}</button>`).join('')}</div>`;
/* Category filter shared by Notes and Calendar (ui.filter). */
export const catChips = () => `<div class="chips gap1">${Object.keys(CAT).map(c => `<button class="chip" data-a="filter" data-id="${c}" aria-pressed="${ui.filter === c}">${CAT[c]}</button>`).join('')}</div>`;
on('filter', b => { ui.filter = ui.filter === b.dataset.id ? null : b.dataset.id; render(); });
/* Remembers whether it is open while the page redraws. */
export const fold = (key, title, html) => `<details data-keep="${esc(key)}" ${ui.open[key] ? 'open' : ''}><summary>${title}</summary>${html}</details>`;
export const meter = (v, max) => max ? `<div class="meter"><i style="width:${Math.max(0, Math.min(100, v / max * 100))}%"></i></div>` : '';
export const facts = rows => `<table>${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table>`;
export { esc, near, longDay, uid };

/* A floating line above the tab bar for something under way: dock('focus', html), dock('focus', null) removes it. */
export function dock(id, html) {
  const box = $('#dock'); let el = $(`[data-dock="${id}"]`, box);
  if (html === null) { if (el) el.remove(); return null; }
  if (!el) { el = document.createElement('div'); el.dataset.dock = id; box.append(el); }
  if (el.innerHTML !== html) el.innerHTML = html;
  return el;
}

/* ---------- sending things out, only when the person asks ---------- */
/* Opens the iPhone's share sheet; copies the text when there is none. */
export async function share(title, text) {
  if (navigator.share) try { await navigator.share({ title, text }); return; } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast('Copied'); } catch (e) { toast('Your phone refused to share this.'); }
}
export async function shareFile(name, type, text) {
  const file = new File([text], name, { type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file] });
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}
/* Events for the iPhone's Calendar app: ics([{ title, d, from: minutes | null, mins, every?: 'YEARLY' }]) */
export function ics(list) {
  const safe = s => String(s).replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n'), date = d => d.replace(/-/g, '');
  const stamp = m => { const x = new Date(); return x.toISOString().replace(/[-:]|\.\d+/g, ''); };
  const time = (d, m) => { const z = addDays(d, Math.floor(m / 1440)); m %= 1440; return date(z) + 'T' + pad(Math.floor(m / 60)) + pad(m % 60) + '00'; };
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Desk//EN', ...list.flatMap(e => ['BEGIN:VEVENT', 'UID:' + uid() + '@desk', 'DTSTAMP:' + stamp(), ...(e.from === null || e.from === undefined ? ['DTSTART;VALUE=DATE:' + date(e.d), 'DTEND;VALUE=DATE:' + date(addDays(e.d, 1))] : ['DTSTART:' + time(e.d, e.from), 'DTEND:' + time(e.d, e.from + (e.mins || 30))]), 'SUMMARY:' + safe(e.title), ...(e.every ? ['RRULE:FREQ=' + e.every] : []), 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n') + '\r\n';
}
export { today };
