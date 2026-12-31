/* Reads what the shortcut sends and what the person types. Pure. */
import { DAY, MIN, pad, iso, day, addDays, addMonths, plain, uid } from './util.js';

const MONTHS = [['jan'], ['feb', 'fev'], ['mar'], ['apr', 'avr'], ['may', 'mai'], ['jun', 'juin'], ['jul', 'juil'], ['aug', 'aou'], ['sep'], ['oct'], ['nov'], ['dec']];
const month = w => { w = plain(w); return MONTHS.findIndex(a => a.some(k => w.startsWith(k))); };

export function parseDate(s) {
  s = String(s).trim();
  let m = s.match(/^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d)(?:\.\d+)?)?\s*(Z|[+-]\d\d:?\d\d)?)?$/), d = null;
  if (m) {
    if (m[7]) {
      const z = m[7] === 'Z' ? 'Z' : m[7].slice(0, 3) + ':' + m[7].slice(-2);
      d = new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] || '00'}${z}`);
    } else d = new Date(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  } else {
    const t = s.match(/(\d{1,2})[:h](\d\d)(?::(\d\d))?\s*([ap])?\.?m?/i);
    let h = t ? +t[1] : 0;
    if (t && t[4]) h = h % 12 + (t[4].toLowerCase() === 'p' ? 12 : 0);
    const at = [h, t ? +t[2] : 0, t && t[3] ? +t[3] : 0];
    let y, mo, dd;
    if ((m = s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})/))) [dd, mo, y] = [+m[1], m[2] - 1, +m[3]];
    else if ((m = s.match(/(\d{1,2})(?:er)?\s+(\p{L}{3,})\.?,?\s+(\d{4})/u))) [dd, mo, y] = [+m[1], month(m[2]), +m[3]];
    else if ((m = s.match(/(\p{L}{3,})\.?\s+(\d{1,2}),?\s+(\d{4})/u))) [mo, dd, y] = [month(m[1]), +m[2], +m[3]];
    if (y && mo >= 0 && mo < 12) d = new Date(y, mo, dd, ...at);
  }
  return d && !isNaN(d) ? d : null;
}

const HEALTH = /^(kcal|calories|protein|carbs|fat|water|sleep|resting|hrv|workout|dietary|carbohydrates|total fat|resting heart rate|heart rate)/;
const hasTime = s => /\d[:h]\d\d/.test(s);

/* One event per line: `start | end | calendar | title`, with or without the word "event" in front.
   Lines from the old Health shortcut are skipped quietly, not reported as errors. */
export function parsePayload(text) {
  const out = { events: [], calendar: false, health: 0, bad: [] }, seen = new Set();
  for (const line of String(text || '').split(/\r?\n/).map(l => l.trim())) {
    if (!line || seen.has(line)) continue;
    seen.add(line);
    let f = line.split('|').map(x => x.trim()); const head = plain(f[0]);
    if (head === 'calendar' && f.length === 1) { out.calendar = true; continue; }
    if (HEALTH.test(head)) { out.health++; continue; }
    if (head === 'event') f = f.slice(1);
    const s = parseDate(f[0] || ''); let e = parseDate(f[1] || '');
    if (!s || !e || e < s) { out.bad.push(line); continue; }
    if (!hasTime(f[0]) && !hasTime(f[1])) e = day(addDays(iso(e), iso(e) === iso(s) || e.getHours() === 0 ? 1 : 0));
    out.calendar = true;
    out.events.push({ s: +s, e: +e, cal: f[2] || '', title: f.slice(3).join(' | ') || 'Untitled event' });
  }
  return out;
}

/* The shortcut sends what is still to come, so replace that and keep what already started. */
export function applyImport(S, p, now) {
  if (p.calendar) {
    const key = x => x.s + '|' + x.title, sent = new Set(p.events.map(key));
    S.events = S.events.filter(x => x.s < +now && x.e > +now - 400 * DAY && !sent.has(key(x))).concat(p.events).sort((a, b) => a.s - b.s);
    S.lastImport = { at: +now, count: p.events.length, bad: p.bad.slice(0, 20), badCount: p.bad.length };
  } else if (p.bad.length) S.lastImport = { at: S.lastImport ? S.lastImport.at : null, count: S.lastImport ? S.lastImport.count : 0, bad: p.bad.slice(0, 20), badCount: p.bad.length };
  return p;
}

export const allDay = ev => { const s = new Date(ev.s); return s.getHours() === 0 && s.getMinutes() === 0 && ev.e - ev.s >= 23 * 36e5 - MIN; };
export const eventsOn = (events, d) => { const a = +day(d), b = +day(addDays(d, 1)); return events.filter(x => x.s < b && (x.e > a || x.s >= a)).sort((x, y) => x.s - y.s); };

const CATS = { perso: /^perso|^personal|^home|^domicile/, travail: /^travail|^work|^boulot|^bureau|^job/, famille: /^famil/, fetes: /^fete|^party|^parties|^holiday|^jours? feries|^anniv|^birthday/ };
export const guessCat = n => { n = plain(n); return Object.keys(CATS).find(k => CATS[k].test(n)) || 'perso'; };

/* ---------- repeating ---------- */
/* every: { n: 1, unit: 'day' | 'week' | 'month' | 'year', wd: [weekdays, 0 is Sunday] or absent, dom: day of the month or absent } */
export function nextDate(every, from) {
  const n = Math.max(1, every.n || 1);
  if (every.unit === 'week' && every.wd && every.wd.length) {
    for (let i = 1; i <= 7; i++) {
      const d = addDays(from, i); if (!every.wd.includes(day(d).getDay())) continue;
      const wraps = (day(d).getDay() + 6) % 7 <= (day(from).getDay() + 6) % 7;
      return wraps ? addDays(d, (n - 1) * 7) : d;
    }
  }
  if (every.unit === 'day') return addDays(from, n);
  if (every.unit === 'week') return addDays(from, 7 * n);
  const d = addMonths(from.slice(0, 8) + '01', every.unit === 'year' ? 12 * n : n), last = new Date(+d.slice(0, 4), +d.slice(5, 7), 0).getDate();
  return d.slice(0, 8) + pad(Math.min(every.dom || +from.slice(8), last));
}
export function everyText(e) {
  if (!e) return '';
  if (e.unit === 'week' && e.wd && e.wd.length) {
    const names = e.wd.length === 5 && [1, 2, 3, 4, 5].every(x => e.wd.includes(x)) ? 'weekday' : e.wd.slice().sort((a, b) => (a + 6) % 7 - (b + 6) % 7).map(w => day(addDays('2026-11-01', w)).toLocaleDateString('en-GB', { weekday: e.wd.length > 1 ? 'short' : 'long' })).join(', ');
    return e.n > 1 ? `every ${e.n} weeks on ${names}` : 'every ' + names;
  }
  return e.n > 1 ? `every ${e.n} ${e.unit}s` : 'every ' + e.unit;
}

const WD = { sunday: 0, dimanche: 0, monday: 1, lundi: 1, tuesday: 2, tues: 2, tue: 2, mardi: 2, wednesday: 3, wed: 3, mercredi: 3, thursday: 4, thurs: 4, thu: 4, jeudi: 4, friday: 5, fri: 5, vendredi: 5, saturday: 6, samedi: 6 };
/* Whole names or their usual short forms, so "buy 3 decorations" is not a day in December. */
const MONTH = 'jan(?:v|vier|uary)?|f[eé]v(?:r|rier)?|feb(?:ruary)?|mars|mar|march|avr(?:il)?|apr(?:il)?|mai|may|juin|june?|juil(?:let)?|july?|ao[uû]t|aug(?:ust)?|sept?(?:ember|embre)?|oct(?:ober|obre)?|nov(?:ember|embre)?|d[eé]c(?:ember|embre)?';
export const newTask = o => ({ id: uid(), text: '', note: '', cat: 'perso', date: null, time: null, mins: 30, imp: false, pin: false, done: null, every: null, subs: [], slot: null, made: Date.now(), ...o });

/* "gym tomorrow 6pm 1h30 #perso !", "payer le loyer tous les mois le 3". */
export function parseQuick(line, today) {
  const t = newTask({});
  let s = ' ' + line.trim().replace(/\s+/g, ' ') + ' ';
  const take = (re, fn) => { const m = s.match(re); if (m && fn(m) !== false) { s = s.replace(m[0], ' '); return true; } return false; };
  const names = Object.keys(WD).join('|');
  take(/\s!+(?=\s)|!+(?=\s*$)/, () => { t.imp = true; });
  take(/\s#(\p{L}+)(?=\s)/u, m => { t.cat = guessCat(m[1]); });
  take(/\s(?:every ?day|daily|tous les jours|chaque jour)(?=\s)/i, () => { t.every = { n: 1, unit: 'day' }; t.date = today; }) ||
  take(/\s(?:every weekday|en semaine)(?=\s)/i, () => { t.every = { n: 1, unit: 'week', wd: [1, 2, 3, 4, 5] }; }) ||
  take(new RegExp('\\s(?:every|chaque|tous les) (' + names + ')s?(?=\\s)', 'i'), m => { t.every = { n: 1, unit: 'week', wd: [WD[m[1].toLowerCase()]] }; }) ||
  take(/\s(?:every|tou(?:te)?s les) (\d{1,2}) (days?|jours?|weeks?|semaines?|months?|mois|years?|ans)(?=\s)/i, m => { t.every = { n: Math.max(1, +m[1]), unit: unitOf(m[2]) }; }) ||
  take(/\s(?:every (week|month|year)|(?:chaque|tou(?:te)?s les) (semaines?|mois|ans|années?|année)|(weekly|monthly|yearly))(?=\s)/i, m => { t.every = { n: 1, unit: unitOf(m[1] || m[2] || m[3]) }; });
  function unitOf(w) { w = plain(w); return /^(day|jour)/.test(w) ? 'day' : /^(week|semaine)/.test(w) ? 'week' : /^(month|mois)/.test(w) ? 'month' : 'year'; }
  if (t.every && t.every.unit === 'month') take(/\s(?:on the |le )(\d{1,2})(?:er|st|nd|rd|th)?(?=\s)/i, m => { if (+m[1] < 1 || +m[1] > 31) return false; t.every.dom = +m[1]; });
  take(/\s(\d+)\s?(?:min|mins|minutes?)(?=\s)/i, m => { t.mins = +m[1] || 30; });
  const clock = (h, m) => { if (h > 23 || m > 59) return false; t.time = pad(h) + ':' + pad(m); };
  take(/\s(?:at |à |a )?(\d{1,2})(?::(\d\d))?\s?(am|pm)(?=\s)/i, m => +m[1] > 12 ? false : clock(+m[1] % 12 + (m[3].toLowerCase() === 'pm' ? 12 : 0), +(m[2] || 0)));
  /* "a 18h" is French without its accent, "a 10 pack" is not. */
  if (!t.time) take(/\s(?:at |à |a (?=\d{1,2}[h:]))(\d{1,2})(?:[h:](\d\d)?)?(?=\s)/i, m => clock(+m[1], +(m[2] || 0)));
  if (!t.time) take(/\s(\d{1,2}):(\d\d)(?=\s)/, m => clock(+m[1], +m[2]));
  /* "2h" is a length, "18h" is a time of day. */
  if (!t.time) take(/\s(\d{1,2})h(\d\d)?(?=\s)/i, m => +m[1] >= 7 ? clock(+m[1], +(m[2] || 0)) : false);
  take(/\s([1-6])\s?h(?:ours?|eures?|rs?)?\s?(\d\d)?(?=\s)/i, m => { t.mins = +m[1] * 60 + +(m[2] || 0); });
  take(/\s(?:today|tonight|aujourd['’]hui|ce soir)(?=\s)/i, () => { t.date = today; }) ||
  take(/\s(?:tomorrow|tmrw|demain)(?=\s)/i, () => { t.date = addDays(today, 1); }) ||
  take(/\s(?:in|dans) (\d{1,3}) (days?|jours?|weeks?|semaines?|months?|mois)(?=\s)/i, m => { const u = unitOf(m[2]); t.date = u === 'day' ? addDays(today, +m[1]) : u === 'week' ? addDays(today, 7 * m[1]) : addMonths(today, +m[1]); }) ||
  take(/\s(?:next week|la semaine prochaine|semaine prochaine)(?=\s)/i, () => { t.date = addDays(today, (8 - day(today).getDay()) % 7 || 7); }) ||
  take(new RegExp('\\s(?:on |next |le )?(' + names + ')(?=\\s)', 'i'), m => { t.date = addDays(today, (WD[m[1].toLowerCase()] - day(today).getDay() + 6) % 7 + 1); }) ||
  take(/\s(?:on |le )?(\d{1,2})\/(\d{1,2})(?=\s)/, m => setDM(+m[1], m[2] - 1)) ||
  take(new RegExp('\\s(?:on |le )?(\\d{1,2})(?:er|st|nd|rd|th)? (' + MONTH + ')\\.?(?=\\s)', 'i'), m => setDM(+m[1], month(m[2])));
  function setDM(d, mo) {
    const y = day(today).getFullYear(); let x = new Date(y, mo, d);
    if (x.getMonth() !== mo || x.getDate() !== d) return false;
    if (iso(x) < today) x = new Date(y + 1, mo, d);
    t.date = iso(x);
  }
  if (t.every && !t.date) t.date = t.every.wd ? nextDate({ ...t.every, n: 1 }, addDays(today, -1)) : t.every.dom ? firstDom(t.every.dom) : today;
  function firstDom(dom) { const last = new Date(+today.slice(0, 4), +today.slice(5, 7), 0).getDate(), d = today.slice(0, 8) + pad(Math.min(dom, last)); return d >= today ? d : nextDate(t.every, today); }
  if (t.time && !t.date) t.date = today;
  if (t.every && !t.every.dom && ['month', 'year'].includes(t.every.unit)) t.every.dom = +t.date.slice(8);
  s = s.trim() || line.trim();
  t.text = s[0].toUpperCase() + s.slice(1);
  return t;
}
