// ESAPLY: esap-kitap logikası. Barlıq summalar BigInt (tiyin = summa x 100) menen esaplanadı,
// sol sebepli float qáteleri bolmaydı.

export const INCOME_CATS = ['salary', 'other_income'];
export const EXPENSE_CATS = ['daily', 'home', 'credit', 'events', 'other'];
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
function pct10(part, total) {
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
  savingsMode: 'percent', savingsPercent: '10', savingsAmount: '0', monthlyCredit: '0', script: 'latn',
});

export function validateSettings(s) {
  const errors = [];
  if (!['percent', 'fixed'].includes(s.savingsMode)) errors.push('error_generic');
  if (parsePercent(s.savingsPercent) === null) errors.push('error_percent');
  if (parseAmount(s.savingsAmount, { allowZero: true }) === null) errors.push('error_amount_zero');
  if (parseAmount(s.monthlyCredit, { allowZero: true }) === null) errors.push('error_credit');
  if (!['latn', 'cyrl'].includes(s.script)) errors.push('error_generic');
  return errors;
}
