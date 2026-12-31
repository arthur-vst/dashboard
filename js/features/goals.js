/* Goals: the year ahead, one page per goal, and a quick way to log. */
import { S, byId, CAT } from '../core/store.js';
import { ui, on, onForm, onInput, page, card, hubRow, finder, sample, go, open, close, sheet, commit, change, toast, render, tick, field, area, select, radios, danger, row, ul, section, link, empty, fold, $, $$ } from '../core/ui.js';
import { esc, dt, iso, today, daysBetween, uid, many, num, plain, parseNum, isDay, clamp } from '../core/util.js';
import { line } from '../core/charts.js';
import * as G from '../logic/goals.js';

const goalOf = id => byId('goals', id), pct = x => Math.round(x * 100) + '%';
const date = d => dt(d, { day: 'numeric', month: 'long', ...(d.slice(0, 4) === today().slice(0, 4) ? {} : { year: 'numeric' }) });
const WORD = { ahead: 'ahead', 'on track': 'on track', behind: 'behind' };
const begun = g => (G.startOf(g) || today()) <= today();
const nextStep = g => g.kind === 'steps' ? g.steps.find(s => !s.done) : null;

/* How far, with a small mark where the straight line would be today. */
function bar(g, p) {
  const e = G.active(g) && begun(g) && g.kind !== 'habit' ? G.expected(g, today()) : null;
  return `<span class="goal-bar" aria-hidden="true"><i style="width:${(p.share || 0) * 100}%"></i>${e !== null && e > 0 && e < 1 ? `<b style="left:${clamp(e * 100, .5, 99.5)}%"></b>` : ''}</span>`;
}
function status(g, p) {
  if (g.done) return 'Finished ' + date(iso(g.done));
  if (!begun(g)) return 'Starts ' + date(G.startOf(g));
  if (p.share >= 1 && g.kind !== 'habit') return 'Reached';
  return p.pace ? WORD[p.pace] : '';
}
/* What one tap can do from a list: +1, an amount, or the next step. */
function quick(g, p) {
  if (!G.active(g)) return '';
  const id = esc(g.id), name = esc(g.title);
  if (g.kind === 'number') return p.share >= 1 ? '' : G.single(g) ? `<button class="btn goal-quick" data-a="goal-one" data-id="${id}" aria-label="Add 1 to ${name}">+1</button>` : `<button class="btn goal-quick" data-a="goal-log" data-id="${id}" aria-label="Log ${name}">Log</button>`;
  return '';
}
function goalRow(g, sub) {
  const p = G.progress(S, g, today()), s = status(g, p);
  return `<li class="goal"><button class="tap grow" data-a="go" data-page="goal" data-id="${esc(g.id)}"><span class="goal-top"><span class="t1">${esc(g.title)}</span><span class="when">${p.share === null ? '' : pct(p.share)}</span></span>${bar(g, p)}<span class="line2">${sub ? sub(p) : esc(p.text) + (s ? (/^[A-Z]/.test(s) ? '. ' : ', ') + s : '')}</span></button>${quick(g, p)}</li>`;
}

/* ---------- Today ---------- */
card(85, () => {
  const l = G.attention(S, today()); if (!l.length) return '';
  return section('Goals', ul(l.map(g => {
    const n = nextStep(g), left = daysBetween(today(), g.by), more = left < 0 ? 'Was due ' + date(g.by) : left <= 14 ? 'Due ' + (left ? date(g.by) : 'today') : (G.secret(S, g) ? '' : esc(G.toCome(g, today()))) || 'Due ' + date(g.by);
    return goalRow(g, p => `${esc(p.text)}. ${more}`) + (n ? `<li class="goal-next">${tick('goal-step', g.id + '|' + n.id, false, 'Done: ' + n.text)}<span class="grow">${esc(n.text)}</span></li>` : '');
  })), link('data-a="go" data-page="goals"', 'All goals'));
});

/* ---------- the year ---------- */
const STARTERS = [['Read 12 books'], ['Run 300 km'], ['Cook 20 new recipes'], ['See 12 films'], ['Finish a project', 'steps'], ['Keep one habit', 'habit']];
page('goals', {
  tab: 'life', up: 'life', name: 'Goals', view() {
    const t = today(), here = t.slice(0, 4), plan = G.planYear(S, t), y = ui.goalYear || plan, years = [...new Set([here, plan, ...S.goals.filter(g => !g.off).map(g => G.yearOf(g, t)).filter(Boolean), y])].sort();
    const open = S.goals.filter(G.active), mine = open.filter(g => G.yearOf(g, t) === y).sort((a, b) => a.by.localeCompare(b.by)), loose = open.filter(g => !g.by), done = S.goals.filter(g => g.done && !g.off && (g.by ? G.yearOf(g, t) : iso(g.done).slice(0, 4)) === y).sort((a, b) => b.done - a.done), off = S.goals.filter(g => g.off), past = y < here;
    return `<div class="head"><h1>Goals</h1>${S.goals.length ? '<button class="btn main" data-a="goal-new">Add</button>' : ''}</div>
      ${years.length > 1 ? `<div class="seg goal-years">${years.map(x => `<button data-a="goal-year" data-id="${x}" aria-pressed="${x === y}">${x}</button>`).join('')}</div>` : ''}
      <p class="soft gap1">${G.yearLine(y, t)}</p>
      ${mine.length ? ul(mine.map(g => goalRow(g)), 'goal-list') : past ? (done.length ? '' : `<p class="soft gap2">No goal was set for ${y}.</p>`) : `<div class="gap2">${empty(`What would make ${y} a good year? Start with one goal you can count.`, `<button class="btn main" data-a="goal-new">Write a goal</button>${STARTERS.map(([n, k]) => `<button class="btn" data-a="goal-new" data-name="${esc(n)}" data-v="${k || 'number'}">${n}</button>`).join('')}`)}</div>`}
      ${loose.length ? section('No date', ul(loose.map(g => goalRow(g)))) : ''}
      ${done.length ? section('Finished', ul(done.map(g => goalRow(g)))) : ''}
      ${off.length ? `<section>${fold('goals-off', `Archived, ${off.length}`, ul(off.map(g => row(`data-a="go" data-page="goal" data-id="${esc(g.id)}"`, esc(g.title), esc(G.progress(S, g, t).text)))))}</section>` : ''}`;
  }
});
on('goal-year', b => { ui.goalYear = b.dataset.id; render(); });

/* ---------- one goal ---------- */
function numberView(g, p) {
  const t = today(), l = G.series(g), hide = G.secret(S, g), start = G.startOf(g), pts = l.map(x => ({ d: x.d, v: x.v })), more = begun(g) && !hide ? G.toCome(g, t) : '', signed = x => (x.by > 0 ? '+' : x.by < 0 ? '\u2212' : '') + G.withUnit(Math.abs(x.by), g.unit);
  if (start && (!l.length || start < l[0].d)) pts.unshift({ d: start, v: g.from || 0 });
  const chart = l.length && !hide ? line({ id: 'goal-' + g.id, points: pts, fmt: v => esc(G.withUnit(v, g.unit)), name: g.title + ' over time', goal: g.target }) : '';
  return `${more && G.active(g) ? `<p class="gap1">${esc(more)}.</p>` : ''}
    ${G.active(g) ? `<div class="row wrap gap2">${G.single(g) ? `<button class="btn main goal-big" data-a="goal-one" data-id="${esc(g.id)}">+1</button><button class="btn goal-big" data-a="goal-log" data-id="${esc(g.id)}">Another amount</button>` : `<button class="btn main goal-big" data-a="goal-log" data-id="${esc(g.id)}">${G.howOf(g) === 'value' ? 'Log where you are' : 'Add an amount'}</button>`}</div>` : ''}
    ${chart ? section('Over time', chart) : ''}
    ${section('History', l.length ? (() => { const rows = l.slice().reverse().map(x => row(`data-a="goal-entry" data-id="${esc(g.id)}" data-d="${x.d}"`, hide ? 'Amount hidden' : G.howOf(g) === 'value' ? esc(G.withUnit(x.v, g.unit)) : esc(signed(x)), dt(x.d, { weekday: 'long', day: 'numeric', month: 'long', ...(x.d.slice(0, 4) === t.slice(0, 4) ? {} : { year: 'numeric' }) }), hide ? '' : G.howOf(g) === 'value' ? (x.by ? esc((x.by > 0 ? '+' : '\u2212') + num(Math.abs(x.by), 2)) : '') : num(x.v, 2))); return ul(rows.slice(0, 8)) + (rows.length > 8 ? fold('goal-log-' + esc(g.id), `${rows.length - 8} earlier`, ul(rows.slice(8))) : ''); })() : '<p class="soft">Nothing logged yet.</p>')}`;
}
function stepsView(g) {
  return section('Steps', `${g.steps.length ? ul(g.steps.map(s => `<li class="${s.done ? 'goal-did' : ''}">${tick('goal-step', g.id + '|' + s.id, s.done, s.text)}<button class="tap row grow" data-a="goal-step-edit" data-id="${esc(g.id)}" data-v="${esc(s.id)}"><span class="grow"><span class="t1">${esc(s.text)}</span>${s.done > 1 ? `<span class="line2">${date(iso(s.done))}</span>` : ''}</span></button></li>`)) : '<p class="soft">Cut the goal into steps you can finish in a week or two.</p>'}
    ${G.active(g) ? `<form data-f="goal-step-add" data-id="${esc(g.id)}" class="row gap1"><input name="text" aria-label="New step" placeholder="Add a step" maxlength="200" enterkeyhint="done" autocomplete="off" class="grow"><button class="btn">Add</button></form>` : ''}`);
}
function habitView(g) {
  const h = byId('habits', g.habit);
  return section('Habit', h ? ul([row(`data-a="go" data-page="habit" data-id="${esc(h.id)}"`, esc(h.name), h.off ? 'Paused' : 'Ticking it on Today is all this needs')]) : `<p class="soft">The habit this goal followed was deleted. Edit the goal to choose another.</p>`);
}
page('goal', {
  tab: 'life', up: 'goals', name: 'Goals', view({ id }) {
    const g = goalOf(id); if (!g) return '<h1>Goal</h1><p class="soft gap1">This goal no longer exists.</p>';
    const p = G.progress(S, g, today()), s = status(g, p), left = g.by ? daysBetween(today(), g.by) : null, full = p.share >= 1 && g.kind !== 'habit' || g.by && left < 0, now = G.valueOf(g), long = g.kind === 'number' && G.howOf(g) === 'value' && !G.secret(S, g);
    const due = g.by && !g.done ? `${left < 0 ? 'Was due' : 'Due'} ${date(g.by)}${left > 0 ? `, ${many(left, 'day')} left` : left === 0 ? ', today' : ''}` : '';
    return `<div class="head"><h1>${esc(g.title)}</h1><button class="link edit-link" data-a="goal-edit" data-id="${esc(id)}">Edit</button></div>
      <p class="hero gap2">${long ? esc(G.withUnit(now, g.unit)) : p.share === null ? 'No data' : pct(p.share)}</p>
      <p class="gap1">${long ? esc(`From ${G.withUnit(g.from || 0, g.unit)}, aiming for ${G.withUnit(g.target, g.unit)}`) : esc(p.text)}${s ? (/^[A-Z]/.test(s) ? '. ' : ', ') + s : ''}</p>${p.share === null ? '' : bar(g, p)}
      <p class="soft small goal-due">${[g.off ? 'Archived' : '', due, g.kind === 'habit' ? `Aiming for ${g.target || 80}% of days` : ''].filter(Boolean).join('. ')}</p>
      ${g.why ? `<p class="pre gap1 goal-why">${esc(g.why)}</p>` : ''}
      ${full && G.active(g) ? `<div class="gap2"><button class="btn main goal-big" data-a="goal-done" data-id="${esc(id)}">Finish this goal</button></div>` : ''}
      ${g.kind === 'number' ? numberView(g, p) : g.kind === 'steps' ? stepsView(g) : habitView(g)}
      <section class="row wrap">${g.off ? `<button class="btn" data-a="goal-back" data-id="${esc(id)}">Bring back</button>` : g.done ? `<button class="btn" data-a="goal-back" data-id="${esc(id)}">Reopen</button><button class="btn" data-a="goal-off" data-id="${esc(id)}">Archive</button>` : `${full ? '' : `<button class="btn" data-a="goal-done" data-id="${esc(id)}">Finish</button>`}<button class="btn" data-a="goal-off" data-id="${esc(id)}">Archive</button>`}</section>`;
  }
});

/* ---------- logging ---------- */
function log(id, d, v) {
  const g = goalOf(id), after = structuredClone(g); G.logTo(after, d, v);
  const reached = G.progress(S, g, today()).share < 1 && G.progress(S, after, today()).share >= 1;
  change(reached ? 'You reached your goal' : G.secret(S, g) ? 'Logged' : G.withUnit(v, g.unit) + (G.howOf(g) === 'value' ? ' logged' : ' added'), () => G.logTo(goalOf(id), d, v));
}
on('goal-one', b => log(b.dataset.id, today(), 1));
const KEEPS = 'placeholder="Hidden, empty keeps it"';
const readAmount = (g, v) => { const n = parseNum(v); return n === null || G.howOf(g) === 'add' && n <= 0 ? null : n; };
const badLog = (g, v) => readAmount(g, v.v) === null ? 'Enter a number.' : !isDay(v.d) ? 'Pick a day.' : v.d > today() ? 'That day has not come yet.' : '';
on('goal-log', b => {
  const id = b.dataset.id, g = goalOf(id), value = G.howOf(g) === 'value', again = value || G.secret(S, g) ? [] : G.recent(g);
  open({
    title: g.title, ok: 'Log it', html: field((value ? 'Where you are now' : 'How much') + (g.unit ? ', ' + esc(g.unit) : ''), 'v', '', `inputmode="decimal" autocomplete="off" autofocus placeholder="${value && !G.secret(S, g) ? num(G.valueOf(g), 2) : ''}"`)
      + (again.length ? `<div class="f"><span>Log again</span><div class="chips">${again.map(v => `<button type="button" class="chip" data-a="goal-amount" data-id="${esc(id)}" data-v="${v}">${esc(G.withUnit(v, g.unit))}</button>`).join('')}</div></div>` : '') + field('Day', 'd', today(), `type="date" max="${today()}"`),
    check: v => badLog(goalOf(id), v), save: v => log(id, v.d, readAmount(goalOf(id), v.v))
  });
});
on('goal-amount', b => { const d = $('[name=d]', sheet).value, id = b.dataset.id, v = +b.dataset.v; close(); log(id, isDay(d) && d <= today() ? d : today(), v); });
on('goal-entry', b => {
  const id = b.dataset.id, was = b.dataset.d, g = goalOf(id), x = g.log.find(l => l.d === was), hide = G.secret(S, g), full = v => hide && !v.v.trim() ? { ...v, v: String(x.v) } : v;
  open({
    title: 'Edit log', ok: 'Save', extra: `<button type="button" class="btn danger" data-a="goal-entry-del" data-id="${esc(id)}" data-d="${was}">Delete</button>`,
    html: field(esc(g.unit || 'Amount'), 'v', hide ? '' : String(x.v), `inputmode="decimal" autocomplete="off" ${hide ? KEEPS : ''}`) + field('Day', 'd', was, `type="date" max="${today()}"`),
    check: v => badLog(goalOf(id), full(v)), save: v => change('Log changed', () => { const o = goalOf(id); v = full(v); o.log = o.log.filter(l => l.d !== was); G.logTo(o, v.d, readAmount(o, v.v)); })
  });
});
on('goal-entry-del', b => { const { id, d } = b.dataset; close(); change('Log deleted', () => { const g = goalOf(id); g.log = g.log.filter(l => l.d !== d); }); });

/* ---------- steps ---------- */
on('goal-step', b => {
  const [id, sid] = b.dataset.id.split('|'), step = () => goalOf(id).steps.find(s => s.id === sid);
  if (step().done) return commit(() => { step().done = null; });
  change(goalOf(id).steps.filter(s => !s.done).length === 1 ? 'Every step is done' : 'Step done', () => { step().done = Date.now(); });
});
onForm('goal-step-add', (v, f) => {
  const id = f.dataset.id, text = v.text.trim(); if (!text) return;
  commit(() => goalOf(id).steps.push({ id: uid(), text, done: null }));
  const i = $('[data-f=goal-step-add] input'); if (i) i.focus({ preventScroll: true });
});
on('goal-step-edit', b => {
  const { id, v: sid } = b.dataset, s = goalOf(id).steps.find(x => x.id === sid), i = goalOf(id).steps.indexOf(s), last = goalOf(id).steps.length - 1;
  open({
    title: 'Edit step', ok: 'Save', html: field('Step', 'text', s.text, 'maxlength="200"') + (last ? `<div class="chips gap1">${i ? `<button type="button" class="chip" data-a="goal-step-move" data-id="${esc(id)}" data-v="${esc(sid)}" data-by="-1">Move up</button>` : ''}${i < last ? `<button type="button" class="chip" data-a="goal-step-move" data-id="${esc(id)}" data-v="${esc(sid)}" data-by="1">Move down</button>` : ''}</div>` : ''),
    extra: `<button type="button" class="btn danger" data-a="goal-step-del" data-id="${esc(id)}" data-v="${esc(sid)}">Delete</button>`,
    check: v => v.text.trim() ? '' : 'Write the step, or delete it.', save: v => commit(() => { goalOf(id).steps.find(x => x.id === sid).text = v.text.trim(); })
  });
});
on('goal-step-del', b => { const { id, v } = b.dataset; close(); change('Step deleted', () => { const g = goalOf(id); g.steps = g.steps.filter(s => s.id !== v); }); });
on('goal-step-move', b => { const { id, v, by } = b.dataset; close(); commit(() => { const l = goalOf(id).steps, i = l.findIndex(s => s.id === v), j = i + +by; if (l[j]) [l[i], l[j]] = [l[j], l[i]]; }); });

/* ---------- finishing and removing ---------- */
on('goal-done', b => { const id = b.dataset.id; change('Goal finished', () => { goalOf(id).done = Date.now(); }); });
on('goal-off', b => { const id = b.dataset.id; change('Goal archived', () => { goalOf(id).off = true; }); });
on('goal-back', b => { const id = b.dataset.id; commit(() => { const g = goalOf(id); if (g.off) delete g.off; else g.done = null; }); });
on('goal-del', b => { const id = b.dataset.id; close(); go('goals'); change('Goal deleted', () => { S.goals = S.goals.filter(g => g.id !== id); }); });

/* ---------- writing one ---------- */
/* Shows the fields of the chosen kind, and fills in the number found in the title until the person changes it. */
function arrange() {
  const f = $('form', sheet), kind = f.elements.kind.value, how = f.elements.how.value;
  $$('[data-kind]', f).forEach(x => { x.hidden = x.dataset.kind !== kind; });
  $('[data-from] span', f).textContent = how === 'value' ? 'Where you are now' : 'Starting from';
}
const touched = new Set();
onInput('goal-form', t => {
  const f = $('form', sheet), el = f.elements; if (t.name) touched.add(t.name);
  if (t.name === 'title' && el.kind.value === 'number') {
    const r = G.readTitle(t.value);
    if (!touched.has('target')) el.target.value = r ? num(r.target, 2).replace(/,/g, '') : '';
    if (!touched.has('unit')) el.unit.value = r ? r.unit : '';
    if (!touched.has('how')) { const how = r ? r.how : 'add'; el.how.value = how; $$('[data-how] button', f).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === how)); }
    if (!touched.has('from')) el.from.value = el.how.value === 'add' ? '0' : /^k/i.test(el.unit.value) && S.weights.length ? String(S.weights[S.weights.length - 1].kg) : '';
  }
  arrange();
});
function form(g, title = '', kind = 'number') {
  const t = today(), y = G.newYear(ui.goalYear || G.planYear(S, t), t), auto = G.readTitle(title), x = g || { title, kind, unit: auto ? auto.unit : '', from: 0, target: auto ? auto.target : '', how: 'add', by: y + '-12-31', made: G.nextStart(t, y), why: '', cat: 'perso' };
  const habits = Object.fromEntries([...S.habits.map(h => [h.id, h.name]), ...(g ? [] : [['new', 'A new habit, every day']])]), how = g ? G.howOf(g) : 'add', plainNum = n => n === '' || n === undefined || n === null ? '' : String(n);
  const hide = !!g && G.secret(S, g), kept = (typed, was) => hide && !typed.trim() ? was : parseNum(typed);
  /* A title that is only reworded must not change the numbers of a goal under way. */
  touched.clear(); if (g) for (const k of ['target', 'unit', 'how', 'from']) touched.add(k);
  open({
    title: g ? 'Edit goal' : 'New goal', ok: g ? 'Save goal' : 'Add goal', extra: g ? danger('goal-del', g.id) : '',
    html: `<div data-i="goal-form">${field('Goal', 'title', x.title, `required maxlength="120" autocomplete="off" placeholder="Read 24 books"${title || g ? '' : ' autofocus'}`)}
      ${g ? `<input type="hidden" name="kind" value="${g.kind}">` : `<div class="f"><span>Measured by</span>${radios(x.kind, { number: 'A number', steps: 'Steps', habit: 'A habit' }, 'kind')}</div>`}
      <div data-kind="number"><div class="two">${field('Reach', 'target', hide ? '' : plainNum(x.target), `inputmode="decimal" autocomplete="off" ${hide ? KEEPS : 'placeholder="24"'}`)}${field('Of what', 'unit', x.unit, 'autocomplete="off" autocapitalize="none" maxlength="20" placeholder="books"')}</div></div>
      <div data-kind="steps">${g ? '' : area('Steps, one per line', 'steps', '', 'rows="4" placeholder="You can add them later"')}</div>
      <div data-kind="habit">${select('Habit', 'habit', x.habit, habits)}${field('Share of days to keep, %', 'keep', g && g.kind === 'habit' ? g.target || 80 : 80, 'inputmode="numeric"')}</div>
      <div class="two goal-dates">${field('From', 'made', x.made || '', 'type="date"')}${field('By', 'by', x.by || '', 'type="date"')}</div>
      <div data-kind="number"><div class="f" data-how><span>You will log</span>${radios(how, { add: 'What you add', value: 'Where you are' }, 'how')}</div><div data-from>${field('Starting from', 'from', hide ? '' : plainNum(x.from), `inputmode="decimal" autocomplete="off" ${hide ? KEEPS : ''}`)}</div></div>
      ${area('Why it matters', 'why', x.why, 'rows="2" maxlength="1000"')}
      <div class="f"><span>Category</span>${radios(CAT[x.cat] ? x.cat : 'perso', CAT, 'cat')}</div></div>`,
    check(v) {
      if (!v.title.trim()) return 'Give the goal a name.';
      if (v.kind === 'number') {
        const a = kept(v.target, g && g.target), b = hide ? kept(v.from, g.from) : v.from.trim() ? parseNum(v.from) : v.how === 'value' ? null : 0;
        if (a === null) return 'Enter the number you want to reach.';
        if (b === null) return 'Enter where you are now, so there is something to compare with.';
        if (a === b) return 'The start and the goal are the same number.';
      }
      if (v.kind === 'habit') { const k = parseNum(v.keep); if (k === null || k < 1 || k > 100) return 'The share is a number from 1 to 100.'; if (!v.habit) return 'Add a habit first.'; }
      if (v.by && v.made && v.by < v.made) return 'The end is before the start.';
      return '';
    },
    save(v) {
      const id = g ? g.id : uid();
      commit(() => {
        if (!g) S.goals.push({ id, kind: v.kind, unit: '', from: 0, target: null, log: [], steps: [], habit: null, done: null });
        const o = goalOf(id); Object.assign(o, { title: v.title.trim(), why: v.why.trim(), cat: v.cat, by: isDay(v.by) ? v.by : null, made: isDay(v.made) ? v.made : today() });
        if (o.kind === 'number') Object.assign(o, { unit: v.unit.trim(), target: kept(v.target, o.target), from: kept(v.from, o.from) || 0, how: v.how });
        if (o.kind === 'steps' && !g) o.steps = v.steps.split('\n').map(s => s.trim()).filter(Boolean).map(text => ({ id: uid(), text, done: null }));
        if (o.kind === 'habit') { o.target = parseNum(v.keep); if (v.habit === 'new') { o.habit = uid(); S.habits.push({ id: o.habit, name: o.title, days: [], log: {}, made: today() }); } else o.habit = v.habit; }
      });
      if (!g) { if (v.by) ui.goalYear = v.by.slice(0, 4); render(); toast('Goal added'); }
    }
  });
  arrange();
}
on('goal-new', b => form(null, b.dataset.name || '', b.dataset.v || 'number'));
on('goal-edit', b => form(goalOf(b.dataset.id)));

/* ---------- elsewhere ---------- */
hubRow(20, () => {
  const t = today(), l = S.goals.filter(G.active), y = G.planYear(S, t); if (!l.length) return { page: 'goals', title: 'Goals', sub: `Choose what matters in ${y}`, right: '' };
  const ps = l.map(g => [g, G.progress(S, g, t)]), ok = ps.filter(x => x[1].pace && x[1].pace !== 'behind').length, paced = ps.filter(x => x[1].pace).length, lead = ps.slice().sort((a, b) => (b[1].share || 0) - (a[1].share || 0))[0];
  return { page: 'goals', title: 'Goals', sub: paced ? `${ok} of ${paced} on track` : `${esc(lead[0].title)}, ${esc(lead[1].text)}`, right: String(l.length) };
});
finder('Goals', q => S.goals.filter(g => plain([g.title, g.why, ...g.steps.map(s => s.text)].join(' ')).includes(q)).map(g => ({ title: esc(g.title), sub: esc(G.progress(S, g, today()).text), go: `data-a="go" data-page="goal" data-id="${esc(g.id)}"` })));
sample((st, { T, D, at, rnd }) => {
  const y = +T.slice(0, 4), by = (T.slice(5) > '10-31' ? y + 1 : y) + '-12-31', made = D(-150), base = { why: '', cat: 'perso', by, made, unit: '', from: 0, target: null, log: [], steps: [], habit: null, done: null };
  const books = [138, 117, 101, 76, 58, 39, 21, 6].map(i => ({ d: D(-i), v: 1 })), weight = []; let kg = 77;
  for (let i = 148; i > 0; i -= rnd(5, 9)) { kg -= rnd(-3, 6) / 10; weight.push({ d: D(-i), v: Math.round(kg * 10) / 10 }); }
  const s = (id, text, ago) => ({ id, text, done: ago ? at(D(-ago), 18) : null });
  st.goals = [
    { ...base, id: 'g-read', title: 'Read 24 books', kind: 'number', unit: 'books', target: 24, how: 'add', why: 'Evenings feel longer with a book than with a phone.', log: books },
    { ...base, id: 'g-weight', title: 'Get to 72 kg', kind: 'number', unit: 'kg', from: 77, target: 72, how: 'value', log: weight },
    { ...base, id: 'g-film', title: 'Finish the short film', cat: 'travail', kind: 'steps', by: D(45), why: 'Something of my own, start to finish.', steps: [s('f1', 'Write one page', 120), s('f2', 'Build the clay set', 64), s('f3', 'Film the night scene'), s('f4', 'Record the sound'), s('f5', 'Edit and share it')] },
    { ...base, id: 'g-stretch', title: 'Stretch most days', kind: 'habit', habit: 'h-stretch', target: 75 }
  ];
});
