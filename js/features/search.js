/* One field over everything in Desk: what was written, every page, and common actions. */
import { S, dayOf } from '../core/store.js';
import { on, onForm, onInput, page, parts, change, commit, go, toast, ui, section, ul, link, esc, $ } from '../core/ui.js';
import { today, plain, near, many } from '../core/util.js';
import { parseQuick, everyText } from '../core/parse.js';
import { PAGES, COMMANDS, matches, raw, remember } from '../logic/search.js';
import { setTheme, saveCopy, loadCopy, RUN } from './settings.js';
import { personSheet } from './people.js';
import * as focus from './focus.js';

/* The query lives in ui.at, so coming back with a swipe finds the same results. */
const query = () => ui.at.q || '';
let recent = [], openAll = new Set(), at0 = null;

const DO = {
  dark: () => { setTheme('dark'); toast('Dark appearance'); }, light: () => { setTheme('light'); toast('Light appearance'); }, auto: () => { setTheme('auto'); toast('Following your iPhone'); },
  copy: saveCopy, load: loadCopy, person: () => personSheet(), ritual: () => go('ritual'), update: () => { location.href = RUN; },
  water: () => change('250 ml of water added', () => { dayOf().water += 250; }),
  hide: () => { commit(() => { S.settings.hide = !S.settings.hide; }); toast(S.settings.hide ? 'Amounts are hidden' : 'Amounts are shown'); },
  focus: () => focus.startFocus ? focus.startFocus({ task: null, text: '', mins: S.settings.focus }) : go('focus')
};
on('search-do', b => DO[b.dataset.id]());

/* Every page: the known ones that exist, then any other the Life tab lists. */
function places() {
  const l = PAGES.filter(p => parts.pages[p.page]).map(p => ({ ...p, name: p.name || parts.pages[p.page].name }));
  for (const h of parts.hub) { const r = h.view(); if (r && r.page && !l.some(p => p.page === r.page)) l.push({ page: r.page, name: raw(r.title), words: raw(r.title) }); }
  return l;
}
const to = p => `data-a="go" data-page="${esc(p.page)}"${p.id ? ` data-id="${esc(p.id)}"` : ''}`;
const line = r => `<li><button class="tap row grow" ${r.go || ''}><span class="grow"><span class="t1">${esc(raw(r.title))}</span>${r.sub ? `<span class="line2">${esc(raw(r.sub))}</span>` : ''}</span><i class="chev" aria-hidden="true"></i></button></li>`;
const group = (name, l) => l.length ? section(esc(name), ul((openAll.has(name) ? l : l.slice(0, 6)).map(line)) + (l.length > 6 && !openAll.has(name) ? link(`data-a="search-all" data-id="${esc(name)}"`, `Show all ${l.length}`) : '')) : '';

function results() {
  const text = query().trim(), q = plain(text);
  if (!q) return `${recent.length ? section('Recent', `<div class="chips">${recent.map(r => `<button class="chip search-recent" data-a="search-again" data-id="${esc(r)}">${esc(r)}</button>`).join('')}</div>`) : ''}
    ${section('Go to', `<div class="chips">${places().map(p => `<button class="chip" ${to(p)}>${esc(p.name)}</button>`).join('')}</div>`)}`;
  const first = [...places().filter(p => matches(p.words + ' ' + p.name, q)).map(p => ({ title: p.name, sub: 'Page', go: to(p) })), ...COMMANDS.filter(c => matches(c.words, q)).map(c => ({ title: c.title, go: `data-a="search-do" data-id="${c.act}"` }))];
  /* One feature failing to search must not hide the others. */
  const found = parts.finders.map(f => { try { return [f.name, f.find(q) || []]; } catch (e) { return [f.name, []]; } }), n = first.length + found.reduce((n, f) => n + f[1].length, 0);
  const t = parseQuick(text, today()), when = [t.date && near(t.date) + (t.time ? ' at ' + t.time : ''), everyText(t.every), t.imp && 'important'].filter(Boolean).join(', ');
  return `<p class="soft small gap1" role="status">${n ? many(n, 'result') : 'Nothing found'}</p>${group('Go to', first)}${found.map(f => group(...f)).join('')}
    ${section('', `<ul class="list search-add"><li><button class="tap row grow" data-a="search-note"><span class="grow"><span class="t1">Add “${esc(t.text)}” as a note</span><span class="line2">${when || 'Any time'}</span></span></button></li></ul>`)}`;
}
const refresh = () => { const el = $('#search-results'); if (el) el.innerHTML = results(); };

page('search', {
  tab: 'today', up: 'today', name: 'Search', view: at => {
    /* Focus on opening only: not when something redraws, nor when coming back to results. */
    if (at !== at0) { at0 = at; openAll = new Set(); if (!at.q) queueMicrotask(() => { const f = $('#search-field'); if (f) f.focus({ preventScroll: true }); }); }
    return `<h1>Search</h1><form class="gap1 search-form" data-f="search-go" role="search"><input id="search-field" type="search" data-i="search" value="${esc(query())}" placeholder="Notes, people, pages, actions" aria-label="Search Desk" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search">${`<button type="button" class="link" data-a="search-clear" ${query() ? '' : 'hidden'}>Clear</button>`}</form><div id="search-results">${results()}</div>`;
  }
});
const set = q => { at0 = ui.at = { ...ui.at, q }; openAll = new Set(); $('[data-a="search-clear"]').hidden = !q; refresh(); };
onInput('search', el => set(el.value));
onForm('search-go', () => { recent = remember(recent, query()); $('#search-field').blur(); });
on('search-clear', () => { const f = $('#search-field'); f.value = ''; set(''); f.focus(); });
on('search-again', b => { $('#search-field').value = b.dataset.id; set(b.dataset.id); });
on('search-all', b => { openAll.add(b.dataset.id); refresh(); });
on('search-note', () => {
  const text = query().trim(); if (!text) return; const t = parseQuick(text, today());
  recent = remember(recent, text); at0 = ui.at = { ...ui.at, q: '' };
  change('Note added' + (t.date ? ' for ' + near(t.date).replace(/^To/, 'to') : ''), () => { S.tasks.push(t); });
});
/* Opening any result remembers what led to it. Capture, so it runs before the page changes. */
document.addEventListener('click', e => { if (query() && ui.page === 'search' && e.target.closest('#search-results [data-a]:not([data-a="search-all"])')) recent = remember(recent, query()); }, true);
