/* The week, the month and the year in plain numbers, what went together, and the Sunday ritual. */
import { S, byId } from '../core/store.js';
import { on, onForm, page, hubRow, card, commit, change, go, stay, share, toast, extrasOn, tick, seg, iconBtn, ul, section, fold, empty, esc, ui, $ } from '../core/ui.js';
import { today, addDays, day, dt, dur, num, many, near, longDay, shortDay, toTime } from '../core/util.js';
import { parseQuick, nextDate } from '../core/parse.js';
import { dayItems, finishTask } from '../core/plan.js';
import { moved } from '../logic/notes.js';
import * as R from '../logic/review.js';

const VIEWS = { week: 'Week', month: 'Month', year: 'Year' };
/* On a Monday the week that just ended is the one to look at. */
const shown = at => { const view = VIEWS[at.view] ? at.view : 'week', n = Number.isInteger(at.n) ? Math.min(0, at.n) : view === 'week' && day(today()).getDay() === 1 ? -1 : 0; return { ...R.period(view, n, today()), n }; };
const cell = r => `<tr><td>${r.label}${r.sub ? `<span class="line2">${r.sub}</span>` : ''}</td><td>${r.value === null ? '<span class="soft">No data</span>' : r.value}${r.change ? `<span class="line2${r.change.up === null ? '' : r.change.up ? ' up' : ' down'}">${r.change.text}</span>` : ''}</td></tr>`;

page('review', {
  tab: 'life', up: 'life', name: 'Review', view: at => {
    const p = shown(at), t = today(), first = R.firstDay(S), rows = R.rows(S, p, t), any = rows.some(r => r.value !== null), best = p.view === 'week' ? [] : R.highlights(S, p.a, p.z, t), ms = p.view === 'year' ? R.months(S, p.a.slice(0, 4), t) : [];
    return `<div class="head"><h1>Review</h1>${any ? iconBtn('share', 'Share this recap', 'data-a="review-share"') : ''}</div>${seg('review-view', VIEWS, p.view)}
    <div class="review-when gap2">${iconBtn('left', 'The one before', `data-a="review-move" data-v="-1" ${first && p.a > first ? '' : 'disabled'}`)}<div><h2>${p.title}</h2>${p.dates ? `<p class="soft small">${p.dates}</p>` : ''}</div>${iconBtn('right', 'The one after', `data-a="review-move" data-v="1" ${p.n < 0 ? '' : 'disabled'}`)}</div>
    ${any ? `<table class="review-table gap1">${rows.map(cell).join('')}</table>${rows.some(r => r.change) ? `<p class="soft small gap1">Changes are against ${p.against}.</p>` : ''}` : `<div class="gap1">${empty(first ? 'Nothing was recorded here.' : 'Finish a note, keep a habit or log a night, and your week adds up here.', '<button class="btn main" data-a="go" data-page="today">Go to Today</button>')}</div>`}
    ${best.length ? section('Worth remembering', ul(best.map(x => `<li><span class="grow"><span class="line2">${x[0]}</span><span class="t1">${esc(x[1])}</span></span></li>`))) : ''}
    ${ms.length ? section('Month by month', `<table class="review-months"><tr><th scope="col">Month</th><th scope="col">Notes</th><th scope="col">Workouts</th><th scope="col">Sleep</th></tr>${ms.map(m => `<tr><td>${dt(m.a, { month: 'short' })}</td><td>${m.done ?? '–'}</td><td>${m.workouts ?? '–'}</td><td>${m.sleep ? dur(m.sleep.avg) : '–'}</td></tr>`).join('')}</table>`) : ''}
    ${section('Prepare next week', `<p class="soft">${S.settings.ritual >= R.weekAhead(t) ? 'Done for the week of ' + shortDay(R.weekAhead(t)) + '.' : 'Clear what is late, choose three notes that matter, look at the calendar. A few minutes.'}</p><button class="btn ${S.settings.ritual >= R.weekAhead(t) ? '' : 'main'} gap1" data-a="go" data-page="ritual">${S.settings.ritual >= R.weekAhead(t) ? 'Go through it again' : 'Start'}</button>`)}
    ${together(t)}`;
  }
});
function together(t) {
  const l = R.patterns(S, t), clear = l.filter(p => p.state === 'clear'), rest = l.filter(p => p.state !== 'clear');
  return section('What went together', `${clear.length ? ul(clear.map(p => `<li><span class="grow"><span class="t1">${p.lead}</span><span class="line2">${p.text}</span></span></li>`)) : `<p class="soft">No clear pattern yet. Each one needs at least ${R.ENOUGH} days of both kinds.</p>`}
    ${rest.length ? fold('review-rest', clear.length ? 'Not clear yet' : 'What Desk is looking at', ul(rest.map(p => `<li><span class="grow"><span class="t1">${p.title}</span><span class="line2">${p.state === 'unclear' ? 'No clear difference. ' : ''}${p.text}</span></span></li>`))) : ''}
    ${clear.length ? '<p class="soft small gap1">These happened on the same days. That does not say one caused the other.</p>' : ''}`);
}
on('review-view', b => stay({ view: b.dataset.id, n: undefined }));
on('review-move', b => stay({ n: Math.min(0, shown(ui.at).n + +b.dataset.v) }));
on('review-share', () => { const p = shown(ui.at); share('My ' + p.view, R.asText(S, p, today())); });

/* ---------- the ritual ---------- */
const STEPS = ['Clear what is late', 'Choose three notes that matter', 'Look at the week'];
page('ritual', {
  tab: 'life', up: 'review', name: 'Next week', view: at => {
    const n = Math.min(2, Math.max(0, at.step || 0)), from = R.weekAhead(today());
    return `<p class="soft small">Step ${n + 1} of 3</p><h1>${STEPS[n]}</h1>${[stepLate, stepChoose, stepWeek][n](from)}
    <div class="row gap2">${n ? `<button class="btn" data-a="ritual-step" data-v="${n - 1}">Back</button>` : ''}${n < 2 ? `<button class="btn grow ${n === 0 && R.lateNotes(S, today()).length ? '' : 'main'}" data-a="ritual-step" data-v="${n + 1}">${n === 0 && R.lateNotes(S, today()).length ? 'Leave the rest' : 'Next'}</button>` : '<button class="btn main grow" data-a="ritual-end">My week is ready</button>'}</div>`;
  }
});
function stepLate(from) {
  const l = R.lateNotes(S, today()), t = l[0]; if (!t) return '<p class="soft gap1">Nothing is late.</p>';
  const b = (v, text, cls = '') => `<button class="btn ${cls}" data-a="ritual-late" data-v="${v}" data-id="${esc(t.id)}">${text}</button>`;
  return `<p class="soft gap1">${l.length === 1 ? 'One late note' : l.length + ' late notes'}</p><div class="panel gap1 ritual-note"><h2>${esc(t.text)}</h2><p class="soft small">Planned for ${near(t.date).replace('Yesterday', 'yesterday')}</p>
    <div class="ritual-ways gap1">${b('today', 'Do it today', 'main')}${b('week', from === today() ? 'Tomorrow' : 'Next week')}${t.every ? '' : b('any', 'Some day')}${b('done', 'Already done')}${t.every ? b('skip', 'Skip this time') : b('drop', 'Drop it', 'danger')}</div></div>`;
}
on('ritual-late', b => {
  const id = b.dataset.id, t = byId('tasks', id), v = b.dataset.v, T = today(), from = R.weekAhead(T); if (!t) return;
  if (v === 'done') return change('Note finished', () => { finishTask(S, t); });
  const said = { today: 'Moved to today', week: from === T ? 'Moved to tomorrow' : 'Moved to ' + longDay(from), any: 'Kept without a date', drop: 'Note dropped', skip: 'Skipped this time' }[v];
  change(said, () => {
    if (v === 'drop') { S.tasks = S.tasks.filter(x => x.id !== id); return; }
    /* moved() keeps the rhythm of a repeating note. */
    if (v !== 'skip') Object.assign(t, moved(t, v === 'today' ? T : v === 'any' ? null : from === T ? addDays(T, 1) : from));
    else { t.slot = null; let d = t.date; for (let i = 0; d <= T && i < 4000; i++) d = nextDate(t.every, d); t.date = d; }
  });
});
/* What a note was before it was chosen, so choosing by mistake leaves no trace. */
const before = new Map();
function stepChoose(from) {
  const l = R.choices(S, from), n = R.chosen(S, from).length, z = addDays(from, 6);
  return `<p class="soft gap1">For ${shortDay(from)} to ${shortDay(z)}. ${n === 0 ? 'None chosen yet.' : n > 3 ? `${n} are marked important. Three is plenty.` : `${n} of 3 chosen.`}</p>
    ${l.length ? ul(l.map(t => { const on = R.chosen(S, from).includes(t); return `<li>${tick('ritual-pick', t.id, on, t.text)}<span class="grow"><span class="t1">${esc(t.text)}</span><span class="line2">${t.date ? (t.date < today() ? 'Late, from ' + near(t.date).replace(/^Y/, 'y') : near(t.date)) + (t.time ? ' at ' + t.time : '') : 'Any time'}</span></span></li>`; }), 'gap1') : '<p class="gap1">No open notes. Write what would make it a good week.</p>'}
    <form class="row gap1" data-f="ritual-add"><input name="text" aria-label="Something else that matters" placeholder="Something else" autocomplete="off" enterkeyhint="done"><button class="btn">Add</button></form>`;
}
const full = from => { if (R.chosen(S, from).length < 3) return false; toast('Three is enough. Untick one first.'); return true; };
on('ritual-pick', b => {
  const from = R.weekAhead(today()), t = byId('tasks', b.dataset.id); if (!t) return;
  if (R.chosen(S, from).includes(t)) return commit(() => { Object.assign(t, before.get(t.id) || { imp: false }); before.delete(t.id); });
  if (full(from)) return;
  commit(() => { before.set(t.id, { imp: t.imp, date: t.date, slot: t.slot, every: t.every }); if (!t.date || t.date < from) Object.assign(t, moved(t, from)); t.imp = true; });
});
onForm('ritual-add', (v, form) => {
  const from = R.weekAhead(today()); if (!v.text.trim()) return $('input', form).focus(); if (full(from)) return;
  commit(() => { const t = parseQuick(v.text, today()); t.imp = true; if (!t.date) t.date = from; S.tasks.push(t); });
});
function stepWeek(from) {
  const three = R.chosen(S, from), days = [0, 1, 2, 3, 4, 5, 6].map(i => addDays(from, i));
  const line = i => `<span class="ritual-item"><span class="soft">${i.from !== null && i.from !== undefined ? toTime(i.from) : 'All day'}</span><span>${esc(i.title)}</span></span>`;
  return `${three.length ? `<p class="gap1">What matters: ${three.map(t => esc(t.text)).join(', ')}.</p>` : ''}
    <ul class="list gap1">${days.map(d => { const l = [...extrasOn(d), ...dayItems(S, d)]; return `<li class="ritual-day"><span class="ritual-date"><b>${dt(d, { weekday: 'short' })}</b> <span class="soft">${+d.slice(8)}</span></span><span class="grow">${l.length ? l.map(line).join('') : '<span class="soft">Free</span>'}</span></li>`; }).join('')}</ul>`;
}
on('ritual-step', b => { stay({ step: +b.dataset.v }); scrollTo(0, 0); });
on('ritual-end', () => { before.clear(); commit(() => { S.settings.ritual = R.weekAhead(today()); }); go('review'); toast('Your week is ready'); });

/* ---------- elsewhere in Desk ---------- */
hubRow(70, () => { const p = R.period('week', 0, today()), n = R.numbers(S, p.a, p.z, today()); return { page: 'review', title: 'Review', sub: n.done ? `${many(n.done, 'note')} finished this week` : 'Your week in numbers' }; });
card(100, () => {
  const t = today(), w = day(t).getDay(); if (w > 1 || S.settings.ritual >= R.weekAhead(t) || !R.firstDay(S)) return '';
  const late = R.lateNotes(S, t).length;
  return section('', ul([`<li><button class="tap row grow" data-a="go" data-page="review"><span class="grow"><span class="t1">Review your week</span><span class="line2">${late ? many(late, 'late note') + ' to clear, then next week' : 'And prepare the next one'}</span></span><i class="chev" aria-hidden="true"></i></button></li>`]));
});
