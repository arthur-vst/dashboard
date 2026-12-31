/* Focus: one timer at a time, shown as a floating line on every page and as a calm full sheet. */
import { S, byId, save } from '../core/store.js';
import { $, $$, on, onForm, onInput, page, hubRow, sample, open, close, sheet, change, commit, toast, dock, field, radios, section, ul, svg, iconBtn } from '../core/ui.js';
import { esc, today, addDays, dur, hm, many, pos } from '../core/util.js';
import { finishTask } from '../core/plan.js';
import { bars } from '../core/charts.js';
import * as F from '../logic/focus.js';
import { groups, doneText } from '../logic/notes.js';

const BREAK = 5, LATE = 10 * 6e4;
const now = () => F.usable(S.focus.active) ? S.focus.active : null;
const openTask = id => { const t = id && byId('tasks', id); return t && !t.done ? t : null; };
const name = a => a.rest ? 'Break' : a.text || 'Focus';

/* ---------- choosing how long ---------- */
const LENGTHS = { 15: '15', 25: '25', 45: '45', 60: '60', own: 'Other' };
const lengths = () => { const n = S.settings.focus || 25, own = !LENGTHS[n]; return `<div class="f"><span>Minutes</span>${radios(own ? 'own' : n, LENGTHS, 'mins')}<div class="focus-own">${field('Your own number of minutes', 'own', own ? n : '', 'inputmode="numeric" autocomplete="off"')}</div></div>`; };
const chosen = v => v.mins === 'own' ? Math.round(pos(v.own) || 0) : +v.mins;
const badLength = v => chosen(v) >= 1 && chosen(v) <= 600 ? '' : 'Type a number of minutes, from 1 to 600.';

/* startFocus({ task, text, mins }): starts at once, or asks for the length when `mins` is missing. */
export function startFocus({ task = null, text = '', mins } = {}) {
  if (mins) { begin({ task, text, mins }); return; }
  open({ title: 'Start focus', html: `${text ? `<p class="soft note-clip">${esc(text)}</p>` : ''}${lengths()}`, ok: 'Start', check: badLength, save: v => begin({ task, text, mins: chosen(v) }) });
}
function begin(o) {
  wakeSound();
  const at = Date.now(), a = now(), kept = a && F.entry(a, at), put = () => { if (kept) S.focus.log.push(kept); S.focus.active = F.begin(o, at); };
  ended = null;
  if (kept) change(`${dur(kept.mins)} kept from the focus before`, put); else commit(put);
  face();
}
on('focus-again', b => begin({ task: b.dataset.id || null, text: b.dataset.v, mins: +b.dataset.d }));
on('focus-break', b => begin({ task: b.dataset.id || null, text: b.dataset.v, mins: BREAK, rest: +b.dataset.d }));

/* ---------- while it runs ---------- */
let timer, ended = null, drawn = '';
/* One place compares the clock with what is on screen. Only the digits change each second, so buttons stay put under a thumb. */
function sync() {
  clearTimeout(timer);
  const at = Date.now(); let a = now();
  if (a && F.over(a, at)) { finish(a, at); a = null; }
  const key = a ? JSON.stringify([a.task, a.text, a.mins, F.paused(a), !!a.rest, a.s]) : ended ? 'ended' + ended.at : '';
  if (key !== drawn) {
    const on = document.activeElement.closest('[data-dock=focus] [data-a]'), el = (drawn = key, dock('focus', a ? line(a) : ended ? endedLine() : null)), same = on && el && $(`[data-a="${on.dataset.a}"]`, el);
    if (same) same.focus();
  }
  const f = sheet.open && $('#focus-face');
  if (f && !a) close();
  if (f && a && f.dataset.key !== key) {
    const held = f.contains(document.activeElement) && document.activeElement.dataset.a;
    f.dataset.key = key; f.innerHTML = faceView(a, at); if (held) $(`[data-a="${held}"]`, f).focus();
  }
  if (a) {
    const text = F.clock(F.left(a, at));
    for (const el of $$('[data-focus-time]')) if (el.textContent !== text) el.textContent = text;
    for (const el of $$('[data-focus-bar]')) el.style.width = F.share(a, at) * 100 + '%';
  }
  keepAwake(!!a && !F.paused(a) && !document.hidden);
  timer = setTimeout(sync, a && !F.paused(a) ? F.left(a, at) % 1000 + 20 : 1000);
}
const pauseBtn = a => iconBtn(F.paused(a) ? 'play' : 'pause', F.paused(a) ? 'Go on' : 'Pause', 'data-a="focus-pause"');
const line = a => `<button class="focus-line" data-a="focus-open" aria-label="Open the timer: ${esc(name(a))}"><span data-focus-time></span><span class="note-clip">${esc(name(a))}${F.paused(a) ? ', paused' : ''}</span></button>${pauseBtn(a)}`;
const endedLine = () => `<button class="focus-line" data-a="focus-ended"><span>${ended.rest ? 'Break over' : dur(ended.mins) + ' done'}</span><span class="note-clip">${esc(ended.text)}</span></button><button class="icon note-x" data-a="focus-dismiss" aria-label="Dismiss">${svg('plus')}</button>`;
const faceView = (a, at) => `<p class="focus-on">${esc(name(a))}</p><p class="focus-time" role="timer" data-focus-time></p><div class="meter"><i data-focus-bar></i></div>
  <p class="soft small">${F.paused(a) ? 'Paused' : `Ends at ${hm(F.endsAt(a, at))}. Keep Desk on screen to hear the end.`}</p>
  <div class="focus-btns"><button type="button" class="btn main" data-a="focus-pause">${F.paused(a) ? 'Go on' : 'Pause'}</button><button type="button" class="btn" data-a="focus-more">5 min more</button><button type="button" class="btn" data-a="focus-stop">${a.rest ? 'End the break' : 'Stop'}</button></div>
  ${!a.rest && openTask(a.task) ? `<button type="button" class="link" data-a="focus-done" data-id="${esc(a.task)}">Stop and mark the note done</button>` : ''}`;
function face() { if (!now()) return; open({ title: now().rest ? 'Break' : 'Focus', html: '<div id="focus-face" class="focus-face"></div>' }); sync(); }
on('focus-open', face);
on('focus-pause', () => { wakeSound(); if (now()) commit(() => { const a = now(), at = Date.now(); S.focus.active = F.paused(a) ? F.resume(a, at) : F.pause(a, at); }); sync(); });
on('focus-more', () => { if (now()) commit(() => { S.focus.active = F.extend(now(), 5); }); sync(); });
const stop = at => { const e = F.entry(now(), at); if (e) S.focus.log.push(e); S.focus.active = null; };
on('focus-stop', () => {
  const a = now(), at = Date.now(); if (!a) return; const e = F.entry(a, at);
  close(); change(a.rest ? 'Break ended' : e ? `Focus stopped, ${dur(e.mins)} kept` : 'Focus stopped. Under a minute is not kept.', () => stop(at)); sync();
});
/* Works both during a focus and after it. */
on('focus-done', b => {
  const t = openTask(b.dataset.id), at = Date.now(); close(); ended = null; if (!t) return sync();
  change(doneText(t, today()), () => { if (now()) stop(at); finishTask(S, byId('tasks', b.dataset.id)); }); sync();
});

/* ---------- the end ---------- */
function finish(a, at) {
  const e = F.entry(a, at), end = a.s + a.mins * 6e4, late = at - end > LATE;
  /* Typing and other sheets are not interrupted: the floating line waits instead. */
  const held = document.activeElement, quiet = (sheet.open && !$('#focus-face')) || (!sheet.open && held && held.matches('#view input, #view textarea, #view select'));
  const put = () => { if (e) S.focus.log.push(e); S.focus.active = null; };
  ended = { at: end, task: a.task, text: a.text, mins: a.rest || a.mins, rest: !!a.rest };
  if (quiet) { put(); save(); } else commit(put);
  if (late) { toast(a.rest ? 'Your break is over' : `Focus finished at ${hm(end)}, ${dur(a.mins)} kept`); if (a.rest) ended = null; return; }
  chime(); if (navigator.vibrate) navigator.vibrate(200);
  toast(a.rest ? 'Break over' : `Focus finished, ${dur(a.mins)} kept`);
  if (!quiet && !document.hidden) showEnd();
}
function showEnd() {
  const x = ended; if (!x) return;
  const t = openTask(x.task), data = `data-id="${esc(x.task || '')}" data-v="${esc(x.text)}" data-d="${x.mins}"`, btn = (a, n, main) => `<button type="button" class="btn${main ? ' main' : ''}" data-a="${a}" ${data}>${n}</button>`;
  open({ title: x.rest ? 'Break over' : 'Focus finished', closed: () => { if (ended === x) { ended = null; sync(); } },
    html: `<div class="focus-face">${x.text ? `<p class="focus-on">${esc(x.text)}</p>` : ''}<p class="focus-time">${x.rest ? BREAK : x.mins}<span class="unit"> min</span></p><p class="soft small">${x.rest ? 'Ready for the next one?' : 'Kept in your focus time.'}</p>
    <div class="focus-btns">${!x.rest && t ? btn('focus-done', 'Mark the note done', true) : ''}${x.rest ? btn('focus-again', `Focus ${dur(x.mins)} again`, true) : btn('focus-break', `Take ${BREAK} minutes`, !t) + btn('focus-again', 'Go again')}</div></div>` });
}
on('focus-ended', showEnd);
on('focus-dismiss', () => { ended = null; sync(); });

/* ---------- screen and sound, where the phone allows them ---------- */
let lock = null, asking = false;
async function keepAwake(want) {
  if (!want) { if (lock) { lock.release().catch(() => {}); lock = null; } return; }
  if ((lock && !lock.released) || asking || !navigator.wakeLock) return;
  asking = true; try { lock = await navigator.wakeLock.request('screen'); } catch (e) { lock = null; } asking = false;
}
/* Sound is only allowed after a tap, so the start tap prepares it. "ambient" leaves music playing. */
let audio = null;
function wakeSound() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume().catch(() => {}); } catch (e) { audio = null; }
}
function chime() {
  if (!audio || audio.state !== 'running') return;
  [0, .5].forEach((wait, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + wait;
    o.frequency.value = i ? 660 : 528; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + .04); g.gain.exponentialRampToValueAtTime(.001, t + .9);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 1);
  });
}
/* The data is there once every module has run. */
document.addEventListener('DOMContentLoaded', sync);
document.addEventListener('visibilitychange', sync);
addEventListener('pageshow', e => { if (e.persisted) sync(); });

/* ---------- the page ---------- */
function startForm() {
  const g = groups(S, { today: today(), energy: S.energy[today()] ?? 100 }), some = [...g.pinned.filter(t => t.date && t.date <= today()), ...g.today].slice(0, 3);
  return section('Start', `<form data-f="focus-start"><input type="hidden" name="task"><input name="text" data-i="focus-text" aria-label="What are you working on?" placeholder="What are you working on?" autocomplete="off" enterkeyhint="done">
    ${some.length ? `<div class="chips gap1" id="focus-notes">${some.map(t => `<button type="button" class="chip" data-a="focus-pick" data-id="${esc(t.id)}" aria-pressed="false"><span class="note-clip">${esc(t.text)}</span></button>`).join('')}</div>` : ''}
    ${lengths()}<p class="down small" role="alert"></p><button class="btn main focus-go">Start</button></form>`);
}
on('focus-pick', b => {
  const f = b.closest('form'), was = b.getAttribute('aria-pressed') === 'true', t = byId('tasks', b.dataset.id);
  $$('#focus-notes button').forEach(x => x.setAttribute('aria-pressed', x === b && !was)); f.elements.task.value = was ? '' : b.dataset.id; f.elements.text.value = was || !t ? '' : t.text;
});
onInput('focus-text', el => { el.form.elements.task.value = ''; $$('#focus-notes button').forEach(x => x.setAttribute('aria-pressed', false)); });
onForm('focus-start', (v, f) => { const bad = badLength(v); $('[role=alert]', f).textContent = bad; if (!bad) begin({ task: v.task || null, text: v.text.trim(), mins: chosen(v) }); });

page('focus', {
  tab: 'life', up: 'life', name: 'Focus', view: () => {
    const T = today(), log = S.focus.log, sum = F.totals(log, T), a = now(), notes = F.byNote(log, addDays(T, -29)).slice(0, 10);
    setTimeout(sync);
    return `<h1>Focus</h1><div class="focus-sums gap2"><div><span class="soft small">Today</span><p class="num">${sum.today ? dur(sum.today) : 'Nothing yet'}</p></div><div><span class="soft small">This week</span><p class="num">${sum.week ? dur(sum.week) : 'Nothing yet'}</p></div></div>
    ${a ? section('Under way', `<p class="note-clip">${esc(name(a))}</p><p class="hero focus-big" data-focus-time>${F.clock(F.left(a, Date.now()))}</p><div class="meter"><i data-focus-bar></i></div><button class="btn main focus-go" data-a="focus-open">Open the timer</button>`) : startForm()}
    ${log.length ? section('Last 14 days', bars({ id: 'focus', data: F.series(log, T), fmt: v => v ? dur(v) : 'None', name: 'Minutes of focus' })) : ''}
    ${notes.length ? section('By note, last 30 days', ul(notes.map(x => { const t = x.task && byId('tasks', x.task), body = `<span class="grow"><span class="t1">${x.text ? esc(x.text) : 'Without a name'}</span><span class="line2">${many(x.times, 'time')}</span></span><span class="when">${dur(x.mins)}</span>`; return `<li>${t ? `<button class="tap row" data-a="edit" data-id="${esc(t.id)}">${body}<i class="chev" aria-hidden="true"></i></button>` : body}</li>`; }))) : ''}`;
  }
});
hubRow(50, () => { const s = F.totals(S.focus.log, today()); return { page: 'focus', title: 'Focus', sub: now() ? 'A timer is running' : s.week ? dur(s.week) + ' this week' : 'A timer for one thing at a time', right: s.today ? dur(s.today) : '' }; });

sample((st, { D, rnd }) => {
  const t = n => st.tasks.find(x => x.text.startsWith(n)) || {}, about = [t('Send the video brief'), t('Ideas for the next video'), t('Renew the passport'), { text: 'Edit the city video' }, { text: 'Read' }];
  for (let i = 90; i >= 0; i--) for (let k = rnd(0, 3) - (i % 7 === 2 ? 1 : 0); k > 0; k--) { const a = about[rnd(0, 4)]; st.focus.log.push({ d: D(-i), mins: [15, 25, 25, 45][rnd(0, 3)], task: a.id || null, text: a.text || 'Read' }); }
});
