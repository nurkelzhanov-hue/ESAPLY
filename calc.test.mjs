import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseAmount, formatMoney, parsePercent, isValidDate, shiftMonth, todayTashkent,
  validateTx, savingsAllocation, monthlyReport, formatPct10, centsToString, validateSettings, DEFAULT_SETTINGS,
} from '../js/calc.js';

const S = (o = {}) => ({ ...DEFAULT_SETTINGS, ...o });
const tx = (type, category, amount, date, id = Math.random()) => ({ id, type, category, amount, date, note: '' });

test('parseAmount: durıs hám qáte mánisler', () => {
  assert.equal(parseAmount('1 250 000,50'), 125000050n);
  assert.equal(parseAmount('100'), 10000n);
  assert.equal(parseAmount('0,5'), 50n);
  assert.equal(parseAmount('0'), null);        // nol ruxsat joq
  assert.equal(parseAmount('-5'), null);       // teris ruxsat joq
  assert.equal(parseAmount('abc'), null);
  assert.equal(parseAmount('1.234'), null);    // 3 onlıq belgi
  assert.equal(parseAmount(''), null);
  assert.equal(parseAmount('0', { allowZero: true }), 0n);
  assert.equal(parseAmount('9'.repeat(13)), null); // numeric(14,2) shegarası
  assert.equal(parseAmount('9'.repeat(12)), BigInt('9'.repeat(12)) * 100n);
});

test('formatMoney hám centsToString', () => {
  assert.equal(formatMoney(524000000n), '5 240 000');
  assert.equal(formatMoney(125000050n), '1 250 000,50');
  assert.equal(formatMoney(-150000n), '−1 500');
  assert.equal(formatMoney(0n), '0');
  assert.equal(centsToString(125000050n), '1250000.50');
  assert.equal(centsToString(10000n), '100');
});

test('float qáteleri bolmaydı: 0.1 + 0.2', () => {
  const txs = [tx('income', 'salary', '0.10', '2026-12-01'), tx('income', 'other_income', '0.20', '2026-12-02')];
  const r = monthlyReport(txs, S({ savingsPercent: '0' }), '2026-12');
  assert.equal(r.income, 30n);
});

test('parsePercent', () => {
  assert.equal(parsePercent('10'), 1000n);
  assert.equal(parsePercent('12,5'), 1250n);
  assert.equal(parsePercent('100'), 10000n);
  assert.equal(parsePercent('100.01'), null);
  assert.equal(parsePercent('-1'), null);
  assert.equal(parsePercent('x'), null);
});

test('isValidDate / shiftMonth / todayTashkent', () => {
  assert.ok(isValidDate('2026-12-31'));
  assert.ok(!isValidDate('2026-02-30'));
  assert.ok(!isValidDate('2026-13-01'));
  assert.ok(!isValidDate('26-1-1'));
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.equal(shiftMonth('2026-05', -17), '2024-12');
  // 2026-12-31 20:00 UTC = 2027-01-01 01:00 Tashkent (UTC+5)
  assert.equal(todayTashkent(new Date('2026-12-31T20:00:00Z')), '2027-01-01');
  assert.equal(todayTashkent(new Date('2026-12-31T18:59:00Z')), '2026-12-31');
});

test('validateTx: kategoriya tip penen sáykes bolıwı', () => {
  const ok = validateTx({ type: 'expense', category: 'daily', amount: '50 000', date: '2026-12-11', note: ' nan ' });
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.value.amount, '50000');
  assert.equal(ok.value.note, 'nan');
  assert.deepEqual(validateTx({ type: 'income', category: 'daily', amount: '1', date: '2026-12-11' }).errors, ['error_category']);
  assert.deepEqual(validateTx({ type: 'expense', category: 'salary', amount: '1', date: '2026-12-11' }).errors, ['error_category']);
  assert.ok(validateTx({ type: 'expense', category: 'home', amount: '0', date: '2026-12-11' }).errors.includes('error_amount'));
  assert.ok(validateTx({ type: 'expense', category: 'home', amount: '-10', date: '2026-12-11' }).errors.includes('error_amount'));
  assert.ok(validateTx({ type: 'expense', category: 'home', amount: '10', date: '2026-02-31' }).errors.includes('error_date'));
  assert.ok(validateTx({ type: 'expense', category: 'home', amount: '10', date: '2026-12-11', note: 'x'.repeat(201) }).errors.includes('error_note'));
  assert.ok(validateTx({ type: 'bad', category: 'home', amount: '10', date: '2026-12-11' }).errors.includes('error_category'));
});

test('jıynaw: procent hám turaqlı summa', () => {
  const income = parseAmount('5000000');
  assert.deepEqual(savingsAllocation(S({ savingsPercent: '10' }), income), { planned: 50000000n, effective: 50000000n, exceeds: false });
  assert.equal(savingsAllocation(S({ savingsPercent: '12,5' }), income).planned, 62500000n);
  const fixed = savingsAllocation(S({ savingsMode: 'fixed', savingsAmount: '300 000' }), income);
  assert.equal(fixed.planned, 30000000n);
  // daramattan artıq turaqlı summa: effective daramatqa shekleniwi, exceeds=true
  const big = savingsAllocation(S({ savingsMode: 'fixed', savingsAmount: '9 000 000' }), income);
  assert.equal(big.exceeds, true);
  assert.equal(big.effective, income);
  // daramat joq: procent = 0
  assert.equal(savingsAllocation(S(), 0n).planned, 0n);
});

test('aylıq esabat: shegaralar, kredit, qaldıq', () => {
  const txs = [
    tx('income', 'salary', '5000000', '2026-12-01'),
    tx('income', 'other_income', '500000', '2026-12-31'),
    tx('income', 'salary', '9999999', '2026-11-30'),   // basqa ay
    tx('income', 'salary', '9999999', '2027-01-01'),   // basqa ay
    tx('expense', 'daily', '800000', '2026-12-05'),
    tx('expense', 'home', '1200000', '2026-12-10'),
    tx('expense', 'credit', '700000', '2026-12-15'),
    tx('expense', 'events', '300000', '2026-12-20'),
    tx('expense', 'credit', '1', '2026-11-15'),        // basqa ay
  ];
  const r = monthlyReport(txs, S({ savingsPercent: '10', monthlyCredit: '900000' }), '2026-12');
  assert.equal(r.income, 550000000n);
  assert.equal(r.expense, 300000000n);
  assert.equal(r.creditPaid, 70000000n);          // tek haqıyqıy tólem
  assert.equal(r.creditPlanned, 90000000n);       // reje bólek, tólem sanalmaydı
  assert.equal(r.savings, 55000000n);
  assert.equal(r.remaining, 550000000n - 300000000n - 55000000n);
  assert.equal(r.negative, false);
  assert.equal(r.count, 6);
  assert.deepEqual(r.categories.map((c) => c.cat), ['daily', 'home', 'credit', 'events']);
  // 800000 / 3000000 = 26.7 %
  assert.equal(formatPct10(r.categories[0].pct10), '26,7');
  assert.equal(r.categories.reduce((a, c) => a + c.pct10, 0n) >= 998n, true);
});

test('kredit reje tólem esaplanbaydı, tólem bolmasa creditPaid = 0', () => {
  const r = monthlyReport([tx('income', 'salary', '1000', '2026-12-01')], S({ monthlyCredit: '500' }), '2026-12');
  assert.equal(r.creditPaid, 0n);
  assert.equal(r.creditPlanned, 50000n);
  assert.equal(r.expense, 0n);
});

test('teris qaldıq belgilenedi, turaqlı jıynaw daramattan aspaydı', () => {
  const txs = [tx('income', 'salary', '1000000', '2026-12-01'), tx('expense', 'daily', '1200000', '2026-12-02')];
  const r = monthlyReport(txs, S({ savingsMode: 'fixed', savingsAmount: '5000000' }), '2026-12');
  assert.equal(r.savingsExceeds, true);
  assert.equal(r.savings, 100000000n);
  assert.equal(r.negative, true);
  assert.equal(r.remaining, 100000000n - 120000000n - 100000000n);
});

test('bos ay', () => {
  const r = monthlyReport([], S(), '2026-12');
  assert.equal(r.count, 0);
  assert.equal(r.income, 0n);
  assert.equal(r.remaining, 0n);
  assert.deepEqual(r.categories, []);
});

test('jazıwdı ózgertiw/óshiriw esabatqa tásir etedi', () => {
  let txs = [tx('income', 'salary', '1000', '2026-12-01', 'a'), tx('expense', 'daily', '300', '2026-12-02', 'b')];
  const st = S({ savingsPercent: '0' });
  assert.equal(monthlyReport(txs, st, '2026-12').remaining, 70000n);
  txs = txs.map((t) => (t.id === 'b' ? { ...t, amount: '100' } : t));      // ózgertiw
  assert.equal(monthlyReport(txs, st, '2026-12').remaining, 90000n);
  txs = txs.filter((t) => t.id !== 'b');                                   // óshiriw
  assert.equal(monthlyReport(txs, st, '2026-12').remaining, 100000n);
});

test('validateSettings', () => {
  assert.deepEqual(validateSettings(DEFAULT_SETTINGS), []);
  assert.ok(validateSettings({ ...DEFAULT_SETTINGS, savingsPercent: '101' }).includes('error_percent'));
  assert.ok(validateSettings({ ...DEFAULT_SETTINGS, savingsAmount: '-1' }).includes('error_amount_zero'));
  assert.ok(validateSettings({ ...DEFAULT_SETTINGS, monthlyCredit: 'x' }).includes('error_credit'));
});
