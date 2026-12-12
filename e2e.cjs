// Brauzerde tolıq tekseriw (Playwright). Isletiw: node tests/e2e.cjs [shot-papka]
// Aldın: python3 -m http.server 8765 (joba papkasında)
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const URL = process.env.URL || 'http://127.0.0.1:8765/index.html';
const shots = process.argv[2];
if (shots) fs.mkdirSync(shots, { recursive: true });

const norm = (s) => s.replace(/[  ]/g, ' ').replace(/\s+/g, ' ').trim();
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const problems = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/telegram\.org|ERR_(NAME|INTERNET|CONNECTION|TUNNEL|FAILED)|Failed to load resource/.test(m.text())) problems.push('console: ' + m.text()); });
  page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
  const shot = async (name) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png` }); };
  const text = async (sel) => norm(await page.locator(sel).first().innerText());
  const nav = (v) => page.click(`#nav button[data-view="${v}"]`);
  const addTx = async (type, cat, amount, note) => {
    await nav('add');
    await page.click(`[data-act="type"][data-t="${type}"]`);
    if (cat) await page.click(`[data-act="cat"][data-c="${cat}"]`);
    await page.fill('#f-amount', amount);
    if (note) await page.fill('#f-note', note);
    await page.click('#txform button[type=submit]');
  };

  await page.goto(URL);
  await page.waitForTimeout(400);
  await shot('01-splash');
  await page.waitForSelector('#splash', { state: 'detached', timeout: 6000 });

  // bos ay
  await shot('02-home-empty');
  assert.match(await text('[data-testid=balance]'), /^0 UZS$/);
  assert.match(await page.locator('.empty').first().innerText(), /Bul ayda jazıw joq/);
  assert.match(await text('#nav'), /Bas bet Operaciyalar Qosıw Esabat Sazlamalar/);

  // validaciya: nol summa
  await nav('add');
  await page.fill('#f-amount', '0');
  await page.click('#txform button[type=submit]');
  assert.match(await text('.errors'), /Summa nolden úlken bolıwı kerek/);
  await page.fill('#f-amount', '-5');
  await page.click('#txform button[type=submit]');
  assert.match(await text('.errors'), /Summa nolden/);
  await shot('03-add-error');

  // dáramat hám shıǵınlar
  await addTx('income', 'salary', '5 000 000', 'Dekabr aylıǵı');
  assert.match(await text('[data-testid=income]'), /^5 000 000 UZS$/);
  assert.match(await text('[data-testid=savings]'), /^500 000 UZS$/);        // 10 % kelisim boyınsha
  await addTx('expense', 'daily', '800000');
  await addTx('expense', 'home', '1 200 000,50', 'Elektr hám gaz');
  await addTx('expense', 'credit', '700000');
  await addTx('expense', 'events', '300000', 'Toy sıyı');
  assert.match(await text('[data-testid=expense]'), /^3 000 000,50 UZS$/);
  assert.match(await text('[data-testid=credit]'), /^700 000 UZS$/);
  assert.match(await text('[data-testid=balance]'), /^1 499 999,50 UZS$/);   // 5000000 - 3000000,50 - 500000
  await shot('04-home');

  // operaciyalar
  await nav('ops');
  assert.equal(await page.locator('.tx').count(), 5);
  await page.click('[data-act="filter"][data-f="income"]');
  assert.equal(await page.locator('.tx').count(), 1);
  await page.click('[data-act="filter"][data-f="all"]');
  await shot('05-ops');
  // ózgertiw: toy sıyı 300000 -> 100000
  await page.locator('.tx', { hasText: 'Toy sıyı' }).locator('[data-act="edit"]').click();
  assert.match(await text('h1'), /Jazıwdı ózgertiw/);
  assert.equal(await page.inputValue('#f-amount'), '300000');
  await page.fill('#f-amount', '100000');
  await page.click('#txform button[type=submit]');
  assert.equal(await page.locator('.tx').count(), 5);
  // óshiriw: biykar etiw, soń tastıyıqlaw
  await page.locator('.tx', { hasText: 'Elektr' }).locator('[data-act="del"]').click();
  await page.click('.modal [data-r="0"]');
  assert.equal(await page.locator('.tx').count(), 5);
  await page.locator('.tx', { hasText: 'Elektr' }).locator('[data-act="del"]').click();
  await shot('06-confirm');
  await page.click('.modal [data-r="1"]');
  assert.equal(await page.locator('.tx').count(), 4);
  await nav('home');
  assert.match(await text('[data-testid=expense]'), /^1 600 000 UZS$/);      // 800000+700000+100000

  // jıynaw: turaqlı summa daramattan artıq
  await page.click('[data-act="go-savings"]');
  await page.click('[data-act="sv-mode"][data-m="fixed"]');
  await page.fill('#sv-amount', '9 000 000');
  assert.match(await text('#sv-preview'), /dáramattan artıq/);
  assert.match(await text('[data-testid=sv-calc]'), /^5 000 000 UZS$/);
  await shot('07-savings-warning');
  await page.fill('#sv-amount', '600000');
  assert.doesNotMatch(await text('#sv-preview'), /dáramattan artıq/);
  assert.match(await text('[data-testid=sv-calc]'), /^600 000 UZS$/);
  await page.click('#svform button[type=submit]');
  await page.waitForSelector('h1:has-text("Sazlamalar")');

  // aylıq kredit rejesi tólem bolıp sanalmaydı
  await page.fill('#s-credit', '900000');
  await page.click('#creditform button[type=submit]');
  await page.waitForTimeout(150);
  await nav('home');
  assert.match(await text('[data-testid=credit]'), /^700 000 UZS/);
  assert.match(await text('[data-testid=credit]'), /^700 000 UZS$/);
  assert.match(await text('[data-testid=balance]'), /^2 800 000 UZS$/);      // 5000000-1600000-600000

  // esabat
  await nav('report');
  await shot('08-report');
  const rep = await text('[data-testid=report]');
  assert.match(rep, /Dáramat 5 000 000 UZS/);
  assert.match(rep, /Shıǵın 1 600 000 UZS/);
  assert.match(rep, /Kreditke tólengen 700 000 UZS/);
  assert.match(rep, /Rejelestirilgen kredit 900 000 UZS/);
  assert.match(rep, /Jıynawǵa ajıratılǵan 600 000 UZS/);
  assert.match(rep, /Qalǵan balans 2 800 000 UZS/);
  assert.match(await page.locator('.bar-item').first().innerText(), /Kúndelikli shıǵınlar[\s\S]*50,0%/); // 800000/1600000
  // ay: aldınǵı ay bos
  await page.click('[data-act="month-prev"]');
  assert.match(await text('.empty'), /Bul ayda jazıw joq/);
  await page.click('[data-act="month-next"]');

  // sazlamalar: kirill
  await nav('settings');
  await page.click('[data-act="script"][data-s="cyrl"]');
  assert.match(await text('#nav'), /Бас бет Операциялар Қосыў Есабат Сазламалар/);
  await shot('09-settings-cyrl');
  await nav('home');
  assert.match(await text('.quick'), /Дәрамат қосыў/);
  await shot('10-home-cyrl');
  await nav('add');
  await shot('11-add-cyrl');
  // qayta júklegende saqlanǵan (brauzer localStorage)
  await page.reload();
  await page.waitForSelector('#splash', { state: 'detached', timeout: 6000 });
  assert.match(await text('#nav'), /Бас бет/);
  assert.match(await text('[data-testid=expense]'), /^1 600 000 UZS$/);
  await nav('settings');
  await page.click('[data-act="script"][data-s="latn"]');
  assert.match(await text('#nav'), /Bas bet/);

  // gorizontal scroll joq
  for (const v of ['home', 'ops', 'add', 'report', 'settings']) {
    await nav(v);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(over <= 0, `${v}: gorizontal scroll ${over}px`);
  }

  // Telegram CloudStorage úlgisi: maǵlıwmat reloaddan keyin qaladı
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p2 = await ctx2.newPage();
  await p2.addInitScript(() => {
    const K = '__fakecloud__';
    const load = () => { try { return JSON.parse(localStorage.getItem(K) || '{}'); } catch { return {}; } };
    const save = (o) => localStorage.setItem(K, JSON.stringify(o));
    window.Telegram = { WebApp: {
      initData: 'query_id=x', isVersionAtLeast: () => true, ready() {}, expand() {}, setHeaderColor() {}, setBackgroundColor() {},
      BackButton: { onClick() {}, show() {}, hide() {} },
      CloudStorage: {
        setItem(k, v, cb) { if (v.length > 4096) return cb('VALUE_INVALID'); const o = load(); o[k] = v; save(o); cb(null, true); },
        getItems(keys, cb) { const o = load(); cb(null, Object.fromEntries(keys.map((k) => [k, o[k] ?? '']))); },
        removeItems(keys, cb) { const o = load(); keys.forEach((k) => delete o[k]); save(o); cb(null, true); },
      },
    } };
  });
  await p2.goto(URL);
  await p2.waitForSelector('#splash', { state: 'detached', timeout: 6000 });
  await p2.click('#nav button[data-view="add"]');
  await p2.click('[data-act="type"][data-t="income"]');
  await p2.fill('#f-amount', '1234567');
  await p2.click('#txform button[type=submit]');
  await p2.reload();
  await p2.waitForSelector('#splash', { state: 'detached', timeout: 6000 });
  assert.match(norm(await p2.locator('[data-testid=income]').innerText()), /^1 234 567 UZS$/);
  await p2.click('#nav button[data-view="settings"]');
  assert.equal(await p2.locator('.note-box').count(), 0); // cloud: "brauzerde saqlanadı" eskertiwi joq
  await ctx2.close();

  await browser.close();
  assert.deepEqual(problems, []);
  console.log('E2E: bárshe tekseriwler ótti');
})().catch((e) => { console.error(e); process.exit(1); });
