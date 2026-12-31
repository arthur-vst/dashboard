process.env.TZ = 'Europe/Paris';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as J from '../js/logic/journal.js';
import { addDays } from '../js/core/util.js';
const S = { days: { '2026-12-30': { journal: 'Été à Annecy', mood: 4 }, '2026-12-29': { journal: '  ', food: [] }, '2026-11-30': { journal: 'Soup' }, '2025-12-30': { mood: 2 }, '2026-01-02': { mood: 9 } } };

test('sixty questions, the same one all day, none twice in sixty days', () => {
  assert.equal(new Set(J.QUESTIONS).size, 60); const l = Array.from({ length: 60 }, (_, i) => J.question(addDays('2025-12-05', i))); assert.equal(new Set(l).size, 60); assert.ok(l.every(Boolean)); assert.equal(J.question('2027-03-03'), J.question('2027-03-03'));
});
test('entries leave out empty days and moods that do not exist', () => { assert.deepEqual(J.entries(S).map(e => [e.d, e.text, e.mood]), [['2026-12-30', 'Été à Annecy', 4], ['2026-11-30', 'Soup', null], ['2025-12-30', '', 2]]); assert.deepEqual(J.byMonth(J.entries(S)).map(m => m.m), ['2026-12', '2026-11', '2025-12']); });
test('search ignores accents and capitals', () => { assert.equal(J.search(S, 'ete').length, 1); assert.equal(J.search(S, ' ').length, 0); });
test('looking back needs words, and short months give their last day', () => { assert.deepEqual(J.lookBack(S, '2026-12-30').map(e => [e.when, e.d]), [['One month ago', '2026-11-30']]); assert.deepEqual(J.lookBack({ days: { '2027-02-28': { journal: 'x' } } }, '2027-03-31').map(e => e.d), ['2027-02-28']); });
test('the mood year has the right days', () => { const y = J.moodYear(S, 2026); assert.equal(y[11][29], 4); assert.equal(y[1][27], 0); assert.equal(y[1][28], null); assert.equal(y[0][1], 0); });
test('the text file reads like a diary, oldest first', () => { assert.equal(J.asText(S), 'Journal\n\nTuesday 30 December 2025\nMood: low\n\nMonday 30 November 2026\nSoup\n\nWednesday 30 December 2026\nMood: good\nÉté à Annecy\n'); });
