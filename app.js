import {
  INCOME_CATS, EXPENSE_CATS, MAX_NOTE, parseAmount, formatMoney, formatPct10, monthOf, shiftMonth,
  todayTashkent, monthlyReport, savingsAllocation,
} from './calc.js';
import { Store, pickBackend } from './store.js';
import { latn } from './i18n/kaa-latn.js';
import { cyrl } from './i18n/kaa-cyrl.js';

const DICTS = { latn, cyrl };
const tg = window.Telegram?.WebApp;
let store = null;
let dict = latn;

const t = (k) => dict[k] ?? k;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel) => document.querySelector(sel);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const state = {
  view: 'home',
  month: monthOf(todayTashkent()),
  filter: 'all',
  form: null,
  formErrors: [],
  savings: null,
  savingsErrors: [],
  creditErrors: [],
  busy: false,
  loadError: false,
};

/* ---------------- kómekshi funkciyalar ---------------- */

const money = (c) => `${formatMoney(c)} <span class="unit">${esc(t('currency_code'))}</span>`;
const monthLabel = (m) => `${t('month_' + Number(m.slice(5)))} ${m.slice(0, 4)}`;
const dateLabel = (d) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;
const catsOf = (type) => (type === 'income' ? INCOME_CATS : EXPENSE_CATS);
const report = () => monthlyReport(store.allTx(), store.settings, state.month);

function newForm(type = 'expense') {
  return { mode: 'add', id: null, type, category: catsOf(type)[0], amount: '', date: todayTashkent(), note: '' };
}

let toastTimer;
function toast(msg, isErr = false) {
  const el = $('#toast');
  el.textContent = msg;
  el.className = 'show' + (isErr ? ' err' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = ''; }, 2600);
}

function confirmDialog(title, text) {
  return new Promise((resolve) => {
    const root = $('#modal-root');
    root.innerHTML = `
      <div class="modal-bg">
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="mt">
          <h3 id="mt">${esc(title)}</h3>
          <p>${esc(text)}</p>
          <div class="row">
            <button class="btn secondary" data-r="0">${esc(t('btn_cancel'))}</button>
            <button class="btn danger" data-r="1">${esc(t('btn_delete'))}</button>
          </div>
        </div>
      </div>`;
    const done = (v) => { root.innerHTML = ''; document.removeEventListener('keydown', onKey); resolve(v); };
    const onKey = (e) => { if (e.key === 'Escape') done(false); };
    document.addEventListener('keydown', onKey);
    root.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => done(b.dataset.r === '1')));
    root.querySelector('[data-r="0"]').focus();
  });
}

const errList = (keys) => (keys.length
  ? `<ul class="errors" role="alert">${keys.map((k) => `<li>${esc(t(k))}</li>`).join('')}</ul>` : '');

/* ---------------- ekranlar ---------------- */

function monthBar() {
  return `
    <div class="monthbar">
      <button class="iconbtn" data-act="month-prev" aria-label="${esc(t('month_prev'))}">‹</button>
      <div class="name" aria-live="polite">${esc(monthLabel(state.month))}</div>
      <button class="iconbtn" data-act="month-next" aria-label="${esc(t('month_next'))}">›</button>
    </div>`;
}

function emptyBlock() {
  return `<div class="panel empty"><b>${esc(t('empty_title'))}</b><span>${esc(t('empty_hint'))}</span></div>`;
}

function viewHome() {
  const r = report();
  return `
    ${monthBar()}
    <section class="panel big">
      <p class="label">${esc(t('dash_total_balance'))}</p>
      <p class="value ${r.negative ? 'neg' : ''}" data-testid="balance">${money(r.remaining)}</p>
      <p class="sub">${esc(t('dash_balance_hint'))}</p>
    </section>
    <div class="grid2">
      <section class="panel card-income">
        <p class="label">${esc(t('dash_month_income'))}</p>
        <p class="value pos" data-testid="income">${money(r.income)}</p>
      </section>
      <section class="panel card-expense">
        <p class="label">${esc(t('dash_month_expense'))}</p>
        <p class="value neg" data-testid="expense">${money(r.expense)}</p>
      </section>
    </div>
    <div class="grid2">
      <button class="panel card" data-act="go-savings">
        <p class="label">${esc(t('dash_savings'))}</p>
        <p class="value" data-testid="savings">${money(r.savings)}</p>
      </button>
      <section class="panel">
        <p class="label">${esc(t('dash_credit'))}</p>
        <p class="value" data-testid="credit">${money(r.creditPaid)}</p>
        ${r.creditPlanned > 0n ? `<p class="sub">${esc(t('report_credit_plan'))}: ${money(r.creditPlanned)}</p>` : ''}
      </section>
    </div>
    ${r.negative ? `<div class="warn" role="alert">${esc(t('report_negative_warning'))}</div>` : ''}
    <div class="quick">
      <button class="btn secondary" data-act="add" data-type="income">${esc(t('quick_add_income'))}</button>
      <button class="btn secondary" data-act="add" data-type="expense">${esc(t('quick_add_expense'))}</button>
      <button class="btn secondary" data-act="go" data-view="report">${esc(t('quick_view_report'))}</button>
    </div>
    ${r.count === 0 ? `<div style="margin-top:14px">${emptyBlock()}</div>` : ''}`;
}

function viewOps() {
  const all = store.txForMonth(state.month);
  const list = state.filter === 'all' ? all : all.filter((x) => x.type === state.filter);
  const filters = ['all', 'income', 'expense'].map((f) =>
    `<button type="button" data-act="filter" data-f="${f}" aria-pressed="${state.filter === f}">${esc(t('type_' + f))}</button>`).join('');
  const rows = list.map((x) => {
    const c = parseAmount(x.amount) ?? 0n;
    const inc = x.type === 'income';
    return `
      <div class="tx" data-id="${esc(x.id)}">
        <div class="main">
          <div class="cat">${esc(t('cat_' + x.category))}</div>
          <div class="meta">${esc(dateLabel(x.date))}${x.note ? ' · ' + esc(x.note) : ''}</div>
          <div class="acts">
            <button class="btn secondary small" data-act="edit" data-id="${esc(x.id)}">${esc(t('btn_edit'))}</button>
            <button class="btn secondary small" data-act="del" data-id="${esc(x.id)}">${esc(t('btn_delete'))}</button>
          </div>
        </div>
        <div class="amt ${inc ? 'pos' : 'neg'}">${inc ? '+' : '−'}${formatMoney(c)} <span class="unit">${esc(t('currency_code'))}</span></div>
      </div>`;
  }).join('');
  return `
    <h1>${esc(t('ops_title'))}</h1>
    ${monthBar()}
    <div class="seg" role="group">${filters}</div>
    ${list.length ? `<section class="panel list-panel" data-testid="tx-list">${rows}</section>` : emptyBlock()}`;
}

function viewAdd() {
  const f = state.form;
  const title = f.mode === 'edit' ? t('edit_title') : (f.type === 'income' ? t('add_income_title') : t('add_expense_title'));
  const chips = catsOf(f.type).map((c) =>
    `<button type="button" class="chip" data-act="cat" data-c="${c}" aria-pressed="${f.category === c}">${esc(t('cat_' + c))}</button>`).join('');
  return `
    <h1>${esc(title)}</h1>
    <form id="txform" novalidate>
      <div class="seg" role="group">
        <button type="button" data-act="type" data-t="income" aria-pressed="${f.type === 'income'}">${esc(t('type_income'))}</button>
        <button type="button" data-act="type" data-t="expense" aria-pressed="${f.type === 'expense'}">${esc(t('type_expense'))}</button>
      </div>
      <section class="panel">
        <div class="field">
          <label for="f-amount">${esc(t('field_amount'))} (${esc(t('currency_code'))})</label>
          <input id="f-amount" class="amount" type="text" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(f.amount)}" aria-required="true">
        </div>
        <div class="field">
          <span class="legend" id="lg-cat">${esc(t('field_category'))}</span>
          <div class="chips" role="group" aria-labelledby="lg-cat">${chips}</div>
        </div>
        <div class="field">
          <label for="f-date">${esc(t('field_date'))}</label>
          <input id="f-date" type="date" value="${esc(f.date)}" min="2000-01-01" max="2100-12-31" aria-required="true">
        </div>
        <div class="field">
          <label for="f-note">${esc(t('field_note'))}</label>
          <input id="f-note" type="text" maxlength="${MAX_NOTE}" placeholder="${esc(t('note_placeholder'))}" value="${esc(f.note)}">
        </div>
        ${errList(state.formErrors)}
      </section>
      <div class="row">
        ${f.mode === 'edit' ? `<button type="button" class="btn secondary" data-act="cancel-edit">${esc(t('btn_cancel'))}</button>` : ''}
        <button type="submit" class="btn" ${state.busy ? 'disabled' : ''}>${esc(t('btn_save'))}</button>
      </div>
    </form>`;
}

function savingsPreviewHtml() {
  const s = state.savings;
  const r = report();
  const preview = savingsAllocation(
    { savingsMode: s.mode, savingsPercent: s.percent, savingsAmount: s.amount }, r.income);
  return `
    <p class="label">${esc(t('savings_calculated'))}</p>
    <p class="value" data-testid="sv-calc">${money(preview.effective)}</p>
    <p class="sub">${esc(t('savings_based_on'))}: ${money(r.income)}</p>
    ${preview.exceeds ? `<div class="warn" role="alert">${esc(t('savings_warning'))}</div>` : ''}`;
}

function viewSavings() {
  const s = state.savings;
  return `
    <h1>${esc(t('savings_title'))}</h1>
    ${monthBar()}
    <form id="svform" novalidate>
      <div class="seg" role="group" aria-label="${esc(t('savings_mode'))}">
        <button type="button" data-act="sv-mode" data-m="percent" aria-pressed="${s.mode === 'percent'}">${esc(t('savings_percent'))}</button>
        <button type="button" data-act="sv-mode" data-m="fixed" aria-pressed="${s.mode === 'fixed'}">${esc(t('savings_fixed'))}</button>
      </div>
      <section class="panel">
        ${s.mode === 'percent' ? `
          <div class="field"><label for="sv-percent">${esc(t('savings_percent_label'))}</label>
          <input id="sv-percent" type="text" inputmode="decimal" autocomplete="off" value="${esc(s.percent)}"></div>`
        : `
          <div class="field"><label for="sv-amount">${esc(t('savings_amount_label'))} (${esc(t('currency_code'))})</label>
          <input id="sv-amount" type="text" inputmode="decimal" autocomplete="off" value="${esc(s.amount)}"></div>`}
        ${errList(state.savingsErrors)}
      </section>
      <section class="panel big" id="sv-preview">${savingsPreviewHtml()}</section>
      <div class="note-box">${esc(t('savings_note'))}</div>
      <button type="submit" class="btn block" ${state.busy ? 'disabled' : ''}>${esc(t('btn_save'))}</button>
    </form>`;
}

function viewReport() {
  const r = report();
  const head = `<h1>${esc(t('report_title'))}</h1>${monthBar()}`;
  if (r.count === 0) return head + emptyBlock();
  const rows = [
    [t('report_income'), money(r.income), 'pos'],
    [t('report_expense'), money(r.expense), 'neg'],
    [t('report_credit_paid'), money(r.creditPaid), ''],
    ...(r.creditPlanned > 0n ? [[t('report_credit_plan'), money(r.creditPlanned), '']] : []),
    [t('report_savings'), money(r.savings), ''],
    [t('report_left'), money(r.remaining), r.negative ? 'neg' : 'pos'],
  ].map(([l, v, c]) => `<div class="rep-row"><span>${esc(l)}</span><b class="${c}">${v}</b></div>`).join('');
  const maxPct = r.categories.reduce((m, c) => (c.pct10 > m ? c.pct10 : m), 1n);
  const bars = r.categories.map((c) => `
    <div class="bar-item">
      <div class="bar-top"><span>${esc(t('cat_' + c.cat))}</span><b>${money(c.amount)} · ${formatPct10(c.pct10)}%</b></div>
      <div class="bar" role="img" aria-label="${esc(t('cat_' + c.cat))} ${formatPct10(c.pct10)}%"><i style="width:${Number((c.pct10 * 100n) / maxPct)}%"></i></div>
    </div>`).join('');
  return `${head}
    <section class="panel" data-testid="report">${rows}</section>
    ${r.savingsExceeds ? `<div class="warn" role="alert">${esc(t('savings_warning'))}</div>` : ''}
    ${r.negative ? `<div class="warn" role="alert">${esc(t('report_negative_warning'))}</div>` : ''}
    <h2>${esc(t('report_by_category'))}</h2>
    <section class="panel">${r.expense > 0n ? bars : ''}</section>`;
}

function viewSettings() {
  const s = store.settings;
  const sv = s.savingsMode === 'fixed' ? `${formatMoney(parseAmount(s.savingsAmount, { allowZero: true }) ?? 0n)} ${t('currency_code')}`
    : `${s.savingsPercent}%`;
  return `
    <h1>${esc(t('settings_title'))}</h1>
    <section class="panel">
      <div class="rep-row"><span>${esc(t('settings_language'))}</span><b>${esc(t('settings_language_value'))}</b></div>
      <div class="rep-row"><span>${esc(t('settings_currency'))}</span><b>${esc(t('currency_code'))}</b></div>
    </section>
    <h2>${esc(t('settings_script'))}</h2>
    <div class="seg" role="group" aria-label="${esc(t('settings_script'))}">
      <button type="button" data-act="script" data-s="latn" aria-pressed="${s.script === 'latn'}">${esc(t('lang_latn'))}</button>
      <button type="button" data-act="script" data-s="cyrl" aria-pressed="${s.script === 'cyrl'}">${esc(t('lang_cyrl'))}</button>
    </div>
    <h2>${esc(t('settings_savings'))}</h2>
    <button class="panel card" data-act="go-savings">
      <div class="rep-row"><span>${esc(t('savings_open'))}</span><b>${esc(sv)}</b></div>
    </button>
    <h2>${esc(t('settings_monthly_credit'))}</h2>
    <form id="creditform" class="panel" novalidate>
      <div class="field">
        <label for="s-credit">${esc(t('settings_monthly_credit'))} (${esc(t('currency_code'))})</label>
        <input id="s-credit" type="text" inputmode="decimal" autocomplete="off" value="${esc(s.monthlyCredit)}">
        <p class="sub">${esc(t('settings_credit_hint'))}</p>
        ${errList(state.creditErrors)}
      </div>
      <button type="submit" class="btn block" ${state.busy ? 'disabled' : ''}>${esc(t('btn_save'))}</button>
    </form>
    ${store.backend.name !== 'cloud' ? `<div class="note-box">${esc(t('storage_local'))}</div>` : ''}`;
}

function viewError() {
  return `<div class="panel empty" style="margin-top:30vh"><b>${esc(t('error_load'))}</b>
    <button class="btn" data-act="retry-load" style="margin-top:12px">${esc(t('btn_retry'))}</button></div>`;
}

/* ---------------- render ---------------- */

const ICONS = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
  ops: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
  add: '<path d="M12 5v14M5 12h14"/>',
  report: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2-1.2L14 3h-4l-.6 2.6a7 7 0 0 0-2 1.2l-2.3-.9-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-.9c.6.5 1.3.9 2 1.2L10 21h4l.6-2.6c.7-.3 1.4-.7 2-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z"/>',
};

function renderNav() {
  const item = (view, key, icon, extra = '') => `
    <button type="button" data-act="nav" data-view="${view}" class="${extra}" ${state.view === view ? 'aria-current="page"' : ''} aria-label="${esc(t(key))}">
      ${extra === 'plus' ? `<i><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[icon]}</svg></i>` : `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[icon]}</svg>`}
      <span>${esc(t(key))}</span>
    </button>`;
  $('#nav').innerHTML = `<div class="navbar">
    ${item('home', 'nav_home', 'home')}${item('ops', 'nav_operations', 'ops')}${item('add', 'nav_add', 'add', 'plus')}
    ${item('report', 'nav_report', 'report')}${item('settings', 'nav_settings', 'settings')}</div>`;
}

function bgClass() {
  if (state.view === 'add') return state.form?.type === 'income' ? 'bg-income' : 'bg-expense';
  return 'bg-' + ({ home: 'home', ops: 'ops', savings: 'savings', report: 'report', settings: 'settings' }[state.view] || 'home');
}

function render() {
  document.body.className = bgClass();
  const views = { home: viewHome, ops: viewOps, add: viewAdd, savings: viewSavings, report: viewReport, settings: viewSettings };
  $('#app').innerHTML = state.loadError ? viewError() : views[state.view]();
  if (state.loadError) { $('#nav').innerHTML = ''; return; }
  renderNav();
  updateBackButton();
}

function go(view, { scroll = true } = {}) {
  if (view === 'add' && !state.form) state.form = newForm();
  if (view !== 'add' && state.view === 'add' && state.form?.mode === 'edit') state.form = null;
  if (view === 'savings') {
    const s = store.settings;
    state.savings = { mode: s.savingsMode, percent: s.savingsPercent, amount: s.savingsAmount };
    state.savingsErrors = [];
  }
  state.view = view;
  state.formErrors = [];
  render();
  if (scroll) { window.scrollTo(0, 0); $('#app').focus({ preventScroll: true }); }
}

function updateBackButton() {
  try {
    if (!tg?.BackButton) return;
    if (state.view === 'home') tg.BackButton.hide(); else tg.BackButton.show();
  } catch { /* eski Telegram nusqası */ }
}

/* ---------------- ámeller ---------------- */

async function submitTx() {
  if (state.busy) return;
  const f = state.form;
  state.busy = true;
  try {
    const payload = { type: f.type, category: f.category, amount: f.amount, date: f.date, note: f.note };
    const res = f.mode === 'edit' ? await store.updateTx(f.id, payload) : await store.addTx(payload);
    if (res.errors) { state.formErrors = res.errors; state.busy = false; render(); return; }
    state.month = monthOf(res.tx.date);
    const wasEdit = f.mode === 'edit';
    state.form = null;
    state.busy = false;
    toast(t('saved'));
    go(wasEdit ? 'ops' : 'home');
  } catch {
    state.busy = false;
    state.formErrors = ['error_storage'];
    render();
  }
}

async function saveSavings() {
  if (state.busy) return;
  const s = state.savings;
  state.busy = true;
  try {
    const res = await store.saveSettings({ savingsMode: s.mode, savingsPercent: s.percent.trim() || '0', savingsAmount: s.amount.trim() || '0' });
    state.busy = false;
    if (res.errors) { state.savingsErrors = res.errors; render(); return; }
    toast(t('saved'));
    go('settings');
  } catch { state.busy = false; state.savingsErrors = ['error_storage']; render(); }
}

async function saveCredit() {
  if (state.busy) return;
  const v = $('#s-credit').value.trim() || '0';
  state.busy = true;
  try {
    const res = await store.saveSettings({ monthlyCredit: v });
    state.busy = false;
    if (res.errors) { state.creditErrors = res.errors; render(); return; }
    state.creditErrors = [];
    toast(t('saved'));
    render();
  } catch { state.busy = false; state.creditErrors = ['error_storage']; render(); }
}

async function setScript(s) {
  if (store.settings.script === s) return;
  try {
    await store.saveSettings({ script: s });
    try { localStorage.setItem('esaply_script', s); } catch { /* ruxsat joq */ }
    dict = DICTS[s];
    render();
  } catch { toast(t('error_storage'), true); }
}

function startEdit(id) {
  const x = store.allTx().find((a) => a.id === id);
  if (!x) return;
  state.form = { mode: 'edit', id, type: x.type, category: x.category, amount: x.amount.replace('.', ','), date: x.date, note: x.note || '' };
  go('add');
}

async function deleteTx(id) {
  const ok = await confirmDialog(t('confirm_delete_title'), t('confirm_delete'));
  if (!ok) return;
  try { await store.deleteTx(id); toast(t('deleted')); render(); } catch { toast(t('error_storage'), true); }
}

/* ---------------- oqıyalar ---------------- */

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const a = el.dataset.act;
  switch (a) {
    case 'nav':
      if (el.dataset.view === 'add') { state.form = newForm(state.form?.type); }
      go(el.dataset.view); break;
    case 'go': go(el.dataset.view); break;
    case 'go-savings': go('savings'); break;
    case 'add': state.form = newForm(el.dataset.type); go('add'); break;
    case 'month-prev': state.month = shiftMonth(state.month, -1); render(); break;
    case 'month-next': state.month = shiftMonth(state.month, 1); render(); break;
    case 'filter': state.filter = el.dataset.f; render(); break;
    case 'type': {
      const f = state.form; f.type = el.dataset.t; f.category = catsOf(f.type)[0]; state.formErrors = []; render(); break;
    }
    case 'cat': state.form.category = el.dataset.c; render(); break;
    case 'edit': startEdit(el.dataset.id); break;
    case 'del': deleteTx(el.dataset.id); break;
    case 'cancel-edit': state.form = null; go('ops'); break;
    case 'sv-mode': state.savings.mode = el.dataset.m; state.savingsErrors = []; render(); break;
    case 'script': setScript(el.dataset.s); break;
    case 'retry-load': boot(); break;
    default: break;
  }
});

document.addEventListener('input', (e) => {
  const id = e.target.id;
  if (id === 'f-amount') state.form.amount = e.target.value;
  else if (id === 'f-date') state.form.date = e.target.value;
  else if (id === 'f-note') state.form.note = e.target.value;
  else if (id === 'sv-percent' || id === 'sv-amount') {
    if (id === 'sv-percent') state.savings.percent = e.target.value; else state.savings.amount = e.target.value;
    const box = $('#sv-preview');
    if (box) box.innerHTML = savingsPreviewHtml();
  }
});

document.addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.id === 'txform') submitTx();
  else if (e.target.id === 'svform') saveSavings();
  else if (e.target.id === 'creditform') saveCredit();
});

/* ---------------- iske túsiriw ---------------- */

function initTelegram() {
  try {
    tg?.ready();
    tg?.expand();
    tg?.setHeaderColor?.('#031D16');
    tg?.setBackgroundColor?.('#031D16');
    tg?.disableVerticalSwipes?.();
    tg?.BackButton?.onClick(() => go('home'));
  } catch { /* Telegramnan tısqarı */ }
}

async function boot() {
  state.loadError = false;
  try {
    const saved = (() => { try { return localStorage.getItem('esaply_script'); } catch { return null; } })();
    if (saved === 'latn' || saved === 'cyrl') dict = DICTS[saved];
    store = new Store(pickBackend(window));
    await Promise.race([store.load(), sleep(10000).then(() => { throw new Error('timeout'); })]);
    dict = DICTS[store.settings.script] || latn;
    try { localStorage.setItem('esaply_script', store.settings.script); } catch { /* ruxsat joq */ }
  } catch {
    state.loadError = true;
    store = store || new Store(pickBackend(window));
  }
  render();
}

async function start() {
  initTelegram();
  const t0 = performance.now();
  await boot();
  await sleep(Math.max(0, 1800 - (performance.now() - t0)));
  const sp = $('#splash');
  sp.classList.add('hide');
  setTimeout(() => sp.remove(), 700);
}

start();
