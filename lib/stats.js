// Date helpers, period ranges, summaries and insights. Pure module.
// Dates are local calendar dates stored as "YYYY-MM-DD" strings.

const pad = (n) => String(n).padStart(2, '0');

export function toISO(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseISO(s) {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function isISODate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return toISO(parseISO(s)) === s;
}

export function todayISO(now = new Date()) {
  return toISO(now);
}

export function addDays(iso, n) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export function daysBetween(a, b) {
  return Math.round((parseISO(b) - parseISO(a)) / 86400000);
}

/** Inclusive start/end of the week, month or year containing anchor. */
export function periodRange(kind, anchor, weekStart = 1) {
  const d = parseISO(anchor);
  switch (kind) {
    case 'day':
      return { start: anchor, end: anchor };
    case 'week': {
      const diff = (d.getDay() - weekStart + 7) % 7;
      const start = addDays(anchor, -diff);
      return { start, end: addDays(start, 6) };
    }
    case 'month':
      return {
        start: toISO(new Date(d.getFullYear(), d.getMonth(), 1)),
        end: toISO(new Date(d.getFullYear(), d.getMonth() + 1, 0)),
      };
    case 'year':
      return { start: `${d.getFullYear()}-01-01`, end: `${d.getFullYear()}-12-31` };
    default:
      throw new Error(`Unknown period: ${kind}`);
  }
}

export function shiftAnchor(kind, anchor, delta) {
  const d = parseISO(anchor);
  switch (kind) {
    case 'day': return addDays(anchor, delta);
    case 'week': return addDays(anchor, 7 * delta);
    case 'month': return toISO(new Date(d.getFullYear(), d.getMonth() + delta, 1));
    case 'year': return `${d.getFullYear() + delta}-01-01`;
    default: throw new Error(`Unknown period: ${kind}`);
  }
}

export function periodLabel(kind, range, locale) {
  const s = parseISO(range.start);
  const e = parseISO(range.end);
  if (kind === 'year') return String(s.getFullYear());
  if (kind === 'month') return s.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
  if (kind === 'day') return s.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const sameYear = s.getFullYear() === e.getFullYear();
  const a = s.toLocaleDateString(locale, { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
  const b = e.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  return `${a} – ${b}`;
}

function bucketKeys(start, end, bucket) {
  const keys = [];
  if (bucket === 'month') {
    const s = parseISO(start);
    const e = parseISO(end);
    for (let d = new Date(s.getFullYear(), s.getMonth(), 1); d <= e; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      keys.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
    }
  } else {
    for (let d = start; d <= end; d = addDays(d, 1)) keys.push(d);
  }
  return keys;
}

function rankCategories(map, total) {
  return [...map.entries()]
    .map(([category, v]) => ({ category, total: v.total, count: v.count, share: total ? v.total / total : 0 }))
    .sort((a, b) => b.total - a.total);
}

/**
 * Totals for entries with start <= date <= end.
 * @param bucket 'day' or 'month', the granularity of the chart series.
 */
export function summarize(entries, start, end, bucket = 'day') {
  let income = 0;
  let expense = 0;
  let count = 0;
  let biggestExpense = null;
  const exp = new Map();
  const inc = new Map();
  const keys = bucketKeys(start, end, bucket);
  const buckets = new Map(keys.map((k) => [k, { key: k, income: 0, expense: 0 }]));

  for (const e of entries) {
    if (e.date < start || e.date > end) continue;
    count += 1;
    const map = e.type === 'income' ? inc : exp;
    const slot = map.get(e.category) || { total: 0, count: 0 };
    slot.total += e.amount;
    slot.count += 1;
    map.set(e.category, slot);
    const b = buckets.get(bucket === 'month' ? e.date.slice(0, 7) : e.date);
    if (e.type === 'income') {
      income += e.amount;
      if (b) b.income += e.amount;
    } else {
      expense += e.amount;
      if (b) b.expense += e.amount;
      if (!biggestExpense || e.amount > biggestExpense.amount) biggestExpense = e;
    }
  }

  return {
    start, end, income, expense, count, biggestExpense,
    net: income - expense,
    savingsRate: income > 0 ? (income - expense) / income : null,
    buckets: [...buckets.values()],
    expenseByCategory: rankCategories(exp, expense),
    incomeByCategory: rankCategories(inc, income),
  };
}

export function pctChange(cur, prev) {
  if (!prev) return null;
  return (cur - prev) / Math.abs(prev);
}

/**
 * Plain-language observations about a period.
 * @param {object} ctx {kind, range, today, budget (cents|null), fmt(cents)->string, categoryLabel(id)->string}
 * @returns {{tone:'good'|'bad'|'neutral', text:string}[]}
 */
export function buildInsights(cur, prev, { kind, range, today, budget = null, fmt, categoryLabel }) {
  if (!cur.count) return [{ tone: 'neutral', text: 'No entries in this period yet. Add one from the Add tab.' }];
  const out = [];
  const totalDays = daysBetween(range.start, range.end) + 1;
  const inProgress = today >= range.start && today <= range.end;
  const elapsed = inProgress ? daysBetween(range.start, today) + 1 : totalDays;

  if (cur.expense > 0) {
    const avg = Math.round(cur.expense / elapsed);
    out.push({ tone: 'neutral', text: `You spend about ${fmt(avg)} a day on average.` });
    if (inProgress && elapsed < totalDays) {
      out.push({ tone: 'neutral', text: `At this pace you'll spend about ${fmt(avg * totalDays)} this ${kind}.` });
    }
  }

  const top = cur.expenseByCategory[0];
  if (top) {
    out.push({ tone: 'neutral', text: `${categoryLabel(top.category)} is your biggest spending category (${Math.round(top.share * 100)}%).` });
  }
  if (cur.biggestExpense) {
    out.push({ tone: 'neutral', text: `Your largest expense was ${fmt(cur.biggestExpense.amount)} for “${cur.biggestExpense.reason}”.` });
  }

  if (cur.savingsRate != null) {
    const pct = Math.round(cur.savingsRate * 100);
    if (cur.savingsRate >= 0.2) out.push({ tone: 'good', text: `You kept ${pct}% of what you earned. Great work!` });
    else if (cur.savingsRate >= 0) out.push({ tone: 'neutral', text: `You kept ${pct}% of what you earned.` });
    else out.push({ tone: 'bad', text: `You spent ${fmt(-cur.net)} more than you earned.` });
  } else if (cur.expense > 0) {
    out.push({ tone: 'neutral', text: 'No income recorded for this period yet.' });
  }

  if (!inProgress && prev && prev.expense > 0 && cur.expense > 0) {
    const ch = pctChange(cur.expense, prev.expense);
    if (Math.abs(ch) >= 0.05) {
      out.push({
        tone: ch < 0 ? 'good' : 'bad',
        text: `You spent ${Math.round(Math.abs(ch) * 100)}% ${ch < 0 ? 'less' : 'more'} than the ${kind} before.`,
      });
    }
  }

  if (kind === 'month' && budget) {
    if (cur.expense > budget) {
      out.push({ tone: 'bad', text: `You went over your monthly budget by ${fmt(cur.expense - budget)}.` });
    } else if (inProgress) {
      const daysLeft = totalDays - elapsed + 1;
      out.push({ tone: 'good', text: `To stay on budget you can spend about ${fmt(Math.floor((budget - cur.expense) / daysLeft))} a day for the rest of the month.` });
    } else {
      out.push({ tone: 'good', text: `You stayed within your budget, with ${fmt(budget - cur.expense)} to spare.` });
    }
  }
  return out;
}
