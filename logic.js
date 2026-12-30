/* Pure logic: no page access, so it can be tested on its own. */
(function (root) {
  'use strict';
  const DAY = 864e5, MIN = 6e4;
  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* A comma is read as a decimal mark, as on a French iPhone. */
  function parseNum(s) {
    const m = String(s).match(/-?\d[\d\s\u00a0\u202f.,']*/);
    if (!m) return null;
    let t = m[0].replace(/[\s\u00a0\u202f']/g, '').replace(/[.,]+$/, '');
    const c = t.lastIndexOf(','), p = t.lastIndexOf('.');
    if (c >= 0 && p >= 0) t = c > p ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
    else if (c >= 0) t = t.split(',').length > 2 ? t.replace(/,/g, '') : t.replace(',', '.');
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  }

  const MONTHS = [['jan'], ['feb', 'fev'], ['mar'], ['apr', 'avr'], ['may', 'mai'], ['jun', 'juin'], ['jul', 'juil'], ['aug', 'aou'], ['sep'], ['oct'], ['nov'], ['dec']];
  const month = w => { w = plain(w); return MONTHS.findIndex(a => a.some(k => w.startsWith(k))); };

  function parseDate(s) {
    s = String(s).trim();
    let m = s.match(/^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d)(?:\.\d+)?)?\s*(Z|[+-]\d\d:?\d\d)?)?$/);
    let d = null;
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

  const NAMES = { kcal: 'kcal', calories: 'kcal', protein: 'protein', carbs: 'carbs', fat: 'fat', water: 'water', sleep: 'sleep', resting: 'resting', hrv: 'hrv', workout: 'workout', event: 'event',
    /* The names Health uses on iPhone, for a shortcut that loops over a list of them. */
    'dietary calories': 'kcal', 'dietary energy': 'kcal', carbohydrates: 'carbs', 'total fat': 'fat', 'dietary water': 'water', 'resting heart rate': 'resting', 'heart rate variability': 'hrv' };
  const SUMS = ['kcal', 'protein', 'carbs', 'fat', 'water'], AVGS = ['resting', 'hrv'];

  function amount(metric, raw) {
    const n = parseNum(raw);
    if (n === null || n < 0) return null;
    const u = plain(String(raw)).replace(/[^a-z]/g, '');
    if (metric === 'kcal' && u === 'kj') return n / 4.184;
    if (metric === 'water') {
      if (u === 'ml') return n;
      if (u === 'l') return n * 1000;
      if (u.startsWith('floz')) return n * 29.5735;
      return n < 10 ? n * 1000 : n;
    }
    return n;
  }

  function stage(raw) {
    const s = plain(String(raw)).trim();
    if (/^[0-5]$/.test(s)) return ['bed', 'asleep', 'awake', 'core', 'deep', 'rem'][+s];
    if (/in ?bed|au lit/.test(s)) return 'bed';
    if (/awake|eveil/.test(s)) return 'awake';
    if (/deep|profond/.test(s)) return 'deep';
    if (/\brem\b|paradox/.test(s)) return 'rem';
    if (/asleep|unspecified|endormi/.test(s) && !/core/.test(s)) return 'asleep';
    return s ? 'core' : null;
  }

  function parsePayload(text) {
    const out = { samples: {}, workouts: [], events: [], calendar: false, bad: [] }, seen = new Set();
    for (const line of String(text || '').split(/\r?\n/).map(l => l.trim())) {
      if (!line || seen.has(line)) continue;
      seen.add(line);
      const f = line.split('|').map(x => x.trim()), metric = NAMES[plain(f[0])];
      if (plain(f[0]) === 'calendar') { out.calendar = true; continue; }
      if (!metric) { out.bad.push(line); continue; }
      const s = parseDate(f[1] || ''), short = f.length === 3 && (SUMS.includes(metric) || AVGS.includes(metric));
      const e = short ? s : parseDate(f[2] || ''), raw = short ? f[2] : f.slice(3).join(' | ');
      if (!s || !e || e < s) { out.bad.push(line); continue; }
      if (metric === 'event') {
        out.calendar = true;
        out.events.push({ s: +s, e: +e, cal: f[3] || '', title: f.slice(4).join(' | ') || 'Untitled event' });
      } else if (metric === 'workout') out.workouts.push({ s: +s, e: +e, name: raw || 'Workout' });
      else {
        const v = metric === 'sleep' ? stage(raw) : amount(metric, raw);
        if (v === null) { out.bad.push(line); continue; }
        (out.samples[metric] = out.samples[metric] || []).push({ s: +s, e: +e, v });
      }
    }
    return out;
  }

  function union(list) {
    const r = [];
    for (const [s, e] of list.slice().sort((a, b) => a[0] - b[0])) {
      const l = r[r.length - 1];
      if (l && s <= l[1]) l[1] = Math.max(l[1], e); else r.push([s, e]);
    }
    return r;
  }
  const mins = l => Math.round(union(l).reduce((t, [s, e]) => t + e - s, 0) / MIN);

  function nights(samples) {
    const by = {};
    for (const x of samples) { const k = iso(new Date(x.e + 6 * 36e5)); (by[k] = by[k] || []).push(x); }
    const out = {};
    for (const k in by) {
      const pick = (...v) => by[k].filter(x => v.includes(x.v)).map(x => [x.s, x.e]);
      const asleep = pick('asleep', 'core', 'deep', 'rem');
      if (!asleep.length) continue;
      const u = union(asleep);
      out[k] = { total: mins(asleep), deep: mins(pick('deep')), rem: mins(pick('rem')), core: mins(pick('core')), awake: mins(pick('awake')), from: u[0][0], to: u[u.length - 1][1] };
    }
    return out;
  }

  function applyImport(st, p, now) {
    const got = {};
    const put = (d, k, v, first, size) => {
      const D = st.days[d] = st.days[d] || {}, h = D.health = D.health || {};
      /* The oldest day in an import can be cut off part-way, so never let it shrink. */
      if (first && h[k] !== undefined && size(h[k]) > size(v)) return;
      h[k] = v;
    };
    for (const k of SUMS.concat(AVGS)) {
      const list = p.samples[k]; if (!list) continue;
      const by = {};
      for (const x of list) { const d = iso(new Date(x.s)); (by[d] = by[d] || []).push(x.v); }
      const keys = Object.keys(by).sort();
      keys.forEach((d, i) => {
        let v = by[d].reduce((a, b) => a + b, 0); if (AVGS.includes(k)) v /= by[d].length;
        put(d, k, Math.round(v * 10) / 10, i === 0 && SUMS.includes(k), n => n);
      });
      got[k] = keys.length;
    }
    if (p.samples.sleep) {
      const n = nights(p.samples.sleep), keys = Object.keys(n).sort();
      keys.forEach((d, i) => put(d, 'sleep', n[d], i === 0, v => v.total));
      if (keys.length) got.sleep = keys.length;
    }
    for (const w of p.workouts) {
      const mine = st.sessions.find(x => x.src !== 'health' && x.s <= w.e && x.e >= w.s);
      if (mine) { mine.health = { name: w.name, mins: Math.round((w.e - w.s) / MIN) }; continue; }
      const id = 'h' + w.s;
      st.sessions = st.sessions.filter(x => x.id !== id);
      st.sessions.push({ id, src: 'health', name: w.name, s: w.s, e: w.e, sets: [] });
    }
    if (p.workouts.length) got.workout = p.workouts.length;
    if (p.calendar) {
      /* The shortcut sends what is still to come, so keep what already started. */
      const key = x => x.s + '|' + x.title, sent = new Set(p.events.map(key));
      st.events = st.events.filter(x => x.s < +now && x.e > +now - 90 * DAY && !sent.has(key(x))).concat(p.events);
      got.event = p.events.length;
    }
    st.lastImport = { at: +now, got, bad: p.bad.slice(0, 20), badCount: p.bad.length };
    return st.lastImport;
  }

  const allDay = ev => { const s = new Date(ev.s); return s.getHours() === 0 && s.getMinutes() === 0 && ev.e - ev.s >= 23 * 36e5 + 59 * MIN; };
  const eventsOn = (events, d) => { const a = +day(d), b = +day(addDays(d, 1)); return events.filter(x => x.s < b && (x.e > a || x.s >= a)).sort((x, y) => x.s - y.s); };

  const CATS = { perso: /^perso|^personal|^home|^domicile/, travail: /^travail|^work|^boulot|^bureau|^job/, famille: /^famil/, fetes: /^fete|^party|^parties|^holiday|^jours? feries|^anniv|^birthday/ };
  const guessCat = n => { n = plain(n || ''); return Object.keys(CATS).find(k => CATS[k].test(n)) || 'perso'; };

  const WD = { sunday: 0, dimanche: 0, monday: 1, lundi: 1, tuesday: 2, tues: 2, tue: 2, mardi: 2, wednesday: 3, wed: 3, mercredi: 3, thursday: 4, thurs: 4, thu: 4, jeudi: 4, friday: 5, fri: 5, vendredi: 5, saturday: 6, samedi: 6 };

  function parseQuick(line, today) {
    const t = { id: uid(), text: '', cat: 'perso', date: null, time: null, mins: 30, imp: false, done: null };
    let s = ' ' + line.trim().replace(/\s+/g, ' ') + ' ';
    const take = (re, fn) => { const m = s.match(re); if (m && fn(m) !== false) s = s.replace(m[0], ' '); return !!m; };
    take(/\s!+(?=\s)|!+(?=\s*$)/, () => { t.imp = true; });
    take(/\s#(\p{L}+)(?=\s)/u, m => { t.cat = guessCat(m[1]); });
    take(/\s(\d+)\s?(?:min|mins|minutes?)(?=\s)/i, m => { t.mins = +m[1]; });
    const clock = (h, m) => { if (h > 23 || m > 59) return false; t.time = pad(h) + ':' + pad(m); };
    take(/\s(?:at |à |a )?(\d{1,2})(?::(\d\d))?\s?(am|pm)(?=\s)/i, m => +m[1] > 12 ? false : clock(+m[1] % 12 + (m[3].toLowerCase() === 'pm' ? 12 : 0), +(m[2] || 0)));
    if (!t.time) take(/\s(?:at |à |a )(\d{1,2})(?:[h:](\d\d)?)?(?=\s)/i, m => clock(+m[1], +(m[2] || 0)));
    if (!t.time) take(/\s(\d{1,2}):(\d\d)(?=\s)/, m => clock(+m[1], +m[2]));
    /* "2h" is a length, "18h" is a time of day. */
    if (!t.time) take(/\s(\d{1,2})h(\d\d)?(?=\s)/i, m => +m[1] >= 7 ? clock(+m[1], +(m[2] || 0)) : false);
    take(/\s([1-6])\s?h(?:ours?|eures?|rs?)?\s?(\d\d)?(?=\s)/i, m => { t.mins = +m[1] * 60 + +(m[2] || 0); });
    const names = Object.keys(WD).join('|');
    take(/\s(?:today|tonight|aujourd['’]hui|ce soir)(?=\s)/i, () => { t.date = today; }) ||
    take(/\s(?:tomorrow|tmrw|demain)(?=\s)/i, () => { t.date = addDays(today, 1); }) ||
    take(new RegExp('\\s(?:on |next |le )?(' + names + ')(?=\\s)', 'i'), m => { t.date = addDays(today, (WD[m[1].toLowerCase()] - day(today).getDay() + 6) % 7 + 1); }) ||
    take(/\s(?:on |le )?(\d{1,2})\/(\d{1,2})(?=\s)/, m => setDM(+m[1], m[2] - 1)) ||
    take(/\s(?:on |le )?(\d{1,2})(?:er|st|nd|rd|th)? (jan\w*|f[eé][bv]\w*|mars|march|a[vp]r\w*|mai|may|jui?n\w*|juil\w*|jul\w*|ao[uû]t|aug\w*|sep\w*|oct\w*|nov\w*|d[eé]c\w*)(?=\s)/i, m => setDM(+m[1], month(m[2])));
    function setDM(d, mo) {
      const y = day(today).getFullYear(); let x = new Date(y, mo, d);
      if (x.getMonth() !== mo || x.getDate() !== d) return false;
      if (iso(x) < today) x = new Date(y + 1, mo, d);
      t.date = iso(x);
    }
    if (t.time && !t.date) t.date = today;
    s = s.trim() || line.trim();
    t.text = s[0].toUpperCase() + s.slice(1);
    return t;
  }

  /* Low energy: important and timed tasks stay, then the shortest ones that fit. */
  function planDay(tasks, today, energy) {
    const due = tasks.filter(t => !t.done && t.date && t.date <= today);
    const order = (a, b) => b.imp - a.imp || (a.time || '99').localeCompare(b.time || '99') || a.date.localeCompare(b.date);
    if (energy >= 90) return { keep: due.sort(order), rest: [] };
    const fixed = due.filter(t => t.imp || t.time), keep = fixed.slice(), rest = [];
    let left = energy <= 20 ? 0 : energy / 100 * 360 - fixed.reduce((n, t) => n + t.mins, 0);
    for (const t of due.filter(t => !t.imp && !t.time).sort((a, b) => a.mins - b.mins))
      if (t.mins <= left) { keep.push(t); left -= t.mins; } else rest.push(t);
    return { keep: keep.sort(order), rest };
  }

  const habitDue = (h, d) => !h.days || !h.days.length || h.days.includes(day(d).getDay());
  function streak(h, today) {
    let n = 0, d = today;
    if (!h.log[d]) d = addDays(d, -1);
    for (let i = 0; i < 1000; i++, d = addDays(d, -1)) { if (h.log[d]) n++; else if (habitDue(h, d)) break; }
    return n;
  }

  function total(accounts, d, kind) {
    let sum = 0, any = false;
    for (const a of accounts) {
      if (kind && a.kind !== kind) continue;
      const h = a.hist.filter(x => x.d <= d).pop();
      if (h) { sum += h.v; any = true; }
    }
    return any ? sum : null;
  }

  const api = { DAY, MIN, iso, day, addDays, plain, uid, parseNum, parseDate, parsePayload, applyImport, nights, allDay, eventsOn, guessCat, parseQuick, planDay, habitDue, streak, total, pad };
  if (typeof module === 'object') module.exports = api; else root.L = api;
})(this);
