import test from 'node:test';
import assert from 'node:assert/strict';
import { migrate, sanitizeEntry, defaultData } from '../lib/model.js';
import { toCSV, makeBackup, parseBackup, mergeData } from '../lib/io.js';

const good = { id: 'a1', type: 'expense', amount: 1234, category: 'food', reason: 'lunch', date: '2026-12-23', createdAt: 1 };

test('sanitizeEntry keeps valid entries', () => {
  assert.deepEqual(sanitizeEntry(good), good);
});

test('sanitizeEntry repairs or rejects bad input', () => {
  assert.equal(sanitizeEntry(null), null);
  assert.equal(sanitizeEntry({ ...good, type: 'transfer' }), null);
  assert.equal(sanitizeEntry({ ...good, amount: -5 }), null);
  assert.equal(sanitizeEntry({ ...good, amount: 'abc' }), null);
  assert.equal(sanitizeEntry({ ...good, date: '2026-13-01' }), null);
  assert.equal(sanitizeEntry({ ...good, category: 'salary' }).category, 'other');
  assert.equal(sanitizeEntry({ ...good, reason: 'x'.repeat(500) }).reason.length, 120);
  assert.equal(sanitizeEntry({ ...good, reason: '' }).reason, '(no reason)');
  assert.notEqual(sanitizeEntry({ ...good, id: '<script>' }).id, '<script>');
});

test('migrate drops duplicates and junk', () => {
  const d = migrate({ entries: [good, good, { nope: true }], rules: { lunch: { type: 'expense', category: 'food' }, 'BAD!': {} }, settings: { currency: 'LKR', monthlyBudget: '5000', weekStart: 0 } });
  assert.equal(d.entries.length, 1);
  assert.deepEqual(Object.keys(d.rules), ['lunch']);
  assert.deepEqual(d.settings, { currency: 'LKR', monthlyBudget: 5000, weekStart: 0 });
  assert.deepEqual(migrate('garbage').entries, []);
  assert.ok(defaultData().settings.currency.length === 3);
});

test('CSV export escapes and blocks formulas', () => {
  const csv = toCSV([
    { ...good, reason: 'lunch, "big"' },
    { ...good, id: 'b', type: 'income', category: 'salary', amount: 500000, reason: '=HYPERLINK("x")' },
  ], 'USD');
  const lines = csv.replace(/^\ufeff/, '').split('\r\n');
  assert.equal(lines[0], 'Date,Type,Category,Reason,Amount,Currency');
  assert.equal(lines[1], '2026-12-23,expense,Food & Dining,"lunch, ""big""",-12.34,USD');
  assert.ok(lines[2].includes(`"'=HYPERLINK(""x"")"`));
  assert.ok(lines[2].endsWith('5000.00,USD'));
});

test('backup round trip and merge', () => {
  const data = migrate({ entries: [good], rules: {}, settings: { currency: 'USD' } });
  const restored = parseBackup(makeBackup(data));
  assert.deepEqual(restored.entries, data.entries);
  const other = { ...good, id: 'b2', reason: 'dinner' };
  const { data: merged, added, skipped } = mergeData(data, migrate({ entries: [good, other] }));
  assert.equal(added, 1);
  assert.equal(skipped, 1);
  assert.equal(merged.entries.length, 2);
});

test('parseBackup rejects foreign files', () => {
  assert.throws(() => parseBackup('not json'), /not valid JSON/);
  assert.throws(() => parseBackup('{"entries":[]}'), /not a Pocket Ledger backup/);
});
