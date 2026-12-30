/* Starts Desk: loads every feature, reads the saved data, listens for taps. */
import { S, save, read, replace, start, demo, unreadable, isOurs } from './core/store.js';
import { $, ui, parts, render, go, back, toast, setNotice, sheet } from './core/ui.js';
import { today, many } from './core/util.js';
import { parsePayload, applyImport } from './core/parse.js';
import { sampleState } from './sample.js';
import './features/today.js';
import './features/notes.js';
import './features/habits.js';
import './features/calendar.js';
import './features/focus.js';
import './features/body.js';
import './features/training.js';
import './features/sleep.js';
import './features/food.js';
import './features/meals.js';
import './features/life.js';
import './features/money.js';
import './features/goals.js';
import './features/journal.js';
import './features/people.js';
import './features/review.js';
import './features/search.js';
import './features/settings.js';

const example = window.DESK_DEMO || new URLSearchParams(location.search).has('demo');
start({ sample: example ? () => sampleState(parts.samples) : null, fail: () => toast('Your phone refused to save this. Save a copy from Settings.') });
if (unreadable) setNotice('<p class="banner small">Your saved data could not be read, so Desk opened empty. Load your last copy from Settings.</p>');

/* ---------- receiving the calendars ---------- */
export function receive(text) {
  const p = applyImport(S, parsePayload(text), new Date());
  save(); render();
  toast(p.calendar ? `Calendar updated, ${many(p.events.length, 'event')} ahead` : p.health ? 'That is the old Health shortcut. Desk now only reads calendars: see Settings.' : 'No events arrived. Settings shows what was received.');
}
function fromAddress() {
  const h = location.hash; if (!h.startsWith('#h=')) return;
  history.replaceState(history.state, '', location.pathname + location.search);
  let t; try { t = decodeURIComponent(h.slice(3)); } catch (e) { return toast('The shortcut sent something unreadable. Check its URL Encode step.'); }
  receive(t);
}
parts.actions.receive = b => receive(b.dataset.text);

/* ---------- listening ---------- */
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && parts.actions[b.dataset.a]) parts.actions[b.dataset.a](b, e); });
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target, fn = parts.forms[f.dataset.f]; if (fn) fn(Object.fromEntries(new FormData(f)), f); });
document.addEventListener('input', e => {
  const t = e.target, b = t.closest('[data-i]');
  if (b && parts.inputs[b.dataset.i]) parts.inputs[b.dataset.i](t, e);
  if (t.tagName === 'TEXTAREA') { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; }
});
document.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.keep; if (k) ui.open[k] = e.target.open; }, true);
addEventListener('popstate', e => { const s = e.state; if (sheet.open) sheet.close(); if (s && s.desk && parts.pages[s.page]) { ui.page = s.page; ui.at = s.at || {}; render(true); scrollTo(0, s.y || 0); } else { ui.page = 'today'; ui.at = {}; render(true); } });
addEventListener('hashchange', fromAddress);
addEventListener('storage', e => { if (isOurs(e.key) && !demo) { replace(read()); if (!sheet.open) render(); } });
let seen = today();
document.addEventListener('visibilitychange', () => { if (!document.hidden && seen !== today()) { seen = today(); ui.pick = {}; if (!sheet.open) render(); } });

const was = history.state; if (was && was.desk && parts.pages[was.page]) { ui.page = was.page; ui.at = was.at || {}; }
if (location.hash.startsWith('#h=')) { ui.page = 'today'; ui.at = {}; }
history.scrollRestoration = 'manual';
render(); fromAddress();
document.documentElement.dataset.ready = '1';
if (!demo && 'serviceWorker' in navigator && isSecureContext) {
  const had = !!navigator.serviceWorker.controller; let told = false;
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !told) { told = true; toast('Desk has been updated. It shows next time you open it.'); } });
}
if (!demo && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
