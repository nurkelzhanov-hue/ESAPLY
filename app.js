import {
  INCOME_CATS, EXPENSE_CATS, MAX_NOTE, parseAmount, formatMoney, formatPct10, monthOf, shiftMonth,
  todayTashkent, monthlyReport, savingsAllocation, centsToString, parsePercent, PLAN_KEYS, PRESET_NAMES,
  presetPlan, planSum, planReport, yearlyReport, dailyBreakdown, reserveFund, childGoal, freedomNumber,
  debtPlan, pyramidLevel, wheelColor, wheelAverage10, goalsSummary, hundredthsToStr, pct10, GOAL_AREAS,
  WHEEL_SECTORS, MAX_GOALS, MAX_DEBTS, spendingPace,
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
  period: 'month',
  year: Number(todayTashkent().slice(0, 4)),
  tool: null,
  draft: null,
  toolErrors: [],
  plan: null,
  planErrors: [],
};

const TOOL_LIST = ['level', 'reserve', 'debt', 'child', 'freedom', 'goals', 'wheel'];
const A0 = (v) => parseAmount(v, { allowZero: true }) ?? 0n;
const canonAmt = (v) => { const c = parseAmount(v, { allowZero: true }); return c === null ? String(v).trim() : centsToString(c); };
const canonPct = (v) => String(v).trim().replace(',', '.');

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
    ${paceBlock(r)}
    ${homePlanCards()}
    <div class="quick">
      <button class="btn secondary" data-act="add" data-type="income">${esc(t('quick_add_income'))}</button>
      <button class="btn secondary" data-act="add" data-type="expense">${esc(t('quick_add_expense'))}</button>
      <button class="btn secondary" data-act="go" data-view="report">${esc(t('quick_view_report'))}</button>
    </div>
    <div class="grid2" style="margin-top:12px">
      <button class="panel card" data-act="go" data-view="plan"><p class="label">${esc(t('home_plan'))}</p><p class="sub">${esc(t('home_plan_hint'))}</p></button>
      <button class="panel card" data-act="go" data-view="tools"><p class="label">${esc(t('home_tools'))}</p><p class="sub">${esc(t('home_tools_hint'))}</p></button>
    </div>
    ${r.count === 0 ? `<div style="margin-top:14px">${emptyBlock()}</div>` : ''}`;
}

function paceBlock(r) {
  if (r.income === 0n) return '';
  const p = spendingPace(r, state.month, todayTashkent());
  const w = Math.min(100, Number(p.spentPct10) / 10);
  return `<section class="panel" data-testid="pace">
    <div class="rep-row"><span>${esc(t('pace_spent'))}</span><b data-testid="pace-pct">${formatPct10(p.spentPct10)}%</b></div>
    <div class="bar" role="img" aria-label="${formatPct10(p.spentPct10)}%"><i style="width:${w}%"></i></div>
    ${p.daysLeft > 0 && !r.negative ? `<div class="rep-row"><span>${esc(t('pace_per_day'))} (${p.daysLeft} ${esc(t('unit_day'))})</span><b data-testid="pace-day">${money(p.perDay)}</b></div>` : ''}
  </section>`;
}

function homePlanCards() {
  const plan = store.settings.plan;
  if (!plan) return '';
  const pr = planReport(store.allTx(), plan, state.month);
  const by = Object.fromEntries(pr.rows.map((x) => [x.key, x]));
  return `<div class="grid2" style="margin-top:12px">
    <section class="panel"><p class="label">${esc(t('home_invest'))}</p><p class="value" data-testid="home-invest">${money(by.invest.planned)}</p></section>
    <section class="panel"><p class="label">${esc(t('home_growth'))}</p><p class="value" data-testid="home-growth">${money(by.growth.planned)}</p>
      <p class="sub">${esc(t('home_growth_fact'))}: ${money(by.growth.actual)}</p></section>
  </div>`;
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

function periodSeg() {
  return `<div class="seg" role="group">
    <button type="button" data-act="period" data-p="month" aria-pressed="${state.period === 'month'}">${esc(t('report_period_month'))}</button>
    <button type="button" data-act="period" data-p="year" aria-pressed="${state.period === 'year'}">${esc(t('report_period_year'))}</button></div>`;
}

function barItem(label, amount, pct, maxPct) {
  return `<div class="bar-item">
      <div class="bar-top"><span>${esc(label)}</span><b>${money(amount)} · ${formatPct10(pct)}%</b></div>
      <div class="bar" role="img" aria-label="${esc(label)} ${formatPct10(pct)}%"><i style="width:${Number((pct * 100n) / (maxPct || 1n))}%"></i></div>
    </div>`;
}

function viewYear() {
  const y = yearlyReport(store.allTx(), store.settings, state.year);
  const head = `<h1>${esc(t('year_title'))}</h1>${periodSeg()}
    <div class="monthbar">
      <button class="iconbtn" data-act="year-prev" aria-label="${esc(t('year_prev'))}">‹</button>
      <div class="name" aria-live="polite">${state.year}</div>
      <button class="iconbtn" data-act="year-next" aria-label="${esc(t('year_next'))}">›</button>
    </div>`;
  if (y.count === 0) return head + `<div class="panel empty"><b>${esc(t('year_empty'))}</b><span>${esc(t('empty_hint'))}</span></div>`;
  const rows = [
    [t('year_income'), money(y.income), 'pos'], [t('year_expense'), money(y.expense), 'neg'],
    [t('year_savings'), money(y.savings), ''], [t('year_left'), money(y.remaining), y.remaining < 0n ? 'neg' : 'pos'],
    [t('year_avg'), money(y.avgExpense), ''],
    ...(y.topMonth ? [[t('year_top'), esc(t('month_' + Number(y.topMonth.slice(5)))), '']] : []),
  ].map(([l, v, c]) => `<div class="rep-row"><span>${esc(l)}</span><b class="${c}">${v}</b></div>`).join('');
  const table = y.months.map((m) => `<div class="yrow${m.count ? '' : ' dim'}">
      <span>${esc(t('month_' + Number(m.month.slice(5))))}</span>
      <span class="pos">${m.count ? formatMoney(m.income) : '–'}</span>
      <span class="neg">${m.count ? formatMoney(m.expense) : '–'}</span>
      <span class="${m.remaining < 0n ? 'neg' : ''}">${m.count ? formatMoney(m.remaining) : '–'}</span></div>`).join('');
  const maxC = y.categories.reduce((m, c) => (c.pct10 > m ? c.pct10 : m), 1n);
  const bars = y.categories.map((c) => barItem(t('cat_' + c.cat), c.amount, c.pct10, maxC)).join('');
  const bucketRows = PLAN_KEYS.filter((k) => y.buckets[k] > 0n).map((k) =>
    `<div class="rep-row"><span>${esc(t('bucket_' + k))}</span><b>${money(y.buckets[k])}</b></div>`).join('');
  return `${head}
    <section class="panel" data-testid="year-report">${rows}</section>
    <h2>${esc(t('year_months'))}</h2>
    <section class="panel ytable" data-testid="year-table">
      <div class="yrow yhead"><span>${esc(t('col_month'))}</span><span>${esc(t('col_income'))}</span><span>${esc(t('col_expense'))}</span><span>${esc(t('col_left'))}</span></div>
      ${table}<p class="sub">${esc(t('col_unit_note'))}</p></section>
    <h2>${esc(t('report_by_category'))}</h2>
    <section class="panel">${bars}</section>
    ${bucketRows ? `<h2>${esc(t('year_buckets'))}</h2><section class="panel">${bucketRows}</section>` : ''}`;
}

function dailyBlock() {
  const d = dailyBreakdown(store.allTx(), state.month);
  if (d.total === 0n) return '';
  const maxAmt = d.days.reduce((m, x) => (x.amount > m ? x.amount : m), 1n);
  const days = d.days.map((x) => `<div class="bar-item"><div class="bar-top"><span>${esc(dateLabel(x.date))}</span><b>${money(x.amount)}</b></div>
    <div class="bar"><i style="width:${Number((x.amount * 100n) / maxAmt)}%"></i></div></div>`).join('');
  return `<h2>${esc(t('daily_title'))}</h2>
    <section class="panel" data-testid="daily">
      <div class="rep-row"><span>${esc(t('daily_avg'))}</span><b>${money(d.avgPerDay)}</b></div>
      <div class="rep-row"><span>${esc(t('daily_top'))}</span><b>${esc(dateLabel(d.topDay.date))} · ${money(d.topDay.amount)}</b></div>
      ${d.dailyCat > 0n ? `<div class="rep-row"><span>${esc(t('daily_year'))}</span><b data-testid="daily-year">${money(d.dailyYearEstimate)}</b></div>
      <p class="sub">${esc(t('daily_hint'))}</p>` : ''}
      ${days}
    </section>`;
}

function viewReport() {
  if (state.period === 'year') return viewYear();
  const r = report();
  const head = `<h1>${esc(t('report_title'))}</h1>${periodSeg()}${monthBar()}`;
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
    <section class="panel">${r.expense > 0n ? bars : ''}</section>
    ${dailyBlock()}`;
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


/* ---------------- bólistiriw ---------------- */

function planPreviewHtml() {
  const pl = state.plan;
  const sum = planSum(pl.pcts);
  const sumOk = sum === 10000n;
  const income = report().income;
  const pr = planReport(store.allTx(), pl, state.month);
  const rows = sum === null ? '' : pr.rows.map((x) => `
    <div class="plan-row${x.over ? ' over' : ''}${x.key === 'invest' || x.key === 'growth' ? ' hl' : ''}" data-testid="plan-${x.key}">
      <div><b>${esc(t('bucket_' + x.key))}</b><span class="sub">${esc(t('bucket_' + x.key + '_hint'))}</span></div>
      <div class="pct">${formatPct10(x.pct / 10n)}%</div>
      <div class="amt"><b>${formatMoney(x.planned)}</b>
        ${x.actual !== null ? `<span class="sub ${x.over ? 'neg' : ''}">${esc(t('plan_col_fact'))}: ${formatMoney(x.actual)}${x.over ? ' · ' + esc(t('plan_over')) : ''}</span>` : ''}</div>
    </div>`).join('');
  return `
    <p class="sub">${esc(t('plan_income_base'))}: ${money(income)}</p>
    <div class="rep-row"><span>${esc(t('plan_sum'))}</span><b class="${sumOk ? 'pos' : 'neg'}" data-testid="plan-sum">${sum === null ? '?' : formatPct10(sum / 10n) + '%'}</b></div>
    ${sum !== null && !sumOk ? `<div class="warn" role="alert">${esc(t('error_plan_sum'))}</div>` : ''}
    ${income === 0n ? `<p class="sub">${esc(t('plan_empty'))}</p>` : ''}
    ${rows}
    ${pr.debtWarn ? `<div class="warn" role="alert">${esc(t('plan_debt_warn'))}</div>` : ''}`;
}

function viewPlan() {
  const pl = state.plan;
  const seg = PRESET_NAMES.map((n) =>
    `<button type="button" data-act="preset" data-n="${n}" aria-pressed="${pl.preset === n}">${esc(t('preset_' + n))}</button>`).join('');
  const inputs = pl.preset === 'custom' ? `<div class="pct-grid">${PLAN_KEYS.map((k) => `
      <div class="field"><label for="pl-${k}">${esc(t('bucket_' + k))} (%)</label>
      <input id="pl-${k}" data-pk="${k}" type="text" inputmode="decimal" autocomplete="off" value="${esc(pl.pcts[k])}"></div>`).join('')}</div>` : '';
  return `
    <h1>${esc(t('plan_title'))}</h1>
    <p class="sub" style="margin:0 0 10px">${esc(t('plan_intro'))}</p>
    ${monthBar()}
    <div class="seg wrap" role="group">${seg}</div>
    <div class="note-box">${esc(t('preset_' + pl.preset + '_hint'))}</div>
    <form id="planform" novalidate>
      <section class="panel">${inputs}<div id="plan-preview">${planPreviewHtml()}</div>${errList(state.planErrors)}</section>
      <div class="note-box">${esc(t('plan_note'))}</div>
      <button type="submit" class="btn block" ${state.busy ? 'disabled' : ''}>${esc(t('btn_save'))}</button>
    </form>`;
}

async function savePlan() {
  if (state.busy) return;
  const pl = state.plan;
  state.busy = true;
  try {
    const save = parsePercent(pl.pcts.save); const inv = parsePercent(pl.pcts.invest);
    const combined = save !== null && inv !== null ? Number(save + inv) : 0;
    const res = await store.saveSettings({
      plan: { preset: pl.preset, pcts: { ...pl.pcts } },
      savingsMode: 'percent', savingsPercent: hundredthsToStr(Math.min(combined, 10000)),
    });
    state.busy = false;
    if (res.errors) { state.planErrors = res.errors; render(); return; }
    state.planErrors = [];
    toast(t('saved'));
    render();
  } catch { state.busy = false; state.planErrors = ['error_storage']; render(); }
}

/* ---------------- qurallar ---------------- */

function viewTools() {
  const cards = TOOL_LIST.map((k) => `
    <button class="panel card tool-card" data-act="open-tool" data-tool="${k}" data-testid="tool-${k}">
      <b>${esc(t('tool_' + k))}</b><span class="sub">${esc(t('tool_' + k + '_hint'))}</span></button>`).join('');
  return `<h1>${esc(t('tools_title'))}</h1><div class="tools-grid">${cards}</div>`;
}

function initDraft() {
  const tl = store.tools;
  return {
    reserve: { ...tl.reserve },
    debt: { extra: tl.debtExtra, method: tl.debtMethod, name: '', amount: '', rate: '0', monthly: '' },
    child: { ...tl.child },
    freedom: { ...tl.freedom },
    goal: { title: '', area: 'personal', budget: '0', month: '', abc: 'B' },
  };
}

const getPath = (o, path) => path.split('.').reduce((a, k) => a[k], o);
const setPath = (o, path, v) => { const ks = path.split('.'); const last = ks.pop(); ks.reduce((a, k) => a[k], o)[last] = v; };

function dField(path, label, { unit = true, ph = '0' } = {}) {
  const id = 'd-' + path.replace('.', '-');
  return `<div class="field"><label for="${id}">${esc(label)}${unit ? ` (${esc(t('currency_code'))})` : ''}</label>
    <input id="${id}" data-d="${path}" type="text" inputmode="decimal" autocomplete="off" placeholder="${ph}" value="${esc(getPath(state.draft, path))}"></div>`;
}

const toolBody = {};

toolBody.reserve = {
  form: () => `
    ${dField('reserve.needs', t('reserve_needs'))}
    <button type="button" class="btn secondary small" data-act="reserve-fill">${esc(t('reserve_from_month'))}</button>
    <div style="height:12px"></div>
    ${dField('reserve.saved', t('reserve_saved'))}`,
  result: () => {
    const d = state.draft.reserve;
    const r = reserveFund(A0(d.needs), A0(d.saved));
    const rows = r.targets.map((x) => `<div class="rep-row"><span>${esc(t('reserve_target'))}: ${x.months} ${esc(t('unit_month'))}</span>
      <b class="${x.reached ? 'pos' : ''}">${money(x.amount)}${x.reached ? ' ✓' : ''}</b></div>`).join('');
    return `
      <div class="rep-row"><span>${esc(t('reserve_covered'))}</span><b data-testid="reserve-covered">${r.covered10 / 10n},${r.covered10 % 10n} ${esc(t('unit_month'))}</b></div>
      ${rows}
      <p class="sub">${esc(t('reserve_progress'))}: ${formatPct10(r.pct10)}%</p>
      <div class="bar"><i style="width:${Number(r.pct10) / 10}%"></i></div>
      ${r.next ? `<div class="rep-row"><span>${esc(t('reserve_remaining'))}</span><b>${money(r.remaining)}</b></div>` : `<p class="pos">${esc(t('reserve_done'))}</p>`}
      <p class="sub">${esc(t('reserve_tip'))}</p>`;
  },
  save: () => ({ reserve: { needs: canonAmt(state.draft.reserve.needs || '0'), saved: canonAmt(state.draft.reserve.saved || '0') } }),
};

toolBody.child = {
  form: () => `<p class="sub">${esc(t('child_hint'))}</p>${dField('child.sum', t('child_sum'))}${dField('child.years', t('child_years') + ' (' + t('unit_year') + ')', { unit: false, ph: '10' })}`,
  result: () => {
    const d = state.draft.child;
    const r = childGoal(A0(d.sum), Number(d.years));
    if (!r) return `<p class="sub">${esc(t('error_years'))}</p>`;
    return `<p class="label">${esc(t('child_monthly'))}</p><p class="value" data-testid="child-monthly">${money(r.monthly)}</p>
      <div class="rep-row"><span>${esc(t('child_months'))}</span><b>${r.months}</b></div><p class="sub">${esc(t('child_formula'))}</p>`;
  },
  save: () => ({ child: { sum: canonAmt(state.draft.child.sum || '0'), years: String(state.draft.child.years).trim() } }),
};

toolBody.freedom = {
  form: () => `${dField('freedom.expense', t('freedom_expense'))}
    <button type="button" class="btn secondary small" data-act="freedom-fill">${esc(t('freedom_from_year'))}</button>
    <div style="height:12px"></div>
    ${dField('freedom.passive', t('freedom_passive'))}${dField('freedom.yield', t('freedom_yield'), { unit: false, ph: '4' })}`,
  result: () => {
    const d = state.draft.freedom;
    const y = parsePercent(d.yield);
    const r = y ? freedomNumber(A0(d.expense), A0(d.passive), y) : null;
    if (!r) return `<p class="sub">${esc(t('error_yield'))}</p>`;
    return `<p class="label">${esc(t('freedom_capital'))}</p><p class="value" data-testid="freedom-capital">${money(r.capital)}</p>
      <div class="rep-row"><span>${esc(t('freedom_rule'))}</span><b>${money(r.rule4)}</b></div>
      <div class="rep-row"><span>${esc(t('freedom_share'))}</span><b>${formatPct10(r.share10)}%</b></div>
      ${r.free ? `<p class="pos">${esc(t('freedom_free'))}</p>` : `<div class="rep-row"><span>${esc(t('freedom_gap'))}</span><b>${money(r.gapMonthly)}</b></div>`}`;
  },
  save: () => {
    const d = state.draft.freedom;
    return { freedom: { expense: canonAmt(d.expense || '0'), passive: canonAmt(d.passive || '0'), yield: canonPct(d.yield) } };
  },
};

const debtsForCalc = (list) => list.map((d) => ({ name: d.name, amount: A0(d.amount), rate: parsePercent(d.rate) ?? 0n, monthly: A0(d.monthly) }));

toolBody.debt = {
  form: () => {
    const d = state.draft.debt;
    const list = store.tools.debts.map((x, i) => `
      <div class="rep-row"><span>${esc(x.name)}<span class="sub"> ${formatMoney(A0(x.amount))} · ${esc(x.rate)}% · ${formatMoney(A0(x.monthly))}</span></span>
      <button type="button" class="btn secondary small" data-act="debt-del" data-i="${i}">${esc(t('btn_delete'))}</button></div>`).join('');
    return `
      <h2>${esc(t('debt_list'))}</h2>
      <div data-testid="debt-list">${list || `<p class="sub">${esc(t('debt_empty'))}</p>`}</div>
      ${store.tools.debts.length < MAX_DEBTS ? `
      <h2>${esc(t('debt_add'))}</h2>
      <div class="field"><label for="d-debt-name">${esc(t('debt_name'))}</label>
        <input id="d-debt-name" data-d="debt.name" type="text" maxlength="30" autocomplete="off" value="${esc(d.name)}"></div>
      ${dField('debt.amount', t('debt_amount'))}${dField('debt.rate', t('debt_rate'), { unit: false })}${dField('debt.monthly', t('debt_monthly'))}
      <button type="button" class="btn secondary block" data-act="debt-add">${esc(t('debt_add'))}</button>` : ''}
      <h2>${esc(t('debt_method'))}</h2>
      <div class="seg" role="group">
        <button type="button" data-act="debt-method" data-m="snowball" aria-pressed="${d.method === 'snowball'}">${esc(t('debt_snowball'))}</button>
        <button type="button" data-act="debt-method" data-m="avalanche" aria-pressed="${d.method === 'avalanche'}">${esc(t('debt_avalanche'))}</button>
      </div>
      ${dField('debt.extra', t('debt_extra'))}`;
  },
  result: () => {
    const list = store.tools.debts;
    if (!list.length) return `<p class="sub">${esc(t('debt_empty'))}</p><p class="sub">${esc(t('debt_rules'))}</p>`;
    const d = state.draft.debt;
    const r = debtPlan(debtsForCalc(list), { method: d.method, extra: A0(d.extra), income: report().income });
    const months = (m) => (m === null ? '∞' : `${m} ${t('unit_month')}`);
    const order = r.plan.order.map((o, i) => `<li>${i + 1}. ${esc(o.name)} — ${o.month} ${esc(t('unit_month'))}</li>`).join('');
    const saved = r.plan.finished && r.minOnly.finished ? r.minOnly.totalInterest - r.plan.totalInterest : 0n;
    return `
      <div class="rep-row"><span>${esc(t('debt_total'))}</span><b>${money(r.totalDebt)}</b></div>
      <div class="rep-row"><span>${esc(t('debt_total_monthly'))}</span><b>${money(r.totalMonthly)}</b></div>
      <div class="rep-row"><span>${esc(t('debt_share'))}</span><b class="${r.warn ? 'neg' : ''}">${formatPct10(r.share10)}%</b></div>
      ${r.warn ? `<div class="warn" role="alert">${esc(t('plan_debt_warn'))}</div>` : ''}
      <div class="rep-row"><span>${esc(t('debt_free_in'))}</span><b data-testid="debt-months">${months(r.plan.months)}</b></div>
      ${r.plan.finished ? '' : `<div class="warn" role="alert">${esc(t('debt_never'))}</div>`}
      <div class="rep-row"><span>${esc(t('debt_interest'))}</span><b>${money(r.plan.totalInterest)}</b></div>
      <div class="rep-row"><span>${esc(t('debt_min_only'))}</span><b>${months(r.minOnly.months)}</b></div>
      ${saved > 0n ? `<div class="rep-row"><span>${esc(t('debt_saving'))}</span><b class="pos">${money(saved)}</b></div>` : ''}
      ${order ? `<p class="label" style="margin-top:10px">${esc(t('debt_order'))}</p><ul class="plain">${order}</ul>` : ''}
      <p class="sub">${esc(t('debt_rules'))}</p>`;
  },
  save: () => ({ debtExtra: canonAmt(state.draft.debt.extra || '0'), debtMethod: state.draft.debt.method }),
};

const goalPct = (g) => (g.done ? 100 : g.progress);

toolBody.goals = {
  noSave: true,
  form: () => {
    const g = state.draft.goal;
    const list = store.tools.goals.map((x, i) => `
      <div class="goal${x.done ? ' done' : ''}" data-testid="goal">
        <div class="goal-top"><b>${esc(x.title)}</b><span class="abc">${esc(x.abc)}</span></div>
        <div class="sub">${esc(t('area_' + x.area))} · ${formatMoney(A0(x.budget))} ${esc(t('currency_code'))} · ${x.month ? esc(t('month_' + x.month)) : esc(t('no_month'))}</div>
        <div class="bar"><i style="width:${goalPct(x)}%"></i></div>
        <div class="goal-acts"><span class="sub">${goalPct(x)}%</span>
          <button type="button" class="btn secondary small" data-act="goal-step" data-i="${i}" data-d="-10" aria-label="−10%">−10</button>
          <button type="button" class="btn secondary small" data-act="goal-step" data-i="${i}" data-d="10" aria-label="+10%">+10</button>
          <button type="button" class="btn secondary small" data-act="goal-done" data-i="${i}">${esc(x.done ? t('goal_undo') : t('goal_done'))}</button>
          <button type="button" class="btn secondary small" data-act="goal-del" data-i="${i}">${esc(t('btn_delete'))}</button></div>
      </div>`).join('');
    const areas = GOAL_AREAS.map((a) => `<button type="button" class="chip" data-act="goal-area" data-a="${a}" aria-pressed="${g.area === a}">${esc(t('area_' + a))}</button>`).join('');
    const abcs = ['A', 'B', 'C'].map((a) => `<button type="button" class="chip" data-act="goal-abc" data-a="${a}" aria-pressed="${g.abc === a}">${a}</button>`).join('');
    const months = ['<option value="">' + esc(t('no_month')) + '</option>', ...Array.from({ length: 12 }, (_, i) =>
      `<option value="${i + 1}" ${String(g.month) === String(i + 1) ? 'selected' : ''}>${esc(t('month_' + (i + 1)))}</option>`)].join('');
    return `
      <div data-testid="goal-list">${list || `<p class="sub">${esc(t('goals_empty'))}</p>`}</div>
      ${store.tools.goals.length < MAX_GOALS ? `
      <h2>${esc(t('goal_add'))}</h2>
      <p class="sub">${esc(t('goals_hint'))}</p>
      <div class="field"><label for="d-goal-title">${esc(t('goal_title'))}</label>
        <input id="d-goal-title" data-d="goal.title" type="text" maxlength="60" autocomplete="off" placeholder="${esc(t('goal_title_ph'))}" value="${esc(g.title)}"></div>
      <div class="field"><span class="legend">${esc(t('goal_area'))}</span><div class="chips">${areas}</div></div>
      ${dField('goal.budget', t('goal_sum'))}
      <div class="field"><label for="d-goal-month">${esc(t('goal_month'))}</label><select id="d-goal-month" data-d="goal.month">${months}</select></div>
      <div class="field"><span class="legend">${esc(t('goal_abc'))}</span><div class="chips">${abcs}</div></div>
      <button type="button" class="btn block" data-act="goal-add">${esc(t('goal_add'))}</button>` : ''}`;
  },
  result: () => {
    const g = goalsSummary(store.tools.goals);
    if (!g.count) return '';
    return `<div class="rep-row"><span>${esc(t('goal_count'))}</span><b>${g.count}</b></div>
      <div class="rep-row"><span>${esc(t('goal_done_count'))}</span><b>${g.done}</b></div>
      <div class="rep-row"><span>${esc(t('goal_total'))}</span><b>${money(g.budget)}</b></div>
      <div class="rep-row"><span>${esc(t('goal_avg'))}</span><b data-testid="goal-avg">${g.progress}%</b></div>`;
  },
};

toolBody.wheel = {
  noSave: true,
  form: () => {
    const w = store.tools.wheel;
    return `<p class="sub">${esc(t('wheel_hint'))}</p>` + WHEEL_SECTORS.map((k, i) => `
      <div class="wheel-row" data-testid="wheel-${k}">
        <span>${esc(t('wheel_' + k))}</span>
        <div class="wbar"><i class="c-${wheelColor(w[i])}" style="width:${w[i] * 10}%"></i></div>
        <button type="button" class="iconbtn sm" data-act="wheel-step" data-i="${i}" data-d="-1" aria-label="−1 ${esc(t('wheel_' + k))}">−</button>
        <b class="wval">${w[i] || '–'}</b>
        <button type="button" class="iconbtn sm" data-act="wheel-step" data-i="${i}" data-d="1" aria-label="+1 ${esc(t('wheel_' + k))}">+</button>
      </div>`).join('');
  },
  result: () => {
    const w = store.tools.wheel;
    const avg = wheelAverage10(w);
    const low = WHEEL_SECTORS.map((k, i) => ({ k, v: w[i] })).filter((x) => x.v > 0).sort((a, b) => a.v - b.v).slice(0, 2)
      .map((x) => `${t('wheel_' + x.k)} (${x.v})`).join(', ');
    return avg ? `<div class="rep-row"><span>${esc(t('wheel_avg'))}</span><b data-testid="wheel-avg">${Math.floor(avg / 10)},${avg % 10}</b></div>
      <div class="rep-row"><span>${esc(t('wheel_low'))}</span><b>${esc(low)}</b></div>` : '';
  },
};

function levelData() {
  const r = report();
  const tl = store.tools;
  const needs = A0(tl.reserve.needs);
  const res = reserveFund(needs, A0(tl.reserve.saved));
  const dp = debtPlan(debtsForCalc(tl.debts), { income: r.income });
  const savingsPct10 = r.income > 0n ? pct10(r.savings, r.income) : 0n;
  const level = pyramidLevel({
    remaining: r.remaining, debtWarn: dp.warn, reserveMonths10: res.covered10, savingsPct10,
    passive: A0(tl.freedom.passive), needs, expense: A0(tl.freedom.expense),
  });
  return { r, level };
}

toolBody.level = {
  noSave: true,
  form: () => '',
  result: () => {
    const { r, level } = levelData();
    const rows = [7, 6, 5, 4, 3, 2, 1].map((n) => `
      <div class="lvl${n === level && r.count ? ' cur' : ''}" ${n === level && r.count ? 'aria-current="true"' : ''}>
        <span class="n">${n}</span><div><b>${esc(t('level_' + n))}</b>${n === level && r.count ? `<span class="sub">${esc(t('level_' + n + '_tip'))}</span>` : ''}</div></div>`).join('');
    return `<p class="sub">${esc(t('level_note'))}</p>
      ${r.count ? `<p class="label">${esc(t('level_current'))}</p><p class="value" data-testid="level">${level}. ${esc(t('level_' + level))}</p>` : `<p class="sub">${esc(t('level_nodata'))}</p>`}
      ${rows}`;
  },
};

function viewTool() {
  const k = state.tool;
  const b = toolBody[k];
  const hasForm = b.form() !== '';
  return `
    <button type="button" class="btn secondary small" data-act="go" data-view="tools" style="margin-bottom:10px">‹ ${esc(t('tools_back'))}</button>
    <h1>${esc(t('tool_' + k))}</h1>
    ${hasForm ? `<form id="toolform" novalidate><section class="panel" id="tool-form">${b.form()}</section>` : ''}
    <section class="panel big" id="tool-result" data-testid="tool-result">${b.result()}</section>
    ${errList(state.toolErrors)}
    ${hasForm && !b.noSave ? `<button type="submit" class="btn block" ${state.busy ? 'disabled' : ''}>${esc(t('btn_save'))}</button>` : ''}
    ${hasForm ? '</form>' : ''}`;
}

async function saveTool(partial, { quiet = false } = {}) {
  if (state.busy) return false;
  state.busy = true;
  try {
    const res = await store.saveTools(partial);
    state.busy = false;
    if (res.errors) { state.toolErrors = res.errors; render(); return false; }
    state.toolErrors = [];
    if (!quiet) toast(t('saved'));
    render();
    return true;
  } catch { state.busy = false; state.toolErrors = ['error_storage']; render(); return false; }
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
  return 'bg-' + ({ home: 'home', ops: 'ops', savings: 'savings', report: 'report', settings: 'settings', plan: 'savings', tools: 'settings', tool: 'settings' }[state.view] || 'home');
}

function render() {
  document.body.className = bgClass();
  const views = { home: viewHome, ops: viewOps, add: viewAdd, savings: viewSavings, report: viewReport, settings: viewSettings, plan: viewPlan, tools: viewTools, tool: viewTool };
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
  if (view === 'plan') {
    state.plan = structuredClone(store.settings.plan ?? presetPlan('family'));
    state.planErrors = [];
  }
  if (view === 'tools') state.tool = null;
  state.view = view;
  state.formErrors = [];
  state.toolErrors = [];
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

async function addDebt() {
  const d = state.draft.debt;
  const item = { name: d.name.trim(), amount: canonAmt(d.amount), rate: canonPct(d.rate || '0'), monthly: canonAmt(d.monthly) };
  const ok = await saveTool({ debts: [...store.tools.debts, item] });
  if (ok) { Object.assign(state.draft.debt, { name: '', amount: '', rate: '0', monthly: '' }); render(); }
}

async function delFrom(key, i) {
  const ok = await confirmDialog(t('confirm_delete_title'), t('confirm_delete'));
  if (!ok) return;
  await saveTool({ [key]: store.tools[key].filter((_, j) => j !== i) });
}

async function addGoal() {
  const g = state.draft.goal;
  const item = { title: g.title.trim(), area: g.area, budget: canonAmt(g.budget || '0'), month: g.month === '' ? '' : Number(g.month), abc: g.abc, progress: 0, done: false };
  const ok = await saveTool({ goals: [...store.tools.goals, item] });
  if (ok) { state.draft.goal = { title: '', area: 'personal', budget: '0', month: '', abc: 'B' }; render(); }
}

const patchGoal = (i, fn) => saveTool({ goals: store.tools.goals.map((g, j) => (j === i ? fn(g) : g)) }, { quiet: true });
const stepGoal = (i, d) => patchGoal(i, (g) => ({ ...g, done: false, progress: Math.max(0, Math.min(100, goalPct(g) + d)) }));
const toggleGoal = (i) => patchGoal(i, (g) => ({ ...g, done: !g.done, progress: g.done ? g.progress : 100 }));

function stepWheel(i, d) {
  const w = [...store.tools.wheel];
  const cur = w[i];
  w[i] = d > 0 ? Math.min(10, cur + 1) : Math.max(0, cur - 1);
  saveTool({ wheel: w }, { quiet: true });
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
    case 'period': state.period = el.dataset.p; render(); break;
    case 'year-prev': state.year -= 1; render(); break;
    case 'year-next': state.year += 1; render(); break;
    case 'preset': {
      const n = el.dataset.n;
      state.plan = n === 'custom' ? { preset: 'custom', pcts: { ...state.plan.pcts } } : presetPlan(n);
      state.planErrors = []; render(); break;
    }
    case 'open-tool':
      state.tool = el.dataset.tool; state.draft = initDraft(); state.view = 'tool'; state.toolErrors = [];
      render(); window.scrollTo(0, 0); break;
    case 'reserve-fill': {
      const pr = planReport(store.allTx(), presetPlan('family'), state.month);
      state.draft.reserve.needs = centsToString(pr.rows.find((x) => x.key === 'needs').actual); render(); break;
    }
    case 'freedom-fill': {
      const y = yearlyReport(store.allTx(), store.settings, state.year);
      state.draft.freedom.expense = centsToString(y.avgExpense); render(); break;
    }
    case 'debt-method': state.draft.debt.method = el.dataset.m; render(); break;
    case 'debt-add': addDebt(); break;
    case 'debt-del': delFrom('debts', Number(el.dataset.i)); break;
    case 'goal-area': state.draft.goal.area = el.dataset.a; render(); break;
    case 'goal-abc': state.draft.goal.abc = el.dataset.a; render(); break;
    case 'goal-add': addGoal(); break;
    case 'goal-del': delFrom('goals', Number(el.dataset.i)); break;
    case 'goal-step': stepGoal(Number(el.dataset.i), Number(el.dataset.d)); break;
    case 'goal-done': toggleGoal(Number(el.dataset.i)); break;
    case 'wheel-step': stepWheel(Number(el.dataset.i), Number(el.dataset.d)); break;
    case 'retry-load': boot(); break;
    default: break;
  }
});

document.addEventListener('input', (e) => {
  const id = e.target.id;
  if (id === 'f-amount') state.form.amount = e.target.value;
  else if (id === 'f-date') state.form.date = e.target.value;
  else if (id === 'f-note') state.form.note = e.target.value;
  else if (e.target.dataset.pk) {
    state.plan.pcts[e.target.dataset.pk] = e.target.value; state.plan.preset = 'custom';
    const box = $('#plan-preview'); if (box) box.innerHTML = planPreviewHtml();
  } else if (e.target.dataset.d) {
    setPath(state.draft, e.target.dataset.d, e.target.value);
    const box = $('#tool-result'); if (box) box.innerHTML = toolBody[state.tool].result();
  } else if (id === 'sv-percent' || id === 'sv-amount') {
    if (id === 'sv-percent') state.savings.percent = e.target.value; else state.savings.amount = e.target.value;
    const box = $('#sv-preview');
    if (box) box.innerHTML = savingsPreviewHtml();
  }
});

document.addEventListener('change', (e) => {
  if (e.target.tagName === 'SELECT' && e.target.dataset.d) setPath(state.draft, e.target.dataset.d, e.target.value);
});

document.addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.id === 'txform') submitTx();
  else if (e.target.id === 'svform') saveSavings();
  else if (e.target.id === 'creditform') saveCredit();
  else if (e.target.id === 'planform') savePlan();
  else if (e.target.id === 'toolform') { const b = toolBody[state.tool]; if (b.save) saveTool(b.save()); }
});

/* ---------------- iske túsiriw ---------------- */

function initTelegram() {
  try {
    tg?.ready();
    tg?.expand();
    tg?.setHeaderColor?.('#031D16');
    tg?.setBackgroundColor?.('#031D16');
    tg?.disableVerticalSwipes?.();
    tg?.BackButton?.onClick(() => go(state.view === 'tool' ? 'tools' : 'home'));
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
