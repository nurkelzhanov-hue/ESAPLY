// ESAPLY: esap-kitap logikası. Barlıq summalar BigInt (tiyin = summa x 100) menen esaplanadı,
// sol sebepli float qáteleri bolmaydı.

export const INCOME_CATS = ['salary', 'other_income'];
export const EXPENSE_CATS = ['daily', 'home', 'credit', 'events', 'growth', 'charity', 'other'];
export const MAX_NOTE = 200;
const MAX_INT_DIGITS = 12; // numeric(14,2)

/** "1 250 000,50" -> 125000050n. Durıs emes yamasa <= 0 bolsa null. */
export function parseAmount(input, { allowZero = false } = {}) {
  if (input === null || input === undefined) return null;
  const s = String(input).trim().replace(/[\s  ]/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [int, frac = ''] = s.split('.');
  if (int.replace(/^0+(?=\d)/, '').length > MAX_INT_DIGITS) return null;
  const cents = BigInt(int) * 100n + BigInt(frac.padEnd(2, '0'));
  if (cents === 0n && !allowZero) return null;
  return cents;
}

/** 125000050n -> "1 250 000,50"; pútin bolsa "1 250 000". */
export function formatMoney(cents) {
  const neg = cents < 0n;
  const abs = neg ? -cents : cents;
  const int = (abs / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const frac = abs % 100n;
  const f = frac === 0n ? '' : ',' + frac.toString().padStart(2, '0');
  return (neg ? '−' : '') + int + f;
}

/** Amount string for storing ("1250000.50"). */
export function centsToString(cents) {
  const int = cents / 100n;
  const frac = cents % 100n;
  return frac === 0n ? int.toString() : `${int}.${frac.toString().padStart(2, '0')}`;
}

/** "12,5" -> 1250 (procent x 100). 0..100 aralıǵı, aqıs 2 belgi. */
export function parsePercent(input) {
  const s = String(input ?? '').trim().replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [i, f = ''] = s.split('.');
  const v = Number(i) * 100 + Number(f.padEnd(2, '0'));
  return v >= 0 && v <= 10000 ? BigInt(v) : null;
}

export function isValidDate(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  if (y < 2000 || y > 2100) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export const monthOf = (dateStr) => dateStr.slice(0, 7);

export function isValidMonth(m) {
  return typeof m === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
}

export function shiftMonth(month, delta) {
  const [y, m] = month.split('-').map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`;
}

/** Búgingi sáne, Asia/Tashkent waqıt boyınsha (YYYY-MM-DD). */
export function todayTashkent(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tashkent', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}

/**
 * Jazıwdı tekseredi. Qaytaradı: { errors: [kalit...], value } .
 * Kalitler: error_amount, error_date, error_category, error_note
 */
export function validateTx({ type, category, amount, date, note }) {
  const errors = [];
  const cents = parseAmount(amount);
  if (cents === null) errors.push('error_amount');
  if (!isValidDate(date)) errors.push('error_date');
  const cats = type === 'income' ? INCOME_CATS : type === 'expense' ? EXPENSE_CATS : null;
  if (!cats || !cats.includes(category)) errors.push('error_category');
  const n = (note ?? '').trim();
  if (n.length > MAX_NOTE) errors.push('error_note');
  return { errors, value: errors.length ? null : { type, category, amount: centsToString(cents), date, note: n } };
}

const sum = (arr) => arr.reduce((a, b) => a + b, 0n);
const cents = (tx) => parseAmount(tx.amount) ?? 0n;

export function txInMonth(txs, month) {
  return txs.filter((t) => monthOf(t.date) === month);
}

/** Jıynawǵa ajıratıw: { planned, effective, exceeds } (tiyin). */
export function savingsAllocation(settings, incomeCents) {
  let planned = 0n;
  if (settings.savingsMode === 'fixed') {
    planned = parseAmount(settings.savingsAmount, { allowZero: true }) ?? 0n;
  } else {
    const pct = parsePercent(settings.savingsPercent) ?? 0n;
    planned = (incomeCents * pct + 5000n) / 10000n; // 0.01 ge sheklep yuvarlaw
  }
  const exceeds = planned > incomeCents;
  return { planned, effective: exceeds ? incomeCents : planned, exceeds };
}

/** Procent x10 (1 onlıq belgi): 333 -> 33.3 % */
export function pct10(part, total) {
  if (total === 0n) return 0n;
  return (part * 1000n + total / 2n) / total;
}
export function formatPct10(p) {
  return `${p / 10n},${p % 10n}`;
}

/** Aylıq esabat. Barlıq mánisler BigInt tiyin. */
export function monthlyReport(txs, settings, month) {
  const list = txInMonth(txs, month);
  const incomes = list.filter((t) => t.type === 'income');
  const expenses = list.filter((t) => t.type === 'expense');
  const income = sum(incomes.map(cents));
  const expense = sum(expenses.map(cents));
  const creditPaid = sum(expenses.filter((t) => t.category === 'credit').map(cents));
  const creditPlanned = parseAmount(settings.monthlyCredit, { allowZero: true }) ?? 0n;
  const sv = savingsAllocation(settings, income);
  const remaining = income - expense - sv.effective;
  const categories = EXPENSE_CATS.map((cat) => {
    const amount = sum(expenses.filter((t) => t.category === cat).map(cents));
    return { cat, amount, pct10: pct10(amount, expense) };
  }).filter((c) => c.amount > 0n);
  return {
    month, count: list.length, income, expense, creditPaid, creditPlanned,
    savingsPlanned: sv.planned, savings: sv.effective, savingsExceeds: sv.exceeds,
    remaining, negative: remaining < 0n, categories,
  };
}

export const DEFAULT_SETTINGS = Object.freeze({
  savingsMode: 'percent', savingsPercent: '10', savingsAmount: '0', monthlyCredit: '0', script: 'latn', plan: null,
});

export function validateSettings(s) {
  const errors = [];
  if (!['percent', 'fixed'].includes(s.savingsMode)) errors.push('error_generic');
  if (parsePercent(s.savingsPercent) === null) errors.push('error_percent');
  if (parseAmount(s.savingsAmount, { allowZero: true }) === null) errors.push('error_amount_zero');
  if (parseAmount(s.monthlyCredit, { allowZero: true }) === null) errors.push('error_credit');
  if (!['latn', 'cyrl'].includes(s.script)) errors.push('error_generic');
  if (s.plan !== null && s.plan !== undefined) errors.push(...validatePlan(s.plan));
  return errors;
}

/* =====================================================================
   Bólistiriw úlgileri (PDF materiallar: 4 esap, 50-30-20, 70-20-10)
   Procentler 0.01 % dıń butın sanı (1000 = 10 %).
   ===================================================================== */

export const PLAN_KEYS = ['save', 'invest', 'needs', 'debt', 'growth', 'life'];
export const PLAN_PRESETS = {
  family: { save: 1000, invest: 0, needs: 5000, debt: 2000, growth: 1000, life: 1000 },
  r503020: { save: 2000, invest: 0, needs: 5000, debt: 0, growth: 0, life: 3000 },
  r702010: { save: 1000, invest: 1000, needs: 7000, debt: 0, growth: 0, life: 1000 },
};
export const PRESET_NAMES = ['family', 'r503020', 'r702010', 'custom'];
/** Shıǵın kategoriyası qaysı bólimge tiyisli. */
export const BUCKET_OF = {
  daily: 'needs', home: 'needs', credit: 'debt', events: 'life', growth: 'growth', charity: 'life', other: 'life',
};
export const DEBT_LIMIT_PCT10 = 300n; // dáramattıń 30 % ı

export const hundredthsToStr = (n) => {
  const i = Math.floor(n / 100); const f = n % 100;
  return f === 0 ? String(i) : `${i}.${String(f).padStart(2, '0').replace(/0$/, '')}`;
};
export function presetPlan(name) {
  const p = PLAN_PRESETS[name];
  const pcts = {};
  for (const k of PLAN_KEYS) pcts[k] = hundredthsToStr(p[k]);
  return { preset: name, pcts };
}

export function planSum(pcts) {
  let total = 0n;
  for (const k of PLAN_KEYS) {
    const v = parsePercent(pcts?.[k]);
    if (v === null) return null;
    total += v;
  }
  return total;
}

export function validatePlan(plan) {
  if (!plan || typeof plan !== 'object' || !PRESET_NAMES.includes(plan.preset)) return ['error_generic'];
  const sum = planSum(plan.pcts);
  if (sum === null) return ['error_percent'];
  if (sum !== 10000n) return ['error_plan_sum'];
  return [];
}

/** Bólistiriw esabatı: reje boyınsha summalar hám haqıyqıy shıǵınlar. */
export function planReport(txs, plan, month, incomeOverride = null) {
  const list = txInMonth(txs, month);
  const income = incomeOverride ?? sum(list.filter((t) => t.type === 'income').map(cents));
  const expenses = list.filter((t) => t.type === 'expense');
  const rows = PLAN_KEYS.map((key) => {
    const pct = parsePercent(plan.pcts[key]) ?? 0n;
    const planned = (income * pct + 5000n) / 10000n;
    const hasActual = key !== 'save' && key !== 'invest';
    const actual = hasActual
      ? sum(expenses.filter((t) => BUCKET_OF[t.category] === key).map(cents)) : null;
    return { key, pct, planned, actual, over: hasActual && actual > planned };
  });
  const debtPaid = rows.find((r) => r.key === 'debt').actual;
  const debtShare10 = pct10(debtPaid, income);
  return { month, income, rows, debtShare10, debtWarn: income > 0n && debtShare10 > DEBT_LIMIT_PCT10 };
}

/* ---------------- jıllıq esabat ---------------- */

export function yearlyReport(txs, settings, year) {
  const months = [];
  for (let m = 1; m <= 12; m++) {
    const key = `${year}-${String(m).padStart(2, '0')}`;
    const r = monthlyReport(txs, settings, key);
    months.push({ month: key, count: r.count, income: r.income, expense: r.expense, savings: r.savings, remaining: r.remaining });
  }
  const inYear = txs.filter((t) => t.date.startsWith(`${year}-`));
  const expenses = inYear.filter((t) => t.type === 'expense');
  const income = sum(months.map((x) => x.income));
  const expense = sum(months.map((x) => x.expense));
  const savings = sum(months.map((x) => x.savings));
  const active = months.filter((x) => x.expense > 0n).length;
  const avgExpense = active ? (expense + BigInt(active) / 2n) / BigInt(active) : 0n;
  const categories = EXPENSE_CATS.map((cat) => {
    const amount = sum(expenses.filter((t) => t.category === cat).map(cents));
    return { cat, amount, pct10: pct10(amount, expense) };
  }).filter((c) => c.amount > 0n);
  const buckets = {};
  for (const k of PLAN_KEYS) buckets[k] = 0n;
  for (const c of categories) buckets[BUCKET_OF[c.cat]] += c.amount;
  const top = months.reduce((a, b) => (b.expense > a.expense ? b : a), months[0]);
  return {
    year, months, income, expense, savings, remaining: income - expense - savings,
    activeMonths: active, avgExpense, categories, buckets, count: inYear.length,
    topMonth: top.expense > 0n ? top.month : null,
  };
}

/* ---------------- kúnlik kórinis ---------------- */

export function daysInMonth(month) {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Kúndelikli shıǵınlar qayerge ketip atır: kúnler boyınsha, ortasha, jılına shama. */
export function dailyBreakdown(txs, month, daysCount = daysInMonth(month)) {
  const expenses = txInMonth(txs, month).filter((t) => t.type === 'expense');
  const byDate = new Map();
  for (const t of expenses) byDate.set(t.date, (byDate.get(t.date) ?? 0n) + cents(t));
  const days = [...byDate.entries()].map(([date, amount]) => ({ date, amount }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const total = sum(expenses.map(cents));
  const n = BigInt(Math.max(1, daysCount));
  const avgPerDay = (total + n / 2n) / n;
  const daily = sum(expenses.filter((t) => t.category === 'daily').map(cents));
  const top = days.reduce((a, b) => (!a || b.amount > a.amount ? b : a), null);
  return { days, total, avgPerDay, topDay: top, dailyCat: daily, dailyYearEstimate: daily * 12n };
}

/* =====================================================================
   Qurallar: zaxira qor, qarız, perzent keleshegi, erkinlik, basqısh
   ===================================================================== */

/** Qor: 1, 3, 6 aylıq májbúriy shıǵın. coveredMonths10 = ay x10. */
export function reserveFund(needs, saved) {
  const targets = [1n, 3n, 6n].map((m) => ({ months: Number(m), amount: needs * m, reached: needs > 0n && saved >= needs * m }));
  const covered10 = needs > 0n ? (saved * 10n) / needs : 0n;
  const next = targets.find((x) => !x.reached) ?? null;
  const remaining = next ? next.amount - saved : 0n;
  const pct = needs > 0n ? (saved * 1000n) / (needs * 6n) : 0n; // 6 ay = 100 %
  return { targets, covered10, next, remaining: remaining > 0n ? remaining : 0n, pct10: pct > 1000n ? 1000n : pct };
}

/** Perzent keleshegi: summa ÷ qalǵan ay. */
export function childGoal(sumCents, years) {
  if (!Number.isInteger(years) || years < 1 || years > 60 || sumCents <= 0n) return null;
  const months = BigInt(years) * 12n;
  return { months: Number(months), monthly: (sumCents + months - 1n) / months };
}

/** Erkinlik sanı: jıllıq shıǵın ÷ jıllıq payda. yieldH — procent x100. */
export function freedomNumber(monthlyExpense, passive, yieldH) {
  if (yieldH <= 0n || monthlyExpense <= 0n) return null;
  const capital = (monthlyExpense * 12n * 10000n + yieldH - 1n) / yieldH;
  const rule4 = monthlyExpense * 300n; // 25 x jıllıq shıǵın (FIRE, 4 %)
  const share10 = pct10(passive, monthlyExpense);
  return { capital, rule4, share10, gapMonthly: monthlyExpense > passive ? monthlyExpense - passive : 0n, free: passive >= monthlyExpense };
}

const interest = (bal, rateH) => (bal * rateH * 2n + 120000n) / 240000n;

function simulateDebts(debts, { method, extra, rollover }) {
  let list = debts.map((d, i) => ({ i, name: d.name, bal: d.amount, rate: d.rate, min: d.monthly, done: null }));
  const budget = list.reduce((a, d) => a + d.min, 0n) + extra;
  let totalInterest = 0n; let totalPaid = 0n; let month = 0;
  const order = [];
  while (list.some((d) => d.bal > 0n) && month < 600) {
    month++;
    for (const d of list) if (d.bal > 0n) { const x = interest(d.bal, d.rate); d.bal += x; totalInterest += x; }
    let pool = rollover ? budget : extra;
    for (const d of list) if (d.bal > 0n) { const p = d.min < d.bal ? d.min : d.bal; d.bal -= p; totalPaid += p; if (rollover) pool -= p; }
    const active = list.filter((d) => d.bal > 0n).sort((a, b) => (method === 'avalanche'
      ? (b.rate > a.rate ? 1 : b.rate < a.rate ? -1 : (a.bal < b.bal ? -1 : 1))
      : (a.bal < b.bal ? -1 : a.bal > b.bal ? 1 : 0)));
    for (const d of active) {
      if (pool <= 0n) break;
      const p = pool < d.bal ? pool : d.bal; d.bal -= p; pool -= p; totalPaid += p;
    }
    for (const d of list) if (d.bal === 0n && d.done === null) { d.done = month; order.push({ name: d.name, month }); }
  }
  const finished = list.every((d) => d.bal === 0n);
  return { months: finished ? month : null, totalInterest, totalPaid, order, finished };
}

/** debts: [{name, amount, rate (procent x100), monthly}] */
export function debtPlan(debts, { method = 'snowball', extra = 0n, income = 0n } = {}) {
  const totalDebt = sum(debts.map((d) => d.amount));
  const totalMonthly = sum(debts.map((d) => d.monthly));
  const plan = simulateDebts(debts, { method, extra, rollover: true });
  const minOnly = simulateDebts(debts, { method, extra: 0n, rollover: false });
  const share10 = pct10(totalMonthly, income);
  return { totalDebt, totalMonthly, plan, minOnly, share10, warn: income > 0n && share10 > DEBT_LIMIT_PCT10 };
}

/** Moliyalıq basqısh (1–7), shama: PDF piramidası. */
export function pyramidLevel({ remaining, debtWarn, reserveMonths10, savingsPct10, passive, needs, expense }) {
  if (remaining < 0n || debtWarn) return 1;
  if (reserveMonths10 < 30n) return 2;
  if (savingsPct10 < 100n) return 3;
  if (passive <= 0n) return 4;
  if (needs > 0n && passive < needs) return 5;
  if (expense > 0n && passive < expense) return 6;
  return 7;
}

/* ---------------- maqsetler hám tegeresh ---------------- */

export const GOAL_AREAS = ['personal', 'family', 'business'];
export const WHEEL_SECTORS = ['health', 'family', 'relatives', 'network', 'money', 'knowledge', 'spirit', 'mind'];
export const MAX_GOALS = 12;
export const MAX_DEBTS = 8;

export function wheelColor(score) {
  if (!score) return 'none';
  return score <= 4 ? 'red' : score <= 7 ? 'yellow' : 'green';
}
export function wheelAverage10(wheel) {
  const rated = wheel.filter((x) => x > 0);
  if (!rated.length) return 0;
  return Math.round((rated.reduce((a, b) => a + b, 0) * 10) / rated.length);
}

export function goalsSummary(goals) {
  const budget = sum(goals.map((g) => parseAmount(g.budget, { allowZero: true }) ?? 0n));
  const done = goals.filter((g) => g.done).length;
  const progress = goals.length ? Math.round(goals.reduce((a, g) => a + (g.done ? 100 : g.progress), 0) / goals.length) : 0;
  return { count: goals.length, budget, done, progress };
}

export const DEFAULT_TOOLS = Object.freeze({
  reserve: { needs: '0', saved: '0' },
  debts: [], debtExtra: '0', debtMethod: 'snowball',
  child: { sum: '0', years: '10' },
  freedom: { yield: '4', passive: '0', expense: '0' },
  goals: [],
  wheel: [0, 0, 0, 0, 0, 0, 0, 0],
});

export const MAX_TOOLS_JSON = 3800;

/** Qurallar maǵlıwmatın tekseredi. Qaytadan: { errors, value }. */
export function validateTools(t) {
  const errors = [];
  const amt0 = (v) => parseAmount(v, { allowZero: true }) !== null;
  if (!t || typeof t !== 'object') return { errors: ['error_generic'], value: null };
  if (!amt0(t.reserve?.needs) || !amt0(t.reserve?.saved)) errors.push('error_amount_zero');
  if (!amt0(t.debtExtra) || !amt0(t.child?.sum) || !amt0(t.freedom?.passive) || !amt0(t.freedom?.expense)) errors.push('error_amount_zero');
  if (!['snowball', 'avalanche'].includes(t.debtMethod)) errors.push('error_generic');
  const yrs = Number(t.child?.years);
  if (!Number.isInteger(yrs) || yrs < 1 || yrs > 60) errors.push('error_years');
  const y = parsePercent(t.freedom?.yield);
  if (y === null || y === 0n) errors.push('error_yield');
  if (!Array.isArray(t.debts) || t.debts.length > MAX_DEBTS) errors.push('error_too_many');
  else for (const d of t.debts) {
    if (!d || typeof d.name !== 'string' || d.name.trim().length < 1 || d.name.length > 30) errors.push('error_name');
    if (parseAmount(d?.amount) === null || parseAmount(d?.monthly) === null) errors.push('error_amount');
    if (parsePercent(d?.rate) === null) errors.push('error_percent');
  }
  if (!Array.isArray(t.goals) || t.goals.length > MAX_GOALS) errors.push('error_too_many');
  else for (const g of t.goals) {
    if (!g || typeof g.title !== 'string' || g.title.trim().length < 1 || g.title.length > 60) errors.push('error_name');
    if (!GOAL_AREAS.includes(g?.area) || !['A', 'B', 'C'].includes(g?.abc)) errors.push('error_generic');
    if (!amt0(g?.budget)) errors.push('error_amount_zero');
    if (!(g?.month === '' || (Number.isInteger(g?.month) && g.month >= 1 && g.month <= 12))) errors.push('error_generic');
    if (!Number.isInteger(g?.progress) || g.progress < 0 || g.progress > 100) errors.push('error_percent');
  }
  if (!Array.isArray(t.wheel) || t.wheel.length !== 8 || t.wheel.some((x) => !Number.isInteger(x) || x < 0 || x > 10)) errors.push('error_generic');
  if (!errors.length && JSON.stringify(t).length > MAX_TOOLS_JSON) errors.push('error_size');
  return { errors: [...new Set(errors)], value: errors.length ? null : t };
}

/** Ay boyınsha jumsaw tempi: dáramattıń qanshası jumsaldı, qalǵan kúnlerge kúnine qansha boladı. */
export function spendingPace(report, month, today) {
  const spentPct10 = report.income > 0n ? pct10(report.expense, report.income) : 0n;
  const total = daysInMonth(month);
  let daysLeft = 0;
  if (monthOf(today) === month) daysLeft = total - Number(today.slice(8, 10)) + 1; // búgin de kiredi
  else if (month > monthOf(today)) daysLeft = total;
  const avail = report.remaining > 0n ? report.remaining : 0n;
  const perDay = daysLeft > 0 ? avail / BigInt(daysLeft) : 0n;
  return { spentPct10, daysLeft, perDay };
}
