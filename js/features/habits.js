/* Habits: ticking, streaks, a page per habit. */
import { S, byId } from '../core/store.js';
import { ui, on, page, card, hubRow, finder, sample, go, open, close, sheet, commit, change, render, svg, field, dayPick, picked, danger, row, ul, section, link, empty, fold, facts, $ } from '../core/ui.js';
import { esc, dt, day, today, addDays, addMonths, uid, many, plain, longDay } from '../core/util.js';
import { everyText } from '../core/parse.js';
import * as H from '../logic/habits.js';

const daysText = h => { const t = h.days.length && h.days.length < 7 ? everyText({ n: 1, unit: 'week', wd: h.days }) : 'every day'; return t[0].toUpperCase() + t.slice(1) + (H.timesOf(h) > 1 ? `, ${H.timesOf(h)} times` : ''); };
const when = d => d === today() ? 'today' : d === addDays(today(), -1) ? 'yesterday' : longDay(d);
/* A round tick; for something done several times a day, a ring that fills. */
function mark(h, d) {
  const n = H.timesOf(h), v = Math.min(H.amount(h, d), n), full = H.kept(h, d), name = esc(h.name);
  const face = n > 1 && !full ? `<svg class="ring" viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="12"/>${v ? `<circle cx="14" cy="14" r="12" pathLength="100" stroke-dasharray="${v / n * 100} 100" class="on"/>` : ''}<text x="14" y="18" text-anchor="middle">${v || ''}</text></svg>` : '<i></i>';
  return `<button class="tick" data-a="habit-tick" data-id="${esc(h.id)}" data-d="${d}" aria-pressed="${full}" aria-label="${name}, ${when(d)}${n > 1 ? `, ${v} of ${n}` : ''}">${face}</button>`;
}
const dots = (h, d) => `<span class="dots habit-dots" aria-hidden="true">${[6, 5, 4, 3, 2, 1, 0].map(i => { const x = addDays(d, -i); return `<i class="${H.kept(h, x) ? 'on' : H.due(h, x) ? '' : 'off'}"></i>`; }).join('')}</span>`;
function habitRow(h, d) {
  const t = today(), n = H.streak(h, t), times = H.timesOf(h), v = H.amount(h, d);
  const run = n ? many(n, 'day') + ' in a row' : d === t ? 'Start today' : daysText(h);
  const sub = times > 1 && v && !H.kept(h, d) ? `${v} of ${times}${n ? ', ' + run : ''}` : run;
  return `<li>${mark(h, d)}<button class="tap row grow" data-a="go" data-page="habit" data-id="${esc(h.id)}"><span class="grow"><span class="t1">${esc(h.name)}</span><span class="line2">${sub}</span></span>${dots(h, d)}</button></li>`;
}
const dueOn = d => S.habits.filter(h => H.due(h, d));
/* The habits planned for a day, ready to tick. '' when there are none. */
export function habitRows(d = today()) { const l = dueOn(d); return l.length ? ul(l.map(h => habitRow(h, d))) : ''; }

/* ---------- Today ---------- */
const catchUp = () => { const l = H.missed(S, addDays(today(), -1)); return l.length ? link('data-a="habit-yesterday"', `Fill in yesterday${l.length > 1 ? `, ${l.length} not ticked` : ''}`) : ''; };
card(70, () => {
  const t = today(), l = dueOn(t); if (!l.length) return '';
  const rows = habitRows(t) + catchUp(), all = l.every(h => H.kept(h, t));
  return section('Habits', all ? fold('habits-done', l.length === 1 ? 'Done for today' : `All ${l.length} done for today`, rows) : rows, link('data-a="go" data-page="habits"', 'All habits'));
});

/* ---------- all habits ---------- */
const STARTERS = ['Read 20 minutes', 'Stretch', 'Walk after lunch', 'No phone in bed'];
const starters = () => STARTERS.filter(n => !S.habits.some(h => h.name === n)).map(n => `<button class="btn" data-a="habit-new" data-name="${esc(n)}">${n}</button>`).join('');
function together() {
  const t = today(), days = H.weeks(t, 13), l = days.map(d => d > t ? null : H.dayShare(S, d)), full = l.filter(x => x && x.due && x.kept === x.due).length;
  if (!l.some(x => x && x.kept)) return '';
  const level = x => !x ? 'no' : !x.due || !x.kept ? '' : x.kept === x.due ? 'l3' : x.kept * 2 >= x.due ? 'l2' : 'l1';
  return section('Last 13 weeks', `<div class="grid13 habit-all" role="img" aria-label="Every habit kept on ${many(full, 'day')} in the last 13 weeks">${l.map(x => `<i class="${level(x)}"></i>`).join('')}</div><p class="soft small habit-key"><span class="grid13 habit-all" aria-hidden="true"><i></i></span>None<span class="grid13 habit-all" aria-hidden="true"><i class="l1"></i><i class="l2"></i></span>Some<span class="grid13 habit-all" aria-hidden="true"><i class="l3"></i></span>All</p>`);
}
page('habits', {
  tab: 'life', up: 'life', name: 'Habits', view() {
    const t = today(), on = S.habits.filter(h => !h.off), off = S.habits.filter(h => h.off), now = on.filter(h => H.due(h, t)), rest = on.filter(h => !H.due(h, t)), title = '<div class="head"><h1>Habits</h1>';
    if (!S.habits.length) return `${title}</div>${empty('Start with one small thing you want to do most days. Pick one, or write your own.', `<button class="btn main" data-a="habit-new">Add habit</button>${starters()}`)}`;
    if (ui.habitOrder) return `${title}<button class="link" data-a="habit-order">Done</button></div>${ul(S.habits.map((h, i) => `<li><span class="grow t1">${esc(h.name)}</span>${[['up', 'left', -1], ['down', 'left', 1]].map(([w, ic, by]) => `<button class="icon habit-${w}" data-a="habit-move" data-id="${esc(h.id)}" data-v="${by}" aria-label="Move ${esc(h.name)} ${w}" ${S.habits[i + by] ? '' : 'disabled'}>${svg(ic)}</button>`).join('')}</li>`))}`;
    const plainRow = h => row(`data-a="go" data-page="habit" data-id="${esc(h.id)}"`, esc(h.name), h.off ? 'Paused' : daysText(h), h.off ? '' : dots(h, t));
    return `${title}<button class="btn main" data-a="habit-new">Add</button></div>
      ${on.length ? section('Today', now.length ? habitRows(t) + catchUp() : '<p class="soft">Nothing planned for today.</p>') : ''}
      ${rest.length ? section('Other days', ul(rest.map(plainRow))) : ''}${together()}
      ${off.length ? section('Paused', ul(off.map(plainRow))) : ''}
      ${S.habits.length > 1 ? `<section>${link('data-a="habit-order"', 'Change the order')}</section>` : ''}`;
  }
});
on('habit-order', () => { ui.habitOrder = !ui.habitOrder; render(); });
on('habit-move', b => commit(() => { const i = S.habits.findIndex(h => h.id === b.dataset.id), j = i + +b.dataset.v; if (S.habits[j]) [S.habits[i], S.habits[j]] = [S.habits[j], S.habits[i]]; }));

/* ---------- one habit ---------- */
const mond = d => (day(d).getDay() + 6) % 7;
function monthView(h) {
  const t = today(), now = t.slice(0, 7), m = ui.habitMonth && ui.habitMonth <= now ? ui.habitMonth : now, first = m + '-01', n = +addDays(addMonths(first, 1), -1).slice(8), times = H.timesOf(h);
  const cells = Array.from({ length: n }, (_, i) => {
    const d = addDays(first, i), v = H.amount(h, d), full = H.kept(h, d), was = H.due(h, d);
    return `<button data-a="habit-tick" data-id="${esc(h.id)}" data-d="${d}" aria-pressed="${full}" class="${!was ? 'rest' : ''}${v && !full ? ' part' : ''}" ${d > t ? 'disabled' : ''} aria-label="${longDay(d)}${times > 1 ? `, ${Math.min(v, times)} of ${times}` : ''}"><span>${i + 1}</span></button>`;
  }).join('');
  return `<section><div class="head"><h2>${dt(first, { month: 'long', year: 'numeric' })}</h2><span class="row"><button class="icon" data-a="habit-month" data-v="${addMonths(first, -1).slice(0, 7)}" aria-label="Previous month">${svg('left')}</button><button class="icon" data-a="habit-month" data-v="${addMonths(first, 1).slice(0, 7)}" aria-label="Next month" ${m === now ? 'disabled' : ''}>${svg('right')}</button></span></div>
    <div class="habit-cal"><div aria-hidden="true">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<span>${x}</span>`).join('')}</div><div>${'<i></i>'.repeat(mond(first))}${cells}</div></div><p class="soft small gap1">Tap a day to change it.</p></section>`;
}
function yearView(h) {
  const t = today(), days = H.weeks(t, 53), n = days.filter(d => d <= t && H.kept(h, d)).length;
  /* A month's name stands above the first full week of that month. */
  const names = Array.from({ length: 53 }, (_, w) => { const d = days[w * 7], p = w && days[w * 7 - 7]; return w && d.slice(5, 7) !== p.slice(5, 7) && w < 52 ? `<span style="grid-column:${w + 1}">${dt(d, { month: 'short' })}</span>` : ''; }).join('');
  return section('One year', `<div class="habit-year" tabindex="0" role="img" aria-label="${many(n, 'day')} kept in the last year"><div><div class="names">${names}</div><div class="grid13">${days.map(d => `<i class="${d > t ? 'no' : H.kept(h, d) ? 'on' : H.amount(h, d) ? 'part' : ''}"></i>`).join('')}</div></div></div>`);
}
page('habit', {
  tab: 'life', up: 'habits', name: 'Habit', view({ id }) {
    const h = byId('habits', id); if (!h) return '<h1>Habit</h1><p class="soft gap1">This habit no longer exists.</p>';
    const t = today(), n = H.streak(h, t), top = H.best(h, t), last = H.share(h, addDays(t, -29), t, t), total = Object.keys(h.log).filter(d => H.kept(h, d)).length, times = H.timesOf(h), ms = H.months(h, t), full = H.kept(h, t), v = H.amount(h, t);
    const label = full ? 'Done today' : times > 1 ? `Add one, ${v} of ${times} today` : 'Done today';
    return `<div class="head"><h1>${esc(h.name)}</h1><button class="link edit-link" data-a="habit-edit" data-id="${esc(id)}">Edit</button></div>
      <p class="soft">${h.off ? 'Paused. Nothing is lost, and these days do not count.' : daysText(h)}</p>
      <p class="hero gap2">${n}<span class="unit"> ${n === 1 ? 'day' : 'days'} in a row</span></p>
      <div class="gap2">${h.off ? `<button class="btn main" data-a="habit-resume" data-id="${esc(id)}">Start again</button>` : `<button class="btn ${full ? '' : 'main'} habit-do" data-a="habit-tick" data-id="${esc(id)}" data-d="${t}" aria-pressed="${full}">${full ? '<i class="habit-ok" aria-hidden="true"></i>' : ''}${label}</button>`}</div>
      <div class="figs gap2"><div><span class="num">${top}</span><span class="soft small">Best streak</span></div><div><span class="num">${last.due ? Math.round(last.kept / last.due * 100) + '%' : 'No data'}</span><span class="soft small">Last 30 days</span></div><div><span class="num">${total}</span><span class="soft small">Days in all</span></div></div>
      ${monthView(h)}${yearView(h)}
      ${ms.some(m => m.due) ? section('Kept each month', facts(ms.slice(0, 12).filter(m => m.due).map(m => [dt(m.m + '-01', { month: 'long', year: 'numeric' }), `<span class="soft">${m.kept} of ${m.due}</span> <span class="habit-pct">${Math.round(m.kept / m.due * 100)}%</span>`]))) : ''}
      ${h.off ? '' : `<section>${link(`data-a="habit-pause" data-id="${esc(id)}"`, 'Pause this habit')}</section>`}`;
  }
});
on('habit-month', b => { ui.habitMonth = b.dataset.v; render(); });

/* ---------- changing ---------- */
on('habit-tick', b => {
  const id = b.dataset.id, d = b.dataset.d || today(), h = byId('habits', id); if (!h || d > today()) return;
  /* Emptying a day counted several times can lose taps, so it can be undone. */
  if (H.timesOf(h) > 1 && H.kept(h, d)) change(`${h.name} back to 0`, () => H.tap(byId('habits', id), d)); else commit(() => H.tap(byId('habits', id), d));
  if (b.closest('dialog')) { const box = document.createElement('div'); box.innerHTML = mark(byId('habits', id), d); b.replaceWith(box.firstChild); $(`[data-a=habit-tick][data-id="${CSS.escape(id)}"]`, sheet).focus(); }
});
on('habit-yesterday', () => { const d = addDays(today(), -1); open({ title: 'Yesterday', html: ul(dueOn(d).map(h => `<li>${mark(h, d)}<span class="grow t1">${esc(h.name)}</span></li>`)) }); });
on('habit-pause', b => change('Habit paused', () => H.pause(byId('habits', b.dataset.id), today())));
on('habit-resume', b => commit(() => H.resume(byId('habits', b.dataset.id), today())));

const readCount = v => { const n = Math.round(+v); return n >= 1 && n <= 50 ? n : null; };
function form(h, name) {
  open({
    title: h ? 'Edit habit' : 'New habit', ok: h ? 'Save habit' : 'Add habit', extra: h ? danger('habit-del', h.id) : '',
    html: field('Habit', 'name', h ? h.name : name, `required maxlength="80" placeholder="Read 20 minutes"${h || name ? '' : ' autofocus'}`) + dayPick(h && h.days.length ? h.days : [0, 1, 2, 3, 4, 5, 6]) + field('Times a day', 'count', h ? H.timesOf(h) : 1, 'inputmode="numeric" pattern="[0-9]*"'),
    check: v => !v.name.trim() ? 'Give the habit a name.' : !picked().length ? 'Pick at least one day.' : !readCount(v.count) ? 'Times a day is a number from 1 to 50.' : '',
    save(v) {
      const days = picked(), id = h ? h.id : uid(), n = readCount(v.count);
      commit(() => {
        if (!h) S.habits.push({ id, name: '', days: [], log: {}, made: today() });
        const x = byId('habits', id); x.name = v.name.trim(); H.setDays(x, days.length === 7 ? [] : days, today()); if (n !== H.timesOf(x)) H.recount(x, n);
      });
    }
  });
}
on('habit-new', b => form(null, b.dataset.name || ''));
on('habit-edit', b => form(byId('habits', b.dataset.id)));
on('habit-del', b => { const id = b.dataset.id; close(); go('habits'); change('Habit deleted', () => { S.habits = S.habits.filter(h => h.id !== id); }); });

/* ---------- elsewhere ---------- */
hubRow(30, () => {
  const l = dueOn(today()), n = l.filter(h => H.kept(h, today())).length, best = S.habits.filter(h => !h.off).map(h => [H.streak(h, today()), h.name]).sort((a, b) => b[0] - a[0])[0];
  return { page: 'habits', title: 'Habits', sub: !S.habits.length ? 'One small thing, most days' : best && best[0] > 1 ? `${esc(best[1])}, ${best[0]} days in a row` : l.length ? 'Due today' : 'Nothing planned today', right: l.length ? `${n} of ${l.length}` : '' };
});
finder('Habits', q => S.habits.filter(h => plain(h.name).includes(q)).map(h => ({ title: esc(h.name), sub: h.off ? 'Paused' : daysText(h), go: `data-a="go" data-page="habit" data-id="${esc(h.id)}"` })));
sample((st, { D, T, rnd }) => {
  const make = (id, name, days, miss, extra) => { const h = { id, name, days, log: {}, made: D(-150), ...extra }, n = H.timesOf(h); for (let i = 150; i > 0; i--) if (H.due(h, D(-i)) && rnd(1, 100) > miss) h.log[D(-i)] = n; else if (n > 1) h.log[D(-i)] = 1; return h; };
  st.habits = [make('h-read', 'Read 20 minutes', [], 9), make('h-stretch', 'Stretch', [], 24), make('h-phone', 'No phone in bed', [1, 2, 3, 4, 0], 12), make('h-water', 'Glass of water', [], 18, { count: 3 })];
  st.habits[0].log[T] = 1; st.habits[3].log[T] = 1; delete st.habits[1].log[D(-1)];
});
