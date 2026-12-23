// Money formatting. Amounts are integer minor units (cents).

export const CURRENCIES = [
  'USD', 'EUR', 'GBP', 'LKR', 'INR', 'AUD', 'CAD', 'JPY', 'CNY', 'SGD', 'AED', 'SAR', 'NZD', 'CHF', 'ZAR', 'MYR',
  'THB', 'PKR', 'BDT', 'NPR', 'NGN', 'KES', 'GHS', 'BRL', 'MXN', 'ARS', 'KRW', 'HKD', 'TWD', 'SEK', 'NOK', 'DKK',
  'PLN', 'CZK', 'HUF', 'PHP', 'IDR', 'VND', 'TRY', 'RUB', 'UAH', 'EGP', 'QAR', 'KWD', 'BHD', 'OMR', 'ILS', 'MVR',
];

const cache = new Map();

function formatter(currency) {
  if (!cache.has(currency)) {
    let nf;
    try {
      nf = new Intl.NumberFormat(undefined, { style: 'currency', currency, currencyDisplay: 'narrowSymbol' });
    } catch {
      nf = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' });
    }
    cache.set(currency, nf);
  }
  return cache.get(currency);
}

export function formatMoney(cents, currency = 'USD', { sign = false } = {}) {
  const s = formatter(currency).format(Math.abs(cents) / 100);
  if (cents < 0) return `−${s}`;
  if (sign && cents > 0) return `+${s}`;
  return s;
}

const compact = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 });
export function formatCompact(cents) {
  return compact.format(cents / 100);
}

export function currencyName(code) {
  try {
    return new Intl.DisplayNames(undefined, { type: 'currency' }).of(code) || code;
  } catch {
    return code;
  }
}
