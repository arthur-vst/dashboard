/* Calendar: month, week, list and year, one event, free time, and new events for the iPhone. */
import { S, CAT } from '../core/store.js';
import { $, ui, page, on, onInput, sample, finder, stay, open, close, change, toast, share, shareFile, ics, field, select, check, badge, tick, row, ul, section, link, empty, seg, catChips, iconBtn, extrasOn } from '../core/ui.js';
import { MIN, esc, today, iso, day, addDays, addMonths, monday, isDay, toMin, toTime, daysBetween, dt, longDay, shortDay, hm, dur, many, near, inDays, plain } from '../core/util.js';
import { newTask } from '../core/parse.js';
import { dayItems, clashes, catOf } from '../core/plan.js';
import * as C from '../logic/calendar.js';
import * as Notes from './notes.js';

const VIEWS = { month: 'Month', week: 'Week', list: 'List', year: 'Year' }, AHEAD = 120, HOUR = 48;

/* ---------- where we are ---------- */
/* Every view looks at one chosen day. go('calendar', { id: day }) opens that day in the month. */
function state() {
  const c = ui.cal = ui.cal || { view: 'month', sel: today(), seen: today(), q: '' };
  if (c.seen !== today()) { c.seen = c.sel = today(); c.top = null; }
  if (ui.page === 'calendar' && isDay(ui.at.id)) { c.sel = ui.at.id; c.view = VIEWS[ui.at.v] ? ui.at.v : 'month'; }
  return c;
}
const show = (sel, view = state().view) => { const c = state(); c.sel = sel; c.view = view; stay({ id: sel, v: view }); };
const keep = i => !ui.filter || i.cat === ui.filter;
const itemsOn = (d, notes = 'all') => dayItems(S, d, { notes }).concat(extrasOn(d)).filter(keep);
const week = d => { const t = day(addDays(monday(d), 3)), a = new Date(t.getFullYear(), 0, 4); return 1 + Math.round((t - day(addDays(monday(iso(a)), 3))) / 6048e5); };

/* ---------- lines of a day, also used by other pages ---------- */
/* items come from dayItems() and extrasOn(). d is only needed to say which day of several it is. */
export function agendaRows(items, d) {
  return ul(items.map(i => {
    const ev = i.ev, long = ev ? C.daysLong(ev) : 1;
    const right = i.allDay ? (i.kind === 'event' ? 'All day' : '') : i.from === null ? '' : ev && !i.starts ? 'to ' + toTime(i.to) : toTime(i.from);
    const more = ev ? (i.allDay ? (long > 1 && d ? `day ${daysBetween(iso(ev.s), d) + 1} of ${long}` : '') : !i.starts ? 'started ' + inDays(iso(ev.s), d || iso(ev.e)) : 'until ' + hm(ev.e))
      : i.kind === 'note' ? (i.from === null ? 'note' : 'note, ' + dur(i.to - i.from)) : i.kind === 'holiday' ? 'public holiday' : i.sub || '';
    const sub = esc(i.kind === 'holiday' ? 'Public holiday' : [CAT[i.cat], more].filter(Boolean).join(', ')), left = i.kind === 'note' ? tick('done', i.id, false, 'Finish: ' + i.title) : badge(i.cat);
    const attrs = ev ? `data-a="cal-event" data-id="${esc(C.eventKey(ev))}"` : i.kind === 'note' ? `data-a="edit" data-id="${esc(i.id)}"` : i.go;
    return attrs ? row(attrs, esc(i.title), sub, right, { arrow: false, left }) : `<li>${left}<span class="grow"><span class="t1">${esc(i.title)}</span>${sub ? `<span class="line2">${sub}</span>` : ''}</span></li>`;
  }), 'cal-rows');
}

/* ---------- pieces ---------- */
function status() {
  const i = S.lastImport, k = C.known(S);
  if (!i || !i.at) return S.events.length ? '' : `<div class="gap2">${empty('Your iPhone calendars show up here once you connect them. You build one small shortcut, about ten minutes.', '<a class="btn main" href="guide.html">Connect calendars</a>')}</div>`;
  const d = iso(i.at), late = daysBetween(d, today()) >= 3;
  return `<p class="soft small cal-status">Calendar updated ${d === today() ? 'today at ' + hm(i.at) : near(d).toLowerCase() === 'yesterday' ? 'yesterday at ' + hm(i.at) : longDay(d)}${k && k.until >= today() ? `, known up to ${dt(k.until, { day: 'numeric', month: 'long' })}` : ''}. ${i.badCount ? `${link('data-a="go" data-page="settings"', many(i.badCount, 'line') + ' could not be read')}. ` : ''}<a class="link ${late ? 'cal-late' : ''}" href="shortcuts://run-shortcut?name=Desk">Update now</a></p>`;
}
const doors = () => `<div class="row wrap gap2"><button class="btn" data-a="go" data-page="free">When am I free</button><button class="btn" data-a="cal-new">New event</button></div>`;
const toToday = link('data-a="cal-today"', 'Back to today');
const head = (title, label, away) => `<div class="head cal-head"><h1>${title}</h1><div class="row cal-move">${away ? toToday : ''}${iconBtn('left', 'Previous ' + label, 'data-a="cal-move" data-id="-1"')}${iconBtn('right', 'Next ' + label, 'data-a="cal-move" data-id="1"')}</div></div>`;

const view = {
  month(c, t) {
    const first = c.sel.slice(0, 8) + '01', start = monday(first), cells = [];
    for (let i = 0; i < 42; i++) {
      const d = addDays(start, i); if (i % 7 === 0 && i > 27 && d.slice(0, 7) !== c.sel.slice(0, 7)) break;
      const items = itemsOn(d), m = C.marks(items);
      cells.push(`<button data-a="cal-day" data-d="${d}" class="${d.slice(0, 7) !== c.sel.slice(0, 7) ? 'out ' : ''}${d === t ? 'now' : ''}" aria-pressed="${d === c.sel}" aria-label="${longDay(d)}${m.holiday ? ', public holiday' : ''}${items.length ? ', ' + many(items.length, 'item') : ''}">${+d.slice(8)}<u>${m.holiday ? '<i class="hol"></i>' : ''}${'<i></i>'.repeat(m.dots)}${m.extra ? '<i class="ring"></i>' : ''}</u></button>`);
    }
    const items = itemsOn(c.sel), over = clashes(items.filter(i => i.kind === 'event')).filter(([a, b]) => a.title !== b.title), k = C.known(S);
    const none = k && c.sel > k.until ? 'Nothing here. The calendar is only known up to ' + dt(k.until, { day: 'numeric', month: 'long' }) + '.' : 'Nothing planned.';
    return `${head(dt(first, { month: 'long' }) + ' <span class="soft">' + first.slice(0, 4) + '</span>', 'month')}${switcher(c)}
    <div class="month" data-swipe>${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<span aria-hidden="true">${x}</span>`).join('')}${cells.join('')}</div>${catChips()}
    <section><div class="head cal-sub"><h2>${longDay(c.sel)}</h2>${c.sel === t ? '' : toToday}</div><p class="soft small">${[c.sel === t ? 'Today' : cap(inDays(c.sel, t)), 'week ' + week(c.sel)].join(', ')}</p>${items.length ? agendaRows(items, c.sel) : `<p class="gap1">${none}</p>`}${over.slice(0, 2).map(([a, b]) => `<p class="small gap1">${esc(a.title)} and ${esc(b.title)} overlap.</p>`).join('')}
    <div class="gap1">${Notes.capture ? Notes.capture('Add to this day', c.sel) : ''}</div></section>`;
  },

  week(c, t) {
    const w = C.weekLayout(S, monday(c.sel), extrasOn, keep), n = new Date(), nowMin = n.getHours() * 60 + n.getMinutes(), here = w.days.includes(t);
    /* The page is drawn before it can be scrolled. */
    const top = c.top && c.top.w === w.days[0] ? c.top.y : C.firstHour(w, S.settings.dayFrom, here ? nowMin : null) * HOUR - 12;
    queueMicrotask(() => { const b = $('#cal-week'); if (b) b.scrollTop = top; });
    const y = m => (m / 60 * HOUR).toFixed(1);
    const block = b => { const i = b.item, one = b.cols, lines = Math.max(1, Math.floor((y(b.to - b.from) - 4) / 14.4)); return `<button class="ev ${i.kind === 'event' ? '' : 'soft-ev'}" ${way(i, w.days[0])} style="top:${y(b.from)}px;height:${y(b.to - b.from)}px;left:${b.col / one * 100}%;width:${100 / one}%;--l:${lines}" aria-label="${esc(i.title)}, ${toTime(i.from)} to ${toTime(i.to)}"><span>${esc(i.title)}</span></button>`; };
    const a = w.days[0], z = w.days[6], same = a.slice(0, 7) === z.slice(0, 7);
    return `${head(same ? dt(a, { day: 'numeric' }) + ' to ' + shortDay(z) : shortDay(a) + ' to ' + shortDay(z), 'week')}<div class="head cal-sub"><p class="soft small">Week ${week(a)}${w.days[3].slice(0, 4) !== t.slice(0, 4) ? ', ' + w.days[3].slice(0, 4) : ''}</p>${here ? '' : toToday}</div>${switcher(c)}
    <div class="cal-week" id="cal-week" data-swipe data-w="${a}" tabindex="0" role="region" aria-label="Hours of the week">
      <div class="wtop"><div class="wdays"><span></span>${w.days.map(d => `<button data-a="cal-open" data-d="${d}" class="${d === t ? 'now' : ''}" aria-label="${longDay(d)}"><small>${dt(d, { weekday: 'narrow' })}</small><b>${+d.slice(8)}</b></button>`).join('')}</div>
      ${w.lanes ? `<div class="wbars" style="grid-template-rows:repeat(${w.lanes},24px)">${w.bars.map(b => `<button class="ev ${b.item.kind === 'event' ? '' : 'soft-ev'}" ${way(b.item, b.d)} style="grid-column:${b.from + 2}/${b.to + 2};grid-row:${b.lane + 1}" aria-label="${esc(b.item.title)}, whole day"><span>${esc(b.item.title)}</span></button>`).join('')}</div>` : ''}</div>
      <div class="whours"><div class="wrule" aria-hidden="true">${Array.from({ length: 24 }, (_, h) => `<i>${h ? String(h).padStart(2, '0') : ''}</i>`).join('')}</div>${w.cols.map((l, i) => `<div class="wcol${w.days[i] === t ? ' now' : ''}">${l.map(block).join('')}${w.days[i] === t ? `<u class="nowline" style="top:${y(nowMin)}px" aria-hidden="true"></u>` : ''}</div>`).join('')}</div>
    </div>${catChips()}`;
  },

  list(c) {
    return `<div class="head cal-head"><h1>Ahead</h1></div>${switcher(c)}<input class="gap1" type="search" data-i="cal-find" value="${esc(c.q)}" placeholder="Search what is ahead" aria-label="Search what is ahead" enterkeyhint="search" autocomplete="off">${catChips()}${doors()}<div id="cal-list">${list(c)}</div>`;
  },

  year(c, t) {
    const y = c.sel.slice(0, 4), v = C.yearDays(S, y, keep), k = C.known(S);
    const months = Array.from({ length: 12 }, (_, m) => {
      const first = `${y}-${String(m + 1).padStart(2, '0')}-01`; let cells = '<i></i>'.repeat(daysBetween(monday(first), first));
      for (let d = first; d.slice(0, 7) === first.slice(0, 7); d = addDays(d, 1)) { const out = !k || d < k.from || d > k.until; cells += `<button data-a="cal-open" data-d="${d}" class="cal-s${C.shade(v[d])}${d === t ? ' now' : ''}${out ? ' unknown' : ''}" aria-label="${longDay(d)}, ${out ? 'not known' : v[d] ? Math.round(v[d] * 100) + '% full' : 'empty'}">${+d.slice(8)}</button>`; }
      return `<div><button class="tap" data-a="cal-open" data-d="${first.slice(0, 7) === t.slice(0, 7) ? t : first}"><b>${dt(first, { month: 'long' })}</b></button><div class="ym">${cells}</div></div>`;
    });
    return `${head(y, 'year', y !== t.slice(0, 4))}${switcher(c)}<div class="cal-scale gap1 small soft"><span>Empty</span>${[0, 1, 2, 3, 4].map(n => `<i class="cal-s${n}"></i>`).join('')}<span>Full</span></div>
    <p class="small soft gap1">${k ? `Your calendar is known from ${dt(k.from, { day: 'numeric', month: 'long', year: 'numeric' })} to ${dt(k.until, { day: 'numeric', month: 'long', year: 'numeric' })}, the last event received. Grey days are outside that, not free.` : 'No events have arrived yet, so nothing is known about these days.'}</p>
    ${doors()}<div class="cal-year gap2" data-swipe>${months.join('')}</div>${catChips()}`;
  }
};
const cap = s => s[0].toUpperCase() + s.slice(1);
const switcher = c => seg('cal-view', VIEWS, c.view);
/* What tapping a block does: open the event or note, follow what a feature gave, or open the day. */
const way = (i, d) => i.ev ? `data-a="cal-event" data-id="${esc(C.eventKey(i.ev))}"` : i.kind === 'note' ? `data-a="edit" data-id="${esc(i.id)}"` : i.go || `data-a="cal-open" data-d="${d}"`;

function list(c) {
  const t = today(), l = C.listDays(S, t, AHEAD, extrasOn, keep, c.q), k = C.known(S);
  if (!l.length) return `<p class="gap2">${c.q ? 'Nothing found in the days ahead.' : ui.filter ? 'Nothing ahead in ' + CAT[ui.filter] + '.' : 'Nothing ahead yet.'}</p>`;
  const gap = x => { if (!x.gap || ui.filter) return ''; const z = addDays(x.d, -1), free = k && z <= k.until; return `<p class="small soft cal-gap">${free ? many(x.gap, 'free day') : many(x.gap, 'day') + ' with nothing yet'}</p>`; };
  return l.map(x => { const n = near(x.d, t), close = daysBetween(t, x.d) < 7; return `${gap(x)}<section class="cal-day"><h2>${n}${close ? ` <span class="soft">${dt(x.d, { day: 'numeric', month: 'long' })}</span>` : ''}</h2>${agendaRows(x.items, x.d)}</section>`; }).join('')
    + `<p class="small soft gap2">This looks ${AHEAD} days ahead.${k && k.until >= t ? ` The last event received is on ${dt(k.until, { day: 'numeric', month: 'long' })}.` : ''}</p>`;
}

page('calendar', { tab: 'calendar', name: 'Calendar', view: () => { const c = state(); return view[c.view](c, today()) + (c.view === 'month' || c.view === 'week' ? doors() : '') + status(); } });

on('cal-view', b => { const c = state(); c.q = ''; show(c.sel, b.dataset.id); });
on('cal-day', b => show(b.dataset.d));
on('cal-open', b => { show(b.dataset.d, 'month'); scrollTo(0, 0); });
on('cal-today', () => { state().top = null; show(today()); });
const move = n => {
  const c = state(), t = today();
  if (c.view === 'week') return show(addDays(c.sel, 7 * n));
  if (c.view === 'year') return show(addMonths(c.sel, 12 * n));
  if (c.view === 'month') { const d = addMonths(c.sel.slice(0, 8) + '01', n); show(d.slice(0, 7) === t.slice(0, 7) ? t : d); }
};
on('cal-move', b => move(+b.dataset.id));
onInput('cal-find', el => { const c = state(); c.q = el.value; $('#cal-list').innerHTML = list(c); });

/* Swipe sideways to move on. The screen edge belongs to the iPhone's own swipe back. */
let touch = null;
document.addEventListener('touchstart', e => { const p = e.touches[0]; touch = e.touches.length === 1 && e.target.closest('[data-swipe]') && p.clientX > 24 ? { x: p.clientX, y: p.clientY, t: e.timeStamp } : null; }, { passive: true });
document.addEventListener('touchend', e => {
  const a = touch, p = e.changedTouches[0]; touch = null; if (!a) return;
  const x = p.clientX - a.x, y = p.clientY - a.y;
  if (Math.abs(x) > 55 && Math.abs(x) > 2 * Math.abs(y) && e.timeStamp - a.t < 800) move(x < 0 ? 1 : -1);
}, { passive: true });
/* Redrawing keeps the hours where the person left them. */
document.addEventListener('scroll', e => { if (e.target.id === 'cal-week') state().top = { w: e.target.dataset.w, y: e.target.scrollTop }; }, true);

/* ---------- one event ---------- */
on('cal-event', b => {
  const ev = C.findEvent(S, b.dataset.id); if (!ev) return toast('This event is no longer in your calendar.');
  const id = esc(C.eventKey(ev)), whole = dayItems({ ...S, events: [ev], tasks: [] }, iso(ev.s)).find(i => i.ev).allDay, long = C.daysLong(ev), over = C.overlapping(S, ev), notes = C.notesAbout(S, ev), cat = catOf(S, ev);
  const facts = [['When', cap(C.countdown(ev, Date.now()))], ['Length', whole ? many(long, 'day') : dur((ev.e - ev.s) / MIN)], ['Calendar', ev.cal ? esc(ev.cal) + (plain(ev.cal) === plain(CAT[cat]) ? '' : `, shown as ${CAT[cat]}`) : CAT[cat]]];
  open({ title: ev.title, extra: `<button type="button" class="btn" data-a="cal-share" data-id="${id}">Share</button><button type="button" class="btn main" data-a="cal-note" data-id="${id}">Add a note about this</button>`,
    html: `<p>${esc(C.when(ev))}</p><table class="gap1 cal-facts">${facts.map(f => `<tr><td class="soft">${f[0]}</td><td>${f[1]}</td></tr>`).join('')}</table>
    ${over.length ? `<div class="panel gap1"><p>Overlaps with ${over.slice(0, 3).map(x => `${esc(x.title)}, ${hm(x.s)} to ${hm(x.e)}`).join('; ')}${over.length > 3 ? ` and ${over.length - 3} more` : ''}.</p></div>` : ''}
    ${notes.length ? `<h2 class="gap2">Notes about this</h2>${ul(notes.map(t => row(`type="button" data-a="edit" data-id="${esc(t.id)}"`, esc(t.text), t.done ? 'Done' : '', '', {})))}` : ''}` });
});
on('cal-share', b => { const ev = C.findEvent(S, b.dataset.id); if (ev) share(ev.title, ev.title + '\n' + C.when(ev)); });
on('cal-note', b => {
  const key = b.dataset.id, ev = C.findEvent(S, key); if (!ev) return close();
  open({ title: 'Note about this', ok: 'Save', html: `<p class="soft">${esc(ev.title)}, ${esc(C.when(ev))}</p>${field('Note', 'text', '', 'autocomplete="off" enterkeyhint="done" autofocus placeholder="Bring the papers"')}`,
    check: v => v.text.trim() ? '' : 'Write something first.',
    save: v => { const e = C.findEvent(S, key) || ev; change('Note added', () => { S.tasks.push(newTask({ text: v.text.trim(), cat: catOf(S, e), date: iso(e.s) < today() && C.lastDay(e) >= today() ? today() : iso(e.s), note: C.aboutLine(e) })); }); } });
});

/* ---------- a new event, for the iPhone's own Calendar ---------- */
on('cal-new', () => {
  const c = state(), n = new Date(), d = ui.page === 'calendar' && c.sel > today() ? c.sel : today(), h = Math.min(23, n.getHours() + 1);
  open({ title: 'New event', ok: 'Send to Calendar', html: `${field('Title', 'title', '', 'autocomplete="off" required maxlength="200"')}<div class="two">${field('Day', 'd', d, 'type="date" required')}${field('Time', 'at', toTime(d === today() ? h * 60 : 540), 'type="time"')}</div>${select('Length', 'mins', 60, { 15: '15 min', 30: '30 min', 45: '45 min', 60: '1 h', 90: '1 h 30', 120: '2 h', 180: '3 h', 240: '4 h', 480: '8 h' })}${check('All day', 'whole', false)}
    <p class="small soft gap1">Choose Calendar in the list that opens. The event appears in Desk after the next update.</p>`,
    check: v => !v.title.trim() ? 'Give the event a title.' : !isDay(v.d) ? 'Choose a day.' : !v.whole && !/^\d\d:\d\d/.test(v.at) ? 'Choose a time, or tick All day.' : '',
    save: v => Promise.resolve(shareFile('event.ics', 'text/calendar', ics([{ title: v.title.trim(), d: v.d, from: v.whole ? null : toMin(v.at), mins: +v.mins }]))).catch(e => { if (e.name !== 'AbortError') toast('Your phone refused to share this.'); }) });
});

/* ---------- when am I free ---------- */
/* Choices last until Desk is closed. `skip` holds the days left out of the text. */
function freeState() {
  const t = today(), f = ui.free = ui.free || { from: t, to: addDays(t, 6), a: toTime(S.settings.dayFrom * 60), b: S.settings.dayTo >= 24 ? '23:59' : toTime(S.settings.dayTo * 60), min: '60', weekdays: false, whole: true, lang: 'en', skip: {} };
  if (f.from < t) { f.from = t; if (f.to < t) f.to = addDays(t, 6); }
  return f;
}
function freeProblem(f) {
  if (!isDay(f.from) || !isDay(f.to)) return 'Choose the first and the last day.';
  if (f.to < f.from) return 'The last day is before the first one.';
  if (daysBetween(f.from, f.to) > 61) return 'Choose two months at most.';
  if (!f.a || !f.b || toMin(f.b) <= toMin(f.a)) return 'The hours need to end after they start.';
  return '';
}
/* 23:59 is as late as a time field goes, and means midnight. */
const freeFound = f => C.freeDays(S, { from: f.from, to: f.to, a: toMin(f.a), b: f.b === '23:59' ? 1440 : toMin(f.b), min: +f.min, weekdays: f.weekdays, whole: f.whole }, Date.now());
function freeHtml(f) {
  const bad = freeProblem(f); if (bad) return `<p class="gap2" role="alert">${bad}</p>`;
  const l = freeFound(f), k = C.known(S), chosen = l.filter(x => !f.skip[x.d]), text = C.freeText(chosen, f.lang);
  const warn = !k ? 'No calendar events have arrived, so only your timed notes are counted.' : f.to > k.until ? `Your calendar is only known up to ${longDay(k.until)}. Check later days yourself.` : '';
  return `${warn ? `<div class="panel gap2"><p>${warn}</p></div>` : ''}${l.length ? section(many(l.length, 'day') + ' with free time', ul(l.map(x => `<li>${tick('free-skip', x.d, !f.skip[x.d], 'Include ' + longDay(x.d))}<span class="grow"><span class="t1">${longDay(x.d)}</span><span class="line2">${x.slots.map(s => C.slotText(s)).join(', ')}</span></span></li>`)))
    + section('Text to send', chosen.length ? `<div class="chips">${Object.entries({ en: 'English', fr: 'Français' }).map(([v, n]) => `<button class="chip" data-a="free-lang" data-id="${v}" aria-pressed="${f.lang === v}">${n}</button>`).join('')}</div><p class="panel pre gap1" id="free-text" lang="${f.lang}">${esc(text)}</p><p class="small soft gap1">Only days and hours are in it, never what you are doing.</p><button class="btn main gap1 cal-wide" data-a="free-share">Share</button>` : '<p>Tick at least one day above.</p>')
    : `<p class="gap2">No free time that long in these days. Try a shorter length or more days.</p>`}`;
}
page('free', { tab: 'calendar', up: 'calendar', name: 'When am I free', view: () => {
  const f = freeState();
  return `<h1>When am I free</h1><form class="cal-form gap2" data-i="free-set" data-f="free-form"><div class="two">${field('From', 'from', f.from, `type="date" min="${today()}"`)}${field('To', 'to', f.to, `type="date" min="${today()}"`)}${field('Not before', 'a', f.a, 'type="time"')}${field('Not after', 'b', f.b, 'type="time"')}</div>${select('At least', 'min', f.min, { 30: '30 min', 60: '1 hour', 90: '1 h 30', 120: '2 hours', 180: '3 hours', 240: '4 hours' })}${check('Weekdays only', 'weekdays', f.weekdays)}${check('Whole-day events count as busy', 'whole', f.whole)}</form><div id="free-out">${freeHtml(f)}</div>`;
} });
const freeDraw = () => { $('#free-out').innerHTML = freeHtml(ui.free); };
onInput('free-set', el => { ui.free[el.name] = el.type === 'checkbox' ? el.checked : el.value; ui.free.skip = {}; freeDraw(); });
const again = (sel, fn) => { fn(); freeDraw(); const n = $(sel); if (n) n.focus({ preventScroll: true }); };
on('free-skip', b => { const d = b.dataset.id; again(`[data-a="free-skip"][data-id="${d}"]`, () => { ui.free.skip[d] = !ui.free.skip[d]; }); });
on('free-lang', b => again(`[data-a="free-lang"][data-id="${b.dataset.id}"]`, () => { ui.free.lang = b.dataset.id; }));
on('free-share', () => { const f = ui.free; share(f.lang === 'fr' ? 'Mes disponibilités' : 'When I am free', C.freeText(freeFound(f).filter(x => !f.skip[x.d]), f.lang)); });

/* ---------- search ---------- */
finder('Calendar', q => {
  const now = Date.now(), l = S.events.filter(e => plain(e.title + ' ' + e.cal).includes(q)), ahead = l.filter(e => e.e >= now), past = l.filter(e => e.e < now).reverse();
  return ahead.concat(past).slice(0, 30).map(e => ({ title: esc(e.title), sub: esc(near(iso(e.s)) + (hm(e.s) === '00:00' ? '' : ', ' + hm(e.s)) + (e.e < now ? ', past' : '')), go: `data-a="cal-event" data-id="${esc(C.eventKey(e))}"` }));
});

/* ---------- made-up data ---------- */
sample((st, { D, at, rnd }) => {
  const add = (n, h, m, len, cal, title) => st.events.push({ s: at(D(n), h, m), e: at(D(n), h, m) + len * MIN, cal, title });
  for (let i = -150; i < 60; i++) {
    const wd = day(D(i)).getDay(); if (i >= -1 && i <= 1) continue;
    if (wd === 1) add(i, 9, 30, 45, 'Travail', 'Weekly planning');
    if (wd === 2) add(i, 18, 30, 60, 'Perso', 'French boxing');
    if (wd === 4 && rnd(0, 2)) add(i, 14, 0, 60 + 30 * rnd(0, 4), 'Travail', ['Edit review', 'Client call', 'Script session'][rnd(0, 2)]);
    if (wd === 6 && !rnd(0, 2)) add(i, 20, 0, 180, 'Fêtes', ['Dinner with friends', 'Concert', 'Raclette at Tom’s'][rnd(0, 2)]);
  }
  for (const [a, z, title] of [[-96, -86, 'Holiday in Corsica'], [40, 47, 'Skiing in Les Arcs']]) st.events.push({ s: +day(D(a)), e: +day(D(z)), cal: 'Famille', title });
  add(4, 14, 30, 60, 'Travail', 'Interview'); add(4, 15, 0, 45, 'Perso', 'Physio');
  st.events.sort((a, b) => a.s - b.s);
  st.lastImport.count = st.events.filter(e => e.s > Date.now()).length;
});
