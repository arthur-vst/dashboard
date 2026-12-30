/* Journal: a line a day and a mood. What is typed is kept at once; nothing is read into it. */
import { S, save, dayOf, peek } from '../core/store.js';
import { ui, on, onInput, page, card, hubRow, finder, sample, go, commit, change, render, share, shareFile, svg, row, ul, section, link, fold, $ } from '../core/ui.js';
import { esc, dt, today, addDays, addMonths, longDay, near, many, isDay } from '../core/util.js';
import * as J from '../logic/journal.js';

/* Five faces: only the mouth and the brows change. */
const MOUTH = { 1: 'M8.5 16.8q3.5-3.6 7 0', 2: 'M9 16.2q3-1.6 6 0', 3: 'M9 15.6h6', 4: 'M8.8 14.6q3.2 2.4 6.4 0', 5: 'M8 13.6q4 5.4 8 0z' };
export const face = m => `<svg class="mood" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M9 9v1M15 9v1${m === 1 ? 'M7.4 8l2.4-1M16.6 8l-2.4-1' : ''}"/><path d="${MOUTH[m]}"/></svg>`;

const rowsFor = s => Math.min(12, Math.max(2, s.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 34)), 0)));
/* The mood and the text of one day. data-a on the text only lets a redraw find it and give the focus back. */
function editor(d) {
  const x = peek(d), m = J.moodOf(x), text = typeof x.journal === 'string' ? x.journal : '', isToday = d === today();
  return `<div class="mood-pick" role="group" aria-label="Mood">${[1, 2, 3, 4, 5].map(i => `<button data-a="journal-mood" data-d="${d}" data-v="${i}" aria-pressed="${m === i}">${face(i)}<span>${J.MOODS[i]}</span></button>`).join('')}</div>
    <label class="journal-line"><span class="soft">${J.question(d)}</span><textarea data-a="journal-line" data-i="journal-line" data-d="${d}" rows="${rowsFor(text)}" placeholder="${isToday ? 'One line about today' : 'One line about this day'}">${esc(text)}</textarea></label>`;
}

/* ---------- keeping what is typed ---------- */
/* Every key goes into S, so a redraw shows it; saving waits for a short pause, or for leaving. */
let timer = null; const typed = {};
const flush = () => { if (timer) { clearTimeout(timer); timer = null; save(); } };
onInput('journal-line', t => {
  const d = t.dataset.d; typed[d] = t.value; put(d, t.value);
  clearTimeout(timer); timer = setTimeout(flush, 400);
});
function put(d, text) { if (text) dayOf(d).journal = text; else if (S.days[d]) delete S.days[d].journal; }
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
/* After a redraw the core gives the focus back; the caret returns to where it was. */
let last = null, caret = [0, 0];
const isLine = t => !!t && t.matches && t.matches('[data-i=journal-line]');
document.addEventListener('selectionchange', () => { const t = document.activeElement; if (isLine(t)) { last = t; caret = [t.selectionStart, t.selectionEnd]; } });
document.addEventListener('focusin', e => {
  const t = e.target; if (!isLine(t)) return;
  if (last && last !== t && !last.isConnected && last.dataset.d === t.dataset.d) { t.style.height = last.style.height; t.setSelectionRange(...caret); }
  last = t;
});
/* Runs once a redraw is over: a tap made later puts the caret where the finger is. */
new MutationObserver(() => { if (last && !last.isConnected) last = null; }).observe($('#view'), { childList: true });
document.addEventListener('focusout', e => { if (isLine(e.target)) flush(); });
/* Undoing something else goes back to before it, which must not take away a line typed since. */
document.addEventListener('click', e => {
  if (!e.target.closest('[data-a=undo]')) return;
  setTimeout(() => { let n = 0; for (const d in typed) if ((peek(d).journal || '') !== typed[d]) { put(d, typed[d]); n++; } if (n) { save(); render(); } });
}, true);
/* Another window may have written since. */
addEventListener('storage', () => { for (const d in typed) delete typed[d]; });

on('journal-mood', b => { const { d } = b.dataset, v = +b.dataset.v; commit(() => { const x = dayOf(d); if (x.mood === v) delete x.mood; else x.mood = v; }); });

/* ---------- Today ---------- */
card(90, () => new Date().getHours() >= 18 || J.written(peek(today())) ? section('Journal', editor(today()), link('data-a="go" data-page="journal"', 'All days')) : '');

/* ---------- all days ---------- */
const entryRow = (e, title) => `<li><button class="tap row grow" data-a="go" data-page="entry" data-id="${e.d}"><span class="grow"><span class="journal-text">${e.text ? esc(e.text) : `<span class="soft">${J.MOODS[e.mood]}</span>`}</span><span class="line2">${title || near(e.d)}</span></span>${e.mood ? `<span class="mood-wrap">${face(e.mood)}<span class="vh">${J.MOODS[e.mood]}</span></span>` : ''}</button></li>`;
const back = d => { const l = J.lookBack(S, d); return l.length ? section('Looking back', ul(l.map(e => entryRow(e, `${e.when}, ${longDay(e.d)}`)))) : ''; };
const found = q => { const l = J.search(S, q); return l.length ? `<p class="soft small gap1">${many(l.length, 'day')} found</p>${ul(l.slice(0, 60).map(e => entryRow(e, `${longDay(e.d)} ${e.d.slice(0, 4)}`)))}` : '<p class="soft gap1">Nothing found.</p>'; };
function monthList(l) {
  return J.byMonth(l).map((m, i) => i ? fold('journal-' + m.m, `${J.monthName(m.m)}, ${many(m.list.length, 'day')}`, ul(m.list.map(e => entryRow(e, dt(e.d, { weekday: 'long', day: 'numeric' }))))) : section(J.monthName(m.m), ul(m.list.map(e => entryRow(e))))).join('');
}
function moodYear(all) {
  const with_ = all.filter(e => e.mood), now = today().slice(0, 4), first = with_.length ? with_[with_.length - 1].d.slice(0, 4) : now, y = ui.journalYear && ui.journalYear >= first ? ui.journalYear : now; if (!with_.length) return '';
  const n = with_.filter(e => e.d.startsWith(y)).length;
  return `<section><div class="head"><h2>Moods of ${y}</h2>${first < now ? `<span class="row"><button class="icon" data-a="journal-year" data-v="${y - 1}" aria-label="Previous year" ${y > first ? '' : 'disabled'}>${svg('left')}</button><button class="icon" data-a="journal-year" data-v="${+y + 1}" aria-label="Next year" ${y < now ? '' : 'disabled'}>${svg('right')}</button></span>` : ''}</div>
    <div class="mood-year" role="img" aria-label="${many(n, 'day')} with a mood in ${y}">${J.moodYear(S, +y).map((r, m) => `<span>${dt(new Date(2026, m, 1), { month: 'narrow' })}</span>${r.map(v => `<i class="${v === null ? 'no' : 'm' + v}"></i>`).join('')}`).join('')}</div>
    <p class="mood-key soft small">${[1, 2, 3, 4, 5].map(i => `<span><i class="m${i}"></i>${J.MOODS[i]}</span>`).join('')}</p></section>`;
}
page('journal', {
  tab: 'life', up: 'life', name: 'Journal', view() {
    const t = today(), all = J.entries(S), past = all.filter(e => e.d !== t), q = ui.journalSearch || '', month = all.filter(e => e.d.startsWith(t.slice(0, 7))).length;
    return `<h1>Journal</h1><p class="soft gap1">${longDay(t)}</p><div class="gap2">${editor(t)}</div>
      ${back(t)}
      ${past.length ? `<section><input type="search" data-i="journal-search" value="${esc(q)}" placeholder="Search your journal" aria-label="Search your journal" autocomplete="off" enterkeyhint="search"><div id="journal-found">${q.trim() ? found(q) : ''}</div></section><div id="journal-all" ${q.trim() ? 'hidden' : ''}>${monthList(past)}${moodYear(all)}
      <section><p class="soft">${many(all.length, 'day')} written${month ? `, ${month} this month` : ''}.</p>${link('data-a="journal-export"', 'Save the whole journal as a text file')}</section></div>` : '<p class="soft gap2">What you write here stays on this phone.</p>'}
      <section>${link('data-a="journal-other"', 'Write about another day')}</section>`;
  }
});
/* Only the results change, so the keyboard stays up. */
onInput('journal-search', t => { const q = ui.journalSearch = t.value, on = !!q.trim(); $('#journal-found').innerHTML = on ? found(q) : ''; $('#journal-all').hidden = on; });
on('journal-year', b => { ui.journalYear = b.dataset.v; render(); });
on('journal-other', () => go('entry', { id: addDays(today(), -1) }));
on('journal-export', () => { flush(); shareFile(`journal-${today()}.txt`, 'text/plain', J.asText(S)); });

/* ---------- one day ---------- */
page('entry', {
  tab: 'life', up: 'journal', name: 'Journal', view({ id }) {
    const t = today(), d = isDay(id) && id <= t ? id : t;
    return `<div class="head journal-head"><h1>${near(d)}</h1><span class="row"><button class="icon" data-a="journal-day" data-v="${addDays(d, -1)}" aria-label="Previous day">${svg('left')}</button><button class="icon" data-a="journal-day" data-v="${addDays(d, 1)}" aria-label="Next day" ${d === t ? 'disabled' : ''}>${svg('right')}</button></span></div>
      <label class="journal-date soft"><span>${longDay(d)} ${d.slice(0, 4)}</span><input type="date" data-i="journal-goto" value="${d}" max="${t}" aria-label="Choose a day"></label>
      <div class="gap2">${editor(d)}</div>${back(d)}
      ${J.written(peek(d)) ? `<section class="row wrap"><button class="btn" data-a="journal-share" data-d="${d}">Share this day</button><button class="btn danger" data-a="journal-del" data-d="${d}">Delete</button></section>` : ''}`;
  }
});
const move = d => { ui.at = { id: d }; history.replaceState({ ...history.state, at: ui.at }, ''); render(); };
on('journal-day', b => move(b.dataset.v));
onInput('journal-goto', t => { if (isDay(t.value) && t.value <= today()) move(t.value); });
on('journal-share', b => { const d = b.dataset.d; share('Journal', J.entryText({ d, text: J.lineOf(peek(d)), mood: J.moodOf(peek(d)) })); });
on('journal-del', b => { const d = b.dataset.d; delete typed[d]; change('Day deleted', () => { delete S.days[d].journal; delete S.days[d].mood; }); });

/* ---------- elsewhere ---------- */
hubRow(40, () => {
  const l = J.entries(S), e = l[0]; if (!e) return { page: 'journal', title: 'Journal', sub: 'One line a day', right: '' };
  return { page: 'journal', title: 'Journal', sub: e.d === today() ? e.text ? esc(e.text) : 'Mood noted today' : `Last written ${near(e.d).replace(/^Yesterday$/, 'yesterday')}`, right: String(l.length) };
});
finder('Journal', q => J.search(S, q).slice(0, 20).map(e => ({ title: esc(e.text.length > 90 ? e.text.slice(0, 90) + '…' : e.text), sub: `${longDay(e.d)} ${e.d.slice(0, 4)}`, go: `data-a="go" data-page="entry" data-id="${e.d}"` })));

const LINES = ['Coffee on the balcony before anyone was up.', 'Long call with Léa, we laughed a lot.', 'Finished the edit. It finally breathes.', 'Rain all day, soup in the evening.', 'Walked home instead of taking the bus.', 'Slow morning, quick afternoon.', 'Dinner at my parents. Dad told the boat story again.', 'Could not focus much. Went to bed early.', 'Found the old photos from Annecy.', 'The clay set looks good under warm light.', 'Too many meetings, one good idea.', 'Market with Sam, came back with far too many clementines.', 'Read forty pages without looking at my phone.', 'A bit tired, nothing special.', 'First run in a while. Hard, then good.', 'Someone held the door and wished me a good day. It stayed with me.', 'Tried a new curry. Making it again.', 'The train was late, so I finished my book.', 'Cleaned the kitchen while listening to the radio.', 'Good talk about next year.', 'Headache until four, then better.', 'Saw a heron by the canal.', 'Said no to something, and felt lighter.', 'The client liked the first version.', 'Did very little, on purpose.', 'Cold and bright. Gloves next time.', 'Cooked for six, everyone stayed late.', 'Lost my keys, found them in the fridge.', 'A quiet evening with music.', 'Grandma remembered my exam from ten years ago.'];
sample((st, { T, D, rnd }) => {
  const add = (n, text, mood) => { const x = st.days[D(n)] = st.days[D(n)] || {}; if (text) x.journal = text; if (mood) x.mood = mood; };
  let mood = 3, i = 0;
  for (let n = 148; n > 0; n--) { mood = Math.max(1, Math.min(5, mood + rnd(-1, 1) + (mood < 3 ? rnd(0, 1) : 0))); if (rnd(1, 100) <= 80) add(-n, rnd(1, 10) > 1 ? LINES[i++ * 7 % LINES.length] : '', mood); }
  for (const [e, text] of [[addMonths(T, -1), 'The lights went up in our street.'], [addMonths(T, -12), 'Made a list for the new year, then went for a walk instead.']]) { const x = st.days[e] = st.days[e] || {}; x.journal = text; x.mood = 4; }
});
