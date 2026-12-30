/* The guide: fills in this Desk's address, copies the typed pieces, and tries the person's lines with the real reader. */
import { parsePayload, parseDate, allDay } from './js/core/parse.js';
import { esc, dt, hm, many, iso } from './js/core/util.js';
const $ = s => document.querySelector(s);

const address = location.origin + location.pathname.replace(/[^/]*$/, '') + '#h=';
document.querySelectorAll('[data-addr]').forEach(e => { e.textContent = address; });

let timer;
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-copy]'); if (!b) return;
  let ok = true; try { await navigator.clipboard.writeText($(b.dataset.copy).textContent); } catch (x) { ok = false; }
  const t = $('#toast'); t.textContent = ok ? 'Copied' : 'Press and hold the text to copy it.'; t.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), 3000);
});

const why = line => {
  const f = line.replace(/^event\s*\|/i, '').split('|').map(x => x.trim());
  if (f.length < 4) return `This has ${many(f.length, 'part')} instead of 4. Check the bars between the variables.`;
  if (!parseDate(f[0])) return 'The start date is not readable. Set it to ISO 8601.';
  if (!parseDate(f[1])) return 'The end date is not readable. Set it to ISO 8601.';
  return 'The end is before the start. Check that Start Date comes first.';
};
function said(text) {
  /* Someone may paste the whole address instead of the lines. */
  if (/#h=/.test(text)) { try { text = decodeURIComponent(text.split('#h=')[1]); } catch (e) { return '<p>This address is cut off. Paste the lines from Show Content instead.</p>'; } }
  if (!text.trim()) return '';
  const p = parsePayload(text), n = p.events.length, out = [];
  if (n) out.push(`<p><b>Desk understands ${many(n, 'event')}.</b></p>`);
  else out.push(`<p><b>${p.health ? 'These lines come from the old Health shortcut.' : 'Desk finds no event in this.'}</b>${p.health ? ' Desk only reads calendars now. Build the new shortcut above.' : ''}</p>`);
  const first = text.split(/\r?\n/).filter(l => l.includes('|') && !p.bad.includes(l.trim()));
  if (n && first.every(l => !/\d[:h]\d\d/.test(l))) out.push('<p>The hours are missing, so every event would last all day. Turn on Include ISO 8601 Time for both dates.</p>');
  if (n > 1 && p.events.every(e => e.title === 'Untitled event')) out.push('<p>The titles are missing. The last variable should be Title.</p>');
  if (n) out.push(`<ul class="list">${p.events.slice(0, 5).map(e => `<li><span class="grow"><span class="t1">${esc(e.title)}</span><span class="line2">${dt(e.s, { weekday: 'short', day: 'numeric', month: 'short' })}, ${allDay(e) ? 'all day' : hm(e.s) + ' to ' + (iso(e.s) === iso(e.e) ? '' : dt(e.e, { weekday: 'short' }) + ' ') + hm(e.e)}${e.cal ? ', ' + esc(e.cal) : ''}</span></span></li>`).join('')}</ul>${n > 5 ? `<p class="soft small">And ${n - 5} more.</p>` : ''}`);
  if (p.bad.length) out.push(`<p class="gap1"><b>${many(p.bad.length, 'line')} could not be read.</b></p><ul class="list">${p.bad.slice(0, 5).map(l => `<li><span class="grow"><span class="t1">${esc(l.slice(0, 160))}</span><span class="line2">${why(l)}</span></span></li>`).join('')}</ul>`);
  return out.join('');
}
$('#lines').addEventListener('input', e => { $('#said').innerHTML = said(e.target.value); });
