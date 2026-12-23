// CSV export and JSON backup / restore. Pure module.
import { categoryById } from './categorize.js';
import { migrate } from './model.js';

export const BACKUP_APP = 'pocket-ledger';

function csvCell(v) {
  let s = String(v ?? '');
  // Stop spreadsheet apps from running a cell as a formula (CSV injection).
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCSV(entries, currency) {
  const rows = [['Date', 'Type', 'Category', 'Reason', 'Amount', 'Currency']];
  for (const e of entries) {
    const amount = ((e.type === 'expense' ? -1 : 1) * e.amount / 100).toFixed(2);
    rows.push([e.date, e.type, categoryById(e.category)?.label || e.category, e.reason, amount, currency]);
  }
  return '\ufeff' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
}

export function makeBackup(data) {
  return JSON.stringify({ app: BACKUP_APP, exportedAt: new Date().toISOString(), ...data }, null, 2);
}

/** Parse and validate a backup file. Throws with a readable message. */
export function parseBackup(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  if (!raw || raw.app !== BACKUP_APP || !Array.isArray(raw.entries)) {
    throw new Error('That file is not a Pocket Ledger backup.');
  }
  return migrate(raw);
}

/** Add backup entries and rules to current data, skipping entries that already exist. */
export function mergeData(current, incoming) {
  const ids = new Set(current.entries.map((e) => e.id));
  const added = incoming.entries.filter((e) => !ids.has(e.id));
  return {
    data: {
      ...current,
      entries: [...current.entries, ...added],
      rules: { ...incoming.rules, ...current.rules },
    },
    added: added.length,
    skipped: incoming.entries.length - added.length,
  };
}
