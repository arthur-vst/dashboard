/* Sleep: last night in two taps, how rested it felt, two weeks, averages and tonight. */
import { S, dayOf, peek } from '../core/store.js';
import { $, on, onForm, onInput, page, sample, commit, change, toast, open, close, field, danger, radios, row, ul, section, link, meter, facts, empty, ui, render } from '../core/ui.js';
import { esc, today, addDays, isDay, pos, dt, near, dur, num, many } from '../core/util.js';
import { bars } from '../core/charts.js';
import { bodyPart } from './body.js';
import { sleepOf } from '../logic/body.js';
import * as Z from '../logic/sleep.js';

const times = () => { const u = Z.usual(S, today()); return { bed: u.bed || '23:00', up: u.up || '07:00' }; };
const LONGEST = 16 * 60;
const spanBad = m => !m ? 'Enter both times.' : m > LONGEST ? `That makes ${dur(m)}. Check the two times.` : '';
const FEEL = { 1: 'Worn out', 2: 'Tired', 3: 'So-so', 4: 'Good', 5: 'Fully rested' };
/* Times typed for last night but not saved yet: the page may be drawn again before that. */
let draft = null;
const timeFields = (bed, up) => `<div class="sl-times" data-i="sl-span"><label><span>Asleep at</span><input type="time" name="bed" value="${bed}"></label><label><span>Up at</span><input type="time" name="up" value="${up}"></label></div>`;
const put = (d, o) => { const x = dayOf(d); delete x.bed; delete x.up; Object.assign(x, o); };
const clear = d => { const x = S.days[d]; for (const k of ['sleep', 'bed', 'up', 'rest']) delete x[k]; };

/* ---------- entering ---------- */
onInput('sl-span', el => { const f = el.closest('form'), m = Z.span(f.bed.value, f.up.value, f.d.value), out = $('[data-sl-total]', f); if (f.dataset.f === 'sl-last') draft = { d: f.d.value, bed: f.bed.value, up: f.up.value }; out.textContent = m ? dur(m) : 'Enter both times'; });
onForm('sl-last', f => { const m = Z.span(f.bed, f.up, f.d), bad = spanBad(m); if (bad) return toast(bad); draft = null; commit(() => put(f.d, { sleep: m, bed: f.bed, up: f.up })); });
on('sl-rest', b => { const v = +b.dataset.id; commit(() => { const x = dayOf(b.dataset.d); if (x.rest === v) delete x.rest; else x.rest = v; }); });
/* One night, new or old: by its two times, or by hours. */
on('sl-edit', b => {
  const t = today(), d = b.dataset.id || Array.from({ length: 60 }, (_, i) => addDays(t, -i)).find(x => !sleepOf(S, x)) || t, x = peek(d), m = sleepOf(S, d), u = times();
  /* A night whose length is not simply up minus bed is shown by its hours, so saving never changes it by surprise. */
  const hours = b.dataset.how === 'hours' || (!!m && Z.span(x.bed, x.up, d) !== m);
  const bed = x.bed || u.bed, up = x.up || u.up;
  open({ title: m ? 'Edit this night' : 'Enter a night', html: `${field('Morning of', 'd', d, `type="date" max="${t}" required data-i="sl-span"`)}<div class="f" data-i="sl-how">${radios(hours ? 'hours' : 'times', { times: 'Two times', hours: 'Hours' }, 'how')}</div>
    <div data-how="times" ${hours ? 'hidden' : ''}>${timeFields(bed, up)}<p class="soft small gap0" data-sl-total>${dur(Z.span(bed, up, d))}</p></div>
    <div data-how="hours" class="two" ${hours ? '' : 'hidden'}>${field('Hours', 'h', m ? Math.floor(m / 60) : '', 'inputmode="decimal"')}${field('Minutes', 'm', m ? m % 60 : '', 'inputmode="numeric"')}</div>
    <div class="f"><span>How rested did you feel?</span>${radios(x.rest || '', Object.fromEntries(Object.keys(FEEL).map(k => [k, `<span aria-label="${k}, ${FEEL[k]}">${k}</span>`])), 'rest')}</div>`,
    ok: 'Save night', extra: m || x.rest ? danger('sl-del', d) : '', check: f => !isDay(f.d) ? 'Pick a day.' : f.d > t ? 'That night has not come yet.' : f.how === 'times' ? spanBad(Z.span(f.bed, f.up, f.d)) : !typed(f) ? 'Type how long you slept.' : typed(f) > LONGEST ? 'That is more than 16 hours. Check it.' : '',
    save: f => {
      const go = () => { if (f.d !== d && m) clear(d); put(f.d, f.how === 'times' ? { sleep: Z.span(f.bed, f.up, f.d), bed: f.bed, up: f.up } : typed(f) === m && x.bed && x.up ? { sleep: m, bed: x.bed, up: x.up } : { sleep: typed(f) }); if (f.rest) dayOf(f.d).rest = +f.rest; };
      if (sleepOf(S, f.d)) change('Night changed', go); else commit(go);
    } });
});
const typed = f => Math.round((pos(f.h) || 0) * 60 + (pos(f.m) || 0));
onInput('sl-how', el => { for (const x of el.closest('form').querySelectorAll('[data-how]')) x.hidden = x.dataset.how !== el.value; });
on('sl-del', b => { close(); change('Night deleted', () => clear(b.dataset.id)); });

/* ---------- showing ---------- */
const nightRow = d => { const x = peek(d), m = sleepOf(S, d); return row(`data-a="sl-edit" data-id="${d}"`, near(d), [x.bed && x.up ? `${x.bed} to ${x.up}` : '', x.rest ? `rested ${x.rest}/5` : ''].filter(Boolean).join(', '), m ? dur(m) : 'No data'); };
function last() {
  const t = today(), x = peek(t), m = sleepOf(S, t), goal = S.settings.sleep, u = draft && draft.d === t ? draft : times(), len = Z.span(u.bed, u.up, t);
  if (!m) return `<section><h2>Last night</h2><form data-f="sl-last" class="panel"><input type="hidden" name="d" value="${t}">${timeFields(u.bed, u.up)}<div class="row wrap gap1"><button class="btn main grow">Save night</button><span class="num sl-total" data-sl-total aria-live="polite">${len ? dur(len) : 'Enter both times'}</span></div></form>${link('data-a="sl-edit" data-id="' + t + '" data-how="hours"', 'Enter hours instead')}</section>`;
  const gap = goal ? m - goal : null;
  return `<section><div class="row"><p class="soft grow">Last night</p>${link(`data-a="sl-edit" data-id="${t}"`, 'Edit')}</div><p class="hero">${dur(m)}</p>${goal ? meter(m, goal) : ''}<p class="soft gap1">${x.bed && x.up ? `Asleep at ${x.bed}, up at ${x.up}. ` : ''}${gap === null ? '' : gap >= 0 ? `Your goal of ${dur(goal)} is reached.` : `${dur(-gap)} short of your goal of ${dur(goal)}.`}</p></section>`;
}
const feel = () => { const t = today(), r = peek(t).rest; return section('How rested do you feel?', `<div class="sl-feel">${[1, 2, 3, 4, 5].map(n => `<button class="chip" data-a="sl-rest" data-id="${n}" data-d="${t}" aria-pressed="${r === n}" aria-label="${n}, ${FEEL[n]}">${n}</button>`).join('')}</div><p class="soft small sl-ends">${r ? `<span>${FEEL[r]}</span>` : `<span>${FEEL[1]}</span><span>${FEEL[5]}</span>`}</p>`); };
function tonight() {
  const b = Z.bedtime(S, new Date(), today()); if (!b) return '';
  return section('Tonight', `<p>Be asleep by <b>${b.at}</b> for ${dur(S.settings.sleep)} of sleep.</p><p class="soft small gap0">${b.event ? `${near(b.d)} starts at ${b.from} with ${esc(b.event)}. That is up at ${b.wake}, with an hour to get ready.` : `Up at ${b.wake}, as usual.`}</p>`);
}
const signed = m => Math.abs(m) < 1 ? 'the same' : `${dur(Math.abs(m))} ${m > 0 ? 'more' : 'less'}`;
function numbersView() {
  const t = today(), a = Z.averageSleep(S, t), b = Z.averageSleep(S, addDays(t, -7)), u = Z.usual(S, t), owed = Z.debt(S, t, S.settings.sleep), rows = [];
  if (a) rows.push(['Last 7 nights', dur(a.avg)]);
  if (b) rows.push(['The 7 before', dur(b.avg)]);
  if (u.bed) rows.push(['Usually asleep', u.bed], ['Usually up', u.up]);
  if (u.n >= 5) rows.push(['Bed time varies by', dur(u.off)]);
  if (!rows.length) return '';
  const text = [a && b ? `Your average is ${signed(Math.round(a.avg) - Math.round(b.avg))}${Math.abs(Math.round(a.avg) - Math.round(b.avg)) < 1 ? ' as' : ' than'} the week before.` : '', owed ? owed.mins >= 30 ? `Over ${many(owed.n, 'night')} you are ${dur(owed.mins)} under your goal. A few earlier evenings bring it back.` : `You are on your goal over the last ${many(owed.n, 'night')}.` : ''].filter(Boolean).join(' ');
  return section('Your nights', `<p class="soft">${text}</p><div class="gap0">${facts(rows)}</div>`);
}
function pattern() {
  const p = Z.restPattern(S); if (p.need === 10) return '';
  const f = n => num(n, 1);
  return section('Sleep and feeling rested', p.need ? `<p class="soft">${many(p.need, 'more night', 'more nights')} with both sleep and how rested you felt, and a comparison shows here.</p>`
    : p.cut === null ? `<p class="soft">Your ${p.n} nights are too alike in length to compare.</p>`
    : `<p>${Math.abs(p.long - p.short) < .3 ? `You felt about the same after longer and shorter nights: ${f(p.long)} and ${f(p.short)} out of 5.` : `After ${dur(p.cut)} or more you felt ${f(p.long)} out of 5 on average. After less, ${f(p.short)}.`}</p><p class="soft small gap0">Based on ${p.n} nights. Other things may play a part.</p>`);
}
const known = () => Object.keys(S.days).filter(d => sleepOf(S, d) || peek(d).rest).sort().reverse();
bodyPart('sleep', () => {
  const t = today(), l = known(), two = Array.from({ length: 14 }, (_, i) => addDays(t, i - 13)).map(d => ({ d, v: sleepOf(S, d) })), any = two.some(x => x.v !== null);
  return `${last()}${feel()}${tonight()}
    ${any ? section('Two weeks', bars({ id: 'sleep', data: two, goal: S.settings.sleep, fmt: dur, name: 'Sleep per night' })) : ''}${numbersView()}${pattern()}
    ${section('Nights', `${l.length ? ul(l.slice(0, 5).map(nightRow)) : '<p class="soft">Nights you enter show here.</p>'}${l.length > 5 ? ul([row('data-a="go" data-page="nights"', 'All nights', '', num(l.length))], 'sl-all') : ''}`, link('data-a="sl-edit"', 'Add a night'))}`;
});
let more = 60;
on('sl-more', () => { more += 120; render(); });
page('nights', { tab: 'body', up: 'body', name: 'Nights', view: () => {
  ui.part = 'sleep'; const l = known(), s = l.slice(0, more), months = [...new Set(s.map(d => d.slice(0, 7)))];
  return `<h1>Nights</h1>${l.length ? months.map(m => section(dt(m + '-01', { month: 'long', year: 'numeric' }), ul(s.filter(d => d.startsWith(m)).map(nightRow)))).join('') : `<div class="gap2">${empty('No night entered yet.', '<button class="btn main" data-a="sl-edit">Enter a night</button>')}</div>`}${l.length > more ? '<button class="btn gap1" data-a="sl-more">Show more</button>' : ''}`;
} });

sample((st, { D, rnd }) => {
  const f = n => String(Math.floor(n / 60) % 24).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
  for (let i = 0; i < 40; i++) {
    if (i === 6 || i === 23) continue;
    const bed = 23 * 60 + rnd(-6, 12) * 5, up = 24 * 60 + 6 * 60 + 45 + rnd(-6, 12) * 5, m = up - bed, x = st.days[D(-i)] = st.days[D(-i)] || {};
    Object.assign(x, { sleep: m, bed: f(bed), up: f(up), ...(i ? { rest: Math.max(1, Math.min(5, Math.round((m - 330) / 45) + rnd(0, 1))) } : {}) });
  }
});
