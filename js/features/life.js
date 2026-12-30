/* The Life tab: one row per subject, each saying where it stands, then the last seven days. */
import { S } from '../core/store.js';
import { parts, page, row, ul, section } from '../core/ui.js';
import { dt, today, addDays, longDay, many } from '../core/util.js';
import { dayShare } from '../logic/habits.js';
import { yearLine } from '../logic/goals.js';
import { MOODS, moodOf, written } from '../logic/journal.js';
import { face } from './journal.js';

function week() {
  const t = today(), l = [6, 5, 4, 3, 2, 1, 0].map(i => { const d = addDays(t, -i); return { d, mood: moodOf(S.days[d]), wrote: written(S.days[d]), h: dayShare(S, d) }; });
  if (!l.some(x => x.wrote || x.h.kept)) return '';
  const habits = l.some(x => x.h.due);
  return section('Last seven days', `<div class="life-days">${l.map(x => `<button data-a="go" data-page="entry" data-id="${x.d}" aria-label="${longDay(x.d)}. ${x.mood ? 'Mood ' + MOODS[x.mood].toLowerCase() : 'No mood'}${x.h.due ? `. ${x.h.kept} of ${many(x.h.due, 'habit')}` : ''}"><span>${dt(x.d, { weekday: 'narrow' })}</span><b>${+x.d.slice(8)}</b>${x.mood ? face(x.mood) : '<span class="none"></span>'}${habits ? `<span class="goal-bar"><i style="width:${x.h.due ? x.h.kept / x.h.due * 100 : 0}%"></i></span>` : ''}</button>`).join('')}</div><p class="soft small gap1">Mood${habits ? ' and habits kept' : ''}. Tap a day to write about it.</p>`);
}
page('life', {
  tab: 'life', name: 'Life', view() {
    const rows = parts.hub.map(h => h.view()).filter(Boolean);
    return `<h1>Life</h1><p class="soft gap1">${yearLine(today().slice(0, 4), today())}</p>${ul(rows.map(r => row(`data-a="go" data-page="${r.page}"`, r.title, r.sub, r.right)), 'hub')}${week()}`;
  }
});
