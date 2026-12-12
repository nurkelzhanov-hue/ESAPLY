import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseAmount as P, presetPlan, planSum, validatePlan, planReport, yearlyReport, dailyBreakdown, daysInMonth,
  reserveFund, spendingPace, childGoal, freedomNumber, debtPlan, pyramidLevel, wheelColor, wheelAverage10, goalsSummary,
  validateTools, DEFAULT_TOOLS, DEFAULT_SETTINGS, validateSettings, PLAN_KEYS, PLAN_PRESETS, parsePercent,
} from '../js/calc.js';
import { Store, memoryBackend } from '../js/store.js';

const tx = (type, category, amount, date) => ({ id: date + category + amount, type, category, amount, date, note: '' });
const S = { ...DEFAULT_SETTINGS };

test('barlıq úlgilerdiń jıyındısı 100 %', () => {
  for (const n of Object.keys(PLAN_PRESETS)) {
    assert.equal(planSum(presetPlan(n).pcts), 10000n, n);
    assert.deepEqual(validatePlan(presetPlan(n)), []);
  }
  assert.equal(PLAN_KEYS.length, 6);
});

test('plan tekseriwi: jıyındı 100 emes, qáte procent', () => {
  const p = presetPlan('family'); p.pcts.save = '11';
  assert.deepEqual(validatePlan(p), ['error_plan_sum']);
  p.pcts.save = 'abc';
  assert.deepEqual(validatePlan(p), ['error_percent']);
  assert.deepEqual(validatePlan({ preset: 'x', pcts: {} }), ['error_generic']);
  assert.deepEqual(validateSettings({ ...S, plan: presetPlan('r702010') }), []);
  assert.notDeepEqual(validateSettings({ ...S, plan: { preset: 'custom', pcts: {} } }), []);
});

test('4 esap úlgisi: 10 mln dáramattan 1/5/2/1/1 mln (PDF mısalı)', () => {
  const txs = [tx('income', 'salary', '10000000', '2026-05-01'), tx('expense', 'daily', '1500000', '2026-05-02'),
    tx('expense', 'home', '2000000', '2026-05-03'), tx('expense', 'credit', '2500000', '2026-05-04'),
    tx('expense', 'growth', '400000', '2026-05-05'), tx('expense', 'charity', '300000', '2026-05-06')];
  const r = planReport(txs, presetPlan('family'), '2026-05');
  const by = Object.fromEntries(r.rows.map((x) => [x.key, x]));
  assert.equal(by.save.planned, P('1000000'));
  assert.equal(by.needs.planned, P('5000000'));
  assert.equal(by.debt.planned, P('2000000'));
  assert.equal(by.growth.planned, P('1000000'));
  assert.equal(by.life.planned, P('1000000'));
  assert.equal(by.save.actual, null);
  assert.equal(by.needs.actual, P('3500000'));
  assert.equal(by.debt.actual, P('2500000'));
  assert.equal(by.debt.over, true);
  assert.equal(by.growth.over, false);
  assert.equal(by.life.actual, P('300000'));
  assert.equal(r.debtShare10, 250n);
  assert.equal(r.debtWarn, false);
});

test('qarız dáramattıń 30 % ınan artsa eskertiledi', () => {
  const txs = [tx('income', 'salary', '1000000', '2026-05-01'), tx('expense', 'credit', '310000', '2026-05-02')];
  assert.equal(planReport(txs, presetPlan('family'), '2026-05').debtWarn, true);
  const ok = [tx('income', 'salary', '1000000', '2026-05-01'), tx('expense', 'credit', '300000', '2026-05-02')];
  assert.equal(planReport(ok, presetPlan('family'), '2026-05').debtWarn, false);
  assert.equal(planReport([], presetPlan('family'), '2026-05').debtWarn, false);
});

test('70-20-10: investiciya hám jıynaw bólek', () => {
  const r = planReport([], presetPlan('r702010'), '2026-05', P('5000000'));
  const by = Object.fromEntries(r.rows.map((x) => [x.key, x.planned]));
  assert.equal(by.invest, P('500000'));
  assert.equal(by.needs, P('3500000'));
});

test('jıllıq esabat: ay boyınsha, jıllıq jıyındı, ortasha', () => {
  const txs = [
    tx('income', 'salary', '1000', '2026-01-05'), tx('expense', 'daily', '300', '2026-01-06'),
    tx('income', 'salary', '2000', '2026-03-05'), tx('expense', 'home', '500', '2026-03-06'), tx('expense', 'growth', '100', '2026-03-07'),
    tx('expense', 'daily', '999', '2025-12-31'), tx('expense', 'daily', '999', '2027-01-01'),
  ];
  const y = yearlyReport(txs, S, 2026);
  assert.equal(y.months.length, 12);
  assert.equal(y.income, P('3000'));
  assert.equal(y.expense, P('900'));
  assert.equal(y.savings, P('300')); // yanvar 100 + mart 200
  assert.equal(y.remaining, P('1800'));
  assert.equal(y.activeMonths, 2);
  assert.equal(y.avgExpense, P('450'));
  assert.equal(y.topMonth, '2026-03');
  assert.equal(y.buckets.needs, P('800'));
  assert.equal(y.buckets.growth, P('100'));
  assert.equal(y.count, 5);
  assert.equal(y.categories[0].cat, 'daily');
  const empty = yearlyReport([], S, 2026);
  assert.equal(empty.avgExpense, 0n);
  assert.equal(empty.topMonth, null);
});

test('kúnlik kórinis: kúnler, ortasha, jılına shama', () => {
  const txs = [tx('expense', 'daily', '30', '2026-02-03'), tx('expense', 'daily', '10', '2026-02-03'),
    tx('expense', 'home', '60', '2026-02-10'), tx('income', 'salary', '999', '2026-02-10')];
  assert.equal(daysInMonth('2026-02'), 28);
  assert.equal(daysInMonth('2024-02'), 29);
  const d = dailyBreakdown(txs, '2026-02');
  assert.equal(d.days.length, 2);
  assert.equal(d.days[0].amount, P('40'));
  assert.equal(d.topDay.date, '2026-02-10');
  assert.equal(d.total, P('100'));
  assert.equal(d.avgPerDay, P('3.57'));
  assert.equal(d.dailyYearEstimate, P('480'));
  assert.equal(dailyBreakdown([], '2026-02').topDay, null);
});

test('jumsaw tempi: procent hám kúnine summa', () => {
  const r = { income: P('3000000'), expense: P('1000000'), remaining: P('1700000') };
  const p = spendingPace(r, '2026-12', '2026-12-12');
  assert.equal(p.spentPct10, 333n);
  assert.equal(p.daysLeft, 20); // 12..31
  assert.equal(p.perDay, P('85000'));
  assert.equal(spendingPace(r, '2026-11', '2026-12-12').daysLeft, 0);
  assert.equal(spendingPace(r, '2027-01', '2026-12-12').daysLeft, 31);
  const neg = spendingPace({ income: P('100'), expense: P('300'), remaining: P('-200') }, '2026-12', '2026-12-31');
  assert.equal(neg.perDay, 0n); assert.equal(neg.daysLeft, 1);
  assert.equal(spendingPace({ income: 0n, expense: 0n, remaining: 0n }, '2026-12', '2026-12-12').spentPct10, 0n);
});

test('zaxira qor: 1/3/6 ay', () => {
  const r = reserveFund(P('3000000'), P('4500000'));
  assert.deepEqual(r.targets.map((x) => x.reached), [true, false, false]);
  assert.equal(r.next.months, 3);
  assert.equal(r.remaining, P('4500000'));
  assert.equal(r.covered10, 15n);
  assert.equal(r.pct10, 250n);
  const full = reserveFund(P('100'), P('600'));
  assert.equal(full.next, null); assert.equal(full.pct10, 1000n);
  const z = reserveFund(0n, P('5'));
  assert.equal(z.covered10, 0n); assert.equal(z.next.months, 1);
});

test('perzent keleshegi: 60 mln / 10 jıl = 500 000', () => {
  assert.deepEqual(childGoal(P('60000000'), 10), { months: 120, monthly: P('500000') });
  assert.equal(childGoal(P('100'), 1).monthly, P('8.34')); // joqarıǵa yuvarlaw
  assert.equal(childGoal(0n, 5), null);
  assert.equal(childGoal(P('100'), 0), null);
  assert.equal(childGoal(P('100'), 2.5), null);
});

test('erkinlik sanı', () => {
  const f = freedomNumber(P('5000000'), P('1000000'), parsePercent('4'));
  assert.equal(f.capital, P('1500000000')); // 60 mln / 0,04
  assert.equal(f.rule4, P('1500000000'));
  assert.equal(f.share10, 200n);
  assert.equal(f.gapMonthly, P('4000000'));
  assert.equal(f.free, false);
  assert.equal(freedomNumber(P('100'), P('100'), parsePercent('8')).free, true);
  assert.equal(freedomNumber(0n, 0n, 400n), null);
  assert.equal(freedomNumber(P('100'), 0n, 0n), null);
});

const D = (name, amount, rate, monthly) => ({ name, amount: P(amount), rate: parsePercent(rate), monthly: P(monthly) });

test('qarız: procentsiz bir qarız', () => {
  const r = debtPlan([D('A', '1000', '0', '100')], { income: P('1000') });
  assert.equal(r.plan.months, 10);
  assert.equal(r.plan.totalInterest, 0n);
  assert.equal(r.plan.totalPaid, P('1000'));
  assert.equal(r.share10, 100n);
  assert.equal(r.warn, false);
});

test('qarız: snowball kishisinen, avalanche joqarı procenttan baslaydı', () => {
  const debts = [D('Úlken', '5000', '10', '100'), D('Kishi', '500', '30', '50')];
  const sn = debtPlan(debts, { method: 'snowball', extra: P('50') });
  assert.equal(sn.plan.order[0].name, 'Kishi');
  const av = debtPlan(debts, { method: 'avalanche', extra: P('50') });
  assert.equal(av.plan.order[0].name, 'Kishi'); // joqarı procent kishi qarızda da
  const debts2 = [D('Úlken', '5000', '40', '100'), D('Kishi', '500', '5', '50')];
  const av2 = debtPlan(debts2, { method: 'avalanche', extra: P('200') });
  const sn2 = debtPlan(debts2, { method: 'snowball', extra: P('200') });
  assert.equal(sn2.plan.order[0].name, 'Kishi');
  assert.ok(av2.plan.totalInterest <= sn2.plan.totalInterest);
  assert.ok(sn.plan.months < sn.minOnly.months, 'qosımsha tóleme tezirek');
});

test('qarız: tólem procentten kem bolsa hesh qashan jabılmaydı', () => {
  const r = debtPlan([D('A', '100000', '100', '1000')], {});
  assert.equal(r.plan.months, null);
  assert.equal(r.plan.finished, false);
});

test('qarız: tólem dáramattıń 30 % ınan artsa eskertiw', () => {
  const r = debtPlan([D('A', '1000', '0', '400')], { income: P('1000') });
  assert.equal(r.warn, true);
});

test('piramida basqıshı', () => {
  const base = { remaining: 1n, debtWarn: false, reserveMonths10: 60n, savingsPct10: 100n, passive: 0n, needs: 100n, expense: 200n };
  assert.equal(pyramidLevel({ ...base, remaining: -1n }), 1);
  assert.equal(pyramidLevel({ ...base, debtWarn: true }), 1);
  assert.equal(pyramidLevel({ ...base, reserveMonths10: 29n }), 2);
  assert.equal(pyramidLevel({ ...base, savingsPct10: 99n }), 3);
  assert.equal(pyramidLevel(base), 4);
  assert.equal(pyramidLevel({ ...base, passive: 50n }), 5);
  assert.equal(pyramidLevel({ ...base, passive: 100n }), 6);
  assert.equal(pyramidLevel({ ...base, passive: 200n }), 7);
});

test('ómir tegereshi: reńler hám ortasha', () => {
  assert.deepEqual([0, 1, 4, 5, 7, 8, 10].map(wheelColor), ['none', 'red', 'red', 'yellow', 'yellow', 'green', 'green']);
  assert.equal(wheelAverage10([0, 0, 0, 0, 0, 0, 0, 0]), 0);
  assert.equal(wheelAverage10([8, 5, 0, 0, 0, 0, 0, 0]), 65);
});

test('maqsetler jıyındısı', () => {
  const g = [{ budget: '2500', progress: 50, done: false }, { budget: '300', progress: 0, done: true }];
  const s = goalsSummary(g);
  assert.equal(s.budget, P('2800')); assert.equal(s.done, 1); assert.equal(s.progress, 75);
  assert.deepEqual(goalsSummary([]), { count: 0, budget: 0n, done: 0, progress: 0 });
});

test('validateTools', () => {
  const ok = structuredClone(DEFAULT_TOOLS);
  assert.deepEqual(validateTools(ok).errors, []);
  const bad = structuredClone(ok); bad.child.years = '0';
  assert.deepEqual(validateTools(bad).errors, ['error_years']);
  const bad2 = structuredClone(ok); bad2.freedom.yield = '0';
  assert.deepEqual(validateTools(bad2).errors, ['error_yield']);
  const bad3 = structuredClone(ok); bad3.wheel = [11, 0, 0, 0, 0, 0, 0, 0];
  assert.deepEqual(validateTools(bad3).errors, ['error_generic']);
  const bad4 = structuredClone(ok); bad4.debts = [{ name: '', amount: '0', monthly: '1', rate: '5' }];
  assert.ok(validateTools(bad4).errors.includes('error_name'));
  assert.ok(validateTools(bad4).errors.includes('error_amount'));
  const many = structuredClone(ok);
  many.goals = Array.from({ length: 13 }, () => ({ title: 'a', area: 'personal', abc: 'A', budget: '0', month: '', progress: 0, done: false }));
  assert.deepEqual(validateTools(many).errors, ['error_too_many']);
  const big = structuredClone(ok);
  big.goals = Array.from({ length: 12 }, () => ({ title: 'x'.repeat(60), area: 'personal', abc: 'A', budget: '1000000', month: 5, progress: 10, done: false }));
  big.debts = Array.from({ length: 8 }, () => ({ name: 'y'.repeat(30), amount: '1000000', monthly: '100000', rate: '12.5' }));
  // eń úlken mümkin maǵlıwmat CloudStorage shegine (4096) sıyadı
  assert.deepEqual(validateTools(big).errors, []);
  assert.ok(JSON.stringify(big).length < 3800);
});

test('store: qurallar saqlanadı, qayta júklenedi, qáte bolsa qaytadı', async () => {
  const be = memoryBackend();
  const a = await new Store(be).load();
  assert.deepEqual(a.tools, DEFAULT_TOOLS);
  const t = structuredClone(DEFAULT_TOOLS); t.child = { sum: '60000000', years: '10' }; t.wheel = [8, 3, 5, 0, 0, 0, 0, 0];
  assert.ok((await a.saveTools({ child: t.child, wheel: t.wheel })).tools);
  const b = await new Store(be).load();
  assert.equal(b.tools.child.sum, '60000000');
  assert.deepEqual(b.tools.wheel, [8, 3, 5, 0, 0, 0, 0, 0]);
  assert.deepEqual((await b.saveTools({ child: { sum: '1', years: '99' } })).errors, ['error_years']);
  assert.equal(b.tools.child.years, '10');
  const failing = { ...memoryBackend(), set: async () => { throw new Error('x'); } };
  const c = await new Store(failing).load();
  await assert.rejects(c.saveTools({ child: { sum: '5', years: '2' } }));
  assert.equal(c.tools.child.sum, '0');
});

test('store: plan sazlamada saqlanadı, eski maǵlıwmat plansız júkleniwi múmkin', async () => {
  const be = memoryBackend();
  const a = await new Store(be).load();
  assert.equal(a.settings.plan, null);
  assert.ok((await a.saveSettings({ plan: presetPlan('r503020') })).settings);
  assert.equal((await new Store(be).load()).settings.plan.preset, 'r503020');
  assert.ok((await a.saveSettings({ plan: { preset: 'custom', pcts: { save: '1' } } })).errors);
  await be.set('settings', JSON.stringify({ savingsMode: 'percent', savingsPercent: '5', savingsAmount: '0', monthlyCredit: '0', script: 'latn' }));
  assert.equal((await new Store(be).load()).settings.plan, null);
});
