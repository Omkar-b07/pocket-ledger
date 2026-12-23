// Data model: defaults, validation and migration. Pure module.
import { DEFAULT_CATEGORY, isValidCategory } from './categorize.js';
import { isISODate, todayISO } from './stats.js';
import { CURRENCIES } from './format.js';

export const SCHEMA_VERSION = 1;
export const MAX_REASON = 120;
export const MAX_RULES = 500;

const REGION_CURRENCY = {
  US: 'USD', GB: 'GBP', LK: 'LKR', IN: 'INR', AU: 'AUD', CA: 'CAD', JP: 'JPY', CN: 'CNY', SG: 'SGD', AE: 'AED',
  SA: 'SAR', NZ: 'NZD', CH: 'CHF', ZA: 'ZAR', MY: 'MYR', TH: 'THB', PK: 'PKR', BD: 'BDT', NG: 'NGN', KE: 'KES',
  BR: 'BRL', MX: 'MXN', KR: 'KRW', HK: 'HKD', SE: 'SEK', NO: 'NOK', DK: 'DKK', PH: 'PHP', ID: 'IDR', VN: 'VND',
  TR: 'TRY', EG: 'EGP', QA: 'QAR', KW: 'KWD', DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR', NL: 'EUR', IE: 'EUR',
  PT: 'EUR', BE: 'EUR', AT: 'EUR', FI: 'EUR', GR: 'EUR',
};

export function guessCurrency() {
  try {
    const lang = (globalThis.navigator && navigator.language) || 'en-US';
    const region = new Intl.Locale(lang).maximize().region;
    return REGION_CURRENCY[region] || 'USD';
  } catch {
    return 'USD';
  }
}

export function newId() {
  return crypto.randomUUID();
}

export function defaultData() {
  return {
    version: SCHEMA_VERSION,
    entries: [],
    rules: {},
    settings: { currency: guessCurrency(), monthlyBudget: null, weekStart: 1 },
  };
}

/** Returns a clean entry, or null if it cannot be repaired. */
export function sanitizeEntry(e) {
  if (!e || typeof e !== 'object') return null;
  const type = e.type === 'income' ? 'income' : e.type === 'expense' ? 'expense' : null;
  if (!type) return null;
  const amount = Math.round(Number(e.amount));
  if (!Number.isFinite(amount) || amount <= 0 || amount > 1e14) return null;
  const date = isISODate(e.date) ? e.date : null;
  if (!date) return null;
  const reason = String(e.reason ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, MAX_REASON) || '(no reason)';
  const category = isValidCategory(type, e.category) ? e.category : DEFAULT_CATEGORY[type];
  const id = typeof e.id === 'string' && /^[\w-]{1,64}$/.test(e.id) ? e.id : newId();
  const createdAt = Number.isFinite(e.createdAt) ? e.createdAt : Date.now();
  const out = { id, type, amount, category, reason, date, createdAt };
  if (Number.isFinite(e.updatedAt)) out.updatedAt = e.updatedAt;
  return out;
}

function sanitizeRules(rules) {
  const out = {};
  if (!rules || typeof rules !== 'object') return out;
  for (const [k, v] of Object.entries(rules).slice(-MAX_RULES)) {
    if (typeof k !== 'string' || !k || k.length > 40 || !/^[a-z0-9 ]+$/.test(k)) continue;
    if (!v || !isValidCategory(v.type, v.category)) continue;
    out[k] = { type: v.type, category: v.category };
  }
  return out;
}

function sanitizeSettings(s) {
  const d = defaultData().settings;
  if (!s || typeof s !== 'object') return d;
  const currency = typeof s.currency === 'string' && (CURRENCIES.includes(s.currency) || /^[A-Z]{3}$/.test(s.currency)) ? s.currency : d.currency;
  const b = Math.round(Number(s.monthlyBudget));
  const monthlyBudget = s.monthlyBudget != null && Number.isFinite(b) && b > 0 ? b : null;
  const weekStart = s.weekStart === 0 ? 0 : 1;
  return { currency, monthlyBudget, weekStart };
}

/** Validate any stored or imported object into the current schema. */
export function migrate(raw) {
  if (!raw || typeof raw !== 'object') return defaultData();
  const seen = new Set();
  const entries = [];
  for (const e of Array.isArray(raw.entries) ? raw.entries : []) {
    const clean = sanitizeEntry(e);
    if (!clean || seen.has(clean.id)) continue;
    seen.add(clean.id);
    entries.push(clean);
  }
  return {
    version: SCHEMA_VERSION,
    entries,
    rules: sanitizeRules(raw.rules),
    settings: sanitizeSettings(raw.settings),
  };
}

export { todayISO };
