/* People: birthdays, gift ideas, and who it is time to see again. */
import { S, byId } from '../core/store.js';
import { on, onForm, page, hubRow, card, finder, sample, dayExtra, commit, change, open, close, back, ics, shareFile, toast, field, area, select, danger, tick, row, ul, section, link, empty, esc, uid, $ } from '../core/ui.js';
import { today, plain, inDays, longDay, dt, many, addDays, isDay } from '../core/util.js';
import { newTask } from '../core/parse.js';
import * as P from '../logic/people.js';

const until = d => { const s = inDays(d); return s[0].toUpperCase() + s.slice(1); };
const EVERY = { '': 'No reminder', 7: 'Every week', 14: 'Every 2 weeks', 21: 'Every 3 weeks', 28: 'Every 4 weeks', 42: 'Every 6 weeks', 56: 'Every 8 weeks', 84: 'Every 3 months', 182: 'Every 6 months', 364: 'Every year' };
const often = n => (EVERY[n] || 'Every ' + many(n, 'day')).toLowerCase();
const MONTHS = Object.fromEntries([['', 'Month'], ...Array.from({ length: 12 }, (_, i) => [i + 1, dt(new Date(2026, i, 1), { month: 'long' })])]);
const open1 = p => `data-a="go" data-page="person" data-id="${esc(p.id)}"`;
const birthdayLine = b => (b.age ? 'Turns ' + b.age : 'Birthday') + ', ' + longDay(b.d);

/* ---------- the list ---------- */
function personRow({ person: p, birthday, see, next }) {
  let sub = '', right = '';
  if (see && see.d === next) { sub = see.never ? 'Not seen yet' : `Last seen ${P.ago(p.seen, today())}`; right = see.never ? '' : see.late > 0 ? P.span(see.late) + ' late' : see.late === 0 ? 'Due today' : 'See by ' + dt(see.d, { day: 'numeric', month: 'short' }); }
  else if (birthday) { sub = birthdayLine(birthday); right = inDays(birthday.d); }
  return row(open1(p), esc(p.name), sub, right);
}
page('people', {
  tab: 'life', up: 'life', name: 'People', view: () => {
    const l = P.inOrder(S, today()), found = P.suggestions(S, today()), late = l.filter(x => x.see && !x.see.never && x.see.late > 0), rest = l.filter(x => !late.includes(x));
    const add = '<button class="btn main" data-a="person-edit">Add a person</button>';
    return `<div class="head"><h1>People</h1>${l.length ? '<button class="btn" data-a="person-edit">Add</button>' : ''}</div>
    ${l.length ? '' : empty('Add the people who matter. Desk reminds you of birthdays, keeps gift ideas, and says when it has been too long.', add)}
    ${late.length ? section('Time to see again', ul(late.map(personRow))) : ''}
    ${rest.length ? section(late.length ? 'Next' : '', ul(rest.map(personRow))) : ''}
    ${found.length ? section('Birthdays in your calendar', ul(found.map(f => `<li><span class="grow"><span class="t1">${esc(f.name)}</span><span class="line2">${dt(f.d, { day: 'numeric', month: 'long' })}</span></span><button class="link" data-a="person-skip" data-id="${esc(f.key)}" aria-label="Leave out ${esc(f.name)}">Leave out</button><button class="btn" data-a="person-accept" data-id="${esc(f.key)}" aria-label="Add ${esc(f.name)}">Add</button></li>`))) : ''}`;
  }
});
const suggestion = key => P.suggestions(S, today()).find(f => f.key === key);
on('person-accept', b => {
  const f = suggestion(b.dataset.id); if (!f) return;
  change(f.name + ' added', () => { const p = byId('people', f.person); if (p) p.born = f.born; else S.people.push({ id: uid(), name: f.name, born: f.born, every: null, seen: null, note: '', gifts: [] }); });
});
on('person-skip', b => change('Suggestion left out', () => { S.settings.skipBirthdays = [...(S.settings.skipBirthdays || []), b.dataset.id]; }));

/* ---------- one person ---------- */
page('person', {
  tab: 'life', up: 'people', name: 'Person', view: at => {
    const p = byId('people', at.id); if (!p) return `<h1>Not here any more</h1><p class="soft gap1">This person was removed.</p>`;
    const b = P.birthdays(S, today()).find(x => x.person === p), v = P.visit(p, today()), seen = isDay(p.seen), days = b && inDays(b.d);
    return `<div class="head"><h1 class="grow">${esc(p.name)}</h1><button class="btn" data-a="person-edit" data-id="${esc(p.id)}">Edit</button></div>
    ${b ? `<section class="person-day"><p class="hero">${b.d === today() ? 'Today' : days === 'tomorrow' ? 'Tomorrow' : days.replace('in ', '')}</p><p class="soft gap1">${b.d === today() ? (b.age ? `Turns ${b.age} today` : 'Birthday today') : `${b.age ? 'until they turn ' + b.age : 'until their birthday'}, ${longDay(b.d)}`}</p>
      <div class="row wrap gap1">${P.hasGiftNote(S, p, today()) ? '' : `<button class="btn" data-a="person-gift-note" data-id="${esc(p.id)}">Add a gift note</button>`}<button class="btn" data-a="person-ics" data-id="${esc(p.id)}">Add to iPhone calendar</button></div></section>`
      : `<section class="person-day"><p class="soft">No birthday yet. ${link(`data-a="person-edit" data-id="${esc(p.id)}"`, 'Add it')}</p></section>`}
    ${section('Seeing each other', `<p>${seen ? `Last seen ${P.ago(p.seen, today())}${p.seen === today() ? '' : ', on ' + dt(p.seen, { day: 'numeric', month: 'long' })}.` : 'No visit noted yet.'}</p>${v ? `<p class="soft">You want to meet ${often(p.every)}${v.never ? '' : v.late > 0 ? `, so this is ${P.span(v.late)} late` : v.late === 0 ? ', so today is the day' : `, so by ${longDay(v.d)}`}.</p>` : ''}${p.seen === today() ? '' : `<button class="btn main gap1" data-a="person-seen" data-id="${esc(p.id)}">Saw them today</button>`}`)}
    ${section('Gift ideas', `${p.gifts.length ? ul(p.gifts.map(g => `<li class="${g.done ? 'given' : ''}">${tick('person-gift', g.id, g.done, g.text)}<span class="grow">${esc(g.text)}</span>${g.done ? link(`data-a="person-gift-del" data-id="${esc(g.id)}" aria-label="Remove ${esc(g.text)}"`, 'Remove') : ''}</li>`)) : ''}<form class="row gap1" data-f="person-gift-add"><input name="text" aria-label="Gift idea" placeholder="${p.gifts.length ? 'Another idea' : 'Something they mentioned'}" maxlength="200" autocomplete="off" enterkeyhint="done"><button class="btn">Add</button></form>`)}
    ${p.note ? section('Note', `<p class="pre">${esc(p.note)}</p>`) : ''}`;
  }
});
const giftOf = id => { for (const p of S.people) { const g = p.gifts.find(g => g.id === id); if (g) return [p, g]; } return []; };
on('person-gift', b => { const [, g] = giftOf(b.dataset.id); if (g) commit(() => { g.done = !g.done; }); });
on('person-gift-del', b => change('Gift idea removed', () => { const [p] = giftOf(b.dataset.id); if (p) p.gifts = p.gifts.filter(g => g.id !== b.dataset.id); }));
onForm('person-gift-add', (v, form) => {
  const text = v.text.trim(), id = $('[data-a="person-edit"]').dataset.id; if (!text) return $('input', form).focus();
  commit(() => { byId('people', id).gifts.push({ id: uid(), text, done: false }); }); $('[data-f="person-gift-add"] input').focus({ preventScroll: true });
});
on('person-seen', b => { const p = byId('people', b.dataset.id); if (p) change(`Saw ${p.name} today`, () => { p.seen = today(); }); });
on('person-gift-note', b => {
  const x = P.birthdays(S, today()).find(x => x.person.id === b.dataset.id); if (!x) return;
  const d = P.giftDay(x.d, today()); change('Note added for ' + (d === today() ? 'today' : longDay(d)), () => { S.tasks.push(newTask({ text: P.giftText(x.person), cat: 'fetes', date: d })); });
});
on('person-ics', async b => {
  const x = P.birthdays(S, today()).find(x => x.person.id === b.dataset.id); if (!x) return;
  try { await shareFile('birthday.ics', 'text/calendar', ics([{ title: x.person.name + "'s birthday", d: x.d, every: P.yearly(x.person) }])); } catch (e) { if (e.name !== 'AbortError') toast('Your phone refused to share this.'); }
});

/* ---------- the form ---------- */
export function personSheet(id) {
  const p = byId('people', id), y = p && P.yearOf(p), md = p && p.born ? p.born.slice(-5) : '', every = { ...EVERY }; if (p && p.every && !every[p.every]) every[p.every] = 'Every ' + many(p.every, 'day');
  const read = v => P.readBorn(v.d, v.m, v.y, today());
  open({
    title: p ? 'Edit ' + p.name : 'New person', ok: p ? 'Save' : 'Add', extra: p ? danger('person-del', p.id) : '',
    html: `${field('Name', 'name', p && p.name, 'required maxlength="80" autocomplete="off"')}
    <fieldset class="f person-born"><legend>Birthday, the year is optional</legend><input name="d" aria-label="Day" placeholder="Day" inputmode="numeric" maxlength="2" value="${md ? +md.slice(3) : ''}"><select name="m" aria-label="Month">${Object.keys(MONTHS).sort((a, b) => a - b).map(k => `<option value="${k}" ${md && +md.slice(0, 2) === +k && k ? 'selected' : ''}>${MONTHS[k]}</option>`).join('')}</select><input name="y" aria-label="Year" placeholder="Year" inputmode="numeric" maxlength="4" value="${y || ''}"></fieldset>
    ${select('Remind me to see them', 'every', p && p.every || '', every)}
    ${field('Last seen', 'seen', p && p.seen, `type="date" max="${today()}"`)}
    ${area('Note', 'note', p && p.note, 'rows="2" maxlength="2000"')}`,
    check: v => !v.name.trim() ? 'Write a name first.' : read(v).error || (v.seen > today() ? 'The last visit cannot be in the future.' : ''),
    save: v => commit(() => {
      const o = { name: v.name.trim(), born: read(v).born, every: +v.every || null, seen: isDay(v.seen) ? v.seen : null, note: v.note.trim() }, x = byId('people', id);
      if (x) Object.assign(x, o); else S.people.push({ id: uid(), gifts: [], ...o });
    })
  });
}
on('person-edit', b => personSheet(b.dataset.id));
on('person-del', b => { const p = byId('people', b.dataset.id); close(); back(); if (p) change(p.name + ' removed', () => { S.people = S.people.filter(x => x.id !== b.dataset.id); }); });

/* ---------- elsewhere in Desk ---------- */
const soon = () => P.birthdays(S, today()).filter(b => b.d <= addDays(today(), 7));
hubRow(60, () => {
  const [b] = P.birthdays(S, today()), late = P.overdue(S, today()).length;
  return { page: 'people', title: 'People', sub: b ? `${esc(b.person.name)}, birthday ${inDays(b.d)}` : late ? 'Time to see someone again' : S.people.length ? 'Birthdays and gift ideas' : 'Birthdays, gift ideas, who to see', right: S.people.length ? String(S.people.length) : '' };
});
card(95, () => {
  const t = today(), l = [
    ...soon().map(b => `<li><button class="tap grow" ${open1(b.person)}><span class="t1">${esc(P.birthdayTitle(b))}</span><span class="line2">${until(b.d)}</span></button>${b.d === t || P.hasGiftNote(S, b.person, t) ? '' : link(`data-a="person-gift-note" data-id="${esc(b.person.id)}"`, 'Add a gift note')}</li>`),
    ...P.overdue(S, t).map(v => `<li><button class="tap grow" ${open1(v.person)}><span class="t1">See ${esc(v.person.name)} again</span><span class="line2">Last seen ${P.ago(v.person.seen, t)}</span></button>${link(`data-a="person-seen" data-id="${esc(v.person.id)}"`, 'Saw them today')}</li>`)
  ].slice(0, 3);
  return l.length ? section('People', ul(l)) : '';
});
dayExtra(d => P.birthdaysOn(S, d).map(b => ({ kind: 'birthday', title: P.birthdayTitle(b), cat: 'fetes', go: open1(b.person) })));
finder('People', q => P.inOrder(S, today()).filter(x => plain([x.person.name, x.person.note, ...x.person.gifts.map(g => g.text)].join(' ')).includes(q))
  .map(x => ({ title: esc(x.person.name), sub: x.birthday ? birthdayLine(x.birthday) : 'No birthday yet', go: open1(x.person) })));

sample((st, { T, D, at }) => {
  const born = (n, y) => { const s = `${+D(n).slice(0, 4) - y}${D(n).slice(4)}`; return isDay(s) ? s : s.slice(0, 8) + '28'; };
  const who = (id, name, b, o) => ({ id: 'p-' + id, name, born: b, every: null, seen: null, note: '', gifts: [], ...o }), gift = (id, text, done) => ({ id, text, done: !!done });
  st.people.push(
    who('lea', 'Léa', born(5, 30), { every: 28, seen: D(-12), note: 'Allergic to nuts.\nLoves small ceramics shops.', gifts: [gift('g1', 'Pottery class for two'), gift('g2', 'The blue enamel teapot'), gift('g3', 'Concert tickets', true)] }),
    who('mum', 'Mum', born(9, 61), { every: 14, seen: D(-3), gifts: [gift('g4', 'Weekend in Honfleur'), gift('g5', 'Framed photo from Annecy')] }),
    who('hugo', 'Hugo', D(41).slice(5), { every: 28, seen: D(-63), note: 'New job since the summer, ask how it goes.' }),
    who('ines', 'Inès', born(77, 29), { gifts: [gift('g6', 'Running gloves')] }),
    who('grandma', 'Grandma', born(132, 86), { every: 28, seen: D(-24), note: 'Call before noon.' }),
    who('sam', 'Sam', born(203, 33), { every: 56, seen: D(-20) }),
    who('theo', 'Théo', born(296, 7), { gifts: [gift('g7', 'Lego train'), gift('g8', 'Book about volcanoes')] }));
  st.events.push({ s: at(D(17), 0), e: at(D(18), 0), cal: 'Anniversaires', title: 'Anniversaire de Camille' }); st.events.sort((a, b) => a.s - b.s);
});
