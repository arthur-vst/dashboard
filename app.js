(function () {
  'use strict';
  const L = window.L, M = window.M, $ = s => document.querySelector(s), KEY = 'desk.v1';
  const demo = window.DESK_DEMO || new URLSearchParams(location.search).has('demo');
  const CAT = { perso: 'Perso', travail: 'Travail', famille: 'Famille', fetes: 'Fêtes' }, MARK = { perso: 'P', travail: 'T', famille: 'F', fetes: 'Fê' };
  const BLANK = () => ({ v: 1, tasks: [], habits: [], days: {}, energy: {}, events: [], calMap: {}, plans: [], sessions: [], active: null, accounts: [], settings: { kcal: null, protein: null, carbs: null, fat: null, water: 2000, sleep: 480, hide: false }, meals: { from: 'today', days: 7, people: 1, lunch: 30, dinner: 35, budget: 45, veg: false, plan: null, start: null, got: {}, ratings: {}, extra: [] }, lastImport: null, lastCopy: null });
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const today = () => L.iso(new Date());
  const dt = (d, o) => (typeof d === 'string' ? L.day(d) : new Date(d)).toLocaleDateString('en-GB', o);
  const hm = ms => { const d = new Date(ms); return L.pad(d.getHours()) + ':' + L.pad(d.getMinutes()); };
  const dur = m => m < 60 ? Math.round(m) + ' min' : Math.floor(m / 60) + ' h' + (Math.round(m % 60) ? ' ' + L.pad(Math.round(m % 60)) : '');
  const num = (n, d = 0) => n.toLocaleString('en-GB', { maximumFractionDigits: d });
  const eur = n => S.settings.hide ? 'Hidden' : n.toLocaleString('en-GB', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  const many = (n, one, more) => n + ' ' + (n === 1 ? one : more || one + 's');
  const near = d => { const t = today(); return d === t ? 'Today' : d === L.addDays(t, 1) ? 'Tomorrow' : d < t ? 'Since ' + dt(d, { day: 'numeric', month: 'short' }) : dt(d, { weekday: 'short', day: 'numeric', month: 'short' }); };

  function shape(o) {
    const b = BLANK(); if (!o || o.v !== 1) return null;
    for (const k in b) if (o[k] !== undefined && o[k] !== null && Array.isArray(o[k]) === Array.isArray(b[k])) b[k] = o[k];
    b.settings = Object.assign(BLANK().settings, o.settings);
    const m = b.meals = Object.assign(BLANK().meals, o.meals);
    m.extra = (Array.isArray(m.extra) ? m.extra : []).map(r => { const c = M.clean(r); return c && typeof r.id === 'string' ? { id: r.id, origin: r.origin === 'ai' ? 'ai' : 'custom', ...c } : null; }).filter(Boolean);
    if (!Array.isArray(m.plan) || !m.plan.length || !/^\d{4}-\d\d-\d\d$/.test(m.start) || !m.plan.every(d => d && M.SLOTS.every(s => d[s] && d[s].id && d[s].scale > 0))) m.plan = null;
    for (const t of b.tasks) if (!CAT[t.cat]) t.cat = 'perso';
    return b;
  }
  let S, seen = today(), unreadable = false;
  function load() {
    if (demo) return window.sampleState(today());
    let raw = null;
    try { raw = localStorage.getItem(KEY); if (!raw) return BLANK(); const s = shape(JSON.parse(raw)); if (s) return s; } catch (e) { /* handled below */ }
    /* Never overwrite something we could not read. */
    unreadable = true; try { if (raw) localStorage.setItem(KEY + '.unreadable', raw); } catch (e) { /* full */ }
    return BLANK();
  }
  function save() {
    if (demo) return true;
    try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { toast('Your phone refused to save this. Save a copy from Settings.'); return false; }
  }
  S = load();
  const ui = { tab: 'today', body: 'train', filter: null, sel: today(), month: today().slice(0, 7), pick: {}, waiting: false, range: 'All', meals: 'week', meal: null, skip: {}, find: '', veg: false };
  const D = d => { const x = S.days[d] = S.days[d] || {}; x.food = x.food || []; x.water = x.water || 0; return x; };
  const peek = d => S.days[d] || {};

  const I = {
    today: '<rect x="3" y="7" width="15" height="10" rx="2.5"/><path d="M21 10.5v3M6.5 10.5v3M10 10.5v3"/>', tasks: '<path d="M4 4h16v10l-6 6H4z"/><path d="M14 20v-6h6"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>', body: '<path d="M7 8v8M4 10v4M17 8v8M20 10v4M7 12h10"/>', money: '<path d="M4 18l5-6 4 3 7-9"/><path d="M15.5 6H20v4.5"/>',
    gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'
  };
  const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
  const tick = (a, id, on, label) => `<button class="tick" data-a="${a}" data-id="${esc(id)}" aria-pressed="${!!on}" aria-label="${esc(label)}"><i></i></button>`;
  const catOf = ev => S.calMap[ev.cal] || L.guessCat(ev.cal);

  /* ---------- today ---------- */
  /* Green from 80 up, yellow from 20 down, red from 10 down. */
  const charge = e => 'battery' + (e < 45 ? ' low' : '') + (e >= 80 ? ' high' : e <= 10 ? ' empty' : e <= 20 ? ' weak' : '');
  function energyText(p, e) {
    if (!p.keep.length && !p.rest.length) return 'Nothing due today.';
    if (!p.rest.length) return e >= 90 ? 'Full day. Everything stays on.' : 'Everything due today still fits.';
    return `${many(p.rest.length, 'note')} can wait until tomorrow. Important and timed ones stay.`;
  }
  const taskMeta = t => [t.time, t.date && t.date !== today() ? near(t.date) : '', dur(t.mins)].filter(Boolean).join(', ');
  const noteCard = (t, extra) => `<div class="note${t.done ? ' done' : ''}">${tick('done', t.id, t.done, 'Done: ' + t.text)}<button class="t" data-a="edit" data-id="${esc(t.id)}">${esc(t.text)}</button><small>${esc(CAT[t.cat])}${t.imp ? ', important' : ''}<br>${esc(extra || taskMeta(t))}</small></div>`;
  function plan() { const e = S.energy[today()] ?? 100; return [L.planDay(S.tasks, today(), e), e]; }
  function dayList() {
    const [p] = plan(), top = p.keep.slice(0, 3), more = p.keep.slice(3);
    const li = t => `<li>${tick('done', t.id, false, 'Done: ' + t.text)}<button class="tap grow" data-a="edit" data-id="${esc(t.id)}"><span class="t1">${esc(t.text)}</span><span class="line2">${esc(CAT[t.cat] + (t.imp ? ', important' : '') + ', ' + dur(t.mins) + (t.date < today() ? ', ' + near(t.date).toLowerCase() : ''))}</span></button>${t.time ? `<span class="when">${t.time}</span>` : ''}</li>`;
    return (top.length ? `<section><h2>${top.length === 3 ? 'Top three' : 'On today'}</h2><ul class="list strong">${top.map(li).join('')}</ul></section>` : '') +
      (more.length ? `<section style="margin-top:28px"><h2>Then</h2><ul class="list">${more.map(li).join('')}</ul></section>` : '') +
      (p.rest.length ? `<details ${ui.waiting ? 'open' : ''} data-keep="waiting"><summary>Waiting until tomorrow (${p.rest.length})</summary><ul class="list">${p.rest.map(li).join('')}</ul></details>` : '');
  }
  const capture = (ph, d) => `<form class="row" data-f="capture" data-date="${d || ''}" style="margin-top:22px;align-items:flex-start"><textarea class="grow" name="q" rows="1" aria-label="New note" placeholder="${esc(ph)}" enterkeyhint="enter"></textarea><button class="btn main" style="min-height:48px">Add</button></form>`;
  function agenda(d, filter) {
    const ev = L.eventsOn(S.events, d).map(e => ({ c: catOf(e), when: L.allDay(e) ? 'All day' : L.iso(new Date(e.s)) < d ? 'Until' : hm(e.s), k: L.allDay(e) ? '' : L.iso(new Date(e.s)) < d ? '' : hm(e.s), t: e.title, x: L.allDay(e) ? '' : L.iso(new Date(e.s)) < d ? 'ends ' + hm(e.e) : 'until ' + hm(e.e) }));
    const ts = S.tasks.filter(t => !t.done && t.date === d && (t.time || filter)).map(t => ({ c: t.cat, when: t.time || 'Note', k: t.time || '99', t: t.text, x: dur(t.mins), id: t.id }));
    return ev.concat(ts).filter(x => !(filter && ui.filter) || x.c === ui.filter).sort((a, b) => a.k.localeCompare(b.k));
  }
  const agendaRows = a => `<ul class="list">${a.map(x => `<li><i class="badge" aria-hidden="true">${MARK[x.c]}</i>${x.id ? `<button class="tap grow" data-a="edit" data-id="${esc(x.id)}">` : '<span class="grow">'}<span class="t1">${esc(x.t)}</span><span class="line2">${esc([CAT[x.c], x.x].filter(Boolean).join(', '))}</span>${x.id ? '</button>' : '</span>'}<span class="when">${esc(x.when)}</span></li>`).join('')}</ul>`;
  const waterOf = d => { const x = peek(d); return x.water || (x.health && x.health.water !== undefined) ? (x.water || 0) + ((x.health || {}).water || 0) : null; };
  const foodOf = (d, k) => { const x = peek(d), own = (x.food || []).reduce((n, f) => n + (f[k] || 0), 0), h = (x.health || {})[k]; return h === undefined && !(x.food || []).length ? null : own + (h || 0); };
  const sleepOf = d => { const x = peek(d); return (x.health && x.health.sleep) || (x.sleep ? { total: x.sleep } : null); };

  const V = {};
  V.today = () => {
    const t = today(), [p, e] = plan(), now = Date.now(), fresh = !S.tasks.length && !S.events.length && !S.habits.length && !S.lastImport;
    const a = agenda(t).filter(x => x.when === 'All day' || x.k === '' || x.k >= hm(now - 36e5)), b = agenda(L.addDays(t, 1));
    const s = sleepOf(t), k = foodOf(t, 'kcal'), w = waterOf(t);
    const hs = S.habits.filter(h => L.habitDue(h, t));
    return `<header class="head" style="margin:0"><h1>${dt(t, { weekday: 'long' })}<br><span class="soft">${dt(t, { day: 'numeric', month: 'long' })}</span></h1><button class="icon" data-a="settings" aria-label="Settings">${svg('gear')}</button></header>
    <div class="${charge(e)}" id="bat" style="--e:${e}%"><div class="fill"></div><b>${e}%</b><input type="range" min="5" max="100" step="5" value="${e}" aria-label="Your energy today" aria-valuetext="${e} percent"></div>
    <p id="etext">${energyText(p, e)}</p>
    ${capture('dentist tue 11am')}
    ${fresh ? `<section class="panel"><h2>Fill your desk</h2><p style="margin:8px 0 14px">Stick your first note above, then connect the Health and Calendar apps on this iPhone.</p><div class="row wrap"><a class="btn main" href="guide.html">Connect Health</a><a class="btn" href="?demo">See an example</a></div></section>` : ''}
    <div id="daylist">${dayList()}</div>
    ${a.length ? `<section><h2>Next up</h2>${agendaRows(a)}</section>` : ''}
    ${planIndex(t) >= 0 ? `<section><div class="head"><h2>Meals</h2><button class="link" data-a="go" data-tab="body" data-body="meals">All meals</button></div>${mealRows(planIndex(t))}</section>` : ''}
    ${b.length ? `<section><h2>Tomorrow</h2>${agendaRows(b)}</section>` : ''}
    <section><div class="head"><h2>Habits</h2><button class="link" data-a="habit">Add habit</button></div>${hs.length ? `<ul class="list">${hs.map(h => { const n = L.streak(h, t); return `<li>${tick('habit-tick', h.id, h.log[t], h.name)}<button class="tap grow" data-a="habit" data-id="${esc(h.id)}">${esc(h.name)}<span class="line2">${n ? many(n, 'day') + ' in a row' : 'Start today'}</span></button><span class="dots" aria-hidden="true">${[6, 5, 4, 3, 2, 1, 0].map(i => { const d = L.addDays(t, -i); return `<i class="${h.log[d] ? 'on' : L.habitDue(h, d) ? '' : 'off'}"></i>`; }).join('')}</span></li>`; }).join('')}</ul>` : `<p class="soft">${S.habits.length ? 'No habit is planned for today.' : 'Add one small thing you want to do most days.'}</p>`}</section>
    <section><h2>Body</h2><div class="figs">
      <button class="tap" data-a="go" data-tab="body" data-body="sleep"><span class="soft small">Slept</span><span class="num">${s ? dur(s.total) : 'No data'}</span></button>
      <button class="tap" data-a="go" data-tab="body" data-body="food"><span class="soft small">Eaten</span><span class="num">${k === null ? 'No data' : num(k) + ' <span class="unit">kcal</span>'}</span></button>
      <div><button class="tap" data-a="go" data-tab="body" data-body="food"><span class="soft small">Water</span><span class="num">${w === null ? '0 L' : num(w / 1000, 2) + ' L'}</span></button><button class="btn" data-a="water" data-ml="250" style="margin-top:10px;padding:0 14px">Add 25 cl</button></div>
    </div>${stamp()}</section>
    ${L.day(t).getDay() === 0 || demo ? review(t) : ''}`;
  };
  function stamp() {
    const i = S.lastImport; if (!i) return '';
    return `<p class="soft small" style="margin-top:10px">Health updated ${L.iso(new Date(i.at)) === today() ? 'today at ' + hm(i.at) : dt(i.at, { weekday: 'long', day: 'numeric', month: 'long' })}${i.badCount ? `. <button class="link small" data-a="settings">${many(i.badCount, 'line')} could not be read</button>` : ''}</p>`;
  }
  function review(t) {
    const days = [0, 1, 2, 3, 4, 5, 6].map(i => L.addDays(t, -i)), from = +L.day(days[6]);
    const done = S.tasks.filter(x => x.done && x.done >= from).length, sl = days.map(sleepOf).filter(Boolean);
    let due = 0, hit = 0; for (const h of S.habits) for (const d of days) if (L.habitDue(h, d) || h.log[d]) { due++; if (h.log[d]) hit++; }
    const rows = [['Notes finished', done], ['Workouts', S.sessions.filter(x => x.s >= from).length], ['Habits kept', due ? `${hit} of ${due}` : 'None set'], ['Average sleep', sl.length ? dur(sl.reduce((n, x) => n + x.total, 0) / sl.length) : 'No data']];
    return `<section><h2>Your last seven days</h2><table>${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table></section>`;
  }

  /* ---------- tasks ---------- */
  const chips = () => `<div class="chips" style="margin-top:18px">${Object.keys(CAT).map(c => `<button class="chip" data-a="filter" data-c="${c}" aria-pressed="${ui.filter === c}">${CAT[c]}</button>`).join('')}</div>`;
  V.tasks = () => {
    const t = today(), all = S.tasks.filter(x => !ui.filter || x.cat === ui.filter), [p] = plan(), waits = new Set(p.rest.map(x => x.id));
    const open = all.filter(x => !x.done), by = (a, b) => (a.date || '').localeCompare(b.date || '') || (a.time || '99').localeCompare(b.time || '99') || b.imp - a.imp;
    const groups = [['Today', open.filter(x => x.date && x.date <= t && !waits.has(x.id))], ['Waiting until tomorrow', open.filter(x => waits.has(x.id))], ['Coming up', open.filter(x => x.date > t)], ['Any time', open.filter(x => !x.date)]];
    const done = all.filter(x => x.done).sort((a, b) => b.done - a.done).slice(0, 30);
    return `<h1>Notes</h1>${capture('gym tomorrow 6pm')}<p class="soft small" style="margin-top:8px">One note per line. Add ! if it matters, or #travail to file it.</p>${chips()}
    ${groups.filter(g => g[1].length).map(g => `<section><h2>${g[0]}</h2><div class="wall">${g[1].sort(by).map(x => noteCard(x)).join('')}</div></section>`).join('')}
    ${open.length ? '' : `<section><p class="soft">${ui.filter ? 'No open notes in ' + CAT[ui.filter] + '.' : 'Your desk is clear. Type a note above to stick it here.'}</p></section>`}
    ${done.length ? `<section><details ${ui.done ? 'open' : ''} data-keep="done"><summary>Finished (${done.length})</summary><div class="wall" style="margin-top:8px">${done.map(x => noteCard(x, 'Done ' + dt(x.done, { day: 'numeric', month: 'short' }))).join('')}</div></details></section>` : ''}`;
  };

  /* ---------- calendar ---------- */
  V.calendar = () => {
    const [y, m] = ui.month.split('-').map(Number), first = L.iso(new Date(y, m - 1, 1)), start = L.addDays(first, -((L.day(first).getDay() + 6) % 7)), t = today();
    let cells = '';
    for (let i = 0; i < 42; i++) {
      const d = L.addDays(start, i); if (i >= 35 && i % 7 === 0 && d.slice(0, 7) !== ui.month) break;
      const cs = [...new Set(agenda(d, true).map(x => x.c))];
      cells += `<button data-a="day" data-d="${d}" class="${d.slice(0, 7) !== ui.month ? 'out ' : ''}${d === t ? 'now' : ''}" aria-pressed="${d === ui.sel}" aria-label="${dt(d, { weekday: 'long', day: 'numeric', month: 'long' })}${cs.length ? ', ' + cs.map(c => CAT[c]).join(', ') : ''}">${+d.slice(8)}<u>${cs.slice(0, 3).map(() => '<i></i>').join('')}</u></button>`;
    }
    const a = agenda(ui.sel, true);
    return `<div class="head"><h1>${dt(first, { month: 'long' })} ${y}</h1><div class="row" style="gap:4px"><button class="btn" data-a="month" data-n="-1" aria-label="Previous month">&lt;</button><button class="btn" data-a="month" data-n="1" aria-label="Next month">&gt;</button></div></div>
    <div class="month">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<span aria-hidden="true">${x}</span>`).join('')}${cells}</div>${chips()}
    <section><div class="head"><h2>${dt(ui.sel, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>${ui.sel !== t ? '<button class="link" data-a="day" data-d="' + t + '">Back to today</button>' : ''}</div>${a.length ? agendaRows(a) : '<p class="soft">Nothing planned.</p>'}${capture('Add to this day', ui.sel)}
    <p class="soft small" style="margin-top:12px">${S.events.length ? 'Events come from your iPhone calendars. Change them there, then tap your shortcut.' : 'Your iPhone calendars show up here once you <a href="guide.html" style="color:inherit">connect them</a>.'} What you add here stays in Desk.</p></section>`;
  };

  /* ---------- charts ---------- */
  function bars(id, data, target, fmt, name) {
    const W = 340, H = 150, n = data.length, slot = W / n, bw = Math.min(16, slot - 4), max = Math.max(target || 0, ...data.map(d => d.v || 0)) * 1.12 || 1, y = v => H - v / max * H;
    const pick = ui.pick[id] !== undefined && data.some(d => d.d === ui.pick[id]) ? ui.pick[id] : (data.filter(d => d.v !== null).pop() || {}).d, cur = data.find(d => d.d === pick);
    if (!cur) return '';
    const g = data.map((d, i) => { const x = i * slot + (slot - bw) / 2, top = d.v === null ? H : y(d.v), h = H - top, r = Math.min(4, h); return `<g data-a="pick" data-id="${id}" data-d="${d.d}"><rect x="${i * slot}" y="0" width="${slot}" height="${H + 20}" class="hit0"/>${d.v ? `<path d="M${x} ${H}V${top + r}q0 ${-r} ${r} ${-r}h${bw - 2 * r}q${r} 0 ${r} ${r}V${H}z" class="b${d.d === pick ? ' on' : ''}"/>` : ''}${i % 2 === (n - 1) % 2 ? `<text x="${x + bw / 2}" y="${H + 16}" text-anchor="middle">${+d.d.slice(8)}</text>` : ''}</g>`; }).join('');
    return `<p class="small" style="margin-bottom:8px"><b>${cur.v === null ? 'No data' : fmt(cur.v)}</b> <span class="soft">${dt(cur.d, { weekday: 'long', day: 'numeric', month: 'long' })}${target ? ', goal ' + fmt(target) : ''}</span></p>
    <svg class="chart" viewBox="0 0 ${W} ${H + 20}" role="img" aria-label="${esc(name)}, last ${n} days"><line x1="0" x2="${W}" y1="${H}" y2="${H}" class="axis"/>${g}${target ? `<line x1="0" x2="${W}" y1="${y(target)}" y2="${y(target)}" class="goal"/>` : ''}</svg>
    <details><summary class="small">See the numbers</summary><table>${data.slice().reverse().map(d => `<tr><td>${dt(d.d, { weekday: 'short', day: 'numeric', month: 'short' })}</td><td>${d.v === null ? 'No data' : fmt(d.v)}</td></tr>`).join('')}</table></details>`;
  }
  const last14 = f => Array.from({ length: 14 }, (_, i) => { const d = L.addDays(today(), i - 13); return { d, v: f(d) }; });
  const meter = (v, max) => max ? `<div class="meter"><i style="width:${Math.min(100, v / max * 100)}%"></i></div>` : '';

  /* ---------- body ---------- */
  V.body = () => ui.body === 'meals' && ui.meals !== 'week' && (ui.meals === 'recipes' || S.meals.plan) ? sub[ui.meals]() : `<h1>Body</h1><div class="seg">${[['train', 'Training'], ['sleep', 'Sleep'], ['food', 'Food'], ['meals', 'Meals']].map(([k, n]) => `<button data-a="body" data-id="${k}" aria-pressed="${ui.body === k}">${n}</button>`).join('')}</div>${B[ui.body]()}`;
  const B = {};
  B.sleep = () => {
    const t = today(), s = sleepOf(t), h = peek(t).health || {}, goal = S.settings.sleep;
    const past = Array.from({ length: 28 }, (_, i) => peek(L.addDays(t, -i - 1)).health || {}), avg = k => { const v = past.map(x => x[k]).filter(x => x !== undefined); return v.length >= 5 ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    const vital = (n, k, u) => h[k] === undefined ? '' : `<div><span class="soft small">${n}</span><span class="num">${num(h[k])} <span class="unit">${u}</span></span><span class="soft small">${avg(k) ? 'Your normal is ' + num(avg(k)) : 'Learning your normal'}</span></div>`;
    const st = s && s.deep + s.rem + s.core > 0 ? [['Deep', s.deep], ['REM', s.rem], ['Core', s.core], ['Awake', s.awake]].filter(x => x[1]) : [];
    const has = last14(d => (sleepOf(d) || {}).total ?? null);
    return `<section>${s ? `<p class="hero">${dur(s.total)}</p><p class="soft" style="margin-top:6px">${s.from ? `Asleep ${hm(s.from)}, up ${hm(s.to)}. ` : ''}${goal ? (s.total >= goal ? 'You reached your goal.' : dur(goal - s.total) + ' short of your goal.') : ''}</p>` : '<p class="soft">No sleep recorded for last night. Tap your shortcut after waking up, or enter it yourself.</p>'}
    ${st.length ? `<table style="margin-top:16px">${st.map(x => `<tr><td style="width:64px">${x[0]}</td><td style="text-align:left"><div class="meter" style="margin:0"><i style="width:${x[1] / s.total * 100}%"></i></div></td><td style="width:84px">${dur(x[1])}</td></tr>`).join('')}</table>` : ''}
    ${h.sleep ? '' : '<button class="btn" data-a="sleep" style="margin-top:14px">Enter last night</button>'}</section>
    ${h.resting !== undefined || h.hrv !== undefined ? `<section><h2>Recovery</h2><div class="row" style="align-items:flex-start;gap:30px">${vital('Resting heart rate', 'resting', 'bpm')}${vital('Heart rate variability', 'hrv', 'ms')}</div></section>` : ''}
    ${has.some(x => x.v !== null) ? `<section><h2>Two weeks of sleep</h2>${bars('sleep', has, goal, dur, 'Sleep per night')}</section>` : ''}`;
  };
  B.food = () => {
    const t = today(), g = S.settings, k = foodOf(t, 'kcal'), w = waterOf(t) || 0, x = D(t), hw = (x.health || {}).water;
    const mac = [['Protein', 'protein'], ['Carbs', 'carbs'], ['Fat', 'fat']].map(([n, i]) => { const v = foodOf(t, i); return `<div><span class="soft small">${n}</span><span class="num">${v === null ? '0' : num(v)}<span class="unit"> g</span></span>${g[i] ? `<span class="soft small">of ${num(g[i])} g</span>` : ''}${meter(v || 0, g[i])}</div>`; }).join('');
    const has = last14(d => foodOf(d, 'kcal'));
    return `<section><p class="hero">${k === null ? 'No food yet' : num(k) + '<span class="unit"> kcal</span>'}</p>${g.kcal ? `<p class="soft" style="margin-top:6px">${k > g.kcal ? num(k - g.kcal) + ' over' : num(g.kcal - (k || 0)) + ' left of'} your ${num(g.kcal)} goal</p>${meter(k || 0, g.kcal)}` : '<button class="link" data-a="settings">Set your daily goals</button>'}<div class="macros">${mac}</div>
    <button class="btn" data-a="food" style="margin-top:20px">Add food</button>${x.food.length ? `<ul class="list" style="margin-top:12px">${x.food.map(f => `<li><span class="grow">${esc(f.name)}<span class="line2">${num(f.kcal || 0)} kcal, added here</span></span><button class="link" data-a="food-del" data-id="${esc(f.id)}">Remove</button></li>`).join('')}</ul>` : ''}</section>
    <section><h2>Water</h2><p><span class="num" style="display:inline">${num(w / 1000, 2)} L</span> <span class="soft">${g.water ? 'of ' + num(g.water / 1000, 2) + ' L' : ''}</span></p>${meter(w, g.water)}${hw !== undefined && x.water ? `<p class="soft small" style="margin-top:8px">${num(hw / 1000, 2)} L from Health, ${num(x.water / 1000, 2)} L added here</p>` : ''}<div class="row wrap" style="margin-top:14px"><button class="btn main" data-a="water" data-ml="250">Add 25 cl</button><button class="btn" data-a="water" data-ml="500">Add 50 cl</button>${x.water ? '<button class="btn" data-a="water" data-ml="-250">Take off 25 cl</button>' : ''}</div></section>
    ${has.some(y => y.v !== null) ? `<section><h2>Two weeks of eating</h2>${bars('kcal', has, g.kcal, v => num(v) + ' kcal', 'Calories per day')}</section>` : ''}`;
  };
  /* ---------- meals ---------- */
  const euro = n => n.toLocaleString('en-GB', { style: 'currency', currency: 'EUR' });
  const plainOe = s => L.plain(s).replace(/œ/g, 'oe');
  const recipes = () => M.RECIPES.concat(S.meals.extra);
  const recipe = id => recipes().find(r => r.id === id) || { id, name: 'Deleted recipe', items: [], steps: [] };
  const mealGoals = () => Object.fromEntries(M.KEYS.map(k => [k, S.settings[k] || M.PRESETS.maintain[k]]));
  const mealTargets = () => M.targets(mealGoals(), S.meals.lunch, S.meals.dinner);
  const full = p => p.map(d => Object.fromEntries(M.SLOTS.map(s => [s, { recipe: recipe(d[s].id), scale: d[s].scale }])));
  const slim = p => p.map(d => Object.fromEntries(M.SLOTS.map(s => [s, { id: d[s].recipe.id, scale: d[s].scale }])));
  const pool = () => recipes().filter(r => !S.meals.veg || r.veg);
  const SLOT = { lunch: 'Lunch', dinner: 'Dinner' };
  const facts = t => `${num(t.kcal)} kcal, ${num(t.protein)} g protein, ${euro(t.price)}`;
  /* Which day of the plan a date is, or -1. */
  const planIndex = d => { const m = S.meals; if (!m.plan) return -1; for (let i = 0; i < m.plan.length; i++) if (L.addDays(m.start, i) === d) return i; return -1; };
  const mealRows = (i, swap) => `<ul class="list">${M.SLOTS.map(s => { const x = full([S.meals.plan[i]])[0][s]; return `<li><button class="tap grow" data-a="recipe" data-id="${esc(x.recipe.id)}" data-scale="${x.scale}"><span class="line2">${SLOT[s]}</span><span class="t1" lang="fr">${esc(x.recipe.name)}</span><span class="line2">${facts(M.computeTotals(x.recipe, x.scale))}</span></button>${swap ? `<button class="btn" data-a="meal-swap" data-id="${i},${s}" aria-label="Swap ${s}">Swap</button>` : ''}</li>`; }).join('')}</ul>`;
  const chevron = (a, id, t, sub, right) => `<li><button class="tap row" data-a="${a}" data-id="${id}"><span class="grow">${t}<span class="line2">${sub}</span></span><span class="when">${right || ''}</span><i class="chev" aria-hidden="true"></i></button></li>`;
  const against = (t, g) => `<p><span class="num" style="display:inline">${num(t.kcal)}<span class="unit"> kcal</span></span> <span class="soft">of ${num(g.kcal)}</span></p>${meter(t.kcal, g.kcal)}<div class="macros">${[['Protein', 'protein'], ['Carbs', 'carbs'], ['Fat', 'fat']].map(([n, k]) => `<div><span class="soft small">${n}</span><span class="num">${num(t[k])}<span class="unit"> g</span></span><span class="soft small">of ${num(g[k])} g</span>${meter(t[k], g[k])}</div>`).join('')}</div>`;
  B.meals = () => {
    const m = S.meals, g = mealGoals(), t = today();
    const more = `<section><ul class="list">${m.plan ? chevron('meals', 'shop', 'Shopping list', many(M.shopping(full(m.plan), m.people).length, 'ingredient'), euro(M.shopping(full(m.plan), m.people).reduce((n, x) => n + x.price, 0))) : ''}${chevron('meals', 'recipes', 'Recipes', 'Browse them or add your own', recipes().length)}</ul></section><p class="soft small" style="margin-top:20px">Prices and nutrition are averages, not live store prices.</p>`;
    if (!m.plan) return `<section class="panel"><h2>Plan your meals</h2><p style="margin:8px 0 14px">Lunch and dinner for up to seven days, sized to your goals and your budget, with the shopping list.</p><button class="btn main" data-a="meal-goals">Plan my meals</button></section>${more}`;
    const now = planIndex(t), i = Math.min(ui.meal ?? Math.max(0, now), m.plan.length - 1), last = L.addDays(m.start, m.plan.length - 1), p = full(m.plan), one = M.average([p[i]]), avg = M.average(p), d = L.addDays(m.start, i);
    return `<section>${last < t ? `<div class="panel" style="margin-bottom:20px"><p style="margin-bottom:12px">This plan ended on ${dt(last, { weekday: 'long', day: 'numeric', month: 'long' })}.</p><button class="btn main" data-a="meal-goals">Plan the next days</button></div>` : ''}
    <div class="week pick" style="grid-template-columns:repeat(7,1fr)">${m.plan.map((_, j) => { const x = L.addDays(m.start, j); return `<button data-a="meal-day" data-id="${j}" aria-pressed="${j === i}" aria-label="${dt(x, { weekday: 'long', day: 'numeric', month: 'long' })}">${dt(x, { weekday: 'short' })}<b>${+x.slice(8)}</b></button>`; }).join('')}</div>
    <h2 style="margin:28px 0 4px">${d === t ? 'Today' : dt(d, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>${mealRows(i, true)}</section>
    <section><h2>That day against your goals</h2>${against(one, g)}<p class="soft small" style="margin-top:16px">Average over the plan: ${num(avg.kcal)} kcal, ${num(avg.protein)} g protein, ${num(avg.carbs)} g carbs, ${num(avg.fat)} g fat a day.</p></section>
    ${more}<button class="btn" data-a="meal-goals" style="margin-top:20px">Change goals or plan again</button>`;
  };
  const back = '<button class="link back" data-a="meals" data-id="week"><i class="chev" aria-hidden="true"></i>Meals</button>';
  const sub = {
    shop: () => {
      const m = S.meals, l = M.shopping(full(m.plan), m.people), sum = l.reduce((n, x) => n + x.price, 0), left = m.budget - sum, open = l.filter(x => !m.got[x.id]), got = l.filter(x => m.got[x.id]);
      const li = x => `<li class="${m.got[x.id] ? 'got' : ''}">${tick('got', x.id, m.got[x.id], 'In the basket: ' + x.name)}<span class="grow"><span class="t1" lang="fr">${esc(x.name)}</span><span class="line2">${M.quantity(x.id, x.qty, Math.ceil)}</span></span><span class="when">${euro(x.price)}</span></li>`;
      return `${back}<h1>Shopping list</h1><p class="hero" style="margin-top:18px">${euro(sum)}</p><p style="margin-top:6px">${left < 0 ? `<span class="down">${euro(-left)} over</span> <span class="soft">` : `<span>${euro(left)} left</span> <span class="soft">of `}your ${euro(m.budget).replace('.00', '')} budget</span></p><p class="soft small" style="margin-top:4px">Lunch and dinner, ${many(m.plan.length, 'day')}, ${many(m.people, 'person', 'people')}</p>
      <button class="btn main" data-a="shop-share" style="margin-top:18px">Share the list</button>
      ${open.length ? `<section><h2>To buy</h2><ul class="list">${open.map(li).join('')}</ul></section>` : ''}${got.length ? `<section><h2>In the basket</h2><ul class="list">${got.map(li).join('')}</ul></section>` : ''}
      <p class="soft small" style="margin-top:20px">Prices are averages, not live store prices.</p>`;
    },
    recipes: () => `${back}<h1>Recipes</h1><div class="row wrap" style="margin-top:16px"><button class="btn main" data-a="own">Write a recipe</button><button class="btn" data-a="ask">Ask Claude for ideas</button></div>
      <input type="search" id="find" value="${esc(ui.find)}" placeholder="Search recipes" aria-label="Search recipes" enterkeyhint="search" style="margin-top:22px"><div class="chips" style="margin-top:10px"><button class="chip" data-a="veg" aria-pressed="${ui.veg}">Vegetarian</button></div><div id="found" style="margin-top:14px">${found()}</div>`
  };
  function found() {
    const q = plainOe(ui.find.trim()), l = recipes().filter(r => (!ui.veg || r.veg) && (!q || plainOe(r.name).includes(q))).sort((a, b) => a.name.localeCompare(b.name, 'fr')), mark = { like: 'liked', dislike: 'suggested less' }, from = { ai: 'from Claude', custom: 'yours' };
    return l.length ? `<ul class="list">${l.map(r => `<li><button class="tap" data-a="recipe" data-id="${esc(r.id)}" data-scale="1"><span class="t1" lang="fr">${esc(r.name)}</span><span class="line2">${[facts(M.computeTotals(r)), r.veg && 'vegetarian', from[r.origin], mark[S.meals.ratings[r.id]]].filter(Boolean).join(', ')}</span></button></li>`).join('')}</ul>` : '<p class="soft">No recipe matches. Try another word, or write your own.</p>';
  }
  const itemRow = (id, q, need) => `<div class="item"><select name="i" aria-label="Ingredient" lang="fr" ${need ? 'required' : ''}><option value="">Ingredient</option>${Object.keys(M.INGREDIENTS).sort((a, b) => M.INGREDIENTS[a].name.localeCompare(M.INGREDIENTS[b].name, 'fr')).map(k => `<option value="${k}" ${k === id ? 'selected' : ''}>${esc(M.INGREDIENTS[k].name)}</option>`).join('')}</select><label><input name="q" inputmode="decimal" aria-label="Grams" value="${q || ''}" ${need ? 'required' : ''}><span>g</span></label></div>`;
  const macroCheck = v => { const sum = v.protein * 4 + v.carbs * 4 + v.fat * 9, off = v.kcal ? Math.round((sum / v.kcal - 1) * 100) : 0; return `<span class="${Math.abs(off) > 5 ? 'down' : 'soft'}">Protein, carbs and fat add up to ${num(sum)} kcal${off ? `, ${Math.abs(off)} % ${off > 0 ? 'above' : 'below'} your calories` : ', which matches'}.</span>`; };
  const FROM = { today: 'Today', tomorrow: 'Tomorrow', monday: 'Next Monday' };
  function newPlan() {
    const m = S.meals, t = mealTargets(), d = today();
    m.plan = slim(M.pickPlan(pool(), t.lunch, t.dinner, m.budget, m.people, m.days, m.ratings));
    m.start = L.addDays(d, m.from === 'tomorrow' ? 1 : m.from === 'monday' ? (8 - L.day(d).getDay()) % 7 || 7 : 0);
    m.got = {}; ui.meal = null; ui.skip = {};
  }
  /* Something already bought stays ticked unless the new menu needs more of it. */
  function swapAt(i, s, skip) {
    const m = S.meals, need = () => Object.fromEntries(M.shopping(full(m.plan), m.people).map(x => [x.id, x.qty])), before = need();
    m.plan[i] = slim([M.swapMeal(pool(), full(m.plan), i, s, mealTargets(), m.budget, m.people, m.ratings, skip)])[0];
    const after = need(); for (const k in m.got) if (!after[k] || after[k] > before[k] + 1) delete m.got[k];
  }

  const lastSet = name => { for (const s of S.sessions.slice().sort((a, b) => b.s - a.s)) { const m = (s.sets || []).filter(x => L.plain(x.name) === L.plain(name)); if (m.length) return m.sort((a, b) => (b.kg || 0) - (a.kg || 0) || b.reps - a.reps)[0]; } return null; };
  const setText = s => s.kg ? `${num(s.kg, 2)} kg x ${s.reps}` : many(s.reps, 'rep');
  B.train = () => {
    if (S.active) return session();
    const t = today(), mon = L.addDays(t, -((L.day(t).getDay() + 6) % 7)), wd = L.day(t).getDay(), now = S.plans.filter(p => p.days.includes(wd));
    const week = Array.from({ length: 7 }, (_, i) => { const d = L.addDays(mon, i), did = S.sessions.filter(s => L.iso(new Date(s.s)) === d), pl = S.plans.find(p => p.days.includes(L.day(d).getDay())); return `<div class="${did.length ? 'hit' : pl ? 'plan' : ''}">${dt(d, { weekday: 'narrow' })}<b>${+d.slice(8)}</b>${esc((did[0] || (d >= t && pl) || { name: '' }).name.split(' ').pop().slice(0, 6).replace(/^./, c => c.toUpperCase()))}</div>`; }).join('');
    const hist = S.sessions.slice().sort((a, b) => b.s - a.s).slice(0, 12);
    return `<section><h2>This week</h2><div class="week">${week}</div></section>
    <section><div class="head"><h2>${S.plans.length ? 'Your workouts' : 'Plan your workouts'}</h2>${S.plans.length ? '<button class="link" data-a="plan">New workout</button>' : ''}</div>${S.plans.length ? `<ul class="list">${S.plans.slice().sort((a, b) => now.includes(b) - now.includes(a)).map(p => `<li><button class="tap grow" data-a="plan" data-id="${esc(p.id)}">${esc(p.name)}<span class="line2">${esc(now.includes(p) ? 'Today, ' : '')}${many(p.ex.length, 'exercise')}</span></button><button class="btn ${now.includes(p) ? 'main' : ''}" data-a="start" data-id="${esc(p.id)}">Start</button></li>`).join('')}</ul>` : `<p class="soft" style="margin-bottom:14px">Write each workout once, choose its days, then tick off sets at the gym.</p><div class="row wrap"><button class="btn main" data-a="plan">Write a workout</button><button class="btn" data-a="starter">Use push, pull, legs</button></div>`}</section>
    ${hist.length ? `<section><h2>Done</h2><ul class="list">${hist.map(s => `<li><button class="tap grow" data-a="session" data-id="${esc(s.id)}">${esc(s.name)}<span class="line2">${dt(s.s, { weekday: 'short', day: 'numeric', month: 'short' })}, ${dur((s.health || {}).mins || (s.e - s.s) / 6e4)}${s.src === 'health' ? ', from Health' : ', ' + many(s.sets.length, 'set')}</span></button></li>`).join('')}</ul></section>` : ''}`;
  };
  function session() {
    const a = S.active;
    return `<section><div class="head"><h2>${esc(a.name)}</h2><span class="soft">Started ${hm(a.s)}</span></div>${a.ex.map((x, i) => { const l = lastSet(x.name); return `<div class="panel" style="margin-top:12px"><b>${esc(x.name)}</b><span class="line2">${l ? 'Last time ' + setText(l) : 'First time'}</span>${x.sets.map((s, j) => `<div class="set"><span class="soft">${j + 1}</span><label><input inputmode="decimal" data-set="${i},${j},kg" value="${s.kg ?? ''}" aria-label="Weight, set ${j + 1}"><span>kg</span></label><label><input inputmode="numeric" data-set="${i},${j},reps" value="${s.reps ?? ''}" aria-label="Reps, set ${j + 1}"><span>reps</span></label>${tick('set', i + ',' + j, s.done, 'Set ' + (j + 1) + ' done')}</div>`).join('')}<button class="link small" data-a="set-add" data-id="${i}">Add a set</button></div>`; }).join('')}
    <div class="foot"><button class="btn danger" data-a="stop">Discard</button><button class="btn main" data-a="finish">Finish workout</button></div></section>`;
  }

  /* ---------- money ---------- */
  V.money = () => {
    const t = today(), now = L.total(S.accounts, t), kinds = [['cash', 'Cash'], ['invest', 'Investments']];
    const ds = [...new Set(S.accounts.flatMap(a => a.hist.map(h => h.d)))].sort(), pts = ds.map(d => ({ d, v: L.total(S.accounts, d) }));
    if (!S.accounts.length) return `<h1>Money</h1><section class="panel"><p style="margin-bottom:14px">Type in your balances now and then, and Desk draws how your total moves. Your banks can't be connected in the version that stays on your phone.</p><div class="row wrap"><button class="btn main" data-a="banks">Add Bourso and Trade Republic</button><button class="btn" data-a="account">Add another account</button></div></section>`;
    const R = { '1M': 30, '3M': 91, '1Y': 365, All: 0 }, cut = R[ui.range] ? L.addDays(t, -R[ui.range]) : '', shown = pts.filter((p, i) => p.d >= cut || (pts[i + 1] && pts[i + 1].d > cut));
    const diff = shown.length > 1 ? now - shown[0].v : null, pct = diff !== null && shown[0].v > 0 ? ` (${num(Math.abs(diff) / shown[0].v * 100, 1)} %)` : '';
    return `<div class="head"><h1>Money</h1><button class="link" data-a="hide">${S.settings.hide ? 'Show amounts' : 'Hide amounts'}</button></div>
    <section style="margin-top:14px"><p class="hero">${now === null ? 'No balance yet' : eur(now)}</p>${diff !== null && !S.settings.hide ? `<p style="margin-top:6px"><span class="${diff < 0 ? 'down' : 'up'}">${diff < 0 ? 'Down' : 'Up'} ${eur(Math.abs(diff))}${pct}</span> <span class="soft">since ${dt(shown[0].d, { day: 'numeric', month: 'long' })}</span></p>` : ''}</section>
    ${pts.length > 1 && !S.settings.hide ? `<section style="margin-top:24px">${shown.length > 1 ? line(shown) : '<p class="soft">Only one balance in this period. Choose a longer one.</p>'}<div class="seg">${Object.keys(R).map(k => `<button data-a="range" data-id="${k}" aria-pressed="${ui.range === k}">${k}</button>`).join('')}</div></section>` : ''}
    ${kinds.map(([k, n]) => { const l = S.accounts.filter(a => a.kind === k); return l.length ? `<section><div class="head"><h2>${n}</h2><span class="soft">${L.total(S.accounts, t, k) === null ? '' : eur(L.total(S.accounts, t, k))}</span></div><ul class="list">${l.map(a => { const h = a.hist[a.hist.length - 1]; return `<li><button class="tap row" data-a="account" data-id="${esc(a.id)}"><span class="grow">${esc(a.name)}<span class="line2">${h ? 'Updated ' + dt(h.d, { day: 'numeric', month: 'long' }) : 'Tap to enter the balance'}</span></span><span class="when">${h ? eur(h.v) : ''}</span></button></li>`; }).join('')}</ul></section>` : ''; }).join('')}
    <section><button class="btn" data-a="account">Add an account</button></section>`;
  };
  function line(p) {
    const W = 340, H = 150, a = +L.day(p[0].d), z = +L.day(p[p.length - 1].d), vs = p.map(x => x.v), lo = Math.min(...vs), hi = Math.max(...vs), pad = (hi - lo) * .15 || Math.abs(hi) * .1 || 1;
    const x = d => 8 + (L.day(d) - a) / (z - a) * (W - 16), y = v => H - (v - lo + pad) / (hi - lo + 2 * pad) * H, cur = p.find(q => q.d === ui.pick.money) || p[p.length - 1];
    return `<p class="small" style="margin-bottom:8px"><b>${eur(cur.v)}</b> <span class="soft">${dt(cur.d, { day: 'numeric', month: 'long', year: 'numeric' })}</span></p><svg class="chart" viewBox="0 0 ${W} ${H + 22}" role="img" aria-label="Total balance over time"><line x1="0" x2="${W}" y1="${H}" y2="${H}" class="axis"/><path d="M${p.map(q => x(q.d).toFixed(1) + ' ' + y(q.v).toFixed(1)).join('L')}" class="ln"/>${p.map(q => `<g data-a="pick" data-id="money" data-d="${q.d}"><circle cx="${x(q.d)}" cy="${y(q.v)}" r="16" class="hit0"/><circle cx="${x(q.d)}" cy="${y(q.v)}" r="${q === cur ? 6 : 4}" class="pt"/></g>`).join('')}<text x="0" y="${H + 17}">${dt(p[0].d, { day: 'numeric', month: 'short' })}</text><text x="${W}" y="${H + 17}" text-anchor="end">${dt(p[p.length - 1].d, { day: 'numeric', month: 'short' })}</text></svg><details><summary class="small">See the numbers</summary><table>${p.slice().reverse().map(q => `<tr><td>${dt(q.d, { day: 'numeric', month: 'long', year: 'numeric' })}</td><td>${eur(q.v)}</td></tr>`).join('')}</table></details>`;
  }

  /* ---------- sheets ---------- */
  const sheet = $('#sheet'); let onSheet = null, opener = null;
  function open(title, html, ok, fn, extra) {
    opener = document.activeElement; onSheet = fn;
    sheet.innerHTML = `<form data-f="sheet"><div class="head"><h2>${esc(title)}</h2><button type="button" class="link" data-a="close">${ok ? 'Cancel' : 'Close'}</button></div>${html}<p id="sherr" class="down small" role="alert" style="margin-top:14px"></p>${ok || extra ? `<div class="foot">${extra || ''}${ok ? `<button class="btn main">${ok}</button>` : ''}</div>` : ''}</form>`;
    sheet.setAttribute('aria-label', title);
    if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0;
  }
  sheet.addEventListener('click', e => { if (e.target === sheet) sheet.close(); });
  sheet.addEventListener('close', () => { onSheet = null; if (opener && opener.isConnected) opener.focus({ preventScroll: true }); });
  const field = (label, name, v, attr = '') => `<label class="f"><span>${label}</span><input name="${name}" value="${esc(v ?? '')}" ${attr}></label>`;
  const radios = (cur, map, name) => `<div class="chips" data-radio="${name}">${Object.keys(map).map(k => `<button type="button" class="chip" data-a="radio" data-v="${k}" aria-pressed="${cur === k}">${map[k]}</button>`).join('')}<input type="hidden" name="${name}" value="${cur}"></div>`;
  const dayPick = days => `<div class="f"><span>Days</span><div class="chips" style="gap:6px">${[1, 2, 3, 4, 5, 6, 0].map(i => `<button type="button" class="chip plain" data-a="toggle" data-wd="${i}" aria-pressed="${days.includes(i)}" aria-label="${dt(L.addDays('2026-11-01', i), { weekday: 'long' })}">${dt(L.addDays('2026-11-01', i), { weekday: 'narrow' })}</button>`).join('')}</div></div>`;
  const picked = () => [...sheet.querySelectorAll('[data-wd][aria-pressed=true]')].map(b => +b.dataset.wd);
  const pos = v => { const n = L.parseNum(v); return n === null || n < 0 ? null : n; };

  let timer, undo;
  function toast(msg, back) {
    undo = back; const t = $('#toast'); t.innerHTML = `<span>${esc(msg)}</span>${back ? '<button data-a="undo">Undo</button>' : ''}`; t.classList.add('on');
    clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), back ? 6000 : 4500);
  }
  /* Runs a change that can be taken back. */
  function change(msg, fn) { const before = JSON.stringify(S); fn(); save(); render(); toast(msg, () => { S = JSON.parse(before); save(); render(); }); }
  const commit = fn => { fn(); save(); render(); };
  const byId = (list, id) => S[list].find(x => x.id === id);

  const A = {
    go: b => { ui.tab = b.dataset.tab; ui.meals = 'week'; ui.meal = null; if (b.dataset.body) ui.body = b.dataset.body; render(true); },
    close: () => sheet.close(),
    undo: () => { const u = undo; undo = null; $('#toast').classList.remove('on'); if (u) u(); },
    radio: b => { const g = b.closest('[data-radio]'); g.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); g.querySelector('input').value = b.dataset.v; },
    toggle: b => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'),
    filter: b => { ui.filter = ui.filter === b.dataset.c ? null : b.dataset.c; render(); },
    body: b => { ui.body = b.dataset.id; ui.meals = 'week'; render(true); },
    pick: b => { ui.pick[b.dataset.id] = b.dataset.d; render(); },
    day: b => { ui.sel = b.dataset.d; ui.month = ui.sel.slice(0, 7); render(); },
    month: b => { const [y, m] = ui.month.split('-').map(Number); ui.month = L.iso(new Date(y, m - 1 + +b.dataset.n, 1)).slice(0, 7); render(); },
    range: b => { ui.range = b.dataset.id; delete ui.pick.money; render(); },
    hide: () => commit(() => { S.settings.hide = !S.settings.hide; }),
    done: b => { const t = byId('tasks', b.dataset.id); if (t.done) commit(() => { t.done = null; }); else change('Done: ' + t.text, () => { t.done = Date.now(); }); },
    edit: b => {
      const t = byId('tasks', b.dataset.id);
      open('Edit note', `${field('Note', 'text', t.text, 'required')}<div class="f"><span>Belongs to</span>${radios(t.cat, CAT, 'cat')}</div><div class="two">${field('Day', 'date', t.date, 'type="date"')}${field('Time', 'time', t.time, 'type="time"')}</div>${field('Minutes it takes', 'mins', t.mins, 'inputmode="numeric"')}<label class="check"><input type="checkbox" name="imp" ${t.imp ? 'checked' : ''}>Important, keep it on low-energy days</label>`, 'Save note',
        f => commit(() => Object.assign(t, { text: f.text.trim() || t.text, cat: f.cat, date: f.date || (f.time ? today() : null), time: f.time || null, mins: pos(f.mins) || 30, imp: !!f.imp })), `<button type="button" class="btn danger" data-a="task-del" data-id="${esc(t.id)}">Delete</button>`);
    },
    'task-del': b => { sheet.close(); change('Note deleted', () => { S.tasks = S.tasks.filter(t => t.id !== b.dataset.id); }); },
    'habit-tick': b => { const h = byId('habits', b.dataset.id), t = today(); commit(() => { if (h.log[t]) delete h.log[t]; else h.log[t] = 1; }); },
    habit: b => {
      const h = byId('habits', b.dataset.id), t = today(), end = L.addDays(t, 6 - (L.day(t).getDay() + 6) % 7);
      const grid = h ? `<div class="f"><span>Last 13 weeks</span><div class="grid13" role="img" aria-label="${Object.keys(h.log).length} days done in total">${Array.from({ length: 91 }, (_, i) => { const d = L.addDays(end, i - 90); return `<i class="${h.log[d] ? 'on' : d > t ? 'no' : ''}"></i>`; }).join('')}</div></div>` : '';
      open(h ? h.name : 'New habit', `${field('Habit', 'name', h && h.name, 'required placeholder="Read 20 minutes"')}${dayPick(h && h.days.length ? h.days : [0, 1, 2, 3, 4, 5, 6])}${grid}`, h ? 'Save habit' : 'Add habit',
        f => { let days = picked(); if (days.length === 7) days = []; commit(() => { if (h) Object.assign(h, { name: f.name.trim(), days }); else S.habits.push({ id: L.uid(), name: f.name.trim(), days, log: {} }); }); }, h && `<button type="button" class="btn danger" data-a="habit-del" data-id="${esc(h.id)}">Delete</button>`);
    },
    'habit-del': b => { sheet.close(); change('Habit deleted', () => { S.habits = S.habits.filter(h => h.id !== b.dataset.id); }); },
    water: b => { const n = +b.dataset.ml; const go = () => { const d = D(today()); d.water = Math.max(0, d.water + n); }; n > 0 ? change('Added ' + n / 10 + ' cl', go) : commit(go); },
    sleep: () => open('Last night', `<div class="two">${field('Hours', 'h', '', 'inputmode="numeric" required')}${field('Minutes', 'm', '0', 'inputmode="numeric"')}</div>`, 'Save sleep', f => commit(() => { D(today()).sleep = (pos(f.h) || 0) * 60 + (pos(f.m) || 0); })),
    food: () => open('Add food', `<p class="soft small" style="margin-top:8px">Only for things you have not logged in Yazio, so nothing counts twice.</p>${field('What', 'name', '', 'placeholder="Banana"')}<div class="two">${field('Calories', 'kcal', '', 'inputmode="decimal" required')}${field('Protein, g', 'protein', '', 'inputmode="decimal"')}${field('Carbs, g', 'carbs', '', 'inputmode="decimal"')}${field('Fat, g', 'fat', '', 'inputmode="decimal"')}</div>`, 'Add food', f => commit(() => { D(today()).food.push({ id: L.uid(), name: f.name.trim() || 'Food', kcal: pos(f.kcal) || 0, protein: pos(f.protein) || 0, carbs: pos(f.carbs) || 0, fat: pos(f.fat) || 0 }); })),
    'food-del': b => change('Food removed', () => { const d = D(today()); d.food = d.food.filter(x => x.id !== b.dataset.id); }),
    meals: b => { ui.meals = b.dataset.id; render(true); },
    'meal-day': b => { ui.meal = +b.dataset.id; render(); },
    'meal-swap': b => {
      const [i, s] = b.dataset.id.split(','), seen = ui.skip[b.dataset.id] = ui.skip[b.dataset.id] || []; seen.push(S.meals.plan[i][s].id);
      change(SLOT[s] + ' swapped, portions refitted', () => swapAt(+i, s, seen));
    },
    'meal-goals': () => {
      const m = S.meals, g = mealGoals(), on = Object.keys(M.PRESETS).find(k => M.KEYS.every(x => M.PRESETS[k][x] === g[x]));
      open('Plan my meals', `<div id="mg"><div class="f"><span>Daily goals</span><div class="chips">${Object.keys(M.PRESETS).map(k => `<button type="button" class="chip" data-a="preset" data-id="${k}" aria-pressed="${k === on}">${M.PRESETS[k].label}</button>`).join('')}</div></div>
      <div class="two">${field('Calories', 'kcal', g.kcal, 'inputmode="numeric"')}${field('Protein, g', 'protein', g.protein, 'inputmode="numeric"')}${field('Carbs, g', 'carbs', g.carbs, 'inputmode="numeric"')}${field('Fat, g', 'fat', g.fat, 'inputmode="numeric"')}</div><p class="small" id="mcheck" style="margin-top:10px">${macroCheck(g)}</p></div>
      <div class="f"><span>First day</span>${radios(m.from, FROM, 'from')}</div>
      <div class="two">${field('Days, 3 to 7', 'days', m.days, 'inputmode="numeric"')}${field('People', 'people', m.people, 'inputmode="numeric"')}${field('Lunch share, %', 'lunch', m.lunch, 'inputmode="numeric"')}${field('Dinner share, %', 'dinner', m.dinner, 'inputmode="numeric"')}</div>
      ${field('Budget for these days, in euros', 'budget', m.budget, 'inputmode="decimal"')}
      <label class="check"><input type="checkbox" name="veg" ${m.veg ? 'checked' : ''}>Vegetarian only</label>
      <p class="soft small" style="margin-top:12px">Lunch and dinner together cover your whole daily goal. If the goal and the budget disagree, the goal wins.${m.plan ? ' Planning again replaces your current plan.' : ''}</p>`, 'Plan my meals', f => {
        const lim = (v, a, z, d) => { const n = L.parseNum(v); return n === null ? d : Math.max(a, Math.min(z, n)); };
        change('Meals planned', () => {
          Object.assign(S.settings, { kcal: lim(f.kcal, 1200, 4500, g.kcal), protein: lim(f.protein, 30, 300, g.protein), carbs: lim(f.carbs, 0, 600, g.carbs) || null, fat: lim(f.fat, 20, 200, g.fat) });
          Object.assign(m, { from: f.from, days: Math.round(lim(f.days, 3, 7, 7)), people: Math.round(lim(f.people, 1, 10, 1)), lunch: lim(f.lunch, 10, 90, 30), dinner: lim(f.dinner, 10, 90, 35), budget: lim(f.budget, 5, 800, 45), veg: !!f.veg });
          newPlan(); ui.meals = 'week';
        });
      });
    },
    preset: b => { const p = M.PRESETS[b.dataset.id]; for (const k of M.KEYS) sheet.querySelector(`[name=${k}]`).value = p[k]; b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#mcheck').innerHTML = macroCheck(p); },
    recipe: b => {
      const r = recipe(b.dataset.id), scale = +b.dataset.scale || 1, m = S.meals, t = M.computeTotals(r, scale), eaten = (peek(today()).food || []).some(f => f.meal === r.id), own = r.origin === 'custom' || r.origin === 'ai';
      const src = r.source ? `<p class="soft small" style="margin-top:20px">Inspired by <a href="${esc(r.sourceUrl)}" target="_blank" rel="noopener" style="color:inherit">The Meal Prep Manual</a>${/reconstitu/.test(r.source) ? ', rebuilt from its public description' : ''}.</p>` : r.origin === 'ai' ? '<p class="soft small" style="margin-top:20px">Written by Claude and not checked by anyone.</p>' : '';
      open(r.name, `<p class="soft" style="margin-top:4px">${num(t.kcal)} kcal, ${num(t.protein)} g protein, ${num(t.carbs)} g carbs, ${num(t.fat)} g fat and ${euro(t.price)} per person${Math.abs(scale - 1) > .05 ? `. Portion ${num(scale, 1)} times the base recipe, to fit your goals` : ''}.</p>
      <div class="chips" style="margin-top:14px"><button type="button" class="chip" data-a="rate" data-id="${esc(r.id)}" data-v="like" aria-pressed="${m.ratings[r.id] === 'like'}">I like it</button><button type="button" class="chip" data-a="rate" data-id="${esc(r.id)}" data-v="dislike" aria-pressed="${m.ratings[r.id] === 'dislike'}">Suggest less</button></div>
      <h2 style="margin-top:28px">Ingredients for ${many(m.people, 'person', 'people')}</h2><table lang="fr">${r.items.filter(x => M.INGREDIENTS[x[0]]).map(([id, q]) => `<tr><td>${esc(M.INGREDIENTS[id].name)}</td><td>${M.quantity(id, q * scale * m.people)}</td></tr>`).join('')}</table>
      ${r.steps && r.steps.length ? `<h2 style="margin-top:28px">Method</h2><ol class="steps" lang="fr">${r.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}${src}
      <p class="soft small" style="margin-top:20px">${eaten ? 'Counted in the food you ate today.' : 'Count it as eaten only if you do not log it in Yazio.'}</p>`, '', null,
        `${own ? `<button type="button" class="btn" data-a="own" data-id="${esc(r.id)}">Edit</button>` : ''}${eaten || !r.items.length ? '' : `<button type="button" class="btn main" data-a="eaten" data-id="${esc(r.id)}" data-scale="${scale}">Count as eaten</button>`}`);
    },
    rate: b => { const r = S.meals.ratings, on = r[b.dataset.id] === b.dataset.v; if (on) delete r[b.dataset.id]; else r[b.dataset.id] = b.dataset.v; save(); render(); b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', !on && x === b)); },
    eaten: b => { const r = recipe(b.dataset.id), t = M.computeTotals(r, +b.dataset.scale); sheet.close(); change('Added to what you ate today', () => D(today()).food.push({ id: L.uid(), meal: r.id, name: r.name, ...Object.fromEntries(M.KEYS.map(k => [k, Math.round(t[k])])) })); },
    got: b => commit(() => { const g = S.meals.got, id = b.dataset.id; if (g[id]) delete g[id]; else g[id] = 1; }),
    'shop-share': async () => {
      const m = S.meals, l = M.shopping(full(m.plan), m.people).filter(x => !m.got[x.id]), text = l.map(x => `- ${x.name}: ${M.quantity(x.id, x.qty, Math.ceil)}`).join('\n') + `\n\nAbout ${euro(l.reduce((n, x) => n + x.price, 0))}`;
      if (!l.length) return toast('Everything is already in the basket.');
      if (navigator.share) try { await navigator.share({ title: 'Shopping list', text }); return; } catch (e) { if (e.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(text); toast('List copied. Paste it in Notes.'); } catch (e) { toast('Your phone refused to share the list.'); }
    },
    veg: () => { ui.veg = !ui.veg; render(); },
    own: b => {
      const r = b.dataset.id ? recipe(b.dataset.id) : null, rows = r ? r.items : [[], [], []];
      const read = f => M.clean({ name: f.name, veg: !!f.veg, items: [...sheet.querySelectorAll('.item')].map(x => [x.querySelector('select').value, pos(x.querySelector('input').value)]), steps: f.steps.split('\n').map(s => s.trim()).filter(Boolean) });
      const fn = f => { const x = read(f); commit(() => { if (r) Object.assign(r, x); else S.meals.extra.push({ id: 'custom_' + L.uid(), origin: 'custom', ...x }); }); toast('Recipe saved'); };
      fn.check = f => read(f) ? '' : 'Give the recipe a name and at least one ingredient with its weight, up to 2,000 g.';
      open(r ? 'Edit recipe' : 'New recipe', `${field('Name', 'name', r && r.name, 'required')}<div class="f"><span>Ingredients for one person</span><div id="items">${rows.map((x, i) => itemRow(x[0], x[1], !i)).join('')}</div><button type="button" class="link" data-a="item-add">Add an ingredient</button></div><label class="f" style="margin-top:6px"><span>Method, one step per line</span><textarea name="steps" rows="5">${esc(r ? r.steps.join('\n') : '')}</textarea></label><label class="check"><input type="checkbox" name="veg" ${r && r.veg ? 'checked' : ''}>Vegetarian</label>`, 'Save recipe', fn, r && `<button type="button" class="btn danger" data-a="own-del" data-id="${esc(r.id)}">Delete</button>`);
    },
    'item-add': () => $('#items').insertAdjacentHTML('beforeend', itemRow()),
    'own-del': b => {
      const id = b.dataset.id; sheet.close();
      change('Recipe deleted', () => {
        const m = S.meals; m.extra = m.extra.filter(r => r.id !== id); delete m.ratings[id];
        if (m.plan) m.plan.forEach((_, i) => M.SLOTS.forEach(s => { if (m.plan[i][s].id === id) swapAt(i, s, []); }));
      });
    },
    ask: () => {
      const fn = f => { const l = M.readAnswer(f.answer); change(l.length === 1 ? 'Added: ' + l[0].name : l.length + ' recipes added', () => S.meals.extra.push(...l.map(x => ({ id: 'ai_' + L.uid(), origin: 'ai', ...x })))); };
      fn.check = f => M.readAnswer(f.answer).length ? '' : 'No recipe found in that text. Copy all of Claude\'s answer and paste it again.';
      open('Ask Claude for ideas', `<p class="soft" style="margin-top:6px">Desk never sends anything itself. Copy the request, send it in the Claude app, then paste the answer here.</p><label class="f"><span>An idea, if you have one</span><textarea name="idea" rows="2" placeholder="Something light with salmon"></textarea></label><button type="button" class="btn" data-a="ask-copy" style="margin-top:12px">Copy the request</button><label class="f"><span>Claude's answer</span><textarea name="answer" rows="5" required></textarea></label>`, 'Add to my recipes', fn);
    },
    'ask-copy': async b => { try { await navigator.clipboard.writeText(M.request(recipes().map(r => r.name), sheet.querySelector('[name=idea]').value.trim(), S.meals.veg)); b.textContent = 'Copied, now send it to Claude'; } catch (e) { b.textContent = 'Copying was refused. Try again'; } },
    plan: b => {
      const p = byId('plans', b.dataset.id);
      open(p ? p.name : 'New workout', `${field('Name', 'name', p && p.name, 'required placeholder="Push"')}${dayPick(p ? p.days : [])}<label class="f"><span>Exercises, one per line</span><textarea name="ex" rows="6" placeholder="Bench press 4x8 60kg&#10;Dips 3x12" required>${esc(p ? p.ex.map(x => `${x.name} ${x.sets}x${x.reps}${x.kg ? ' ' + x.kg + 'kg' : ''}`).join('\n') : '')}</textarea></label>`, 'Save workout',
        f => { const ex = f.ex.split('\n').map(readEx).filter(Boolean), o = { name: f.name.trim(), days: picked(), ex }; commit(() => { if (p) Object.assign(p, o); else S.plans.push({ id: L.uid(), ...o }); }); }, p && `<button type="button" class="btn danger" data-a="plan-del" data-id="${esc(p.id)}">Delete</button>`);
    },
    'plan-del': b => { sheet.close(); change('Workout deleted', () => { S.plans = S.plans.filter(p => p.id !== b.dataset.id); }); },
    starter: () => change('Added push, pull and legs. Tap one to change it.', () => { for (const [name, days, ex] of [['Push', [1], 'Bench press 4x8\nShoulder press 3x10\nTriceps extension 3x12'], ['Pull', [3], 'Pull-ups 4x6\nRow 4x10\nBiceps curl 3x12'], ['Legs', [5], 'Squat 4x8\nRomanian deadlift 3x10\nCalf raise 3x15']]) S.plans.push({ id: L.uid(), name, days, ex: ex.split('\n').map(readEx) }); }),
    start: b => { const p = byId('plans', b.dataset.id); commit(() => { S.active = { name: p.name, s: Date.now(), ex: p.ex.map(x => { const l = lastSet(x.name); return { name: x.name, sets: Array.from({ length: x.sets }, () => ({ kg: (l && l.kg) || x.kg || null, reps: x.reps, done: false })) }; }) }; }); scrollTo(0, 0); },
    set: b => { const [i, j] = b.dataset.id.split(',').map(Number), s = S.active.ex[i].sets[j]; s.done = !s.done; save(); b.setAttribute('aria-pressed', s.done); if (s.done) rest(90); },
    'set-add': b => commit(() => { const l = S.active.ex[+b.dataset.id].sets; l.push({ ...(l[l.length - 1] || { kg: null, reps: 10 }), done: false }); }),
    stop: () => { rest(0); change('Workout discarded', () => { S.active = null; }); },
    finish: () => {
      const a = S.active, sets = a.ex.flatMap(x => x.sets.filter(s => s.done).map(s => ({ name: x.name, kg: s.kg, reps: s.reps || 0 })));
      if (!sets.length) return toast('Tick at least one set first, or discard the workout.');
      rest(0); change(`${a.name} saved, ${many(sets.length, 'set')}`, () => {
        const me = { id: L.uid(), name: a.name, s: a.s, e: Date.now(), sets }, twin = S.sessions.find(x => x.src === 'health' && x.s <= me.e && x.e >= me.s);
        if (twin) { me.health = { name: twin.name, mins: Math.round((twin.e - twin.s) / 6e4) }; S.sessions = S.sessions.filter(x => x !== twin); }
        S.sessions.push(me); S.active = null;
      });
    },
    session: b => { const s = byId('sessions', b.dataset.id), g = {}; for (const x of s.sets) (g[x.name] = g[x.name] || []).push(setText(x)); open(s.name, `<p class="soft" style="margin:6px 0 12px">${dt(s.s, { weekday: 'long', day: 'numeric', month: 'long' })}, ${hm(s.s)} to ${hm(s.e)}</p>${Object.keys(g).length ? `<table>${Object.keys(g).map(n => `<tr><td>${esc(n)}</td><td>${esc(g[n].join(', '))}</td></tr>`).join('')}</table>` : '<p>Health sent the type and length of this workout only.</p>'}`, '', null, `<button type="button" class="btn danger" data-a="session-del" data-id="${esc(s.id)}">Delete</button>`); },
    'session-del': b => { sheet.close(); change('Workout deleted', () => { S.sessions = S.sessions.filter(s => s.id !== b.dataset.id); }); },
    'rest-stop': () => rest(0),
    banks: () => commit(() => { for (const [name, kind] of [['BoursoBank', 'cash'], ['Trade Republic cash', 'cash'], ['Trade Republic investments', 'invest']]) S.accounts.push({ id: L.uid(), name, kind, hist: [] }); }),
    account: b => {
      const a = byId('accounts', b.dataset.id), h = a && a.hist[a.hist.length - 1];
      open(a ? a.name : 'New account', `${field('Balance today, in euros', 'v', h ? h.v : '', 'inputmode="decimal"')}${field('Account name', 'name', a && a.name, 'required placeholder="Livret A"')}<div class="f"><span>Type</span>${radios(a ? a.kind : 'cash', { cash: 'Cash', invest: 'Investments' }, 'kind')}</div>`, a ? 'Save balance' : 'Add account',
        f => { const v = L.parseNum(f.v); commit(() => { const x = a || { id: L.uid(), hist: [] }; x.name = f.name.trim(); x.kind = f.kind; if (v !== null) x.hist = x.hist.filter(q => q.d !== today()).concat({ d: today(), v }); if (!a) S.accounts.push(x); }); }, a && `<button type="button" class="btn danger" data-a="account-del" data-id="${esc(a.id)}">Delete</button>`);
    },
    'account-del': b => { sheet.close(); change('Account deleted', () => { S.accounts = S.accounts.filter(a => a.id !== b.dataset.id); }); },
    settings: () => {
      const g = S.settings, i = S.lastImport, cals = [...new Set(S.events.map(e => e.cal))].filter(Boolean), names = { kcal: 'Calories', protein: 'Protein', carbs: 'Carbs', fat: 'Fat', water: 'Water', sleep: 'Sleep', resting: 'Resting heart rate', hrv: 'Heart rate variability', workout: 'Workouts', event: 'Calendar events' };
      open('Settings', `<h2 style="margin-top:20px">Health and calendars</h2><p class="soft" style="margin:6px 0 12px">${i ? 'Last update ' + dt(i.at, { weekday: 'long', day: 'numeric', month: 'long' }) + ' at ' + hm(i.at) + '.' : 'Not connected yet.'}</p>${i ? `<table>${Object.keys(names).map(k => `<tr><td>${names[k]}</td><td class="soft">${i.got[k] === undefined ? 'Not received' : ['workout', 'event'].includes(k) ? i.got[k] : many(i.got[k], k === 'sleep' ? 'night' : 'day')}</td></tr>`).join('')}</table>` : ''}${i && i.badCount ? `<p style="margin-top:12px">${many(i.badCount, 'line')} could not be read. The first ones:</p><p class="soft small">${i.bad.slice(0, 5).map(esc).join('<br>')}</p>` : ''}<div class="row wrap" style="margin-top:14px"><a class="btn" href="guide.html">Set up the shortcut</a><button type="button" class="btn" data-a="paste">Paste from Health</button></div>
      ${cals.length ? `<h2 style="margin-top:28px">Your calendars</h2>${cals.map(c => `<label class="f"><span>${esc(c)}</span><select data-cal="${esc(c)}">${Object.keys(CAT).map(k => `<option value="${k}" ${(S.calMap[c] || L.guessCat(c)) === k ? 'selected' : ''}>${CAT[k]}</option>`).join('')}</select></label>`).join('')}` : ''}
      <h2 style="margin-top:28px">Daily goals</h2><div class="two">${field('Calories', 'kcal', g.kcal, 'inputmode="numeric"')}${field('Protein, g', 'protein', g.protein, 'inputmode="numeric"')}${field('Carbs, g', 'carbs', g.carbs, 'inputmode="numeric"')}${field('Fat, g', 'fat', g.fat, 'inputmode="numeric"')}${field('Water, litres', 'water', g.water ? g.water / 1000 : '', 'inputmode="decimal"')}${field('Sleep, hours', 'sleep', g.sleep ? g.sleep / 60 : '', 'inputmode="decimal"')}</div>
      <h2 style="margin-top:28px">Your data</h2><p class="soft" style="margin:6px 0 12px">Everything is stored in this browser on this phone. Clearing Safari's data deletes it, so keep a copy in Files. ${S.lastCopy ? 'Last copy ' + dt(S.lastCopy, { day: 'numeric', month: 'long' }) + '.' : 'No copy saved yet.'}</p><div class="row wrap"><button type="button" class="btn" data-a="copy">Save a copy</button><button type="button" class="btn" data-a="restore">Load a copy</button><button type="button" class="btn danger" data-a="erase">Erase everything</button></div>`, 'Save settings',
        f => commit(() => { for (const k of ['kcal', 'protein', 'carbs', 'fat']) g[k] = pos(f[k]) || null; g.water = (pos(f.water) || 0) * 1000 || null; g.sleep = (pos(f.sleep) || 0) * 60 || null; sheet.querySelectorAll('[data-cal]').forEach(s => { S.calMap[s.dataset.cal] = s.value; }); }));
    },
    paste: async () => { let t; try { t = await navigator.clipboard.readText(); } catch (e) { return toast('Allow pasting when your iPhone asks, then try again.'); } sheet.close(); receive(t); },
    copy: async () => {
      const name = `desk-${today()}.json`, before = S.lastCopy; S.lastCopy = Date.now();
      const file = new File([JSON.stringify(S)], name, { type: 'application/json' });
      try { if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file] }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); } save(); toast('Copy saved'); } catch (e) { S.lastCopy = before; toast('No copy was saved.'); }
    },
    restore: () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { let s = null; try { s = shape(JSON.parse(await i.files[0].text())); } catch (e) { /* handled below */ } if (!s) return toast('That file is not a Desk copy.'); sheet.close(); change('Copy loaded', () => { S = s; }); }; i.click(); },
    erase: () => open('Erase everything?', '<p style="margin-top:10px">This removes all notes, habits, workouts, meal plans, your recipes, balances and Health data from Desk on this phone. Your Health app and calendars are not touched.</p>', 'Erase everything', () => change('Everything erased', () => { S = BLANK(); }))
  };
  function readEx(l) { l = l.trim(); if (!l) return null; const m = l.match(/^(.*?)\s+(\d+)\s*[x×]\s*(\d+)(?:\s+(\d+(?:[.,]\d+)?)\s*(?:kg)?)?$/i); return m ? { name: m[1], sets: Math.min(20, +m[2]) || 1, reps: +m[3], kg: m[4] ? L.parseNum(m[4]) : null } : { name: l, sets: 3, reps: 10, kg: null }; }

  let restEnd = 0, restTimer;
  function rest(sec) {
    restEnd = Date.now() + sec * 1000; clearInterval(restTimer); const el = $('#rest'); el.hidden = !sec; if (!sec) return;
    el.innerHTML = '<span></span><button data-a="rest-stop">Skip</button>';
    const f = () => { const s = Math.ceil((restEnd - Date.now()) / 1000); if (s <= -4) return rest(0); el.firstChild.textContent = s > 0 ? `Rest ${Math.floor(s / 60)}:${L.pad(s % 60)}` : 'Next set'; }; f(); restTimer = setInterval(f, 250);
  }

  /* ---------- receiving ---------- */
  function receive(text) {
    const p = L.parsePayload(text), r = L.applyImport(S, p, new Date());
    save(); render();
    const n = Object.keys(r.got).length, parts = [r.got.sleep && many(r.got.sleep, 'night'), r.got.kcal && many(r.got.kcal, 'day') + ' of food', r.got.workout && many(r.got.workout, 'workout'), r.got.event && many(r.got.event, 'event')].filter(Boolean);
    toast(!n ? 'Nothing usable arrived. Settings shows what was received.' : parts.length ? 'Updated: ' + parts.join(', ') : 'Updated');
  }
  function fromAddress() {
    const h = location.hash; if (!h.startsWith('#h=')) return;
    history.replaceState(null, '', location.pathname + location.search);
    let t; try { t = decodeURIComponent(h.slice(3)); } catch (e) { return toast('The shortcut sent something unreadable. Check its URL Encode step.'); }
    receive(t);
  }

  /* ---------- wiring ---------- */
  function render(top) {
    const v = $('#view'), y = scrollY, f = document.activeElement, key = f && v.contains(f) && f.dataset.a ? `[data-a="${f.dataset.a}"]${f.dataset.id ? `[data-id="${CSS.escape(f.dataset.id)}"]` : ''}${f.dataset.d ? `[data-d="${f.dataset.d}"]` : ''}` : null;
    v.innerHTML = (demo ? '<p class="banner small">Made-up data, nothing is saved</p>' : unreadable ? '<p class="banner small">Your saved data could not be read, so Desk opened empty. Load your last copy from Settings.</p>' : '') + V[ui.tab]();
    $('#nav').innerHTML = [['today', 'Today'], ['tasks', 'Notes'], ['calendar', 'Calendar'], ['body', 'Body'], ['money', 'Money']].map(([k, n]) => `<button data-a="go" data-tab="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${svg(k)}${n}</button>`).join('');
    if (top === true) { scrollTo(0, 0); v.focus({ preventScroll: true }); } else { scrollTo(0, y); if (key) { const n = v.querySelector(key); if (n) n.focus({ preventScroll: true }); } }
  }
  document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && A[b.dataset.a]) A[b.dataset.a](b); });
  document.addEventListener('submit', e => {
    e.preventDefault(); const f = e.target, v = Object.fromEntries(new FormData(f));
    if (f.dataset.f === 'sheet') { const fn = onSheet, bad = fn && fn.check && fn.check(v); if (bad) { $('#sherr').textContent = bad; $('#sherr').scrollIntoView({ block: 'nearest' }); return; } sheet.close(); if (fn) fn(v); return; }
    const lines = v.q.split('\n').map(x => x.trim()).filter(Boolean); if (!lines.length) return;
    const add = lines.map(l => { const t = L.parseQuick(l, today()); if (f.dataset.date && !/\d{4}/.test(l) && (!t.date || (t.date === today() && t.time))) t.date = f.dataset.date; if (ui.filter && !/#/.test(l)) t.cat = ui.filter; return t; });
    change(add.length > 1 ? `${add.length} notes added` : `Added: ${add[0].text}${add[0].date ? ', ' + near(add[0].date).toLowerCase() : ''}${add[0].time ? ' at ' + add[0].time : ''}`, () => S.tasks.push(...add));
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.closest('#bat')) {
      const v = +t.value, b = $('#bat'); S.energy = { [today()]: v }; b.style.setProperty('--e', v + '%'); b.className = charge(v); b.querySelector('b').textContent = v + '%'; t.setAttribute('aria-valuetext', v + ' percent');
      $('#daylist').innerHTML = dayList(); $('#etext').textContent = energyText(plan()[0], v); save();
    } else if (t.dataset.set) { const [i, j, k] = t.dataset.set.split(','); S.active.ex[i].sets[j][k] = pos(t.value); save(); }
    else if (t.id === 'find') { ui.find = t.value; $('#found').innerHTML = found(); }
    else if (t.closest('#mg')) { $('#mcheck').innerHTML = macroCheck(Object.fromEntries(M.KEYS.map(k => [k, pos(sheet.querySelector(`[name=${k}]`).value) || 0]))); sheet.querySelectorAll('[data-a=preset]').forEach(x => x.setAttribute('aria-pressed', M.KEYS.every(k => M.PRESETS[x.dataset.id][k] === pos(sheet.querySelector(`[name=${k}]`).value)))); }
    else if (t.name === 'q' && t.tagName === 'TEXTAREA') { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; }
  });
  document.addEventListener('toggle', e => { if (e.target.dataset && e.target.dataset.keep) ui[e.target.dataset.keep] = e.target.open; }, true);
  addEventListener('hashchange', fromAddress);
  addEventListener('storage', e => { if (e.key === KEY && !demo) { S = load(); render(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && seen !== today()) { seen = today(); ui.sel = seen; ui.month = seen.slice(0, 7); if (!sheet.open) render(); } });
  render(); fromAddress();
  if (!demo && 'serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (!demo && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
