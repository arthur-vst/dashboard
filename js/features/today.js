/* The Today page: header, then every card the features registered. This file's own cards: calendar news, battery,
   capture, the day at a glance, the day's notes with a plan, and what comes next. */
import { S, save, CAT } from '../core/store.js';
import { $, $$, page, card, parts, on, onInput, ui, render, change, toast, sheet, section, ul, tick, badge, iconBtn, fold, link, extrasOn, empty } from '../core/ui.js';
import { esc, today, addDays, dt, near, dur, many, toTime } from '../core/util.js';
import { dayItems, clashes, planDay } from '../core/plan.js';
import * as notes from './notes.js';
import * as L from '../logic/today.js';

const clock = () => L.minuteOf(Date.now()), late = () => L.evening(S, clock());

/* ---------- the page ---------- */
/* Each card sits in its own box, so that time passing or the battery moving redraws only what changed. */
let shown = {};
function draw(c) {
  /* One broken card must not take the morning page down with it. */
  try { return c.view() || ''; } catch (e) { console.error(e); return ''; }
}
const header = { order: 0, view: () => `<header class="head today-top"><h1>${dt(today(), { weekday: 'long' })}<span class="soft">${dt(today(), { day: 'numeric', month: 'long' })}</span></h1><div class="row">${iconBtn('search', 'Search', 'data-a="go" data-page="search"')}${iconBtn('gear', 'Settings', 'data-a="go" data-page="settings"')}</div></header>` };
const all = () => [header, ...parts.cards];
page('today', { tab: 'today', name: 'Today', view: () => { shown = {}; return all().map((c, i) => `<div class="today-card" data-card="${i}">${shown[i] = draw(c)}</div>`).join(''); } });

function refresh(skip) {
  if (ui.page !== 'today') return;
  for (const [i, c] of all().entries()) {
    const html = draw(c), box = $(`[data-card="${i}"]`); if (html === shown[i] || !box) continue;
    shown[i] = html; if (c.order === skip) continue;
    const f = document.activeElement, key = box.contains(f) && f.dataset.a ? `[data-a="${f.dataset.a}"]${f.dataset.id ? `[data-id="${CSS.escape(f.dataset.id)}"]` : ''}` : null, r = box.getBoundingClientRect(), y = scrollY;
    box.innerHTML = html;
    /* What is being read stays in place when something above it grows. */
    if (r.top < 0) scrollTo(0, y + box.getBoundingClientRect().height - r.height);
    const again = key && box.querySelector(key); if (again) again.focus({ preventScroll: true });
  }
}
let held = false, day = today();
addEventListener('pointerdown', () => { held = true; }, true);
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => { held = false; }, true);
const busyHands = () => held || sheet.open || !!document.activeElement?.closest('textarea,select,input:not([type=range])');
function minute() {
  if (document.hidden) ui.pick.day = null; // next time, the ribbon starts from what is on
  if (document.hidden || ui.page !== 'today' || busyHands()) return;
  if (day !== today()) { day = today(); ui.pick = {}; render(); } else refresh();
}
const next = () => setTimeout(() => { minute(); next(); }, 6e4 - Date.now() % 6e4 + 50);
next();
document.addEventListener('visibilitychange', minute);

/* ---------- 5: the calendars, or a welcome ---------- */
card(5, () => {
  if (L.untouched(S)) return `<section class="today-first">${empty('<b>Welcome to your desk.</b> Stick your first note, then connect the calendars of this iPhone.', '<button class="btn main" data-a="day-first">Write a note</button><a class="btn" href="guide.html">Connect calendars</a><a class="link" href="?demo">See an example</a>')}</section>`;
  const n = L.calendarNews(S, Date.now()); if (!n) return '';
  return `<p class="small soft today-news">${n.text} ${{ guide: '<a class="link small" href="guide.html">Connect calendars</a>', update: '<a class="link small" href="shortcuts://run-shortcut?name=Desk">Update calendar</a>', lines: link('data-a="go" data-page="settings"', 'See what arrived') }[n.act]}</p>`;
});
on('day-first', () => { const t = $('[data-f=capture] textarea'); if (t) t.focus(); else parts.actions.go({ dataset: { page: 'notes' } }); });

/* ---------- 10: the battery ---------- */
card(10, () => {
  const e = L.energyOf(S, today());
  return `<div class="${L.charge(e)}" id="bat" data-i="energy" style="--e:${e}%"><div class="fill"></div><b>${e}%</b><input type="range" min="5" max="100" step="5" value="${e}" aria-label="Your energy today" aria-valuetext="${e} percent"></div><p id="etext">${L.energyText(S, today())}</p>`;
});
onInput('energy', t => {
  const v = +t.value, b = $('#bat'); S.energy[today()] = v; save();
  b.style.setProperty('--e', v + '%'); b.className = L.charge(v); $('b', b).textContent = v + '%'; t.setAttribute('aria-valuetext', v + ' percent');
  $('#etext').textContent = L.energyText(S, today()); refresh(10);
});

/* ---------- 20: capture ---------- */
card(20, () => notes.capture ? notes.capture('dentist tue 11am') : '');

/* ---------- 30: the day at a glance ---------- */
const itemsOf = d => dayItems(S, d).concat(extrasOn(d));
const where = i => [L.hoursText(i, i.d, today()), CAT[i.cat] && i.kind !== 'holiday' ? CAT[i.cat] : '', i.sub].filter(Boolean).join(', ');
/* data-a and data-id of what opens when it is tapped, if anything does. */
const opens = i => i.kind === 'note' ? `data-a="edit" data-id="${esc(i.id)}"` : i.go || '';
const pressable = (i, inner) => opens(i) ? `<button class="tap row grow" ${opens(i)}>${inner}<i class="chev" aria-hidden="true"></i></button>` : `<div class="row grow">${inner}</div>`;
function strip(d, now) {
  const items = itemsOf(d), span = L.range(S, items), r = L.ribbon(items, span, now), at = Date.now();
  const soon = now === null ? null : L.upNext(items, now), cur = r.blocks.find(b => b.key === ui.pick.day) || (soon && r.blocks.find(b => b.key === L.keyOf(soon)));
  const wait = i => now === null ? '' : i.ev ? L.countdown(i.ev.s, i.ev.e, at) : i.from <= now && now < i.to ? 'now' : i.from > now ? 'in ' + dur(i.from - now) : '';
  return `<div class="day-hours" aria-hidden="true">${r.hours.map(h => `<span class="${h.left < 4 ? 'first' : h.left > 96 ? 'last' : ''}" style="left:${h.left.toFixed(2)}%">${h.text}</span>`).join('')}</div>
  <div class="day-track" role="group" data-a="day-pick" aria-label="From ${toTime(span[0])} to ${span[1] === 1440 ? 'midnight' : toTime(span[1])}">${r.blocks.map(b => `<button class="${[b.item.soft ? 'soft-slot' : '', b.past ? 'past' : ''].join(' ').trim()}" data-a="day-pick" data-id="${esc(b.key)}" aria-pressed="${b === cur}" aria-label="${esc(b.item.title + ', ' + L.hoursText(b.item, d, today()))}" style="left:${b.left.toFixed(2)}%;width:${b.width.toFixed(2)}%;top:${(b.lane / b.lanes * 100).toFixed(2)}%;height:${(100 / b.lanes).toFixed(2)}%"><i></i></button>`).join('')}${r.now === null ? '' : `<u style="left:${r.now.toFixed(2)}%"></u>`}</div>
  ${cur ? `<div class="day-under" aria-hidden="true"><i style="left:${cur.left.toFixed(2)}%;width:${cur.width.toFixed(2)}%"></i></div><div class="day-cur">${pressable(cur.item, `<span class="grow"><b class="t1">${esc(cur.item.title)}</b><span class="line2">${esc(where({ ...cur.item, d }))}</span></span>${wait(cur.item) ? `<span class="when">${wait(cur.item)}</span>` : ''}`)}</div>` : ''}`;
}
/* Holidays, birthdays and whole days, one short line each. */
const wholeDay = d => itemsOf(d).filter(i => i.from === null).map(i => { const x = [i.sub, L.hoursText(i, d, today())].filter(Boolean).join(', '), t = `${esc(i.title)}${x ? ` <span class="soft">${esc(x)}</span>` : ''}`; return i.go ? `<button class="tap" ${i.go}>${t}</button>` : `<p>${t}</p>`; }).join('');
const whole = d => { const h = wholeDay(d); return h ? `<div class="day-whole small">${h}</div>` : ''; };
card(30, () => {
  const d = today(), items = itemsOf(d); if (late() || (!S.lastImport && !S.events.length && !items.length)) return '';
  return `<section aria-label="Your day">${whole(d)}${strip(d, clock())}<p class="day-free">${L.freeText(S, items, clock())}</p></section>`;
});
/* The blocks can be a few points wide, so a tap anywhere on the ribbon takes the nearest one. */
on('day-pick', (b, e) => {
  const track = b.closest('.day-track'); let pick = b.dataset.id ? b : null;
  if (e && e.detail) {
    const far = x => { const r = x.getBoundingClientRect(); return Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom)); };
    pick = $$('button', track).sort((x, y) => far(x) - far(y))[0]; if (pick && far(pick) > 44) pick = null;
  }
  ui.pick.day = pick && pick.dataset.id !== ui.pick.day ? pick.dataset.id : null; refresh();
});

/* ---------- 40: the day's notes and the plan ---------- */
const hourOf = t => t.time && t.date === today() ? t.time : t.slot && t.slot.d === today() ? t.slot.at : '';
const since = t => t.date < today() ? 'since ' + near(t.date).replace('Yesterday', 'yesterday') : '';
const noteLine = t => { const h = hourOf(t), own = h && t.date === today() && t.time; return `<li>${tick('done', t.id, false, 'Done: ' + t.text)}<button class="tap row grow" data-a="edit" data-id="${esc(t.id)}"><span class="grow"><span class="t1">${esc(t.text)}</span><span class="line2">${[CAT[t.cat], t.imp ? 'important' : '', dur(t.mins), since(t)].filter(Boolean).join(', ')}</span></span>${h ? `<span class="when${own ? '' : ' soft'}">${h}</span>` : ''}</button></li>`; };
const movable = l => l.filter(t => L.canMove(t, addDays(today(), 1)));
card(40, () => {
  const d = today(), p = planDay(S.tasks, d, L.energyOf(S, d)), eve = late(); if (!p.keep.length && !p.rest.length) return '';
  const s = L.planState(S, d, clock()), top = p.keep.slice(0, 3), more = p.keep.slice(3), b = [];
  if (!eve && s.placed.length && (!s.any || s.stale)) b.push(`<button class="btn" data-a="day-plan">${s.any ? 'Plan again' : 'Plan my day'}</button>`);
  if (!eve && s.any) b.push(link('data-a="day-unplan"', 'Clear the plan'));
  const say = eve ? '' : s.any && s.stale && s.placed.length ? 'Something changed since you planned.' : !s.any && !s.placed.length && s.left.length ? 'No gap left today is long enough for your notes.' : '';
  const n = movable([...p.keep, ...p.rest]).length;
  return `${b.length || say ? `<div class="day-plan">${say ? `<p class="small soft">${say}</p>` : ''}${b.length ? `<div class="row wrap">${b.join('')}</div>` : ''}</div>` : ''}
  ${top.length ? section(top.length === 3 && more.length ? 'Top three' : eve ? 'Still open' : 'On today', ul(top.map(noteLine), 'strong')) : ''}
  ${more.length ? `<section class="day-then">${section('Then', ul(more.map(noteLine)))}</section>` : ''}
  ${p.rest.length ? `<div class="day-wait">${fold('today-waiting', `Waiting until tomorrow (${p.rest.length})`, ul(p.rest.map(noteLine)) + (!eve && movable(p.rest).length ? '<button class="btn gap1" data-a="day-move">Move the rest to tomorrow</button>' : ''))}</div>` : ''}
  ${eve && n ? `<button class="btn gap1" data-a="day-move" data-id="all">Move what is left to tomorrow</button>` : ''}`;
});
const clear = () => { for (const t of S.tasks) if (!t.done && t.slot && t.slot.d === today()) t.slot = null; };
on('day-plan', () => {
  const r = L.planSlots(S, today(), clock()); if (!r.placed.length) return toast('No gap left today is long enough.');
  change(`${many(r.placed.length, 'note')} planned${r.left.length ? `, ${r.left.length} did not fit` : ''}`, () => {
    for (const t of S.tasks) if (!r.stay.includes(t.id) && !t.done && t.slot && t.slot.d === today()) t.slot = null;
    for (const x of r.placed) S.tasks.find(t => t.id === x.id).slot = { d: today(), at: x.at };
  });
});
on('day-unplan', () => change('Plan cleared', clear));
on('day-move', b => {
  const p = planDay(S.tasks, today(), L.energyOf(S, today())), ids = movable(b.dataset.id === 'all' ? [...p.keep, ...p.rest] : p.rest).map(t => t.id); if (!ids.length) return;
  change(`${many(ids.length, 'note')} moved to tomorrow`, () => { for (const t of S.tasks) if (ids.includes(t.id)) L.moveTo(t, addDays(today(), 1)); });
});

/* ---------- 50 and 7: next up, and tomorrow ---------- */
const line = (i, sub, right) => `<li>${badge(i.cat)}${pressable(i, `<span class="grow"><span class="t1">${esc(i.title)}</span>${sub ? `<span class="line2">${esc(sub)}</span>` : ''}</span>${right ? `<span class="when">${right}</span>` : ''}`)}</li>`;
const overlap = (d, from = -1) => { const c = clashes(dayItems(S, d)).filter(([a, b]) => Math.min(a.to, b.to) > Math.max(from, b.from)); return c.length ? `<p class="small day-clash">${esc(L.overlapText(c[0], c.length - 1))}</p>` : ''; };
function dayRows(d) {
  const loose = dayItems(S, d, { notes: 'all' }).filter(i => i.kind === 'note' && i.from === null).length, l = itemsOf(d);
  const rows = l.map(i => line(i, i.from === null ? [i.sub, L.hoursText(i, d, today())].filter(Boolean).join(', ') : [CAT[i.cat], i.starts === false ? '' : i.ev ? L.untilText(i, d, today()) : dur(i.to - i.from)].filter(Boolean).join(', '), i.from === null ? 'All day' : i.starts === false ? L.hoursText(i, d, today()) : toTime(i.from)));
  const extra = loose ? `<p class="small soft gap1">${l.length ? 'And ' : ''}${many(loose, 'note')} without an hour.</p>` : '';
  return (rows.length ? overlap(d) + ul(rows.slice(0, 5)) + (rows.length > 5 ? fold('today-tomorrow', many(rows.length - 5, 'more', 'more'), ul(rows.slice(5))) : '') : '') + extra;
}
card(7, () => {
  if (!late()) return '';
  const d = addDays(today(), 1), items = itemsOf(d), rows = dayRows(d); if (!rows && !S.lastImport) return '';
  const first = items.find(i => i.from !== null && i.starts !== false);
  return `<section class="today-eve"><h2>Tomorrow</h2><p>${first ? `Starts at ${toTime(first.from)} with ${esc(first.title)}. ` : ''}${L.freeText(S, items)}</p>${items.some(i => i.from !== null) ? strip(d, null) : ''}${rows}</section>`;
});
card(50, () => {
  const d = today(), eve = late(), l = L.remaining(S, d, Date.now()), t = eve ? '' : dayRows(addDays(d, 1));
  return (l.length ? section(eve ? 'Still today' : 'Next up', overlap(d, clock()) + ul(l.map(i => line(i, [CAT[i.cat], i.on ? '' : i.wait, L.untilText(i, d, today())].filter(Boolean).join(', '), i.on ? 'Now' : toTime(i.from))))) : '') + (t ? section('Tomorrow', t) : '');
});
