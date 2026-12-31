process.env.TZ = 'Europe/Paris';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic/money.js';
const acc = (name, kind, ...h) => ({ id: name, name, kind, hist: h.map(([d, v]) => ({ d, v })) });
const sub = o => ({ id: 's', name: 'Netflix', price: 12, unit: 'month', next: '2026-01-31', cat: 'perso', ...o });

test('amounts as they are typed in France and elsewhere', () => {
  for (const [t, v] of [['62,5', 62.5], ['1 234,50', 1234.5], ['1\u202f234,50 €', 1234.5], ['1.234', 1234], ['12,345', 12345], ['1.234,56', 1234.56], ['1,234.56', 1234.56], ['0,99', 0.99], ['-200', -200], ['−200', -200], ['€12', 12], ['0', 0], ['1.234.567', 1234567]]) assert.equal(L.amount(t), v, t);
  for (const t of ['', '  ', 'abc', '12abc', '-', null, '9'.repeat(20)]) assert.equal(L.amount(t), null, String(t));
});

test('payments roll forward from the typed day', () => {
  const m = sub();
  assert.equal(L.nextPayment(m, '2026-01-10'), '2026-01-31');
  assert.equal(L.nextPayment(m, '2026-01-31'), '2026-01-31');
  assert.equal(L.nextPayment(m, '2026-02-01'), '2026-02-28');
  assert.equal(L.nextPayment(m, '2026-03-01'), '2026-03-31');
  assert.equal(L.nextPayment(m, '2026-04-01'), '2026-04-30');
  assert.equal(L.nextPayment(m, '2028-02-01'), '2028-02-29');
  assert.equal(L.nextPayment(sub({ unit: 'year', next: '2024-02-29' }), '2025-01-01'), '2025-02-28');
  assert.equal(L.nextPayment(sub({ unit: 'year', next: '2024-02-29' }), '2027-03-01'), '2028-02-29');
  assert.equal(L.nextPayment(sub({ unit: 'week', next: '2026-03-23' }), '2026-03-31'), '2026-04-06');
  assert.equal(L.nextPayment(sub({ unit: 'week', next: '2026-03-23' }), '2026-03-30'), '2026-03-30');
  assert.equal(L.nextPayment(sub({ off: true }), '2026-02-01'), null);
  assert.equal(L.nextPayment(sub({ unit: 'week', next: '2010-01-01' }), '2026-12-30') >= '2026-12-30', true);
});
test('never skips a payment, whatever the day', () => {
  for (const next of ['2020-01-31', '2020-02-29', '2020-12-30']) {
    const days = unit => L.payments([sub({ unit, next })], next, '2027-12-31').map(x => x.d);
    const w = days('week'); assert.ok(w.every((d, i) => !i || Date.parse(d) - Date.parse(w[i - 1]) === 7 * 864e5));
    const m = days('month'); assert.equal(m.length, 97 - +next.slice(5, 7)); assert.equal(new Set(m.map(d => d.slice(0, 7))).size, m.length);
    assert.equal(days('year').length, 8);
  }
});
test('cost per month', () => {
  assert.equal(L.monthly(sub()), 12);
  assert.equal(L.monthly(sub({ unit: 'year' })), 1);
  assert.equal(L.monthly(sub({ unit: 'week' })), 52);
  assert.equal(L.monthly(sub({ off: true })), 0);
});
test('payments between two days', () => {
  const l = L.payments([sub(), sub({ id: 'w', name: 'Gym', unit: 'week', next: '2026-02-10' })], '2026-02-12', '2026-02-28');
  assert.deepEqual(l.map(x => [x.sub.name, x.d]), [['Gym', '2026-02-17'], ['Gym', '2026-02-24'], ['Netflix', '2026-02-28']]);
});

test('no balance is not zero', () => {
  assert.equal(L.sum([], '2026-01-01'), null);
  assert.equal(L.sum([acc('a', 'cash')], '2026-01-01'), null);
  assert.equal(L.sum([acc('a', 'cash', ['2026-01-02', 5])], '2026-01-01'), null);
  assert.equal(L.sum([acc('a', 'cash', ['2026-01-02', 0]), acc('b', 'cash')], '2026-01-03'), 0);
  assert.equal(L.period([acc('a', 'cash')], '2026-01-01', '1M').change, null);
});
test('a balance replaces the one of the same day and stays in order', () => {
  const h = [{ d: '2026-01-01', v: 1 }, { d: '2026-03-01', v: 3 }];
  assert.deepEqual(L.put(L.put(h, '2026-02-01', 2), '2026-03-01', 4).map(x => x.v), [1, 2, 4]);
  assert.equal(h.length, 2);
});
test('change over a period with few balances', () => {
  const a = acc('a', 'cash', ['2026-01-05', 1000], ['2026-06-01', 1500], ['2026-06-20', 1400]);
  const m = L.period([a], '2026-06-25', '1M');
  assert.equal(m.from, '2026-01-05'); assert.equal(m.change, 400); assert.equal(m.pct, 40); assert.equal(m.points.length, 3);
  assert.equal(L.period([a], '2026-07-05', '1M').from, '2026-06-01');
  const quiet = L.period([a], '2026-09-01', '1M');
  assert.equal(quiet.points.length, 1); assert.equal(quiet.change, null);
  assert.equal(L.period([a], '2026-09-01', 'All').change, 400);
  assert.equal(L.period([acc('a', 'cash', ['2026-01-01', -100], ['2026-01-05', 50])], '2026-01-06', '1M').pct, null);
});
test('typing in another account later is not a rise', () => {
  const r = L.period([acc('a', 'cash', ['2026-01-01', 1000], ['2026-03-01', 1100]), acc('b', 'cash', ['2026-02-01', 5000], ['2026-03-01', 5050])], '2026-03-02', 'All');
  assert.equal(r.change, 150); assert.deepEqual(r.late, [{ name: 'b', d: '2026-02-01' }]);
  assert.equal(r.points[r.points.length - 1].v, 6150);
});
test('last change of one account', () => {
  assert.equal(L.lastChange(acc('a', 'cash', ['2026-01-01', 10]), '2026-02-01'), null);
  assert.deepEqual(L.lastChange(acc('a', 'cash', ['2026-01-01', 10.1], ['2026-01-20', 10.4]), '2026-02-01'), { v: 0.3, since: '2026-01-01' });
});

test('pace needs three months, three balances and recent ones', () => {
  assert.equal(L.pace([], '2026-01-01').why, 'short');
  assert.equal(L.pace([acc('a', 'cash', ['2026-01-01', 0], ['2026-02-01', 100], ['2026-03-20', 200])], '2026-03-21').why, 'short');
  assert.equal(L.pace([acc('a', 'cash', ['2026-01-01', 0], ['2026-06-01', 500])], '2026-06-01').why, 'short');
  const a = acc('a', 'cash', ['2026-01-01', 0], ['2026-02-01', 100], ['2026-04-01', 300]);
  assert.equal(L.pace([a], '2026-08-01').why, 'old');
  const p = L.pace([a], '2026-04-10'); assert.equal(p.months, 3); assert.ok(Math.abs(p.month - 100) < 6, p.month);
});
test('pace spreads a gap, ignores one odd month and a new account', () => {
  const steady = acc('a', 'cash', ['2026-01-01', 0], ['2026-05-01', 400], ['2026-06-01', 500], ['2026-07-01', 600]);
  assert.ok(Math.abs(L.pace([steady], '2026-07-01').month - 100) < 5);
  const odd = acc('a', 'cash', ['2026-01-01', 0], ['2026-02-01', 100], ['2026-03-01', 200], ['2026-04-01', 5000], ['2026-05-01', 5100], ['2026-06-01', 5200]);
  assert.equal(L.pace([odd], '2026-06-01').month, 100);
  assert.ok(Math.abs(L.pace([steady, acc('b', 'invest', ['2026-06-15', 9000])], '2026-07-01').month - 100) < 5);
});
test('cash at the end of the month', () => {
  const S = { accounts: [acc('a', 'cash', ['2026-02-01', 100]), acc('b', 'cash', ['2026-02-09', 50]), acc('c', 'invest', ['2026-02-09', 999])], subs: [sub(), sub({ price: 5, unit: 'week', next: '2026-02-03' }), sub({ off: true })] };
  const r = L.endOfMonth(S, '2026-02-17');
  assert.equal(r.cash, 150); assert.equal(r.due.length, 3); assert.equal(r.left, 128); assert.equal(r.asOf, '2026-02-01'); assert.equal(r.last, '2026-02-28');
  assert.equal(L.endOfMonth({ accounts: [S.accounts[2]], subs: S.subs }, '2026-02-17'), null);
});

test('savings goals', () => {
  const p = o => L.potState({ target: 1000, saved: 400, by: '2026-07-01', ...o }, '2026-01-01');
  assert.deepEqual(p(), { done: false, share: .4, left: 600, late: false, months: 6, month: 100 });
  assert.equal(p({ by: '2026-01-10' }).month, 600);
  assert.equal(p({ by: '2026-01-01' }).months, 1);
  assert.equal(p({ by: null }).month, null);
  assert.equal(p({ by: '2025-12-31' }).late, true);
  assert.deepEqual([p({ saved: 1200 }).done, p({ saved: 1200 }).share, p({ saved: 1200, by: '2025-12-31' }).late], [true, 1, false]);
});
test('a bill always adds up', () => {
  assert.deepEqual(L.splitBill(100, 0, [null, null, null]), { total: 100, shares: [33.34, 33.33, 33.33] });
  assert.deepEqual(L.splitBill(87.35, 10, [null, null, null]), { total: 96.09, shares: [32.03, 32.03, 32.03] });
  assert.deepEqual(L.splitBill(60, 10, [20, null, null]), { total: 66, shares: [22, 22, 22] });
  assert.deepEqual(L.splitBill(60, 0, [70, null]), { why: 'over', by: 10 });
  assert.deepEqual(L.splitBill(60, 0, [20, 30]), { why: 'under', by: 10 });
  for (let n = 2; n < 12; n++) for (const t of [0, 5, 12.5]) { const r = L.splitBill(87.35, t, Array(n).fill(null)); assert.equal(Math.round(r.shares.reduce((a, b) => a + b, 0) * 100), Math.round(r.total * 100)); }
});
