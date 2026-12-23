import test from 'node:test';
import assert from 'node:assert/strict';
import { periodRange, shiftAnchor, summarize, addDays, daysBetween, isISODate, buildInsights, pctChange } from '../lib/stats.js';

const E = (date, type, amount, category = type === 'income' ? 'salary' : 'food', reason = 'x') =>
  ({ id: `${date}-${type}-${amount}`, date, type, amount, category, reason, createdAt: 0 });

test('date helpers', () => {
  assert.equal(addDays('2026-02-28', 1), '2026-03-01');
  assert.equal(addDays('2024-02-28', 1), '2024-02-29');
  assert.equal(addDays('2026-01-01', -1), '2025-12-31');
  assert.equal(daysBetween('2026-03-01', '2026-03-31'), 30);
  assert.ok(isISODate('2026-12-23'));
  assert.ok(!isISODate('2026-02-30'));
  assert.ok(!isISODate('23/12/2026'));
});

test('week ranges respect the week start', () => {
  // 2026-12-23 is a Wednesday.
  assert.deepEqual(periodRange('week', '2026-12-23', 1), { start: '2026-12-21', end: '2026-12-27' });
  assert.deepEqual(periodRange('week', '2026-12-23', 0), { start: '2026-12-20', end: '2026-12-26' });
  assert.deepEqual(periodRange('week', '2026-12-21', 1), { start: '2026-12-21', end: '2026-12-27' });
});

test('month and year ranges', () => {
  assert.deepEqual(periodRange('month', '2026-02-14'), { start: '2026-02-01', end: '2026-02-28' });
  assert.deepEqual(periodRange('month', '2024-02-14'), { start: '2024-02-01', end: '2024-02-29' });
  assert.deepEqual(periodRange('year', '2026-06-01'), { start: '2026-01-01', end: '2026-12-31' });
});

test('shiftAnchor moves by whole periods', () => {
  assert.equal(shiftAnchor('month', '2026-01-31', 1), '2026-02-01');
  assert.equal(shiftAnchor('month', '2026-01-15', -1), '2025-12-01');
  assert.equal(shiftAnchor('week', '2026-12-23', -1), '2026-12-16');
  assert.equal(shiftAnchor('year', '2026-12-23', 1), '2027-01-01');
});

test('summarize totals, buckets and categories', () => {
  const entries = [
    E('2026-12-01', 'income', 500000),
    E('2026-12-02', 'expense', 1500),
    E('2026-12-02', 'expense', 2500, 'transport', 'taxi'),
    E('2026-12-31', 'expense', 1000),
    E('2026-11-30', 'expense', 99999), // outside
  ];
  const s = summarize(entries, '2026-12-01', '2026-12-31');
  assert.equal(s.income, 500000);
  assert.equal(s.expense, 5000);
  assert.equal(s.net, 495000);
  assert.equal(s.count, 4);
  assert.equal(s.buckets.length, 31);
  assert.deepEqual(s.buckets[1], { key: '2026-12-02', income: 0, expense: 4000 });
  assert.equal(s.expenseByCategory[0].category, 'food');
  assert.equal(s.expenseByCategory[0].total, 2500);
  assert.equal(s.biggestExpense.amount, 2500);
  assert.ok(Math.abs(s.savingsRate - 0.99) < 1e-9);
});

test('summarize with month buckets', () => {
  const s = summarize([E('2026-03-05', 'expense', 100), E('2026-03-20', 'expense', 50)], '2026-01-01', '2026-12-31', 'month');
  assert.equal(s.buckets.length, 12);
  assert.equal(s.buckets[2].key, '2026-03');
  assert.equal(s.buckets[2].expense, 150);
  assert.equal(s.savingsRate, null);
});

test('pctChange', () => {
  assert.equal(pctChange(150, 100), 0.5);
  assert.equal(pctChange(50, 100), -0.5);
  assert.equal(pctChange(5, 0), null);
});

test('insights describe a period', () => {
  const fmt = (c) => `$${(c / 100).toFixed(2)}`;
  const categoryLabel = (id) => id;
  const range = periodRange('month', '2026-12-01');
  const cur = summarize([E('2026-12-01', 'income', 10000), E('2026-12-02', 'expense', 9000)], range.start, range.end);
  const prev = summarize([], '2026-11-01', '2026-11-30');
  const out = buildInsights(cur, prev, { kind: 'month', range, today: '2026-12-10', budget: 5000, fmt, categoryLabel });
  const text = out.map((o) => o.text).join('\n');
  assert.match(text, /\$9\.00 a day/);
  assert.match(text, /over your monthly budget by \$40\.00/);
  assert.match(text, /kept 10%/);
  const empty = buildInsights(summarize([], range.start, range.end), prev, { kind: 'month', range, today: '2026-12-10', fmt, categoryLabel });
  assert.equal(empty.length, 1);
});
