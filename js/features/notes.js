/* Notes: writing them down, the wall, the edit sheet, moving and finishing. */
import { S, CAT, byId, demo } from '../core/store.js';
import { $, $$, on, onForm, onInput, page, finder, ui, render, change, commit, open, close, sheet, field, area, check, radios, dayPick, picked, danger, tick, svg, link, section, ul, fold, seg, catChips, ics, share, shareFile, toast } from '../core/ui.js';
import { esc, today, day, dt, many, toMin, uid } from '../core/util.js';
import { finishTask } from '../core/plan.js';
import * as N from '../logic/notes.js';
import { startFocus } from './focus.js';

/* ---------- writing one down ---------- */
/* What is being typed survives a redraw, and Safari reloading a window it had put away. One draft per day, and one without a day. */
const drafts = (() => { try { return JSON.parse(sessionStorage.getItem('desk.drafts')) || {}; } catch (e) { return {}; } })();
const keepDrafts = () => { if (!demo) try { sessionStorage.setItem('desk.drafts', JSON.stringify(drafts)); } catch (e) { /* only until the page is closed */ } };
const how = d => ({ today: today(), on: d || null, cat: ui.filter });
const facts = t => [...N.when(t, today()), CAT[t.cat], t.imp ? 'important' : ''].filter(Boolean).join(', ');
function look(text, d) {
  const l = N.readLines(text, how(d)), more = l.length - 4;
  return l.slice(0, more > 0 ? 3 : 4).map(t => `<span><b>${esc(t.text)}</b> ${esc(facts(t))}</span>`).join('') + (more > 0 ? `<span>and ${more + 1} more</span>` : '');
}
/* The one-line form, one note per line. `d` is the day for notes that do not name one. */
export function capture(placeholder, d) {
  const key = d || '', text = drafts[key] || '', rows = text.split('\n').reduce((n, l) => n + 1 + Math.floor(l.length / 26), 0);
  return `<form class="cap gap2" data-f="capture" data-date="${esc(key)}"><div class="row"><textarea class="grow" name="q" rows="${rows}" data-i="cap-look" aria-label="New note" aria-describedby="cap${esc(key)}" placeholder="${esc(placeholder || 'New note')}" autocomplete="off">${esc(text)}</textarea><button class="btn main">Add</button></div><p class="cap-look" id="cap${esc(key)}">${look(text, d)}</p></form>`;
}
onInput('cap-look', el => { const f = el.closest('form'); drafts[f.dataset.date] = el.value; keepDrafts(); $('.cap-look', f).innerHTML = look(el.value, f.dataset.date); });
onForm('capture', (v, f) => {
  const add = N.readLines(v.q, how(f.dataset.date)), t = add[0];
  if (!t) { $('textarea', f).focus(); return; }
  delete drafts[f.dataset.date]; keepDrafts();
  change(add.length > 1 ? many(add.length, 'note') + ' added' : `Added: ${t.text}${t.date ? ', ' + N.nearLow(t.date, today()) : ''}${t.time ? ' at ' + t.time : ''}`, () => S.tasks.push(...add));
});
on('note-write', () => $('.cap textarea').focus());

/* ---------- one note, as a post-it and as a row ---------- */
const steps = t => t.subs.length ? `${t.subs.filter(x => x.done).length} of ${many(t.subs.length, 'step')}` : '';
/* Under its heading a note need not say "Today" or "No day" again. A length stays on one line. */
const short = t => { const [d, ...l] = N.when(t, today()), x = d === 'No day' ? '' : t.pin ? d : d.replace(/^Today(?: at |, |$)/, ''); return [x && x[0].toUpperCase() + x.slice(1), ...l.map(y => y.replace(/ (?=h\b|min\b|\d)/g, '\u00a0'))]; };
const meta = t => t.done ? 'Done ' + dt(t.done, { day: 'numeric', month: 'short' }) : [...short(t), steps(t)].filter(Boolean).join(', ');
const kind = t => CAT[t.cat] + (t.imp ? ', important' : '');
const doneTick = t => tick('done', t.id, t.done, (t.done ? 'Open again: ' : 'Done: ') + t.text);
const mover = t => t.done ? '' : `<button class="link note-move" data-a="note-move" data-id="${esc(t.id)}" aria-label="Move ${esc(t.text)} to another day">Move</button>`;
function postIt(t) {
  const next = !t.done && t.subs.find(x => !x.done);
  return `<div class="note${t.done ? ' done' : ''}"><div class="note-top">${doneTick(t)}${mover(t)}</div><button class="t" data-a="edit" data-id="${esc(t.id)}">${esc(t.text)}<small>${esc(kind(t))}<br>${esc(meta(t))}</small></button>${next ? `<div class="note-step"><button class="tick" data-a="sub-done" data-id="${esc(t.id)}" data-v="${esc(next.id)}" aria-pressed="false" aria-label="Done: ${esc(next.text)}"><i></i></button><span>${esc(next.text)}</span></div>` : ''}</div>`;
}
/* A list row, also used by other pages. */
export const noteRow = t => `<li class="note-row${t.done ? ' done' : ''}">${doneTick(t)}<button class="tap grow" data-a="edit" data-id="${esc(t.id)}"><span class="t1">${esc(t.text)}</span><span class="line2">${esc(meta(t) + ', ' + kind(t))}</span></button>${mover(t)}</li>`;

/* ---------- the page ---------- */
const NAMES = { pinned: 'Pinned', today: 'Today', wait: 'Waiting until tomorrow', ahead: 'Coming up', any: 'Any time' };
page('notes', {
  tab: 'notes', name: 'Notes', view: () => {
    const g = N.groups(S, { today: today(), energy: S.energy[today()] ?? 100, cat: ui.filter }), asList = ui.notesView === 'list', done = g.done.slice(0, 30);
    const some = l => asList ? ul(l.map(noteRow)) : `<div class="wall">${l.map(postIt).join('')}</div>`, shown = Object.keys(NAMES).filter(k => g[k].length);
    const none = ui.filter ? `<section><p class="soft">No open notes in ${CAT[ui.filter]}.</p>${link(`data-a="filter" data-id="${ui.filter}"`, 'Show all notes')}</section>`
      : `<section class="panel"><p>${S.tasks.length ? 'Nothing left to do.' : 'This is where your paper notes go.'} Type what is on your mind, one note per line. Desk reads the day and time from your words.</p><button class="btn main gap1" data-a="note-write">Write a note</button></section>`;
    return `<div class="head note-head"><h1>Notes</h1>${S.tasks.length ? seg('note-view', { wall: 'Wall', list: 'List' }, asList ? 'list' : 'wall') : ''}</div>${capture('gym tomorrow 6pm')}
    <p class="soft small gap1">Add ! if it matters, or #travail to file it.</p>${S.tasks.length ? catChips() : ''}
    ${shown.map(k => section(NAMES[k], some(g[k]))).join('') || none}
    ${done.length ? section('', fold('notes-done', g.done.length > 30 ? 'Finished, the last 30' : `Finished (${g.done.length})`, some(done))) : ''}`;
  }
});
on('note-view', b => { ui.notesView = b.dataset.id; render(); });
finder('Notes', q => N.find(S, q).map(t => ({ title: esc(t.text), sub: esc((t.done ? meta(t) : N.when(t, today()).join(', ')) + ', ' + CAT[t.cat]), go: `data-a="edit" data-id="${esc(t.id)}"` })));

/* ---------- finishing and moving ---------- */
on('done', b => {
  const id = b.dataset.id, t = byId('tasks', id); if (!t) return;
  if (t.done) change('Open again: ' + t.text, () => { byId('tasks', id).done = null; });
  else change(N.doneText(t, today()), () => { finishTask(S, byId('tasks', id)); });
});
on('sub-done', b => {
  const { id, v } = b.dataset, step = () => (byId('tasks', id) || { subs: [] }).subs.find(x => x.id === v), x = step(); if (!x) return;
  change((x.done ? 'Open again: ' : 'Done: ') + x.text, () => { step().done = !x.done; });
});
on('note-move', b => {
  const t = byId('tasks', b.dataset.id), T = today(); if (!t) return;
  const to = N.choices(T).filter(([, d]) => d !== t.date && (d || !t.every));
  open({ title: 'Move to', html: `<p class="soft note-clip">${esc(t.text)}</p>${ul(to.map(([n, d]) => `<li><button type="button" class="tap row" data-a="note-to" data-id="${esc(t.id)}" data-d="${d || ''}"><span class="grow">${n}</span>${d ? `<span class="soft">${dt(d, { weekday: 'short', day: 'numeric', month: 'short' })}</span>` : ''}</button></li>`))}${field('Another day', 'date', '', `type="date" class="note-date" min="${T}"`)}`, ok: 'Move',
    check: v => v.date ? '' : 'Choose a day above, or pick one here.', save: v => moveTo(t.id, v.date) });
});
function moveTo(id, d) {
  const t = byId('tasks', id); if (!t) return;
  change(d ? `Moved to ${N.nearLow(d, today())}: ${t.text}` : 'No day now: ' + t.text, () => { const x = byId('tasks', id); Object.assign(x, N.moved(x, d)); });
}
on('note-to', b => { close(); moveTo(b.dataset.id, b.dataset.d || null); });

/* ---------- the edit sheet ---------- */
const stepRow = x => `<li class="note-sub" data-sub="${esc(x.id)}"><button type="button" class="tick" data-a="toggle" aria-pressed="${!!x.done}" aria-label="Step done"><i></i></button><input value="${esc(x.text)}" aria-label="Step" autocomplete="off" enterkeyhint="next"><button type="button" class="icon note-x" data-a="sub-drop" aria-label="Remove this step">${svg('plus')}</button></li>`;
const inner = (title, html, isOpen) => `<details class="note-fold" ${isOpen ? 'open' : ''}><summary>${title}</summary>${html}</details>`;
const UNIT = { day: 'days', week: 'weeks', month: 'months', year: 'years' };
const everyLabel = k => UNIT[k] ? `Every how many ${UNIT[k]}` : '';
on('edit', b => {
  const t = byId('tasks', b.dataset.id); if (!t) return;
  const T = today(), k = N.repeatKind(t.every), tool = (a, n) => `<button type="button" class="btn" data-a="${a}" data-id="${esc(t.id)}">${n}</button>`;
  open({
    title: 'Edit note', ok: 'Save', extra: danger('note-del', t.id),
    html: `${area('Note', 'text', t.text, `rows="${Math.min(5, 1 + Math.floor(t.text.length / 34))}" required`)}
    <div class="f"><span>Day</span><div class="chips" id="note-days">${N.choices(T).map(([n, d]) => `<button type="button" class="chip" data-a="note-day" data-v="${d || ''}" aria-pressed="${(t.date || '') === (d || '')}">${n}</button>`).join('')}</div></div>
    <div class="note-when">${field('Date', 'date', t.date, 'type="date" class="note-date" data-i="note-date"')}${field('Time', 'time', t.time, 'type="time" class="note-date"')}${field('Minutes', 'mins', t.mins, 'inputmode="text" autocomplete="off"')}</div>
    <div class="f"><span>Belongs to</span>${radios(t.cat, CAT, 'cat')}</div>
    <div class="note-checks">${check('Important', 'imp', t.imp)}${check('Pinned to the top', 'pin', t.pin)}</div>
    ${inner('Steps' + (t.subs.length ? ': ' + steps(t).replace(/ steps?$/, ' done') : ''), `<ul class="list" id="note-subs">${t.subs.map(stepRow).join('')}</ul><button type="button" class="btn" data-a="sub-add">Add a step</button>`, t.subs.length)}
    ${inner('Details', area('Longer text', 'note', t.note, `rows="${Math.min(12, Math.max(3, t.note.split('\n').length + 1))}"`), t.note)}
    ${inner('Repeats' + (t.every ? ' ' + esc(N.when(t, T).pop()) : ''), `<div id="note-repeat" data-kind="${k}"><div data-i="note-repeat">${radios(k, N.REPEAT, 'repeat')}</div>${dayPick((t.every && t.every.wd) || [])}<div class="note-n">${field(`<i id="note-unit">${everyLabel(k)}</i>`, 'n', t.every ? t.every.n : 1, 'inputmode="numeric" autocomplete="off"')}</div></div>`)}
    <div class="note-tools">${t.done ? '' : tool('note-focus', 'Start focus')}${t.date ? tool('note-ics', 'Add to iPhone calendar') : ''}${tool('note-share', 'Share')}</div>`,
    save: v => { const n = typed(t.id, v); if (n) change('Saved: ' + n.text, () => keep(n)); }
  });
});
/* The note as it stands in the open sheet. */
function typed(id, v = Object.fromEntries(new FormData($('form', sheet)))) {
  const t = byId('tasks', id); if (!t) return null;
  return N.edited(t, v, { wd: picked(), subs: $$('[data-sub]', sheet).map(li => ({ id: li.dataset.sub, text: $('input', li).value, done: $('.tick', li).getAttribute('aria-pressed') === 'true' })) }, today());
}
const keep = n => { const t = byId('tasks', n.id); if (t) Object.assign(t, n); };
const pressDay = v => $$('#note-days button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
on('note-day', b => { $('[name=date]', sheet).value = b.dataset.v; if (!b.dataset.v) $('[name=time]', sheet).value = ''; pressDay(b.dataset.v); });
onInput('note-date', el => pressDay(el.value));
onInput('note-repeat', el => {
  /* Weekly starts on the note's own weekday. */
  if (el.value === 'week' && !picked().length) $(`[data-wd="${day($('[name=date]', sheet).value || today()).getDay()}"]`, sheet).setAttribute('aria-pressed', true);
  $('#note-repeat').dataset.kind = el.value; $('#note-unit').textContent = everyLabel(el.value);
});
function addStep(after) {
  const li = stepRow({ id: uid(), text: '', done: false }); if (after) after.insertAdjacentHTML('afterend', li); else $('#note-subs').insertAdjacentHTML('beforeend', li);
  $('input', after ? after.nextElementSibling : $('#note-subs').lastElementChild).focus();
}
on('sub-add', () => addStep());
on('sub-drop', b => { const li = b.closest('li'), to = li.nextElementSibling || li.previousElementSibling; li.remove(); (to ? $('input', to) : $('[data-a=sub-add]')).focus(); });
/* Return in a step starts the next one instead of closing the sheet. */
sheet.addEventListener('keydown', e => { const li = e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.closest('.note-sub'); if (li) { e.preventDefault(); addStep(li); } });
on('note-del', b => { const id = b.dataset.id, t = byId('tasks', id); close(); if (t) change('Deleted: ' + t.text, () => { S.tasks = S.tasks.filter(x => x.id !== id); }); });
on('note-focus', b => { const n = typed(b.dataset.id); if (!n) return; commit(() => keep(n)); startFocus({ task: n.id, text: n.text }); });
on('note-share', b => { const n = typed(b.dataset.id); if (n) share(n.text, N.asText(n, today())); });
on('note-ics', async b => {
  const n = typed(b.dataset.id); if (!n) return;
  if (!n.date) { $('#sherr').textContent = 'Choose a day first.'; return; }
  const file = ics([{ title: n.text, d: n.date, from: n.time ? toMin(n.time) : null, mins: n.mins, every: N.rule(n.every) }]);
  try { await shareFile('note.ics', 'text/calendar', file); } catch (e) { if (e.name !== 'AbortError') toast('Your phone refused to share this.'); }
});
