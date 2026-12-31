/* Training: the week, plans, the live session with its rest timer, exercises, history and body weight. */
import { S, save, byId, uid } from '../core/store.js';
import { $, ui, on, onInput, page, finder, sample, go, render, commit, change, toast, open, close, field, area, dayPick, picked, danger, radios, tick, row, ul, section, link, empty, seg, dock, svg } from '../core/ui.js';
import { esc, plain, today, iso, day, addDays, monday, isDay, pos, dt, near, inDays, shortDay, longDay, hm, dur, num, many, pad } from '../core/util.js';
import { line } from '../core/charts.js';
import { bodyPart } from './body.js';
import * as L from '../logic/training.js';

const CLOCK = '[data-tr-clock]';
const KINDS = { run: 'Run', walk: 'Walk', swim: 'Swim', bike: 'Bike', football: 'Football', other: 'Other' }, FAR = ['run', 'walk', 'swim', 'bike', 'other'];
const restLength = () => S.settings.rest ?? 90;
const clock = ms => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600); return (h ? h + ':' + pad(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + pad(s % 60); };
const exName = (attrs, name) => `data-a="go" data-page="exercise" data-id="${esc(name)}" ${attrs}`;

/* A number with minus and plus buttons. It sends an input event, like typing does. */
const stepper = ({ label, unit, by, v, attrs, mode = 'decimal', none = '' }) => `<div class="tr-step"><button type="button" class="icon" data-a="tr-step" data-by="${-by}" aria-label="${label}, ${num(by, 1)} less"><i class="tr-minus"></i></button><label><input inputmode="${mode}" autocomplete="off" value="${esc(v ?? '')}" placeholder="${none}" aria-label="${label}" ${attrs}><span aria-hidden="true">${unit}</span></label><button type="button" class="icon" data-a="tr-step" data-by="${by}" aria-label="${label}, ${num(by, 1)} more">${svg('plus')}</button></div>`;
on('tr-step', b => { const i = $('input', b.closest('.tr-step')), v = Math.max(0, Math.round(((pos(i.value) || 0) + +b.dataset.by) * 100) / 100); i.value = v || ''; i.dispatchEvent(new Event('input', { bubbles: true })); });

/* ---------- the live session ---------- */
/* S.active: { name, s, note, ex: [{ name, goal, sets: [{ kg, reps, done, at?, best? }] }], cur?: [exercise, set], rest?: { e: end in ms, n: seconds } } */
const isLive = () => !!(S.active && Array.isArray(S.active.ex));
function cursor(a) {
  const c = a.cur; if (c && a.ex[c[0]] && a.ex[c[0]].sets[c[1]]) return c;
  return L.nextSet(a);
}
const at = b => b.dataset.id.split(',').map(Number);
const setWords = s => s.kg || s.reps ? L.setText({ kg: s.kg, reps: s.reps ?? '?' }) : 'Not filled in';

function live() {
  const a = S.active, cur = cursor(a), left = L.setsLeft(a), all = a.ex.reduce((n, x) => n + x.sets.length, 0);
  return `<section class="tr-live"><div class="head tr-top"><h2>${esc(a.name)}</h2><span class="num" data-tr-clock>${clock(Date.now() - a.s)}</span></div>
    <div class="row"><p class="soft grow">${!all ? 'No exercise yet' : left ? `${many(left, 'set')} left of ${all}` : 'All sets done'}</p>${link('data-a="tr-rest"', restLength() ? 'Rest ' + clock(restLength() * 1000) : 'No rest timer')}</div>
    ${a.ex.length ? `<ul class="list gap1">${a.ex.map((x, i) => cur && cur[0] === i ? openEx(x, i, cur[1]) : closedEx(x, i)).join('')}</ul>` : ''}
    <button class="btn tr-wide gap1" data-a="tr-ex-add">Add an exercise</button>
    <label class="tr-note"><span class="soft small">Note</span><textarea rows="2" data-i="tr-note" placeholder="How it went, what to change">${esc(a.note || '')}</textarea></label>
    <div class="foot"><button class="btn danger" data-a="tr-discard">Discard</button><button class="btn ${left ? '' : 'main'} grow" data-a="tr-finish">Finish workout</button></div></section>`;
}
const closedEx = (x, i) => { const n = x.sets.filter(s => s.done).length, all = x.sets.length; return `<li><button class="tap row grow" data-a="tr-open" data-id="${i}"><span class="grow"><span class="t1">${esc(x.name)}</span><span class="line2">${n ? L.setsText(x.sets.filter(s => s.done)) : all ? `${many(all, 'set')}, ${setWords(x.sets[0])}` : 'No set'}</span></span><span class="when ${n === all ? '' : 'soft'}">${n === all ? 'Done' : `${n} of ${all}`}</span></button></li>`; };
function openEx(x, i, j) {
  const h = L.historyOf(S, x.name)[0], plan = { name: x.name, sets: x.sets.length, reps: x.goal }, next = L.suggest(S, plan), s = x.sets[j], best = x.sets.filter(q => q.best).pop();
  const ahead = x.sets.filter(q => !q.done), offer = next && next.up && ahead.length && ahead.some(q => (q.kg || null) !== next.kg || q.reps !== next.reps);
  return `<li class="tr-on"><h3>${esc(x.name)}</h3><p class="soft small">${h ? `Last time ${L.setsText(h.sets)}` : 'First time. Pick a weight you control well.'}</p>
    ${best ? `<p class="small up tr-try" role="status">${best.best}</p>` : next ? `<div class="row wrap tr-try"><p class="small grow">${next.why}</p>${offer ? `<button class="btn" data-a="tr-try" data-id="${i}">Try ${next.kg ? L.kgText(next.kg) : many(next.reps, 'rep')}</button>` : ''}</div>` : ''}
    <ol class="tr-sets">${x.sets.map((q, k) => k === j ? `<li class="tr-now"><p class="small soft">Set ${k + 1} of ${x.sets.length}${x.goal ? `, goal ${many(x.goal, 'rep')}` : ''}</p>
      ${stepper({ label: 'Weight', unit: 'kg', by: 2.5, v: s.kg, none: 'None', attrs: `data-i="tr-num" data-id="${i},${j},kg"` })}
      ${stepper({ label: 'Repetitions', unit: 'reps', by: 1, v: s.reps, mode: 'numeric', attrs: `data-i="tr-num" data-id="${i},${j},reps"` })}
      <button class="btn main tr-wide" data-a="tr-set" data-id="${i},${j}">${s.done ? 'Mark as not done' : 'Set done'}</button></li>`
      : `<li><span class="soft tr-n">${k + 1}</span><button class="tap grow" data-a="tr-pick" data-id="${i},${k}" aria-label="Change set ${k + 1}, ${setWords(q)}">${setWords(q)}</button>${tick('tr-set', i + ',' + k, q.done, `Set ${k + 1} done`)}</li>`).join('')}</ol>
    <div class="tr-links">${link(`data-a="tr-set-add" data-id="${i}"`, 'Add a set')}${link(`data-a="tr-set-del" data-id="${i},${j}"`, 'Remove set')}${link(`data-a="tr-plates" data-id="${i},${j}"`, 'Plates')}${link(`data-a="tr-ex-more" data-id="${i}"`, 'More')}</div></li>`;
}
/* Redraws while the buttons stay under the thumb. */
function steady(fn) {
  const y = $('.tr-now') && $('.tr-now').getBoundingClientRect().top; fn();
  const n = $('.tr-now'); if (n && y !== null) scrollBy(0, n.getBoundingClientRect().top - y);
}
const focusSet = () => { const b = $('.tr-now .main'); if (b) b.focus({ preventScroll: true }); };

on('tr-open', b => { const i = +b.dataset.id, x = S.active.ex[i], j = x.sets.findIndex(s => !s.done); commit(() => { if (!x.sets.length) x.sets.push({ kg: null, reps: x.goal || null, done: false }); S.active.cur = [i, j < 0 ? 0 : j]; }); const e = $('.tr-on'), r = e.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight - 80) scrollBy(0, r.top - 24); });
on('tr-pick', b => commit(() => { S.active.cur = at(b); }));
on('tr-set', b => {
  const [i, j] = at(b), x = S.active.ex[i], s = x.sets[j];
  steady(() => commit(() => {
    s.done = !s.done; delete s.best;
    if (!s.done) { delete s.at; delete S.active.rest; S.active.cur = [i, j]; return; }
    s.at = Date.now(); s.reps = s.reps || x.goal || 1;
    const best = L.record(S, S.active, i, j); if (best) s.best = best;
    S.active.cur = L.nextSet(S.active, i, j);
    if (S.active.cur && restLength()) S.active.rest = { e: Date.now() + restLength() * 1000, n: restLength() }; else delete S.active.rest;
  }));
  focusSet(); beat();
});
/* Later sets that had the same value follow, so a new weight is entered once. Not redrawn, to keep the keyboard open. */
onInput('tr-num', el => {
  const [i, j, k] = el.dataset.id.split(','), x = S.active.ex[i], old = x.sets[j][k], v = k === 'reps' ? (pos(el.value) === null ? null : Math.round(pos(el.value)) || null) : pos(el.value) || null;
  x.sets[j][k] = v; delete x.sets[j].best;
  if (k === 'kg') x.sets.forEach((s, q) => { if (q > j && !s.done && s.kg === old) s.kg = v; });
  save();
  x.sets.forEach((s, q) => { const b = $(`[data-a="tr-pick"][data-id="${i},${q}"]`); if (b) b.textContent = setWords(s); });
});
onInput('tr-note', el => { S.active.note = el.value; save(); });
on('tr-try', b => { const x = S.active.ex[+b.dataset.id], n = L.suggest(S, { name: x.name, sets: x.sets.length, reps: x.goal }); steady(() => commit(() => { for (const s of x.sets) if (!s.done) { s.kg = n.kg; s.reps = n.reps; } })); });
on('tr-set-add', b => commit(() => { const i = +b.dataset.id, l = S.active.ex[i].sets, s = l[l.length - 1] || {}; l.push({ kg: s.kg ?? null, reps: s.reps ?? S.active.ex[i].goal ?? null, done: false }); if (S.active.ex[i].sets[S.active.cur?.[1]]?.done) S.active.cur = [i, l.length - 1]; }));
on('tr-set-del', b => { const [i, j] = at(b), x = S.active.ex[i]; if (x.sets.length === 1) return removeEx(i); change('Set removed', () => { x.sets.splice(j, 1); const k = x.sets.findIndex(s => !s.done); S.active.cur = k < 0 ? null : [i, k]; }); });
const removeEx = i => change('Exercise removed', () => { S.active.ex.splice(i, 1); S.active.cur = null; });
on('tr-ex-del', b => { close(); removeEx(+b.dataset.id); });
on('tr-ex-more', b => {
  const i = +b.dataset.id, n = S.active.ex.length;
  open({ title: S.active.ex[i].name, html: ul([row(exName('', S.active.ex[i].name), 'Progress and history', ''), ...(i ? [row(`data-a="tr-ex-move" data-id="${i},-1"`, 'Move up', '', '', { arrow: false })] : []), ...(i < n - 1 ? [row(`data-a="tr-ex-move" data-id="${i},1"`, 'Move down', '', '', { arrow: false })] : [])], 'gap1'), extra: danger('tr-ex-del', i, 'Remove from this workout') });
});
on('tr-ex-move', b => { const [i, by] = at(b); close(); commit(() => { const l = S.active.ex, x = l.splice(i, 1)[0], j = l.push(x) && x.sets.findIndex(s => !s.done); l.splice(i + by, 0, l.pop()); S.active.cur = [i + by, Math.max(0, j)]; }); });
on('tr-ex-add', () => {
  const have = new Set(S.active.ex.map(x => L.exKey(x.name))), known = L.exercises(S).filter(x => !have.has(L.exKey(x.name))).slice(0, 12);
  open({ title: 'Add an exercise', html: `${field('Name, sets and reps', 'line', '', `required autocomplete="off" placeholder="Row 3x10 40kg"`)}${known.length ? `<div class="f"><span>Or one you know</span><div class="chips">${known.map(x => `<button type="button" class="chip tr-chip" data-a="tr-ex-pick" data-id="${esc(x.name)}">${esc(x.name)}</button>`).join('')}</div></div>` : ''}`, ok: 'Add exercise', check: f => L.readEx(f.line) ? '' : 'Give the exercise a name.', save: f => addEx(L.readEx(f.line)) });
});
on('tr-ex-pick', b => { close(); const n = b.dataset.id, p = L.planFor(S, n), h = L.historyOf(S, n)[0]; addEx(p || { name: n, sets: h.sets.length, reps: Math.max(...h.sets.map(s => s.reps)), kg: null }); });
function addEx(x) { commit(() => { S.active.ex.push(L.liveEx(S, x)); S.active.cur = [S.active.ex.length - 1, 0]; }); const e = $('.tr-on'); if (e) e.scrollIntoView({ block: 'center' }); }

on('tr-start', b => { const p = byId('plans', b.dataset.id); begin(p.name, p.ex); });
on('tr-blank', () => begin('Workout', []));
on('tr-again', b => { const s = byId('sessions', b.dataset.id); begin(s.name, L.byExercise(s.sets).map(x => L.planFor(S, x.name) || { name: x.name, sets: x.sets.length, reps: Math.max(...x.sets.map(q => q.reps)), kg: x.sets[0].kg })); });
function begin(name, ex) {
  if (isLive()) { go('body', { id: 'training' }); return toast('Finish the current workout first.'); }
  S.active = L.newActive(S, name, ex, Date.now()); save(); go('body', { id: 'training' }); beat();
}
on('tr-discard', () => { change('Workout discarded', () => { S.active = null; }); beat(); });
on('tr-finish', () => {
  const s = L.finished(S.active, Date.now(), uid()); if (!s.sets.length) return toast('Tick at least one set first, or discard the workout.');
  change(`${s.name} saved, ${many(s.sets.length, 'set')}`, () => { S.sessions.push(s); S.active = null; }); scrollTo(0, 0); beat();
});

/* ---------- the clocks ---------- */
let timer = 0, waiting = false;
/* Runs every half second while a workout is on. Everything comes from saved times, so sleep and reloads do no harm. */
function beat() {
  const a = isLive() ? S.active : null, here = ui.page === 'body' && ui.part === 'training';
  if (a && !timer) timer = setInterval(beat, 500);
  if (!a) { clearInterval(timer); timer = 0; }
  const c = $(CLOCK); if (c && a) c.textContent = clock(Date.now() - a.s);
  /* On any other page a line leads back to the workout. */
  if (a && !here) { const el = $('[data-dock="workout"]') || dock('workout', `<button class="tr-dock" data-a="body-part" data-id="training"><span class="tr-cut"></span> <span></span></button>`); $('.tr-cut', el).textContent = a.name; $('.tr-cut + span', el).textContent = clock(Date.now() - a.s); } else dock('workout', null);
  const r = a && a.rest, left = r ? Math.ceil((r.e - Date.now()) / 1000) : null;
  if (r && left > -6) {
    const el = $('[data-dock="rest"]') || dock('rest', '<span role="timer"></span><button data-a="tr-rest-more">+30 s</button><button data-a="tr-rest-skip">Skip</button>');
    el.firstChild.textContent = left > 0 ? 'Rest ' + clock(left * 1000) : 'Next set';
    if (waiting && left <= 0 && navigator.vibrate) navigator.vibrate([200, 100, 200]);
    waiting = left > 0;
  } else { dock('rest', null); waiting = false; }
  stayAwake(!!a && !document.hidden);
}
on('tr-rest-more', () => { const r = S.active.rest; r.e = Math.max(r.e, Date.now()) + 3e4; save(); beat(); });
on('tr-rest-skip', () => { delete S.active.rest; save(); beat(); });
const RESTS = { 0: 'None', 45: '0:45', 60: '1:00', 90: '1:30', 120: '2:00', 150: '2:30', 180: '3:00', 240: '4:00' };
on('tr-rest', () => open({ title: 'Rest between sets', html: `<div class="gap1">${radios(restLength(), RESTS, 'rest')}</div>`, ok: 'Save', save: f => commit(() => { S.settings.rest = +f.rest; }) }));

/* Keeps the screen on during a workout, where the phone allows it. */
let lock = null, asked = false;
async function stayAwake(want) {
  if (!want) { asked = false; const l = lock; lock = null; if (l) l.release().catch(() => {}); return; }
  if (asked || !navigator.wakeLock) return; asked = true;
  try { const l = await navigator.wakeLock.request('screen'); if (!isLive() || document.hidden) l.release().catch(() => {}); else lock = l; } catch (e) { /* low battery: the phone says no */ }
}
document.addEventListener('visibilitychange', () => beat());
/* The saved data is read just after this file, so look a moment later for a workout left open. */
setTimeout(beat);

/* ---------- plates ---------- */
let bar = 20;
const plateView = v => {
  const t = pos(v); if (!t) return '<p class="soft">Type a weight to see the plates.</p>';
  const p = L.plates(t, bar), count = [...new Set(p.side)].map(k => { const n = p.side.filter(x => x === k).length; return num(k, 2) + (n > 1 ? ` x ${n}` : ''); }).join(' + ');
  if (p.below) return `<p>The bar alone weighs ${bar} kg, more than ${L.kgText(t)}.</p>`;
  return `<p class="num tr-side">${count || 'Bar only'}</p><p class="soft small">${p.side.length ? 'kg on each side' : 'No plates needed'}</p><div class="tr-bar" aria-hidden="true">${p.side.map(k => `<i style="--k:${k}"></i>`).join('')}</div>${p.exact ? '' : `<p class="gap1">These plates cannot make ${L.kgText(t)} exactly. This is ${L.kgText(p.total)}; the next one up is ${L.kgText(p.total + 2.5)}.</p>`}`;
};
on('tr-plates', b => {
  const [i, j] = b.dataset.id ? at(b) : [], s = b.dataset.id && S.active.ex[i].sets[j], v = s ? s.kg : null;
  open({ title: 'Plates', html: `<div data-i="tr-plates">${stepper({ label: 'Weight', unit: 'kg', by: 2.5, v, attrs: 'name="kg"' })}<div class="f"><span>Bar</span>${radios(bar, { 20: '20 kg', 15: '15 kg', 10: '10 kg' }, 'bar')}</div></div><div id="tr-plates" class="gap2" aria-live="polite">${plateView(v)}</div>`,
    ...(s ? { ok: 'Use this weight', check: f => pos(f.kg) ? '' : 'Type a weight first.', save: f => commit(() => { const x = S.active.ex[i], old = x.sets[j].kg; x.sets.forEach((q, k) => { if (k === j || (k > j && !q.done && q.kg === old)) q.kg = pos(f.kg); }); }) } : {}) });
});
onInput('tr-plates', el => { const box = el.closest('[data-i]'); bar = +$('[name=bar]', box).value; $('#tr-plates').innerHTML = plateView($('[name=kg]', box).value); });

/* ---------- plans ---------- */
const readLines = text => String(text || '').split('\n').map(L.readEx).filter(Boolean).map(x => `<li><span class="grow">${esc(x.name)}</span><span class="${x.guess ? 'soft ' : ''}small">${x.guess ? 'No sets found, so ' : ''}${L.planned(x)}</span></li>`).join('');
on('tr-plan', b => {
  const p = byId('plans', b.dataset.id), text = p ? p.ex.map(L.exLine).join('\n') : '';
  open({ title: p ? p.name : 'New workout', html: `${field('Name', 'name', p && p.name, 'required placeholder="Push"')}${dayPick(p ? p.days : [])}${area('Exercises, one per line', 'ex', text, 'rows="6" data-i="tr-lines" placeholder="Bench press 4x8 60kg&#10;Dips 3x12" required')}<ul class="tr-read" id="tr-read" aria-label="How each line was understood">${readLines(text)}</ul>`,
    ok: 'Save workout', check: f => !f.name.trim() ? 'Give the workout a name.' : L.readPlan(f.ex).length ? '' : 'Write at least one exercise.',
    save: f => { const o = { name: f.name.trim(), days: picked(), ex: L.readPlan(f.ex) }; commit(() => { const x = p && byId('plans', p.id); if (x) Object.assign(x, o); else S.plans.push({ id: uid(), ...o }); }); }, extra: p ? danger('tr-plan-del', p.id) : '' });
});
onInput('tr-lines', el => { $('#tr-read').innerHTML = readLines(el.value); });
on('tr-plan-del', b => { close(); change('Workout deleted', () => { S.plans = S.plans.filter(p => p.id !== b.dataset.id); }); });
const STARTER = [['Push', [1], 'Bench press 4x8\nShoulder press 3x10\nTriceps extension 3x12'], ['Pull', [3], 'Pull-ups 4x6\nRow 4x10\nBiceps curl 3x12'], ['Legs', [5], 'Squat 4x8\nRomanian deadlift 3x10\nCalf raise 3x15']];
on('tr-starter', () => change('Added push, pull and legs. Tap one to change it.', () => { for (const [name, days, ex] of STARTER) S.plans.push({ id: uid(), name, days, ex: L.readPlan(ex) }); }));

/* ---------- something else ---------- */
const kindOf = s => s.kind && KINDS[s.kind] ? s.kind : null;
/* Checks shared by a new entry and a corrected one. */
const dayBad = d => !isDay(d) ? 'Pick a day.' : d > today() ? 'That day has not come yet.' : '';
const minsBad = m => !(pos(m) > 0) ? 'Type the length in minutes.' : pos(m) > 1440 ? 'That is longer than a day.' : '';
/* Today it ended now; for another day only the day is known. */
const timesOf = (d, mins) => { const z = d === today() ? Date.now() : +day(d) + 12 * 36e5, s = Math.max(+day(d), z - mins * 6e4); return { s, e: Math.max(s, z) }; };
on('tr-log', b => {
  const kind = b.dataset.id, last = L.inOrder(S).find(s => s.kind === kind);
  open({ title: kind === 'other' ? 'Something else' : KINDS[kind], html: `${kind === 'other' ? field('What was it?', 'name', last && last.name, 'required placeholder="Climbing"') : ''}<div class="two">${field('Minutes', 'mins', last ? L.minsOf(last) : 30, 'inputmode="numeric" required')}${FAR.includes(kind) ? field('Distance, km', 'km', '', 'inputmode="decimal" placeholder="Optional"') : ''}</div>${field('Day', 'd', today(), `type="date" max="${today()}" required`)}`,
    ok: 'Save', check: f => minsBad(f.mins) || dayBad(f.d), save: f => { const mins = Math.round(pos(f.mins)) || 1, name = kind === 'other' ? f.name.trim() || 'Other' : KINDS[kind]; change(`${name} saved, ${dur(mins)}`, () => { S.sessions.push({ id: uid(), name, kind, ...timesOf(f.d, mins), mins, sets: [], ...(pos(f.km) ? { km: pos(f.km) } : {}) }); }); } });
});

/* ---------- the Training part ---------- */
const doneOn = d => L.inOrder(S).filter(s => iso(s.s) === d).reverse();
const plansOn = d => S.plans.filter(p => p.days.includes(day(d).getDay()));
const sessionLine = s => [dur(L.minsOf(s)), s.sets.length ? many(s.sets.length, 'set') : '', s.km ? num(s.km, 2) + ' km' : ''].filter(Boolean).join(', ');
const sessionRow = s => row(`data-a="go" data-page="workout" data-id="${esc(s.id)}"`, esc(s.name), `${near(iso(s.s))}, ${sessionLine(s)}`);
function now() {
  const t = today(), did = doneOn(t), plan = plansOn(t).find(p => !did.some(s => L.exKey(s.name) === L.exKey(p.name)));
  if (plan) return `<section class="tr-today"><p class="soft">Today</p><p class="hero">${esc(plan.name)}</p><p class="soft gap0">${esc(plan.ex.map(x => x.name).join(', '))}</p><button class="btn main tr-wide gap1" data-a="tr-start" data-id="${esc(plan.id)}">Start workout</button></section>`;
  if (did.length) return `<section class="tr-today"><p class="soft">Done today</p><p class="hero">${esc(did.map(s => s.name).join(', '))}</p><p class="soft gap0">${did.map(sessionLine).join('; ')}</p></section>`;
  if (!S.plans.length) return '';
  const next = [1, 2, 3, 4, 5, 6, 7].map(n => addDays(t, n)).find(d => plansOn(d).length);
  return `<section class="tr-today"><p class="soft">Today</p><p class="hero">Rest day</p>${next ? `<p class="soft gap0">${esc(plansOn(next)[0].name)} is planned ${near(next) === 'Tomorrow' ? 'tomorrow' : 'on ' + dt(next, { weekday: 'long' })}.</p>` : '<p class="soft gap0">Give your workouts days to see what comes next.</p>'}</section>`;
}
function week() {
  const t = today(), mon = monday(t);
  return `<div class="week">${[0, 1, 2, 3, 4, 5, 6].map(n => { const d = addDays(mon, n), did = doneOn(d)[0], p = d >= t && plansOn(d)[0], x = did || p; return `<div class="${did ? 'hit' : p ? 'plan' : ''}" role="img" aria-label="${longDay(d)}: ${did ? esc(did.name) + ', done' : p ? esc(p.name) + ', planned' : 'nothing'}">${dt(d, { weekday: 'narrow' })}<b${d === t ? ' class="tr-day"' : ''}>${+d.slice(8)}</b><span class="tr-cut">${x ? esc(x.name) : ''}</span></div>`; }).join('')}</div>`;
}
function volume() {
  const w = L.weeks(S, today()), max = Math.max(...w.map(x => x.sets)), n = L.weeksInRow(S, today()); if (!S.sessions.length) return '';
  const days = w[7].days, text = `${days ? many(days, 'day') + ' trained this week' : 'Nothing this week yet'}${n > 1 ? `, ${n} weeks in a row` : ''}.`;
  return section('Sets per week', `<p class="soft">${text}</p>${max ? `<ol class="tr-weeks">${w.map((x, i) => `<li aria-label="Week of ${shortDay(x.d)}: ${many(x.sets, 'set')}"><span class="tr-col"><b>${x.sets || ''}</b><i class="${i === 7 ? 'on' : ''}" style="--h:${x.sets / max}"></i></span><span>${+x.d.slice(8)}<br>${dt(x.d, { month: 'short' })}</span></li>`).join('')}</ol>` : ''}`);
}
const plansView = () => {
  if (!S.plans.length) return section('Plan your workouts', empty('Write each workout once, choose its days, then tick off sets at the gym.', '<button class="btn main" data-a="tr-plan">Write a workout</button><button class="btn" data-a="tr-starter">Use push, pull, legs</button>'));
  const wd = d => d.length ? d.slice().sort((a, b) => (a + 6) % 7 - (b + 6) % 7).map(x => dt(addDays('2026-11-01', x), { weekday: 'short' })).join(', ') + ', ' : '';
  return section('Your workouts', ul(S.plans.map(p => `<li><button class="tap grow" data-a="tr-plan" data-id="${esc(p.id)}"><span class="t1">${esc(p.name)}</span><span class="line2">${wd(p.days)}${many(p.ex.length, 'exercise')}</span></button><button class="btn" data-a="tr-start" data-id="${esc(p.id)}" aria-label="Start ${esc(p.name)}">Start</button></li>`)) + `<button class="btn gap0" data-a="tr-blank">Start without a plan</button>`, link('data-a="tr-plan"', 'New workout'));
};
const weightLine = () => { const c = L.change30(S.weights, today()); return c === null ? '' : Math.abs(c) < .05 ? 'The same as 30 days ago' : `${c > 0 ? '+' : '-'}${num(Math.abs(c), 1)} kg in 30 days`; };
function weightRow() {
  const w = S.weights[S.weights.length - 1];
  return section('Body weight', `<div class="row"><button class="tap grow" data-a="go" data-page="body-weight">${w ? `<span class="num">${w.kg.toFixed(1)} kg</span><span class="line2">${weightLine() || near(w.d)}</span>` : '<span class="soft">No weight yet</span>'}</button><button class="btn" data-a="bw-add">Enter weight</button></div>`);
}
bodyPart('training', () => {
  if (isLive()) { setTimeout(beat); return live(); }
  const past = L.inOrder(S), known = L.exercises(S);
  return `${now()}${section('This week', week())}${plansView()}
    ${section('Log something else', `<div class="chips">${Object.keys(KINDS).map(k => `<button class="chip" data-a="tr-log" data-id="${k}">${KINDS[k]}</button>`).join('')}</div>`)}
    ${weightRow()}${volume()}
    ${past.length ? section('Done', ul(past.slice(0, 5).map(sessionRow))) : ''}
    ${section('', ul([...(past.length > 5 ? [row('data-a="go" data-page="workouts"', 'All workouts done', '', num(past.length))] : []), ...(known.length ? [row('data-a="go" data-page="exercises"', 'Exercises', '', num(known.length))] : []), row('data-a="tr-plates"', 'Plate calculator', '')]))}`;
});

/* ---------- sessions ---------- */
/* Going back from any page here returns to Training, not to the last part used. */
const tpage = (id, name, view, up = 'body') => page(id, { tab: 'body', up, name, view: a => { if (up === 'body') ui.part = 'training'; return view(a); } });
let more = 40;
tpage('workouts', 'Workouts', () => {
  const l = L.inOrder(S), shown = l.slice(0, more), months = [...new Set(shown.map(s => iso(s.s).slice(0, 7)))];
  return `<h1>Workouts done</h1>${l.length ? months.map(m => { const x = shown.filter(s => iso(s.s).startsWith(m)); return section(dt(m + '-01', { month: 'long', year: 'numeric' }), ul(x.map(sessionRow))); }).join('') : `<div class="gap2">${empty('Nothing done yet. Start a workout from Training.', '<button class="btn main" data-a="body-part" data-id="training">Open Training</button>')}</div>`}${l.length > more ? '<button class="btn gap1" data-a="tr-more">Show more</button>' : ''}`;
});
on('tr-more', () => { more += 100; render(); });
tpage('workout', 'Workout', ({ id }) => {
  const s = byId('sessions', id); if (!s) return `<h1>Workout</h1><p class="soft gap1">This workout is no longer here.</p>`;
  const pace = s.kind === 'run' || s.kind === 'walk' ? s.km && L.minsOf(s) / s.km : 0, kg = s.sets.reduce((n, x) => n + (x.kg || 0) * x.reps, 0);
  return `<h1 class="tr-title">${esc(s.name)}</h1><p class="soft gap0">${longDay(s.s)}${s.sets.length ? `, ${hm(s.s)} to ${hm(s.e)}` : ''}</p>
    <div class="tr-figs gap2"><div><span class="soft small">Time</span><span class="num">${dur(L.minsOf(s))}</span></div>${s.sets.length ? `<div><span class="soft small">Sets</span><span class="num">${s.sets.length}</span></div>` : ''}${kg ? `<div><span class="soft small">Lifted</span><span class="num">${num(kg)} kg</span></div>` : ''}${s.km ? `<div><span class="soft small">Distance</span><span class="num">${num(s.km, 2)} km</span></div>` : ''}${pace ? `<div><span class="soft small">Pace</span><span class="num">${clock(pace * 6e4)} <span class="unit">/km</span></span></div>` : ''}</div>
    ${s.sets.length ? section('Exercises', ul(L.byExercise(s.sets).map(x => row(exName('', x.name), esc(x.name), L.setsText(x.sets))))) : ''}
    ${s.note ? section('Note', `<p class="pre">${esc(s.note)}</p>`) : ''}
    <div class="row wrap gap2">${s.sets.length ? `<button class="btn main" data-a="tr-again" data-id="${esc(id)}">Do it again</button>` : ''}<button class="btn" data-a="tr-edit" data-id="${esc(id)}">Edit</button>${danger('tr-del', id)}</div>`;
});
on('tr-del', b => { go('body', { id: 'training' }); change('Workout deleted', () => { S.sessions = S.sessions.filter(s => s.id !== b.dataset.id); }); });
on('tr-edit', b => {
  const s = byId('sessions', b.dataset.id), groups = L.byExercise(s.sets);
  open({ title: 'Edit ' + s.name, html: `${field('Name', 'name', s.name, 'required')}<div class="two">${field('Day', 'd', iso(s.s), `type="date" max="${today()}" required`)}${field('Minutes', 'mins', L.minsOf(s), 'inputmode="numeric" required')}</div>${s.kind && FAR.includes(s.kind) ? field('Distance, km', 'km', s.km, 'inputmode="decimal"') : ''}${groups.map((x, i) => field(esc(x.name), 'x' + i, L.setsLine(x.sets), 'autocomplete="off"')).join('')}${groups.length ? '<p class="soft small gap0">Weight x reps for each set, or only the reps. Empty removes the exercise.</p>' : ''}${area('Note', 'note', s.note, 'rows="2"')}`,
    ok: 'Save', check: f => !f.name.trim() ? 'Give it a name.' : dayBad(f.d) || (pos(f.mins) === 0 && !L.minsOf(s) ? '' : minsBad(f.mins)) || (groups.length && !groups.some((x, i) => L.readSets(f['x' + i]).length) ? 'Keep at least one set, or delete the workout.' : '') || (groups.map((x, i) => f['x' + i].trim() && !L.readSets(f['x' + i]).length ? `The sets of ${x.name} are not readable. Write them like 60x8.` : '').find(Boolean) || ''),
    save: f => change('Workout changed', () => {
      const o = byId('sessions', s.id), move = +day(f.d) - +day(iso(o.s)), mins = Math.round(pos(f.mins)); o.name = f.name.trim();
      if (move) { const z = new Date(o.s); o.s = new Date(day(f.d)).setHours(z.getHours(), z.getMinutes()); o.e = o.s; }
      if (move || mins !== L.minsOf(o)) { o.e = o.s + mins * 6e4; if (o.mins) o.mins = mins; }
      if (f.km !== undefined) { if (pos(f.km)) o.km = pos(f.km); else delete o.km; }
      if (groups.length) o.sets = groups.flatMap((x, i) => L.readSets(f['x' + i]).map(q => ({ name: x.name, ...q })));
      if (f.note.trim()) o.note = f.note.trim(); else delete o.note;
    }) });
});

/* ---------- exercises ---------- */
tpage('exercises', 'Exercises', () => { const l = L.exercises(S); return `<h1>Exercises</h1>${l.length ? ul(l.map(x => row(exName('', x.name), esc(x.name), x.times ? `${many(x.times, 'time')}, last ${inDays(x.last)}` : 'Not done yet', x.best ? L.setText(x.best) : '')), 'gap1') : `<p class="soft gap1">Exercises appear here once they are in a workout.</p>`}`; });
let shown = 'kg';
tpage('exercise', 'Exercise', ({ id = '' }) => {
  const h = L.historyOf(S, id), plan = L.planFor(S, id), name = plan ? plan.name : h.length ? S.sessions.find(s => s.id === h[0].id).sets.find(x => L.exKey(x.name) === L.exKey(id)).name : id;
  if (!h.length) return `<h1 class="tr-title">${esc(name)}</h1><p class="soft gap1">${plan ? `Planned: ${L.planned(plan)}. Progress shows here after the first time.` : 'Nothing recorded for this exercise.'}</p>`;
  const all = h.flatMap(x => x.sets.map(s => ({ ...s, d: x.d }))), best = L.bestOf(all.slice().reverse()), top = all.reduce((m, s) => Math.max(m, L.oneRep(s) || 0), 0), next = L.suggest(S, plan || { name: id, sets: h[0].sets.length, reps: 0 });
  const kinds = { kg: 'Heaviest', max: 'Estimated max', reps: 'Reps' }, sets = Object.fromEntries(Object.keys(kinds).map(k => [k, L.pointsOf(h, k)])), able = Object.keys(kinds).filter(k => sets[k].length > 1), k = able.includes(shown) ? shown : able[0];
  return `<h1 class="tr-title">${esc(name)}</h1><section><p class="soft">Best set</p><p class="hero">${best.kg ? `${num(best.kg, 2)} <span class="unit">kg x ${best.reps}</span>` : `${best.reps} <span class="unit">${best.reps === 1 ? 'rep' : 'reps'}</span>`}</p><p class="soft gap0">${dt(best.d, { day: 'numeric', month: 'long', year: 'numeric' })}${top ? `. Estimated one-rep max ${num(top, 1)} kg` : ''}</p></section>
    ${section('Next time', `<p>${next.up ? `Try ${next.kg ? L.kgText(next.kg) : many(next.reps, 'rep')}. ` : ''}${next.why}</p>`)}
    ${k ? section('Over time', `${able.length > 1 ? `<div class="tr-seg">${seg('tr-shown', Object.fromEntries(able.map(x => [x, kinds[x]])), k)}</div>` : ''}${line({ id: 'exercise', points: sets[k], fmt: v => k === 'reps' ? many(v, 'rep') : L.kgText(v), name: `${name}: ${kinds[k].toLowerCase()} over time` })}${k === 'max' ? '<p class="soft small gap0">Worked out from sets of 1 to 12 reps with the Epley formula. A guide, not a test.</p>' : ''}`) : ''}
    ${section('History', ul(h.slice(0, more).map(x => row(`data-a="go" data-page="workout" data-id="${esc(x.id)}"`, L.setsText(x.sets), near(x.d)))) + (h.length > more ? '<button class="btn gap1" data-a="tr-more">Show more</button>' : ''))}
    <button class="btn gap2" data-a="tr-rename" data-id="${esc(name)}">Rename exercise</button>`;
});
on('tr-shown', b => { shown = b.dataset.id; render(); });
on('tr-rename', b => {
  const old = b.dataset.id;
  open({ title: 'Rename exercise', html: `${field('Name', 'name', old, 'required')}<p class="soft small gap0">Using the name of another exercise joins the two histories.</p>`, ok: 'Rename', check: f => f.name.trim() ? '' : 'Give it a name.',
    save: f => { const k = L.exKey(old), n = f.name.trim(), a = S.active; go('exercises'); change('Exercise renamed', () => { for (const x of [...S.sessions.flatMap(s => s.sets), ...S.plans.flatMap(p => p.ex), ...(a ? a.ex : [])]) if (L.exKey(x.name) === k) x.name = n; }); } });
});

/* ---------- body weight ---------- */
on('bw-add', b => {
  const d = b.dataset.id, last = S.weights[S.weights.length - 1], me = d && S.weights.find(w => w.d === d);
  open({ title: d ? 'Edit weight' : 'Body weight', html: `<div class="gap1">${stepper({ label: 'Weight', unit: 'kg', by: .1, v: (me || last || {}).kg, attrs: 'name="kg" required' })}</div>${field('Day', 'd', d || today(), `type="date" max="${today()}" required`)}`, ok: 'Save weight', extra: d ? danger('bw-del', d) : '',
    check: f => { const v = pos(f.kg); return !v || v < 20 || v > 400 ? 'Type a weight in kilos, such as 72.4.' : dayBad(f.d); },
    save: f => { const put = () => { if (d && d !== f.d) S.weights = S.weights.filter(w => w.d !== d); S.weights = L.putWeight(S.weights, f.d, Math.round(pos(f.kg) * 10) / 10); }; if (S.weights.some(w => w.d === f.d)) change('Weight changed', put); else commit(put); } });
});
on('bw-del', b => { close(); change('Weight deleted', () => { S.weights = S.weights.filter(w => w.d !== b.dataset.id); }); });
let range = '90', entries = 7;
on('bw-more', () => { entries += 60; render(); });
on('bw-range', b => { range = b.dataset.id; render(); });
/* The entries as faint points, the 7-day average as the line. */
function weightChart(w) {
  const avg = L.average7(S.weights).filter(x => x.d >= w[0].d), W = 340, H = 150, a = +day(w[0].d), z = +day(w[w.length - 1].d), v = w.map(x => x.kg), lo = Math.min(...v) - .5, hi = Math.max(...v) + .5;
  const x = d => (8 + (day(d) - a) / (z - a) * (W - 16)).toFixed(1), y = n => (H - 6 - (n - lo) / (hi - lo) * (H - 12)).toFixed(1), i = Math.max(0, w.findIndex(q => q.d === ui.pick.weight)), k = w.some(q => q.d === ui.pick.weight) ? i : w.length - 1, cur = w[k], slot = (W - 16) / w.length;
  return `<p class="small chartline"><b>${cur.kg.toFixed(1)} kg</b> <span class="soft">${dt(cur.d, { day: 'numeric', month: 'long' })}, 7-day average ${avg[k].v.toFixed(1)} kg</span></p><svg class="chart" viewBox="0 0 ${W} ${H + 22}" role="img" aria-label="Body weight from ${shortDay(w[0].d)} to ${shortDay(w[w.length - 1].d)}, 7-day average"><line x1="0" x2="${W}" y1="${H}" y2="${H}" class="axis"/>${w.map(q => `<circle cx="${x(q.d)}" cy="${y(q.kg)}" r="2" class="tr-raw"/>`).join('')}<path d="M${avg.map(q => x(q.d) + ' ' + y(q.v)).join('L')}" class="ln"/><circle cx="${x(cur.d)}" cy="${y(cur.kg)}" r="6" class="pt"/>${w.map(q => `<g data-a="pick" data-id="weight" data-d="${q.d}"><rect x="${x(q.d) - Math.max(slot, 8) / 2}" y="0" width="${Math.max(slot, 8)}" height="${H}" class="hit0"/></g>`).join('')}<text x="0" y="${H + 17}">${shortDay(w[0].d)}</text><text x="${W}" y="${H + 17}" text-anchor="end">${shortDay(w[w.length - 1].d)}</text></svg>`;
}
tpage('body-weight', 'Body weight', () => {
  const all = S.weights, last = all[all.length - 1]; if (!last) return `<h1>Body weight</h1><div class="gap2">${empty('Enter your weight now and then. After a few entries, the average shows where it is going.', '<button class="btn main" data-a="bw-add">Enter weight</button>')}</div>`;
  const spans = { 30: '30 days', 90: '3 months', all: 'All' }, from = range === 'all' ? '' : addDays(today(), -range), w = all.filter(x => x.d >= from), c = weightLine();
  return `<h1>Body weight</h1><section><p class="hero">${last.kg.toFixed(1)} <span class="unit">kg</span></p><p class="soft gap0">${near(last.d)}${c ? '. ' + c : ''}</p><button class="btn main gap1" data-a="bw-add">Enter weight</button></section>
    ${all.length > 1 ? section('Over time', `<div class="tr-seg">${seg('bw-range', spans, range)}</div>${w.length > 1 ? weightChart(w) + '<p class="soft small gap0">Points are entries, the line is the average of the 7 days before each.</p>' : '<p class="soft">Fewer than two entries in this time.</p>'}`) : ''}
    ${section('Entries', ul(all.slice().reverse().slice(0, entries).map(x => row(`data-a="bw-add" data-id="${x.d}"`, near(x.d), '', x.kg.toFixed(1) + ' kg'))) + (all.length > entries ? '<button class="btn gap1" data-a="bw-more">Show more</button>' : ''))}`;
});

/* ---------- search and made-up data ---------- */
finder('Workouts', q => {
  const has = s => plain(s).includes(q);
  return [...S.plans.filter(p => has(p.name) || p.ex.some(x => has(x.name))).map(p => ({ title: esc(p.name), sub: 'Workout plan, ' + many(p.ex.length, 'exercise'), go: `data-a="tr-plan" data-id="${esc(p.id)}"` })),
    ...L.exercises(S).filter(x => has(x.name)).map(x => ({ title: esc(x.name), sub: x.best ? 'Exercise, best ' + L.setText(x.best) : 'Exercise', go: exName('', x.name) })),
    ...L.inOrder(S).filter(s => has(s.name) || has(s.note || '')).slice(0, 10).map(s => ({ title: esc(s.name), sub: `${near(iso(s.s))}, ${sessionLine(s)}`, go: `data-a="go" data-page="workout" data-id="${esc(s.id)}"` }))];
});
sample((st, { T, D, at, rnd }) => {
  const wd = day(T).getDay(), P = (id, name, days, ex) => ({ id, name, days: days.map(n => (wd + n) % 7), ex: L.readPlan(ex) });
  st.plans = [P('p1', 'Push', [0, 4], 'Bench press 4x8 60kg\nShoulder press 3x10 16kg\nTriceps extension 3x12 20kg\nDips 3x12'), P('p2', 'Pull', [2], 'Pull-ups 4x6\nRow 4x10 50kg\nBiceps curl 3x12 12kg'), P('p3', 'Legs', [5], 'Squat 4x8 80kg\nRomanian deadlift with dumbbells 3x10 60kg\nCalf raise 3x15 40kg')];
  const s0 = { 'Bench press': [47.5, 1.25], 'Shoulder press': [12, .5], 'Triceps extension': [15, .5], Row: [40, 1], 'Biceps curl': [9, .25], Squat: [60, 2], 'Romanian deadlift with dumbbells': [45, 1.25], 'Calf raise': [30, 1] };
  /* Thirteen weeks, a little heavier most weeks, one week off. */
  for (let w = 12; w >= 0; w--) for (const [plan, off] of [[0, 3], [1, 5], [2, 2], ...(w % 3 ? [] : [[0, 7]])]) {
    if (w === 7 || (w * 7 + off) % 11 === 10) continue;
    const p = st.plans[plan], step = 12 - w, d = D(-w * 7 - off), s = at(d, 18, rnd(0, 40));
    const sets = p.ex.flatMap(x => Array.from({ length: x.sets }, (_, j) => { const g = s0[x.name], inc = x.name === 'Bench press' || g && g[0] >= 20 ? 2.5 : 1; return { name: x.name, kg: g ? Math.round((g[0] + g[1] * step) / inc) * inc : null, reps: Math.max(3, x.reps + (g ? 0 : Math.floor(step / 4) - 2) - (w && j === x.sets - 1 && rnd(0, 2) ? rnd(1, 2) : 0)) }; }));
    st.sessions.push({ id: `s${w}-${plan}-${off}`, name: p.name, s, e: s + rnd(48, 71) * 6e4, sets, ...(w === 1 && plan === 2 ? { note: 'Left knee a bit stiff, warmed up longer.' } : {}) });
  }
  for (let i = 0; i < 9; i++) { const d = D(-6 - i * 9), mins = rnd(28, 46), s = at(d, 8, 15); st.sessions.push({ id: 'r' + i, name: i % 4 === 3 ? 'Football' : 'Run', kind: i % 4 === 3 ? 'football' : 'run', s, e: s + mins * 6e4, mins, sets: [], ...(i % 4 === 3 ? {} : { km: Math.round(mins / 5.6 * 10) / 10 }) }); }
  for (let i = 90; i >= 0; i--) if (i % 7 !== 4 && i % 5 !== 3) st.weights.push({ d: D(-i), kg: Math.round((72.4 + i * .018 + Math.sin(i / 3) * .35 + rnd(-3, 3) / 10) * 10) / 10 });
});
