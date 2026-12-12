// Jańa múmkinshilikler: bólistiriw, jıllıq esabat, kúnlik kórinis, qurallar. Isletiw: node tests/e2e-tools.cjs [shot-papka]
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const URL = process.env.URL || 'http://127.0.0.1:8765/index.html';
const shots = process.argv[2];
if (shots) fs.mkdirSync(shots, { recursive: true });
const norm = (s) => s.replace(/[  ]/g, ' ').replace(/\s+/g, ' ').trim();

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/telegram\.org|ERR_|Failed to load resource/.test(m.text())) problems.push('console: ' + m.text()); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  const shot = async (n) => { if (shots) await page.screenshot({ path: `${shots}/${n}.png` }); };
  const text = async (sel) => norm(await page.locator(sel).first().innerText());
  const nav = (v) => page.click(`#nav button[data-view="${v}"]`);
  const addTx = async (type, cat, amount) => {
    await nav('add');
    await page.click(`[data-act="type"][data-t="${type}"]`);
    await page.click(`[data-act="cat"][data-c="${cat}"]`);
    await page.fill('#f-amount', amount);
    await page.click('#txform button[type=submit]');
  };
  const noHScroll = async (label) => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'gorizontal scroll: ' + label);

  await page.goto(URL);
  await page.waitForSelector('#splash', { state: 'detached', timeout: 6000 });

  await addTx('income', 'salary', '10000000');
  await addTx('expense', 'daily', '1500000');
  await addTx('expense', 'home', '2000000');
  await addTx('expense', 'credit', '2500000');
  await addTx('expense', 'growth', '400000');
  await addTx('expense', 'charity', '300000');

  // ---- jumsaw tempi
  assert.match(await text('[data-testid=pace-pct]'), /^67,0%$/);
  assert.match(await text('[data-testid=pace-day]'), /UZS$/);

  // ---- bólistiriw
  await page.click('[data-act="go"][data-view="plan"]');
  await page.click('[data-act="preset"][data-n="r702010"]');
  assert.match(await text('[data-testid=plan-invest]'), /1 000 000/);
  assert.match(await text('[data-testid=plan-needs]'), /7 000 000/);
  assert.match(await text('[data-testid=plan-sum]'), /100,0%/);
  await shot('20-plan');
  await noHScroll('plan');
  // óz procent: jıyındı 100 emes bolsa qáte
  await page.click('[data-act="preset"][data-n="custom"]');
  await page.fill('#pl-save', '15');
  assert.match(await page.locator('#plan-preview .warn').first().innerText(), /100 bolıwı kerek/);
  await page.click('#planform button[type=submit]');
  assert.match(await text('.errors'), /100 bolıwı kerek/);
  // 4 esap: qarız 25 % > 20 % reje, qarız 30 % dan artpaydı
  await page.click('[data-act="preset"][data-n="family"]');
  assert.match(await page.locator('[data-testid=plan-debt]').first().innerText(), /Rejeden artıq/);
  assert.equal(await page.locator('#plan-preview .warn').count(), 0);
  assert.match(await text('[data-testid=plan-growth]'), /1 000 000/);
  await page.click('[data-act="preset"][data-n="r702010"]');
  await page.click('#planform button[type=submit]');
  await page.waitForTimeout(100);
  await nav('home');
  assert.match(await text('[data-testid=home-invest]'), /^1 000 000 UZS$/);
  assert.match(await text('[data-testid=savings]'), /^2 000 000 UZS$/); // jıynaw 10 + investiciya 10
  assert.match(await text('[data-testid=home-growth]'), /^0 UZS$/);
  await shot('21-home-plan');

  // ---- esabat: kúnlik hám jıllıq
  await nav('report');
  assert.match(await text('[data-testid=daily]'), /Kúnine ortasha shıǵın/);
  assert.match(await text('[data-testid=daily-year]'), /18 000 000/); // 1 500 000 x 12
  await shot('22-report-daily');
  await page.click('[data-act="period"][data-p="year"]');
  const yr = await text('[data-testid=year-report]');
  assert.match(yr, /Jıllıq dáramat 10 000 000 UZS/);
  assert.match(yr, /Jıllıq shıǵın 6 700 000 UZS/);
  assert.match(yr, /Ayına ortasha shıǵın 6 700 000 UZS/);
  assert.match(await text('[data-testid=year-table]'), /Dekabr/);
  await shot('23-report-year');
  await noHScroll('year');
  await page.click('[data-act="year-prev"]');
  assert.match(await page.locator('.empty').first().innerText(), /Bul jılda jazıw joq/);
  await page.click('[data-act="year-next"]');

  // ---- qurallar
  await nav('home');
  await page.click('[data-act="go"][data-view="tools"]');
  await shot('24-tools');
  assert.equal(await page.locator('[data-testid^=tool-]').count() >= 7, true);

  // qor
  await page.click('[data-testid=tool-reserve]');
  await page.click('[data-act="reserve-fill"]');
  assert.equal(await page.inputValue('#d-reserve-needs'), '3500000'); // 1,5 + 2,0 mln
  await page.fill('#d-reserve-saved', '5250000');
  assert.match(await text('[data-testid=reserve-covered]'), /1,5 ay/);
  await shot('25-reserve');
  await page.click('#toolform button[type=submit]');
  await page.waitForTimeout(100);

  // perzent keleshegi
  await page.click('[data-act="go"][data-view="tools"]');
  await page.click('[data-testid=tool-child]');
  await page.fill('#d-child-sum', '60000000');
  await page.fill('#d-child-years', '10');
  assert.match(await text('[data-testid=child-monthly]'), /^500 000 UZS$/);
  await page.fill('#d-child-years', '0');
  assert.match(await text('#tool-result'), /1 den 60/);
  await page.fill('#d-child-years', '10');
  await page.click('#toolform button[type=submit]');
  await page.waitForTimeout(100);

  // erkinlik sanı
  await page.click('[data-act="go"][data-view="tools"]');
  await page.click('[data-testid=tool-freedom]');
  await page.fill('#d-freedom-expense', '5000000');
  await page.fill('#d-freedom-passive', '1000000');
  assert.match(await text('[data-testid=freedom-capital]'), /^1 500 000 000 UZS$/);
  await page.fill('#d-freedom-yield', '0');
  assert.match(await text('#tool-result'), /0 den úlken/);
  await page.fill('#d-freedom-yield', '4');
  await page.click('#toolform button[type=submit]');
  await page.waitForTimeout(100);

  // qarız
  await page.click('[data-act="go"][data-view="tools"]');
  await page.click('[data-testid=tool-debt]');
  await page.click('[data-act="debt-add"]');
  assert.match(await text('.errors'), /Atın jazıń/);
  await page.fill('#d-debt-name', 'Bank');
  await page.fill('#d-debt-amount', '1000000');
  await page.fill('#d-debt-rate', '0');
  await page.fill('#d-debt-monthly', '100000');
  await page.click('[data-act="debt-add"]');
  assert.match(await text('[data-testid=debt-list]'), /Bank/);
  assert.match(await text('[data-testid=debt-months]'), /^10 ay$/);
  await page.fill('#d-debt-extra', '100000');
  assert.match(await text('[data-testid=debt-months]'), /^5 ay$/);
  await shot('26-debt');
  await noHScroll('debt');

  // maqsetler
  await page.click('[data-act="go"][data-view="tools"]');
  await page.click('[data-testid=tool-goals]');
  await page.click('[data-act="goal-add"]');
  assert.match(await text('.errors'), /Atın jazıń/);
  await page.fill('#d-goal-title', 'Turkiyaǵa sayaxat');
  await page.fill('#d-goal-budget', '25000000');
  await page.selectOption('#d-goal-month', '7');
  await page.click('[data-act="goal-abc"][data-a="A"]');
  await page.click('[data-act="goal-add"]');
  assert.match(await text('[data-testid=goal]'), /Turkiyaǵa sayaxat/);
  assert.match(await text('[data-testid=goal]'), /Iyul/);
  await page.click('[data-act="goal-step"][data-d="10"]');
  await page.click('[data-act="goal-step"][data-d="10"]');
  assert.match(await text('[data-testid=goal-avg]'), /^20%$/);
  await page.click('[data-act="goal-done"]');
  assert.match(await text('[data-testid=goal-avg]'), /^100%$/);
  await shot('27-goals');
  await noHScroll('goals');

  // ómir balansı
  await page.click('[data-act="go"][data-view="tools"]');
  await page.click('[data-testid=tool-wheel]');
  for (let i = 0; i < 8; i++) await page.click('[data-testid=wheel-health] [data-act="wheel-step"][data-d="1"]');
  await page.click('[data-testid=wheel-money] [data-act="wheel-step"][data-d="1"]');
  await page.click('[data-testid=wheel-money] [data-act="wheel-step"][data-d="1"]');
  assert.equal(await page.locator('[data-testid=wheel-health] .c-green').count(), 1);
  assert.equal(await page.locator('[data-testid=wheel-money] .c-red').count(), 1);
  assert.match(await text('[data-testid=wheel-avg]'), /^5,0$/);
  await shot('28-wheel');
  await noHScroll('wheel');

  // basqısh
  await page.click('[data-act="go"][data-view="tools"]');
  await page.click('[data-testid=tool-level]');
  const lvl = await text('[data-testid=level]');
  assert.match(lvl, /^[1-7]\. /);
  await shot('29-level');

  // saqlanıw: qayta júklegennen keyin
  await page.reload();
  await page.waitForSelector('#splash', { state: 'detached', timeout: 6000 });
  await page.click('[data-act="go"][data-view="tools"]');
  await page.click('[data-testid=tool-goals]');
  assert.match(await text('[data-testid=goal-avg]'), /^100%$/);
  await page.click('[data-act="go"][data-view="tools"]');
  await page.click('[data-testid=tool-wheel]');
  assert.match(await text('[data-testid=wheel-avg]'), /^5,0$/);
  await nav('home');
  assert.match(await text('[data-testid=home-invest]'), /^1 000 000 UZS$/);

  // kirill
  await nav('settings');
  await page.click('[data-act="script"][data-s="cyrl"]');
  await page.click('#nav button[data-view="home"]');
  await page.click('[data-act="go"][data-view="plan"]');
  const cy = await text('#app');
  assert.match(cy, /Инвестиция/);
  assert.doesNotMatch(cy, /Bólistiriw|Investiciya/);
  await shot('30-plan-cyrl');
  await noHScroll('plan cyrl');
  await page.click('#nav button[data-view="report"]');
  await page.click('[data-act="period"][data-p="year"]');
  await shot('31-year-cyrl');
  await noHScroll('year cyrl');

  assert.deepEqual(problems, []);
  await browser.close();
  console.log('E2E (jańa): bárshe tekseriwler ótti');
})().catch((e) => { console.error(e); process.exit(1); });
