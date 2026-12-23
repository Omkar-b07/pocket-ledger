import test from 'node:test';
import assert from 'node:assert/strict';
import { suggest, parseAmount, learnKey, CATEGORIES, categoriesFor, DEFAULT_CATEGORY } from '../lib/categorize.js';

const pick = (reason, opts) => {
  const s = suggest(reason, opts);
  return `${s.type}:${s.category}`;
};

test('everyday expenses are categorised', () => {
  assert.equal(pick('Lunch with team'), 'expense:food');
  assert.equal(pick('coffee'), 'expense:food');
  assert.equal(pick('Keells groceries'), 'expense:groceries');
  assert.equal(pick('Uber to office'), 'expense:transport');
  assert.equal(pick('petrol'), 'expense:transport');
  assert.equal(pick('electricity bill'), 'expense:bills');
  assert.equal(pick('Netflix'), 'expense:subscriptions');
  assert.equal(pick('movie tickets'), 'expense:entertainment');
  assert.equal(pick('haircut'), 'expense:personal');
  assert.equal(pick('rent'), 'expense:housing');
  assert.equal(pick('pharmacy medicine'), 'expense:health');
  assert.equal(pick('new shoes'), 'expense:shopping');
});

test('Indian shops and apps are categorised', () => {
  assert.equal(pick('UPI/ZOMATO/289'), 'expense:food');
  assert.equal(pick('DMart'), 'expense:groceries');
  assert.equal(pick('BigBasket'), 'expense:groceries');
  assert.equal(pick('Blinkit'), 'expense:groceries');
  assert.equal(pick('Zepto'), 'expense:groceries');
  assert.equal(pick('Rapido to college'), 'expense:transport');
  assert.equal(pick('Flipkart'), 'expense:shopping');
  assert.equal(pick('Myntra'), 'expense:shopping');
  assert.equal(pick('Flipkart refund'), 'income:refunds');
});

test('income is detected from the reason', () => {
  assert.equal(pick('salary'), 'income:salary');
  assert.equal(pick('December salary'), 'income:salary');
  assert.equal(pick('freelance client payment'), 'income:business');
  assert.equal(pick('AAPL dividend'), 'income:returns');
  assert.equal(pick('sold TSLA shares profit'), 'income:returns');
  assert.equal(pick('Amazon refund'), 'income:refunds');
  assert.equal(pick('rent received from tenant'), 'income:rental');
});

test('investor flows', () => {
  assert.equal(pick('bought shares of VOO'), 'expense:investing');
  assert.equal(pick('trading loss'), 'expense:investing');
  assert.equal(pick('crypto profit'), 'income:returns');
  assert.equal(pick('interest paid on loan'), 'expense:fees');
  assert.equal(pick('bank interest'), 'income:returns');
});

test('unknown text falls back to Other', () => {
  assert.deepEqual(suggest('zzzz'), { type: 'expense', category: 'other', source: 'default' });
  assert.deepEqual(suggest(''), { type: 'expense', category: 'other', source: 'default' });
  assert.deepEqual(suggest('zzzz', { type: 'income' }), { type: 'income', category: 'other_income', source: 'default' });
});

test('type restriction keeps the result inside that type', () => {
  assert.equal(pick('coffee', { type: 'income' }), 'income:other_income');
  assert.equal(pick('refund', { type: 'expense' }), 'expense:other');
});

test('learned rules override keywords', () => {
  const rules = { 'coffee beans': { type: 'expense', category: 'groceries' } };
  assert.equal(pick('coffee beans 2kg', { rules }), 'expense:groceries');
  assert.equal(suggest('Coffee Beans', { rules }).source, 'learned');
  assert.equal(pick('coffee', { rules }), 'expense:food');
});

test('learned rules with invalid categories are ignored', () => {
  const rules = { lunch: { type: 'income', category: 'food' } };
  assert.equal(pick('lunch', { rules }), 'expense:food');
});

test('learnKey strips numbers and punctuation', () => {
  assert.equal(learnKey('  Paid 50 to John!! '), 'paid to john');
  assert.equal(learnKey('123'), '');
  assert.ok(learnKey('a'.repeat(100)).length <= 40);
});

test('parseAmount handles common formats', () => {
  assert.deepEqual(parseAmount('45'), { cents: 4500, sign: null });
  assert.deepEqual(parseAmount('12.5'), { cents: 1250, sign: null });
  assert.deepEqual(parseAmount('1,250.75'), { cents: 125075, sign: null });
  assert.deepEqual(parseAmount('12,50'), { cents: 1250, sign: null });
  assert.deepEqual(parseAmount('$20'), { cents: 2000, sign: null });
  assert.deepEqual(parseAmount('Rs. 1500'), { cents: 150000, sign: null });
  assert.deepEqual(parseAmount('+300'), { cents: 30000, sign: '+' });
  assert.deepEqual(parseAmount('-12'), { cents: 1200, sign: '-' });
  assert.deepEqual(parseAmount('−7.25'), { cents: 725, sign: '-' });
  assert.deepEqual(parseAmount('.5'), { cents: 50, sign: null });
  assert.deepEqual(parseAmount('0.1'), { cents: 10, sign: null });
});

test('parseAmount rejects junk', () => {
  for (const bad of ['', 'abc', '0', '0.00', '1.2.3', '-', null, undefined, '1e20']) {
    assert.equal(parseAmount(bad), null, `expected null for ${bad}`);
  }
});

test('catalogue is consistent', () => {
  const ids = CATEGORIES.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length, 'unique ids');
  for (const c of CATEGORIES) {
    assert.match(c.color, /^#[0-9a-f]{6}$/i, `${c.id} color`);
    assert.ok(['income', 'expense'].includes(c.type));
    for (const k of c.keywords) assert.equal(k, k.toLowerCase().trim(), `${c.id} keyword "${k}" must be normalised`);
  }
  for (const t of ['income', 'expense']) {
    assert.ok(categoriesFor(t).some((c) => c.id === DEFAULT_CATEGORY[t]));
  }
});
