import { categoryById, categoriesFor, suggest, parseAmount, learnKey, normalize, DEFAULT_CATEGORY } from './lib/categorize.js';
import { todayISO, addDays, parseISO, periodRange, shiftAnchor, periodLabel, summarize, pctChange, buildInsights } from './lib/stats.js';
import { formatMoney, formatCompact, CURRENCIES, currencyName } from './lib/format.js';
import { sanitizeEntry, newId, MAX_RULES } from './lib/model.js';
import { toCSV, makeBackup, parseBackup, mergeData } from './lib/io.js';
import * as store from './lib/storage.js';

const $ = (id) => document.getElementById(id);
const isFull = new URLSearchParams(location.search).has('full');
document.body.classList.toggle('full', isFull);

const state = {
  data: null,
  tab: 'add',
  form: { type: 'expense', typeTouched: false, categoryTouched: false },
  report: { kind: 'month', anchor: todayISO() },
  history: { search: '', type: 'all', month: '', limit: 200 },
  edit: null,
};

// ---------- helpers ----------
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : String(c)); // text nodes only: user text is never parsed as HTML
  }
  return el;
}

const money = (cents, opts) => formatMoney(cents, state.data.settings.currency, opts);
const signed = (e) => `${e.type === 'income' ? '+' : '−'}${money(e.amount)}`;
const catOf = (id, type = 'expense') => categoryById(id) || categoryById(DEFAULT_CATEGORY[type]);

function fmtDate(iso, opts) {
  return parseISO(iso).toLocaleDateString(undefined, opts);
}

function relDate(iso) {
  const t = todayISO();
  if (iso === t) return 'Today';
  if (iso === addDays(t, -1)) return 'Yesterday';
  const sameYear = iso.slice(0, 4) === t.slice(0, 4);
  return fmtDate(iso, { weekday: 'short', day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
}

function sortedEntries() {
  return [...state.data.entries].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

let toastTimer;
function toast(msg, tone = '', action = null) {
  const t = $('toast');
  $('toast-msg').textContent = msg;
  const btn = $('toast-action');
  btn.hidden = !action;
  if (action) {
    btn.textContent = action.label;
    btn.onclick = () => { t.className = 'toast'; action.onClick(); };
  }
  t.className = `toast show ${tone}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = 'toast'; }, action ? 5000 : 2600);
}

async function persist() {
  try {
    await store.save(state.data);
  } catch (err) {
    console.error(err);
    toast('Could not save. Please try again.', 'bad');
    throw err;
  }
}

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function confirmDialog({ title, message, ok = 'OK', danger = false, requireText = null }) {
  return new Promise((resolve) => {
    const d = $('confirm-dialog');
    const okBtn = $('cd-ok');
    const input = $('cd-input');
    $('cd-title').textContent = title;
    $('cd-msg').textContent = message;
    okBtn.textContent = ok;
    okBtn.className = `btn ${danger ? 'danger' : 'primary'}`;
    input.hidden = !requireText;
    input.value = '';
    input.placeholder = requireText ? `Type ${requireText} to confirm` : '';
    okBtn.disabled = !!requireText;
    let result = false;
    input.oninput = () => { okBtn.disabled = input.value.trim() !== requireText; };
    input.onkeydown = (e) => { if (e.key === 'Enter' && !okBtn.disabled) { result = true; d.close(); } };
    okBtn.onclick = () => { result = true; d.close(); };
    $('cd-cancel').onclick = () => d.close();
    d.onclose = () => resolve(result);
    d.showModal();
    (requireText ? input : okBtn).focus();
  });
}

function fillCategorySelect(sel, type, selected) {
  const cats = categoriesFor(type);
  sel.replaceChildren(...cats.map((c) => h('option', { value: c.id }, `${c.icon}  ${c.label}`)));
  sel.value = cats.some((c) => c.id === selected) ? selected : DEFAULT_CATEGORY[type];
}

function setSeg(container, attr, value) {
  for (const b of container.querySelectorAll('button')) {
    const on = b.dataset[attr] === value;
    b.classList.toggle('active', on);
    b.setAttribute('aria-checked', String(on));
  }
}

function emptyState(text) {
  return h('div', { class: 'empty' }, text);
}

// ---------- boot & lock ----------
async function boot() {
  store.onExternalChange({
    onData: (data) => { if (state.data) { state.data = data; renderAll(); } },
    onReload: () => location.reload(),
    onLocked: () => showLock(),
  });
  try {
    const res = await store.load();
    if (res.locked) showLock();
    else { state.data = res.data; showMain(); }
  } catch (err) {
    console.error(err);
    const f = $('fatal');
    f.hidden = false;
    f.textContent = `Pocket Ledger could not start: ${err.message}`;
  }
}

function showLock() {
  state.data = null;
  clearTimeout(idleTimer);
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  $('main').hidden = true;
  $('lock').hidden = false;
  $('unlock-pass').value = '';
  $('unlock-error').textContent = '';
  setTimeout(() => $('unlock-pass').focus(), 30);
}

$('unlock-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $('unlock-btn');
  btn.disabled = true;
  btn.textContent = 'Unlocking…';
  try {
    state.data = await store.unlock($('unlock-pass').value);
    showMain();
  } catch (err) {
    $('unlock-error').textContent = err.name === 'LockoutError'
      ? `Too many wrong tries. Wait ${err.seconds} seconds and try again.`
      : 'That passcode is wrong.';
    $('unlock-pass').select();
  } finally {
    btn.disabled = false;
    btn.textContent = 'Unlock';
  }
});

$('lock-wipe').addEventListener('click', async () => {
  const ok = await confirmDialog({
    title: 'Erase all data?',
    message: 'This permanently deletes every entry and setting stored by Pocket Ledger in this browser. This cannot be undone.',
    ok: 'Erase everything', danger: true, requireText: 'DELETE',
  });
  if (!ok) return;
  await store.wipeAll();
  location.reload();
});

function showMain() {
  $('lock').hidden = true;
  $('main').hidden = false;
  $('btn-expand').hidden = isFull;
  $('f-date').value = todayISO();
  initSettingsControls();
  resetAddForm();
  const hash = location.hash.slice(1);
  selectTab(['history', 'reports', 'settings'].includes(hash) ? hash : hash === 'import' ? 'settings' : 'add');
  if (hash === 'import') toast('Click “Restore backup” to choose your backup file.');
  armIdle();
  if (state.tab === 'add') $('f-amount').focus();
}

// Auto-lock while a view stays open.
let idleTimer;
let lastTouch = 0;
function armIdle() {
  clearTimeout(idleTimer);
  if (!state.data || !store.isEncrypted()) return;
  const m = store.autoLockMinutes();
  if (m > 0) idleTimer = setTimeout(async () => { await store.lockNow(); showLock(); }, m * 60000);
}
for (const ev of ['pointerdown', 'keydown']) {
  document.addEventListener(ev, () => {
    if (!state.data) return;
    armIdle();
    if (Date.now() - lastTouch > 30000) { lastTouch = Date.now(); store.touch(); }
  }, { passive: true });
}
document.addEventListener('visibilitychange', async () => {
  if (document.hidden && isFull && state.data && store.isEncrypted() && store.autoLockMinutes() === 0) {
    await store.lockNow();
    showLock();
  }
});

// ---------- tabs ----------
function selectTab(tab) {
  state.tab = tab;
  for (const b of document.querySelectorAll('.tabs [role=tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
  for (const p of ['add', 'history', 'reports', 'settings']) $(`tab-${p}`).hidden = p !== tab;
  renderAll();
  document.querySelector('main').scrollTop = 0;
  window.scrollTo(0, 0);
}

for (const b of document.querySelectorAll('.tabs [role=tab]')) b.addEventListener('click', () => selectTab(b.dataset.tab));
document.querySelector('.tabs').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const tabs = [...document.querySelectorAll('.tabs [role=tab]')];
  const i = tabs.findIndex((t) => t.dataset.tab === state.tab);
  const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
  selectTab(next.dataset.tab);
  next.focus();
});
for (const b of document.querySelectorAll('[data-goto]')) b.addEventListener('click', () => selectTab(b.dataset.goto));

function renderAll() {
  if (!state.data) return;
  $('btn-lock').hidden = !store.isEncrypted();
  renderAdd();
  if (state.tab === 'history') renderHistory();
  if (state.tab === 'reports') renderReports();
  if (state.tab === 'settings') renderSettings();
}

$('btn-expand').addEventListener('click', () => {
  chrome.tabs.create({ url: chrome.runtime.getURL(`popup.html?full=1#${state.tab}`) });
  window.close();
});
$('btn-lock').addEventListener('click', async () => {
  await store.lockNow();
  showLock();
});

// ---------- entry list item ----------
function entryItem(e, { showDate = false } = {}) {
  const c = catOf(e.category, e.type);
  const open = () => openEdit(e.id);
  return h('li', {
    class: 'entry', tabindex: '0', role: 'button',
    'aria-label': `${e.reason}, ${c.label}, ${signed(e)}. Edit`,
    onclick: open,
    onkeydown: (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open(); } },
  },
  h('span', { class: 'cat-icon', style: { background: `${c.color}22` }, 'aria-hidden': 'true' }, c.icon),
  h('span', { class: 'entry-main' },
    h('span', { class: 'entry-reason' }, e.reason),
    h('span', { class: 'entry-sub' }, showDate ? `${c.label} · ${relDate(e.date)}` : c.label)),
  h('span', { class: `entry-amt ${e.type === 'income' ? 'pos' : 'neg'}` }, signed(e)));
}

// ---------- ADD ----------
function renderAdd() {
  const today = todayISO();
  const s = summarize(state.data.entries, today, today);
  $('today-date').textContent = fmtDate(today, { weekday: 'long', day: 'numeric', month: 'short' });
  $('today-income').textContent = money(s.income);
  $('today-expense').textContent = money(s.expense);
  const net = $('today-net');
  net.textContent = money(s.net, { sign: true });
  net.className = s.net > 0 ? 'pos' : s.net < 0 ? 'neg' : '';

  const mr = periodRange('month', today);
  const m = summarize(state.data.entries, mr.start, mr.end);
  const mn = $('month-net');
  mn.textContent = `${money(m.net, { sign: true })} net`;
  mn.className = m.net > 0 ? 'pos' : m.net < 0 ? 'neg' : '';
  mn.title = `Income ${money(m.income)} · Spent ${money(m.expense)}`;
  $('month-detail').textContent = `+${money(m.income)} in · −${money(m.expense)} out`;

  const budget = state.data.settings.monthlyBudget;
  $('budget-box').hidden = !budget;
  if (budget) {
    const pct = m.expense / budget;
    $('budget-label').textContent = `Budget: ${money(m.expense)} of ${money(budget)}`;
    $('budget-left').textContent = m.expense <= budget ? `${money(budget - m.expense)} left` : `${money(m.expense - budget)} over`;
    $('budget-left').className = m.expense > budget ? 'neg' : '';
    const fill = $('budget-fill');
    fill.style.width = `${Math.min(100, pct * 100).toFixed(1)}%`;
    fill.className = pct > 1 ? 'over' : pct > 0.8 ? 'warn' : '';
  }

  const recent = sortedEntries().slice(0, isFull ? 8 : 5);
  const ul = $('recent-list');
  ul.replaceChildren(...recent.map((e) => entryItem(e, { showDate: true })));
  if (!recent.length) ul.append(h('li', { class: 'empty' }, 'Nothing yet. Add your first income or expense above.'));
}

function setFormType(type) {
  state.form.type = type;
  $('add-form').dataset.type = type;
  setSeg($('f-type'), 'type', type);
}

function refreshSuggestion() {
  const parsed = parseAmount($('f-amount').value);
  const reason = $('f-reason').value;
  const forced = parsed?.sign ? (parsed.sign === '+' ? 'income' : 'expense') : state.form.typeTouched ? state.form.type : null;
  const sug = suggest(reason, { type: forced, rules: state.data.rules });
  const type = forced || sug.type;
  if (type !== state.form.type) {
    setFormType(type);
    state.form.categoryTouched = false;
  }
  if (!state.form.categoryTouched) fillCategorySelect($('f-category'), type, sug.category);
  const badge = $('f-auto');
  badge.hidden = state.form.categoryTouched || !reason.trim() || sug.source === 'default';
  badge.textContent = sug.source === 'learned' ? 'remembered' : 'auto';
}

function resetAddForm() {
  $('f-amount').value = '';
  $('f-reason').value = '';
  state.form.typeTouched = false;
  state.form.categoryTouched = false;
  setFormType('expense');
  for (const id of ['f-amount', 'f-reason']) $(id).classList.remove('invalid');
  refreshSuggestion();
}

$('f-amount').addEventListener('input', () => { $('f-amount').classList.remove('invalid'); refreshSuggestion(); });
$('f-reason').addEventListener('input', () => { $('f-reason').classList.remove('invalid'); refreshSuggestion(); });
$('f-category').addEventListener('change', () => { state.form.categoryTouched = true; $('f-auto').hidden = true; });
$('f-type').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-type]');
  if (!b) return;
  const parsed = parseAmount($('f-amount').value);
  if (parsed?.sign) $('f-amount').value = $('f-amount').value.replace(/^\s*[+\-−–]\s*/, '');
  state.form.typeTouched = true;
  if (b.dataset.type !== state.form.type) state.form.categoryTouched = false;
  setFormType(b.dataset.type);
  refreshSuggestion();
});

function fieldError(id, msg) {
  $(id).classList.add('invalid');
  $(id).focus();
  toast(msg, 'bad');
}

/** Remember a category the user picked that differs from what would have been suggested. */
function maybeLearn(reason, type, category) {
  const key = learnKey(reason);
  if (!key) return;
  const predicted = suggest(reason, { type, rules: state.data.rules });
  if (predicted.category === category) return;
  const rules = state.data.rules;
  delete rules[key];
  rules[key] = { type, category };
  const keys = Object.keys(rules);
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_RULES))) delete rules[k];
}

$('add-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const parsed = parseAmount($('f-amount').value);
  if (!parsed) return fieldError('f-amount', 'Enter an amount greater than 0.');
  const reason = $('f-reason').value.trim();
  if (!reason) return fieldError('f-reason', 'Add a short reason, like “lunch” or “salary”.');
  const type = state.form.type;
  const category = $('f-category').value;
  const entry = sanitizeEntry({
    id: newId(), type, amount: parsed.cents, category, reason,
    date: $('f-date').value || todayISO(), createdAt: Date.now(),
  });
  if (!entry) return fieldError('f-date', 'Pick a valid date.');
  if (state.form.categoryTouched) maybeLearn(reason, type, category);
  state.data.entries.push(entry);
  await persist();
  resetAddForm();
  renderAll();
  $('f-amount').focus();
  toast(`${type === 'income' ? 'Income' : 'Expense'} added: ${money(entry.amount)} · ${catOf(category, type).label}`, 'good');
});

// ---------- EDIT ----------
function openEdit(id) {
  const e = state.data.entries.find((x) => x.id === id);
  if (!e) return;
  state.edit = { id, type: e.type, originalCategory: e.category };
  setSeg($('e-type'), 'type', e.type);
  $('e-amount').value = (e.amount / 100).toFixed(2);
  $('e-reason').value = e.reason;
  $('e-date').value = e.date;
  fillCategorySelect($('e-category'), e.type, e.category);
  for (const f of ['e-amount', 'e-reason']) $(f).classList.remove('invalid');
  $('edit-dialog').showModal();
}

$('e-type').addEventListener('click', (ev) => {
  const b = ev.target.closest('button[data-type]');
  if (!b || !state.edit || b.dataset.type === state.edit.type) return;
  state.edit.type = b.dataset.type;
  setSeg($('e-type'), 'type', state.edit.type);
  const sug = suggest($('e-reason').value, { type: state.edit.type, rules: state.data.rules });
  fillCategorySelect($('e-category'), state.edit.type, sug.category);
});
$('e-cancel').addEventListener('click', () => $('edit-dialog').close());
$('edit-dialog').addEventListener('close', () => { state.edit = null; });

$('edit-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const idx = state.data.entries.findIndex((x) => x.id === state.edit?.id);
  if (idx < 0) return $('edit-dialog').close();
  const parsed = parseAmount($('e-amount').value);
  if (!parsed) { $('e-amount').classList.add('invalid'); $('e-amount').focus(); return; }
  const reason = $('e-reason').value.trim();
  if (!reason) { $('e-reason').classList.add('invalid'); $('e-reason').focus(); return; }
  const prev = state.data.entries[idx];
  const next = sanitizeEntry({
    ...prev, type: state.edit.type, amount: parsed.cents, reason,
    category: $('e-category').value, date: $('e-date').value, updatedAt: Date.now(),
  });
  if (!next) { $('e-date').focus(); return; }
  if (next.category !== state.edit.originalCategory || next.type !== prev.type) maybeLearn(reason, next.type, next.category);
  state.data.entries[idx] = next;
  await persist();
  $('edit-dialog').close();
  renderAll();
  toast('Changes saved.', 'good');
});

$('e-delete').addEventListener('click', async () => {
  const id = state.edit?.id;
  const idx = state.data.entries.findIndex((x) => x.id === id);
  if (idx < 0) return;
  const [removed] = state.data.entries.splice(idx, 1);
  await persist();
  $('edit-dialog').close();
  renderAll();
  toast('Entry deleted.', '', {
    label: 'Undo',
    onClick: async () => {
      state.data.entries.push(removed);
      await persist();
      renderAll();
    },
  });
});

// ---------- HISTORY ----------
function filteredEntries() {
  const { search, type, month } = state.history;
  const q = normalize(search);
  return sortedEntries().filter((e) =>
    (type === 'all' || e.type === type)
    && (!month || e.date.startsWith(month))
    && (!q || normalize(`${e.reason} ${catOf(e.category, e.type).label}`).includes(q)));
}

function renderHistory() {
  const list = filteredEntries();
  const box = $('history-list');
  let inc = 0;
  let exp = 0;
  for (const e of list) { if (e.type === 'income') inc += e.amount; else exp += e.amount; }
  const sum = $('h-summary');
  sum.replaceChildren(
    `${list.length} ${list.length === 1 ? 'entry' : 'entries'} · `,
    h('span', { class: 'pos' }, `+${money(inc)}`), ' · ',
    h('span', { class: 'neg' }, `−${money(exp)}`), ' · net ',
    h('b', {}, money(inc - exp, { sign: true })));
  box.replaceChildren();
  if (!list.length) {
    box.append(emptyState(state.data.entries.length ? 'No entries match these filters.' : 'Your history will appear here once you add entries.'));
    return;
  }
  const groups = new Map();
  for (const e of list.slice(0, state.history.limit)) {
    if (!groups.has(e.date)) groups.set(e.date, []);
    groups.get(e.date).push(e);
  }
  for (const [date, items] of groups) {
    const net = items.reduce((s, e) => s + (e.type === 'income' ? e.amount : -e.amount), 0);
    box.append(h('div', { class: 'day-group' },
      h('div', { class: 'day-head' }, h('span', {}, relDate(date)), h('span', { class: net > 0 ? 'pos' : net < 0 ? 'neg' : '' }, money(net, { sign: true }))),
      h('ul', { class: 'entries' }, items.map((e) => entryItem(e)))));
  }
  if (list.length > state.history.limit) {
    box.append(h('button', {
      class: 'btn block', type: 'button',
      onclick: () => { state.history.limit += 200; renderHistory(); },
    }, `Show more (${list.length - state.history.limit} left)`));
  }
}

function syncHistoryInputs() {
  $('h-search').value = state.history.search;
  $('h-type').value = state.history.type;
  $('h-month').value = state.history.month;
}
$('h-search').addEventListener('input', (e) => { state.history.search = e.target.value; state.history.limit = 200; renderHistory(); });
$('h-type').addEventListener('change', (e) => { state.history.type = e.target.value; renderHistory(); });
$('h-month').addEventListener('change', (e) => { state.history.month = e.target.value; renderHistory(); });
$('h-clear').addEventListener('click', () => {
  state.history = { search: '', type: 'all', month: '', limit: 200 };
  syncHistoryInputs();
  renderHistory();
});

// ---------- REPORTS ----------
const PREV_NAME = { week: 'last week', month: 'last month', year: 'last year' };

function setStat(id, cur, prev, { goodWhenUp = true, kind, mode = 'pct' }) {
  const d = $(`${id}-d`);
  d.className = 'delta';
  if (mode === 'diff') {
    const diff = cur - prev;
    if (!diff) { d.textContent = prev || cur ? `same as ${PREV_NAME[kind]}` : ''; return; }
    d.textContent = `${diff > 0 ? '▲' : '▼'} ${money(Math.abs(diff))} vs ${PREV_NAME[kind]}`;
    d.classList.add((diff > 0) === goodWhenUp ? 'good' : 'bad');
    return;
  }
  const ch = pctChange(cur, prev);
  if (ch == null) { d.textContent = cur ? `nothing ${PREV_NAME[kind]}` : ''; return; }
  if (Math.abs(ch) < 0.005) { d.textContent = `same as ${PREV_NAME[kind]}`; return; }
  d.textContent = `${ch > 0 ? '▲' : '▼'} ${Math.round(Math.abs(ch) * 100)}% vs ${PREV_NAME[kind]}`;
  d.classList.add((ch > 0) === goodWhenUp ? 'good' : 'bad');
}

function renderReports() {
  const { kind, anchor } = state.report;
  const ws = state.data.settings.weekStart;
  const range = periodRange(kind, anchor, ws);
  const bucket = kind === 'year' ? 'month' : 'day';
  const cur = summarize(state.data.entries, range.start, range.end, bucket);
  const pr = periodRange(kind, shiftAnchor(kind, anchor, -1), ws);
  const prev = summarize(state.data.entries, pr.start, pr.end, bucket);
  const today = todayISO();

  setSeg($('r-kind'), 'kind', kind);
  $('r-label').textContent = periodLabel(kind, range);
  $('r-next').disabled = range.end >= today;

  $('r-income').textContent = money(cur.income);
  $('r-expense').textContent = money(cur.expense);
  const net = $('r-net');
  net.textContent = money(cur.net, { sign: true });
  net.className = cur.net > 0 ? 'pos' : cur.net < 0 ? 'neg' : '';
  $('r-rate').textContent = cur.savingsRate == null ? '—' : `${Math.round(cur.savingsRate * 100)}%`;
  setStat('r-income', cur.income, prev.income, { kind });
  setStat('r-expense', cur.expense, prev.expense, { kind, goodWhenUp: false });
  setStat('r-net', cur.net, prev.net, { kind, mode: 'diff' });
  const rd = $('r-rate-d');
  rd.className = 'delta';
  rd.textContent = cur.savingsRate == null ? 'of income' : 'of income saved';

  drawChart(cur.buckets, kind);
  catList($('r-exp-cats'), cur.expenseByCategory, 'expense', range, 'No spending in this period.');
  catList($('r-inc-cats'), cur.incomeByCategory, 'income', range, 'No income in this period.');

  const insights = buildInsights(cur, prev, {
    kind, range, today,
    budget: state.data.settings.monthlyBudget,
    fmt: (c) => money(c),
    categoryLabel: (id) => catOf(id).label,
  });
  $('r-insights').replaceChildren(...insights.map((i) => h('li', { class: i.tone }, i.text)));
}

function catList(ul, cats, type, range, emptyText) {
  ul.replaceChildren();
  if (!cats.length) { ul.append(h('li', { class: 'empty' }, emptyText)); return; }
  for (const c of cats) {
    const cat = catOf(c.category, type);
    ul.append(h('li', {
      class: 'cat-row', tabindex: '0', role: 'button', title: 'Show these entries',
      onclick: () => drillDown(cat, range),
      onkeydown: (e) => { if (e.key === 'Enter') drillDown(cat, range); },
    },
    h('span', { class: 'cat-icon', style: { background: `${cat.color}22` }, 'aria-hidden': 'true' }, cat.icon),
    h('div', { class: 'cat-body' },
      h('div', { class: 'cat-top' }, h('span', {}, cat.label), h('b', {}, money(c.total))),
      h('div', { class: 'bar thin' }, h('div', { style: { width: `${(c.share * 100).toFixed(1)}%`, background: cat.color } })),
      h('div', { class: 'cat-meta' }, `${Math.round(c.share * 100)}% · ${c.count} ${c.count === 1 ? 'entry' : 'entries'}`))));
  }
}

function drillDown(cat, range) {
  state.history = {
    search: cat.label, type: cat.type, limit: 200,
    month: state.report.kind === 'month' ? range.start.slice(0, 7) : '',
  };
  syncHistoryInputs();
  selectTab('history');
}

function bucketLabel(key, kind) {
  if (kind === 'year') return parseISO(`${key}-01`).toLocaleDateString(undefined, { month: 'short' });
  if (kind === 'week') return parseISO(key).toLocaleDateString(undefined, { weekday: 'short' });
  return String(Number(key.slice(8)));
}

/** A round tick step so the axis reads 0, 500, 1k, 1.5k … */
function niceStep(v) {
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

let chartGeo = null;
function drawChart(buckets, kind) {
  const canvas = $('r-chart');
  const w = canvas.parentElement.clientWidth;
  const ht = isFull ? 240 : 170;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(ht * dpr);
  canvas.style.height = `${ht}px`;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, ht);
  const css = getComputedStyle(document.body);
  const col = (n) => css.getPropertyValue(n).trim();
  const pad = { l: 40, r: 4, t: 8, b: 20 };
  const peak = Math.max(100, ...buckets.flatMap((b) => [b.income, b.expense]));
  const step = niceStep(peak / 4);
  const ticks = Math.max(1, Math.ceil(peak / step));
  const max = step * ticks;
  const plotH = ht - pad.t - pad.b;
  const y = (v) => pad.t + plotH - (v / max) * plotH;

  ctx.font = '10px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= ticks; i++) {
    const v = step * i;
    ctx.strokeStyle = col('--grid');
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.l, Math.round(y(v)) + 0.5);
    ctx.lineTo(w - pad.r, Math.round(y(v)) + 0.5);
    ctx.stroke();
    ctx.fillStyle = col('--muted');
    ctx.textAlign = 'right';
    ctx.fillText(formatCompact(v), pad.l - 6, y(v));
  }

  const n = buckets.length;
  const slot = (w - pad.l - pad.r) / n;
  const bw = Math.max(1.5, Math.min(16, slot * 0.36));
  const every = Math.max(1, Math.ceil(n / Math.floor((w - pad.l) / 30)));
  const bar = (x, v, color) => {
    if (v <= 0) return;
    const top = y(v);
    const hgt = Math.max(1.5, pad.t + plotH - top);
    ctx.fillStyle = color;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, pad.t + plotH - hgt, bw, hgt, [Math.min(3, bw / 2), Math.min(3, bw / 2), 0, 0]);
    else ctx.rect(x, pad.t + plotH - hgt, bw, hgt);
    ctx.fill();
  };
  const today = todayISO();
  buckets.forEach((b, i) => {
    const cx = pad.l + i * slot + slot / 2;
    bar(cx - bw - 0.5, b.income, col('--pos'));
    bar(cx + 0.5, b.expense, col('--neg'));
    if (i % every === 0 || i === n - 1 && n <= 12) {
      const isToday = b.key === today || (kind === 'year' && b.key === today.slice(0, 7));
      ctx.fillStyle = isToday ? col('--text') : col('--muted');
      ctx.textAlign = 'center';
      ctx.fillText(bucketLabel(b.key, kind), cx, ht - pad.b / 2 + 2);
    }
  });
  chartGeo = { pad, slot, buckets, kind, w };
}

$('r-chart').addEventListener('mousemove', (e) => {
  if (!chartGeo) return;
  const rect = e.currentTarget.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const i = Math.floor((x - chartGeo.pad.l) / chartGeo.slot);
  const tip = $('r-tip');
  const b = chartGeo.buckets[i];
  if (!b) { tip.hidden = true; return; }
  const label = chartGeo.kind === 'year'
    ? parseISO(`${b.key}-01`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : fmtDate(b.key, { weekday: 'short', day: 'numeric', month: 'short' });
  tip.replaceChildren(h('b', {}, label), h('br'), h('span', { class: 'pos' }, `+${money(b.income)}`), '  ', h('span', { class: 'neg' }, `−${money(b.expense)}`));
  tip.hidden = false;
  const left = Math.min(Math.max(0, x - tip.offsetWidth / 2), chartGeo.w - tip.offsetWidth);
  tip.style.left = `${left}px`;
});
$('r-chart').addEventListener('mouseleave', () => { $('r-tip').hidden = true; });

$('r-kind').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-kind]');
  if (!b) return;
  state.report = { kind: b.dataset.kind, anchor: todayISO() };
  renderReports();
});
$('r-prev').addEventListener('click', () => { state.report.anchor = shiftAnchor(state.report.kind, state.report.anchor, -1); renderReports(); });
$('r-next').addEventListener('click', () => { state.report.anchor = shiftAnchor(state.report.kind, state.report.anchor, 1); renderReports(); });
$('r-label').addEventListener('click', () => { state.report.anchor = todayISO(); renderReports(); });
let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { if (state.data && state.tab === 'reports') renderReports(); }, 100);
});

// ---------- SETTINGS ----------
let settingsReady = false;
function initSettingsControls() {
  if (settingsReady) return;
  settingsReady = true;
  const sel = $('s-currency');
  const codes = [...new Set([state.data.settings.currency, ...CURRENCIES])];
  sel.replaceChildren(...codes.map((c) => h('option', { value: c }, `${c} · ${currencyName(c)}`)));
  $('s-version').textContent = `v${chrome.runtime.getManifest().version}`;
}

function renderSettings() {
  const s = state.data.settings;
  $('s-currency').value = s.currency;
  if (document.activeElement !== $('s-budget')) $('s-budget').value = s.monthlyBudget ? (s.monthlyBudget / 100).toString() : '';
  $('s-weekstart').value = String(s.weekStart);

  const enc = store.isEncrypted();
  const status = $('s-lock-status');
  status.className = `status small ${enc ? 'on' : 'off'}`;
  status.textContent = enc
    ? '🔒 Passcode on. Your data is encrypted on this device (AES-256) and needs your passcode to open.'
    : '🔓 No passcode. Your data stays only in this browser, but anyone using this browser profile can open it. Set a passcode to encrypt it.';
  $('s-pass-current').hidden = !enc;
  $('s-pass-remove').hidden = !enc;
  $('s-pass-save').textContent = enc ? 'Change passcode' : 'Set passcode';
  $('s-autolock').value = String(store.autoLockMinutes());
  $('s-autolock').closest('label').hidden = !enc;

  const ul = $('s-rules');
  const rules = Object.entries(state.data.rules).reverse();
  ul.replaceChildren(...rules.map(([phrase, r]) => {
    const c = catOf(r.category, r.type);
    return h('li', {},
      h('span', { class: 'rule-text' }, h('b', {}, `“${phrase}”`), ` → ${c.icon} ${c.label}`),
      h('button', {
        class: 'icon-btn small', type: 'button', 'aria-label': `Forget ${phrase}`, title: 'Forget',
        onclick: async () => { delete state.data.rules[phrase]; await persist(); renderSettings(); },
      }, '✕'));
  }));
  if (!rules.length) ul.append(h('li', { class: 'empty' }, 'Nothing learned yet.'));
}

$('s-currency').addEventListener('change', async (e) => {
  state.data.settings.currency = e.target.value;
  await persist();
  renderAll();
  toast(`Currency set to ${e.target.value}.`, 'good');
});
$('s-budget').addEventListener('change', async (e) => {
  const v = e.target.value.trim();
  if (!v) state.data.settings.monthlyBudget = null;
  else {
    const p = parseAmount(v);
    if (!p) { e.target.classList.add('invalid'); toast('Enter a budget amount, or leave it empty.', 'bad'); return; }
    state.data.settings.monthlyBudget = p.cents;
  }
  e.target.classList.remove('invalid');
  await persist();
  renderAll();
  toast(v ? 'Monthly budget saved.' : 'Budget removed.', 'good');
});
$('s-weekstart').addEventListener('change', async (e) => {
  state.data.settings.weekStart = Number(e.target.value) === 0 ? 0 : 1;
  await persist();
  toast('Saved.', 'good');
});
$('s-autolock').addEventListener('change', async (e) => {
  await store.setAutoLock(Number(e.target.value));
  armIdle();
  toast('Auto-lock updated.', 'good');
});

function passMsg(text, tone) {
  const m = $('s-pass-msg');
  m.textContent = text;
  m.className = `small ${tone || ''}`;
}

$('s-pass-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const enc = store.isEncrypted();
  const cur = $('s-pass-current').value;
  const nw = $('s-pass-new').value;
  const cf = $('s-pass-confirm').value;
  if (enc && !cur) return passMsg('Enter your current passcode first.', 'neg');
  if (nw.length < 4) return passMsg('Use at least 4 characters. A longer passcode is much safer.', 'neg');
  if (nw !== cf) return passMsg('The two new passcodes do not match.', 'neg');
  const btn = $('s-pass-save');
  btn.disabled = true;
  passMsg('Encrypting…');
  try {
    if (enc) await store.changePasscode(cur, nw, state.data);
    else await store.setPasscode(state.data, nw);
    for (const id of ['s-pass-current', 's-pass-new', 's-pass-confirm']) $(id).value = '';
    passMsg(enc ? 'Passcode changed.' : 'Passcode set. Your data is now encrypted. Don\'t forget it: it cannot be recovered.', 'pos');
    renderAll();
  } catch (err) {
    passMsg(err.name === 'LockoutError' ? `Too many wrong tries. Wait ${err.seconds}s.` : err.name === 'WrongPasscodeError' ? 'Current passcode is wrong.' : `Failed: ${err.message}`, 'neg');
  } finally {
    btn.disabled = false;
  }
});

$('s-pass-remove').addEventListener('click', async () => {
  const cur = $('s-pass-current').value;
  if (!cur) return passMsg('Enter your current passcode to remove it.', 'neg');
  const ok = await confirmDialog({
    title: 'Remove passcode?',
    message: 'Your data will be stored without encryption. It still stays only in this browser, but anyone using this browser profile can open it.',
    ok: 'Remove passcode', danger: true,
  });
  if (!ok) return;
  try {
    await store.removePasscode(cur, state.data);
    $('s-pass-current').value = '';
    passMsg('Passcode removed.', '');
    renderAll();
  } catch (err) {
    passMsg(err.name === 'LockoutError' ? `Too many wrong tries. Wait ${err.seconds}s.` : 'Current passcode is wrong.', 'neg');
  }
});

$('s-export-csv').addEventListener('click', () => {
  if (!state.data.entries.length) return toast('There is nothing to export yet.');
  download(`pocket-ledger-${todayISO()}.csv`, toCSV(sortedEntries(), state.data.settings.currency), 'text/csv;charset=utf-8');
});
$('s-export-json').addEventListener('click', () => {
  download(`pocket-ledger-backup-${todayISO()}.json`, makeBackup(state.data), 'application/json');
  toast('Backup downloaded. Keep the file somewhere safe: it is not encrypted.');
});
$('s-import').addEventListener('click', () => {
  if (!isFull) {
    // The file picker closes the toolbar popup, so restoring happens in a full tab.
    chrome.tabs.create({ url: chrome.runtime.getURL('popup.html?full=1#import') });
    window.close();
    return;
  }
  $('s-import-file').click();
});
$('s-import-file').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  e.target.value = '';
  if (!file) return;
  if (file.size > 20 * 1024 * 1024) return toast('That file is too large to be a backup.', 'bad');
  try {
    const incoming = parseBackup(await file.text());
    const ok = await confirmDialog({
      title: 'Restore backup?',
      message: `This backup has ${incoming.entries.length} entries. Entries you already have are skipped, and nothing is deleted.`,
      ok: 'Restore',
    });
    if (!ok) return;
    const { data, added, skipped } = mergeData(state.data, incoming);
    state.data = data;
    await persist();
    renderAll();
    toast(`Restored ${added} entries${skipped ? ` (${skipped} already there)` : ''}.`, 'good');
  } catch (err) {
    toast(err.message, 'bad');
  }
});
$('s-wipe').addEventListener('click', async () => {
  const ok = await confirmDialog({
    title: 'Delete all data?',
    message: 'This permanently deletes every entry, learned category, setting and passcode in this browser. Download a backup first if you might want it back.',
    ok: 'Delete everything', danger: true, requireText: 'DELETE',
  });
  if (!ok) return;
  await store.wipeAll();
  location.reload();
});

// Keyboard shortcut inside the page: "/" focuses the amount field.
document.addEventListener('keydown', (e) => {
  if (e.key === '/' && state.data && !e.target.closest('input, textarea, select, dialog')) {
    e.preventDefault();
    selectTab('add');
    $('f-amount').focus();
  }
});

boot();
