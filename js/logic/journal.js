/* Journal: the day's question, looking back, search and the text file. Pure. */
import { addMonths, daysBetween, longDay, dt, plain } from '../core/util.js';

export const MOODS = { 1: 'Bad', 2: 'Low', 3: 'Okay', 4: 'Good', 5: 'Great' };
export const moodOf = x => x && MOODS[x.mood] ? +x.mood : null;
export const lineOf = x => x && typeof x.journal === 'string' ? x.journal.trim() : '';
export const written = x => !!(lineOf(x) || moodOf(x));

export const QUESTIONS = [
  'What made you smile today?', 'What did you notice on the way somewhere?', 'Who did you enjoy talking to?', 'What was easier than expected?', 'What are you glad is done?',
  'What did you eat that was good?', 'What did you learn, even something small?', 'What would you like to do again?', 'What took most of your energy?', 'Where did you feel at ease?',
  'What did you hear that stayed with you?', 'What was the best ten minutes?', 'Who helped you, and how?', 'Who did you help?', 'What surprised you?',
  'What did you put off, and is that fine?', 'What was the weather like where you were?', 'What did you make or fix?', 'What are you looking forward to?', 'What could wait until tomorrow?',
  'What song or sound goes with today?', 'What did you see that was beautiful?', 'What did you say no to?', 'What did you say yes to?', 'What was quiet about today?',
  'What did you do just for yourself?', 'What would you tell a friend about today?', 'What changed your mind?', 'When did time go quickly?', 'When did time go slowly?',
  'What was the first thing you thought about this morning?', 'What do you want to remember in a year?', 'What made you laugh?', 'What felt different from usual?', 'What are you getting better at?',
  'Which small comfort did you enjoy?', 'What did you leave unfinished?', 'What was worth the effort?', 'What did you read, watch or listen to?', 'Who crossed your mind?',
  'What place would you go back to?', 'What smelled good today?', 'What did you do with your hands?', 'What was simpler than it looked?', 'What made the day lighter?',
  'What was hard, in a few words?', 'What did you decide?', 'What would you change about today?', 'What would you keep exactly as it was?', 'How did your body feel?',
  'What did you spend time on without noticing?', 'What did someone do well?', 'What are you curious about?', 'What is on your mind tonight?', 'What title would you give today?',
  'What did you finally do?', 'What did you find again?', 'How did you rest?', 'What was new?', 'What would make tomorrow a good day?'
];
/* The same question all day, and none twice within two months. */
export const question = d => { const n = QUESTIONS.length, i = daysBetween('2026-01-01', d); return QUESTIONS[((i % n) + n) % n]; };

/* Newest first: [{ d, text, mood }] */
export const entries = S => Object.keys(S.days).filter(d => written(S.days[d])).sort().reverse().map(d => ({ d, text: lineOf(S.days[d]), mood: moodOf(S.days[d]) }));
export const search = (S, q) => { q = plain(q).trim(); return q ? entries(S).filter(e => plain(e.text).includes(q)) : []; };
/* What was written a month and a year before a day. 31 March looks back at 28 February. */
export const lookBack = (S, d) => [['One month ago', addMonths(d, -1)], ['One year ago', addMonths(d, -12)]].filter(x => lineOf(S.days[x[1]])).map(([when, b]) => ({ when, d: b, text: lineOf(S.days[b]), mood: moodOf(S.days[b]) }));
/* Newest first: [{ m: 'YYYY-MM', list }] */
export function byMonth(list) {
  const out = [];
  for (const e of list) { const m = e.d.slice(0, 7), l = out[out.length - 1]; if (l && l.m === m) l.list.push(e); else out.push({ m, list: [e] }); }
  return out;
}
/* Twelve rows of 31: a mood, 0 for a day without one, null where the month has no such day. */
export const moodYear = (S, y) => Array.from({ length: 12 }, (_, m) => { const n = new Date(y, m + 1, 0).getDate(); return Array.from({ length: 31 }, (_, i) => i >= n ? null : moodOf(S.days[`${y}-${String(m + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`]) || 0); });

export const entryText = e => `${longDay(e.d)} ${e.d.slice(0, 4)}${e.mood ? '\nMood: ' + MOODS[e.mood].toLowerCase() : ''}${e.text ? '\n' + e.text : ''}`;
/* Oldest first, as one reads a diary. */
export const asText = S => 'Journal\n\n' + entries(S).reverse().map(entryText).join('\n\n') + '\n';
export const monthName = m => dt(m + '-01', { month: 'long', year: 'numeric' });
