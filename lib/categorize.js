// Category catalogue and automatic categorisation of free-text reasons.
// Pure module: no browser APIs, so it can be unit-tested in Node.

export const CATEGORIES = [
  // ---- Expenses ----
  { id: 'food', type: 'expense', label: 'Food & Dining', icon: '🍔', color: '#f97316',
    keywords: ['lunch', 'dinner', 'breakfast', 'brunch', 'food', 'restaurant', 'cafe', 'coffee', 'tea', 'snack', 'snacks',
      'pizza', 'burger', 'meal', 'takeaway', 'takeout', 'kfc', 'mcdonalds', 'starbucks', 'bakery', 'dessert', 'drinks',
      'juice', 'eat', 'eating out', 'uber eats', 'doordash', 'pickme food', 'zomato', 'kottu', 'biryani', 'sushi',
      'canteen', 'ice cream'] },
  { id: 'groceries', type: 'expense', label: 'Groceries', icon: '🛒', color: '#65a30d',
    keywords: ['grocery', 'groceries', 'supermarket', 'vegetables', 'veggies', 'fruit', 'fruits', 'milk', 'bread', 'eggs',
      'rice', 'meat', 'chicken', 'fish', 'keells', 'cargills', 'walmart', 'aldi', 'lidl', 'tesco', 'costco',
      'dmart', 'bigbasket', 'blinkit', 'zepto', 'market', 'sugar'] },
  { id: 'transport', type: 'expense', label: 'Transport', icon: '🚌', color: '#0ea5e9',
    keywords: ['bus', 'train', 'taxi', 'uber', 'lyft', 'pickme', 'rapido', 'cab', 'fuel', 'petrol', 'gas station', 'diesel',
      'parking', 'toll', 'metro', 'subway', 'tuk', 'tuktuk', 'ride', 'fare', 'car wash', 'car service', 'tyre', 'tire',
      'bike', 'scooter'] },
  { id: 'bills', type: 'expense', label: 'Bills & Utilities', icon: '💡', color: '#eab308',
    keywords: ['electricity', 'electric bill', 'water bill', 'bill', 'bills', 'utility', 'utilities', 'internet', 'wifi',
      'broadband', 'phone bill', 'mobile bill', 'reload', 'top up', 'topup', 'data plan', 'gas bill', 'insurance'] },
  { id: 'housing', type: 'expense', label: 'Housing & Rent', icon: '🏠', color: '#a855f7',
    keywords: ['rent', 'mortgage', 'lease', 'apartment', 'repair', 'repairs', 'maintenance', 'furniture', 'plumber',
      'electrician', 'cleaning', 'house'] },
  { id: 'health', type: 'expense', label: 'Health & Fitness', icon: '🩺', color: '#ef4444',
    keywords: ['doctor', 'pharmacy', 'medicine', 'medicines', 'hospital', 'clinic', 'dentist', 'gym', 'fitness', 'vitamins',
      'medical', 'channeling', 'lab test', 'checkup', 'yoga'] },
  { id: 'shopping', type: 'expense', label: 'Shopping', icon: '🛍️', color: '#ec4899',
    keywords: ['clothes', 'clothing', 'shirt', 'tshirt', 'jeans', 'dress', 'shoes', 'amazon', 'daraz', 'ebay', 'aliexpress',
      'flipkart', 'myntra', 'shopping', 'mall', 'electronics', 'headphones', 'laptop', 'phone case', 'charger', 'bag',
      'watch', 'accessories'] },
  { id: 'subscriptions', type: 'expense', label: 'Subscriptions', icon: '🔁', color: '#6366f1',
    keywords: ['netflix', 'spotify', 'youtube premium', 'subscription', 'icloud', 'prime', 'disney', 'hbo', 'chatgpt',
      'membership', 'patreon', 'adobe', 'google one', 'apple music', 'saas'] },
  { id: 'entertainment', type: 'expense', label: 'Entertainment', icon: '🎬', color: '#14b8a6',
    keywords: ['movie', 'movies', 'cinema', 'game', 'games', 'steam', 'concert', 'party', 'bar', 'beer', 'club', 'music',
      'event', 'tickets', 'ticket', 'bowling', 'outing', 'hangout'] },
  { id: 'education', type: 'expense', label: 'Education', icon: '📚', color: '#3b82f6',
    keywords: ['book', 'books', 'course', 'tuition', 'class', 'classes', 'school', 'college', 'university', 'exam', 'udemy',
      'coursera', 'stationery', 'school fees', 'workshop', 'certification'] },
  { id: 'travel', type: 'expense', label: 'Travel', icon: '✈️', color: '#06b6d4',
    keywords: ['hotel', 'flight', 'airbnb', 'trip', 'vacation', 'holiday', 'booking', 'visa', 'airline', 'tour', 'resort', 'hostel'] },
  { id: 'personal', type: 'expense', label: 'Personal Care', icon: '💇', color: '#f472b6',
    keywords: ['haircut', 'salon', 'barber', 'cosmetics', 'skincare', 'laundry', 'spa', 'makeup', 'perfume', 'toiletries'] },
  { id: 'gifts', type: 'expense', label: 'Gifts & Donations', icon: '🎁', color: '#f43f5e',
    keywords: ['gift', 'gifts', 'donation', 'donate', 'charity', 'present', 'birthday', 'wedding', 'church', 'temple', 'alms'] },
  { id: 'investing', type: 'expense', label: 'Investing & Trading', icon: '📈', color: '#0d9488',
    keywords: ['invest', 'invested', 'investment', 'bought shares', 'buy shares', 'bought stock', 'stock purchase', 'etf',
      'crypto', 'bitcoin', 'btc', 'eth', 'mutual fund', 'fixed deposit', 'unit trust', 'trading loss', 'loss', 'brokerage',
      'savings deposit', 'sip'] },
  { id: 'fees', type: 'expense', label: 'Taxes, Fees & Loans', icon: '🧾', color: '#78716c',
    keywords: ['tax', 'taxes', 'fee', 'fees', 'fine', 'penalty', 'bank charge', 'bank charges', 'interest paid', 'loan payment',
      'loan', 'emi', 'credit card', 'installment', 'service charge'] },
  { id: 'other', type: 'expense', label: 'Other Expense', icon: '💸', color: '#94a3b8', keywords: [] },

  // ---- Income ----
  { id: 'salary', type: 'income', label: 'Salary & Wages', icon: '💼', color: '#16a34a',
    keywords: ['salary', 'paycheck', 'payroll', 'wage', 'wages', 'stipend', 'bonus', 'payday', 'pay day', 'overtime', 'allowance from work'] },
  { id: 'business', type: 'income', label: 'Business & Freelance', icon: '🧑‍💻', color: '#22c55e',
    keywords: ['freelance', 'client', 'invoice', 'project payment', 'gig', 'fiverr', 'upwork', 'sales', 'commission',
      'consulting', 'business', 'customer paid', 'side hustle'] },
  { id: 'returns', type: 'income', label: 'Investment Returns', icon: '💹', color: '#10b981', weight: 1.25,
    keywords: ['dividend', 'dividends', 'interest', 'interest earned', 'profit', 'profits', 'gain', 'gains', 'capital gain',
      'sold shares', 'sold stock', 'sold', 'trading profit', 'crypto profit', 'staking', 'yield', 'coupon', 'returns', 'payout'] },
  { id: 'rental', type: 'income', label: 'Rental Income', icon: '🏘️', color: '#059669',
    keywords: ['rent received', 'rental income', 'tenant', 'airbnb income', 'rent income'] },
  { id: 'gift_income', type: 'income', label: 'Gifts Received', icon: '🎉', color: '#4ade80',
    keywords: ['gift received', 'got gift', 'allowance', 'pocket money', 'received from', 'birthday money'] },
  { id: 'refunds', type: 'income', label: 'Refunds & Cashback', icon: '↩️', color: '#84cc16', weight: 1.5,
    keywords: ['refund', 'refunded', 'cashback', 'cash back', 'reimbursement', 'reimbursed', 'rebate'] },
  { id: 'other_income', type: 'income', label: 'Other Income', icon: '💰', color: '#15803d',
    keywords: ['income', 'received', 'earned', 'won', 'prize', 'lottery', 'got paid'] },
];

const BY_ID = new Map(CATEGORIES.map((c) => [c.id, c]));

export const DEFAULT_CATEGORY = { expense: 'other', income: 'other_income' };

export function categoryById(id) {
  return BY_ID.get(id) || null;
}

export function categoriesFor(type) {
  return CATEGORIES.filter((c) => c.type === type);
}

export function isValidCategory(type, id) {
  const c = BY_ID.get(id);
  return !!c && c.type === type;
}

/** Lower-case, strip accents and punctuation, collapse whitespace. */
export function normalize(s) {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Key used to remember a user's correction: the normalised reason without numbers. */
export function learnKey(reason) {
  return normalize(reason).replace(/\b\d+\b/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40).trim();
}

function matchScore(text, tokens, kw) {
  if (kw.includes(' ')) {
    // Multi-word phrases are more specific than single words, so they weigh more.
    return ` ${text} `.includes(` ${kw} `) ? kw.split(' ').length * 2 + 1 : 0;
  }
  if (tokens.includes(kw)) return 2;
  if (kw.length >= 4 && tokens.some((t) => t.startsWith(kw))) return 1;
  return 0;
}

/**
 * Suggest a type + category for a reason.
 * @param {string} reason free text such as "lunch with team"
 * @param {{type?: 'income'|'expense'|null, rules?: Record<string,{type:string,category:string}>}} opts
 *   type restricts the result to one type; rules are the user's learned corrections.
 * @returns {{type:'income'|'expense', category:string, source:'learned'|'keyword'|'default'}}
 */
export function suggest(reason, { type = null, rules = {} } = {}) {
  const fallbackType = type || 'expense';
  const fallback = { type: fallbackType, category: DEFAULT_CATEGORY[fallbackType], source: 'default' };
  const text = normalize(reason);
  if (!text) return fallback;

  // 1. Learned corrections win: the longest remembered phrase contained in the reason.
  const key = learnKey(reason);
  let learned = null;
  for (const [phrase, rule] of Object.entries(rules || {})) {
    if (!phrase || !rule || (type && rule.type !== type)) continue;
    if (!isValidCategory(rule.type, rule.category)) continue;
    if (key === phrase || ` ${key} `.includes(` ${phrase} `)) {
      if (!learned || phrase.length > learned.len) learned = { len: phrase.length, ...rule };
    }
  }
  if (learned) return { type: learned.type, category: learned.category, source: 'learned' };

  // 2. Built-in keywords.
  const tokens = text.split(' ');
  let best = null;
  for (const c of CATEGORIES) {
    if (type && c.type !== type) continue;
    let score = 0;
    for (const kw of c.keywords) score += matchScore(text, tokens, kw);
    score *= c.weight || 1; // strong signals such as "refund" beat a shop name in the same reason
    if (score > 0 && (!best || score > best.score)) best = { score, c };
  }
  if (best) return { type: best.c.type, category: best.c.id, source: 'keyword' };
  return fallback;
}

/**
 * Parse a typed amount. Accepts "45", "1,250.50", "12,50", "$20", "Rs. 1500", "+300", "-12".
 * A leading + means income, a leading - means expense.
 * @returns {{cents:number, sign:'+'|'-'|null} | null}
 */
export function parseAmount(input) {
  const raw = String(input ?? '').trim();
  let first = raw.search(/\d/);
  if (first < 0) return null;
  if (raw[first - 1] === '.' && !/[a-z]/i.test(raw[first - 2] || '')) first -= 1;
  const prefix = raw.slice(0, first);
  const sign = /\+/.test(prefix) ? '+' : /[-−–]/.test(prefix) ? '-' : null;
  if (/\d[^\d.,\s]+\d/.test(raw.slice(first))) return null; // e.g. "1e20", "12a34"
  let num = raw.slice(first).replace(/[^\d.,]/g, '');
  if (/^\d+,\d{1,2}$/.test(num)) num = num.replace(',', '.');
  else num = num.replace(/,/g, '');
  if (!/^(\d+\.?\d*|\.\d+)$/.test(num)) return null;
  const cents = Math.round(parseFloat(num) * 100);
  if (!Number.isFinite(cents) || cents <= 0 || cents > 1e14) return null;
  return { cents, sign };
}
