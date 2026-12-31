/* Appearance, calendars, goals, the shape of a day, and the person's own copy of their data. */
import { S, CAT, save, shape, blank, forget, replace, demo } from '../core/store.js';
import { takeBack } from '../core/merge.js';
import { on, onInput, page, card, commit, change, open, ask, render, toast, setNotice, shareFile, parts, section, link, facts, fold, meter, esc, $ } from '../core/ui.js';
import { today, addDays, iso, hm, near, dt, num, many, pos, pad, shortDay } from '../core/util.js';
import { guessCat } from '../core/parse.js';
import * as R from '../logic/review.js';

export const RUN = 'shortcuts://run-shortcut?name=Desk';

/* ---------- appearance ---------- */
const theme = () => { try { const t = localStorage.getItem('desk.theme'); return t === 'light' || t === 'dark' ? t : 'auto'; } catch (e) { return document.documentElement.dataset.theme || 'auto'; } };
/* The colour around the page follows too: both tags get the chosen one, or go back to one each. */
function paint(t) {
  if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  document.querySelectorAll('meta[name=theme-color]').forEach(m => { m.content = (t === 'auto' ? m.media.includes('dark') : t === 'dark') ? '#000000' : '#ffffff'; });
}
export function setTheme(t) {
  try { if (t === 'auto') localStorage.removeItem('desk.theme'); else localStorage.setItem('desk.theme', t); } catch (e) { /* not remembered, still applied */ }
  paint(t); render();
}
paint(theme());
on('set-theme', b => setTheme(b.dataset.v));

/* ---------- the page ---------- */
const GOALS = [['kcal', 'Calories', 1, 500, 10000], ['protein', 'Protein, g', 1, 10, 500], ['carbs', 'Carbs, g', 1, 10, 1000], ['fat', 'Fat, g', 1, 10, 500], ['water', 'Water, litres', 1000, .2, 10], ['sleep', 'Sleep, hours', 60, 2, 14]], FOCUS = ['focus', 'Focus session, minutes', 1, 1, 240];
const numField = ([k, label, by]) => `<label class="set-f"><span>${label}</span><input data-i="set-num" data-k="${k}" data-was="${S.settings[k] ?? ''}" value="${S.settings[k] ? String(+(S.settings[k] / by).toFixed(2)) : ''}" inputmode="decimal" autocomplete="off" ${k === 'focus' ? '' : 'placeholder="No goal"'}></label>`;
const hours = (k, label, a, z) => `<label class="set-f"><span>${label}</span><select data-i="set-hour" data-k="${k}">${Array.from({ length: z - a + 1 }, (_, i) => a + i).map(h => `<option value="${h}" ${S.settings[k] === h ? 'selected' : ''}>${pad(h)}:00</option>`).join('')}</select></label>`;
const said = id => `<p class="soft small set-said" id="said-${id}" role="status"></p>`;
const calendars = () => [...new Set(S.events.map(e => e.cal))].filter(Boolean).sort((a, b) => a.localeCompare(b));
const lastCopy = () => { if (!S.lastCopy) return 'No copy saved yet.'; const n = R.copyAge(S, today()); return n === null ? 'Last copy ' + shortDay(S.lastCopy) + '.' : n === 0 ? 'Last copy today.' : `Last copy ${many(n, 'day')} ago.`; };
let erased = null;

page('settings', {
  tab: 'today', up: 'today', name: 'Settings', view: () => {
    const i = S.lastImport, cals = calendars(), t = theme(), used = JSON.stringify(S).length * 2;
    return `<h1>Settings</h1>
    ${section('Appearance', `<div class="chips">${Object.entries({ auto: 'Automatic', light: 'Light', dark: 'Dark' }).map(([k, n]) => `<button class="chip" data-a="set-theme" data-v="${k}" aria-pressed="${t === k}">${n}</button>`).join('')}</div>`)}
    ${section('Calendars', `<p class="soft">${i && i.at ? `Updated ${near(iso(i.at)).replace(/^(To|Yes)/, x => x.toLowerCase())} at ${hm(i.at)}, ${many(i.count, 'event')} ahead.` : 'Not connected yet. You build one shortcut on your iPhone, then a tap brings your events in.'}</p>
      ${i && i.badCount ? fold('set-bad', `${many(i.badCount, 'line')} could not be read`, `<p class="soft small set-bad">${i.bad.map(esc).join('<br>')}</p>${i.badCount > i.bad.length ? `<p class="soft small gap1">And ${i.badCount - i.bad.length} more.</p>` : ''}`) : ''}
      <div class="row wrap gap1">${i && i.at ? `<a class="btn main" href="${RUN}">Update now</a>` : '<a class="btn main" href="guide.html">Set up the shortcut</a>'}<button class="btn" data-a="set-paste">Paste from the shortcut</button></div>${i && i.at ? '<p class="gap1"><a class="link set-guide" href="guide.html">How the shortcut works</a></p>' : ''}
      ${cals.length ? `<div class="set-cals gap1">${cals.map(c => `<label><span>${esc(c)}</span><select data-i="set-cal" data-cal="${esc(c)}">${Object.keys(CAT).map(k => `<option value="${k}" ${(S.calMap[c] || guessCat(c)) === k ? 'selected' : ''}>${CAT[k]}</option>`).join('')}</select></label>`).join('')}</div>` : ''}${said('cal')}`)}
    ${section('Daily goals', `<div class="set-two">${GOALS.map(numField).join('')}</div>${said('goals')}`)}
    ${section('Your day', `<div class="set-two">${hours('dayFrom', 'Starts at', 0, 23)}${hours('dayTo', 'Ends at', 1, 24)}${numField(FOCUS)}</div>${said('day')}`)}
    ${section('Your data', `<p>Everything you write stays in this browser, on this phone. Clearing Safari's data deletes it, so keep a copy in Files.</p>
      <p class="soft gap1">${S.lastCopy || R.entries(S) ? lastCopy() : 'There is nothing to copy yet.'}</p><div class="row wrap gap1"><button class="btn main" data-a="set-copy">Save a copy</button><button class="btn" data-a="set-load">Load a copy</button></div>
      <p class="soft small gap2">Using ${used < 1e6 ? num(Math.ceil(used / 1000)) + ' KB' : num(used / 1e6, 1) + ' MB'} of the 5 MB a browser usually allows.</p>${meter(used, 5e6)}
      <div class="row wrap gap2">${erased ? '<button class="btn" data-a="set-unerase">Bring back what was erased</button>' : '<button class="btn danger" data-a="set-erase">Erase everything</button>'}</div><div class="set-end"></div>`)}`;
  }
});

/* ---------- saving each setting as it changes ---------- */
/* The page is not redrawn, or the keyboard would close while typing. */
const timers = {};
function tell(id, text, wrong) { clearTimeout(timers[id]); const p = $('#said-' + id); if (!p) return; p.textContent = text; p.classList.toggle('down', !!wrong); if (!wrong) timers[id] = setTimeout(() => { p.textContent = ''; }, 2500); }
onInput('set-num', el => {
  const [k, label, by, lo, hi] = [...GOALS, FOCUS].find(x => x[0] === el.dataset.k), box = k === 'focus' ? 'day' : 'goals', was = el.dataset.was === '' ? null : +el.dataset.was, n = pos(el.value), clear = !el.value.trim();
  const ok = clear ? k !== 'focus' : n !== null && n >= lo && n <= hi;
  /* Half-typed numbers must not stay behind: anything out of range puts back what was there. */
  S.settings[k] = ok ? (clear ? null : Math.round(n * by)) : was; const kept = save();
  el.setAttribute('aria-invalid', !ok); clearTimeout(timers[box]);
  timers[box] = setTimeout(() => { if (ok) { if (kept) tell(box, demo ? 'Changed for this example' : 'Saved'); } else tell(box, `${label.split(',')[0]}: write a number from ${num(lo, 1)} to ${num(hi)}.`, true); }, 700);
});
onInput('set-hour', el => {
  const k = el.dataset.k, g = S.settings; g[k] = +el.value;
  /* A day lasts at least an hour, so the other end moves along when they cross. */
  if (g.dayTo <= g.dayFrom) { const o = k === 'dayFrom' ? 'dayTo' : 'dayFrom'; g[o] = k === 'dayFrom' ? g.dayFrom + 1 : g.dayTo - 1; $(`[data-k="${o}"]`).value = g[o]; }
  if (save()) tell('day', 'Saved');
});
onInput('set-cal', el => { S.calMap[el.dataset.cal] = el.value; if (save()) tell('cal', 'Saved'); });
on('set-paste', async () => {
  let text = ''; try { text = await navigator.clipboard.readText(); } catch (e) { return toast('Allow pasting when your iPhone asks, then try again.'); }
  if (!text.trim()) return toast('There is nothing to paste. Run the shortcut first.');
  parts.actions.receive({ dataset: { text } });
});

/* ---------- the person's own copy ---------- */
export async function saveCopy() {
  const now = Date.now();
  try { await shareFile(`desk-${today()}.json`, 'application/json', JSON.stringify({ ...S, lastCopy: now })); } catch (e) { return toast('No copy was saved.'); }
  commit(() => { S.lastCopy = now; }); toast('Copy saved');
}
on('set-copy', saveCopy);
const holds = s => [['Notes', s.tasks.length], ['Habits', s.habits.length], ['Days with entries', Object.keys(s.days).length], ['Workouts', s.sessions.length], ['Accounts', s.accounts.length], ['Subscriptions', s.subs.length], ['Savings goals', s.pots.length], ['Recipes', s.meals.extra.length], ['Goals', s.goals.length], ['People', s.people.length], ['Calendar events', s.events.length]].filter(x => x[1]).map(x => [x[0], num(x[1])]);
let chooser;
export function loadCopy() {
  chooser = document.createElement('input'); chooser.type = 'file'; chooser.accept = '.json,application/json';
  chooser.addEventListener('change', async () => {
    const f = chooser.files[0]; if (!f) return; let s = null;
    try { s = shape(JSON.parse(await f.text())); } catch (e) { /* said below */ }
    if (!s) return toast('That file is not a Desk copy. Nothing was changed.');
    const l = holds(s), at = s.lastCopy || f.lastModified;
    open({ title: 'Load this copy?', ok: 'Replace what is here', html: `<p class="gap1">Saved on ${dt(at, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}. ${l.length ? 'It holds:' : 'It is empty.'}</p>${l.length ? facts(l) : ''}<p class="soft gap1">It takes the place of everything in Desk now, ${many(R.entries(S), 'entry', 'entries')}. You can undo right after.</p>`, save: () => { setNotice(''); change('Copy loaded', () => replace(s)); } });
  });
  chooser.click();
}
on('set-load', loadCopy);
on('set-erase', () => ask('Erase everything?', 'This removes every note, habit, workout, meal, balance, goal, person and journal entry from Desk on this phone. Your iPhone calendars are not touched. You can bring it back until you close Desk.', 'Erase everything', () => {
  erased = JSON.stringify(S); forget(); setNotice(''); save(); render(); toast('Everything erased', unerase);
}));
/* What was written after erasing stays beside what comes back. */
const recovered = () => { const old = JSON.parse(erased); erased = null; replace(takeBack(old, blank(), S)); };
function unerase() { if (!erased) return; recovered(); save(); render(); }
on('set-unerase', () => { if (erased) change('Everything is back', recovered); });

/* ---------- a gentle reminder on Today ---------- */
card(6, () => demo || !R.copyDue(S, today()) ? '' : `<section class="set-remind"><p>${S.lastCopy ? `Your last copy is ${many(R.copyAge(S, today()), 'day')} old.` : 'Your data has no copy yet.'} <span class="soft">Without one, clearing Safari would lose everything.</span></p><div class="row"><button class="btn" data-a="set-copy">Save a copy</button>${link('data-a="set-later"', 'Not this week')}</div></section>`);
on('set-later', () => change('Hidden for a week', () => { S.settings.copyLater = addDays(today(), 7); }));
