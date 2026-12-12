import test from 'node:test';
import assert from 'node:assert/strict';
import { Store, pickBackend, localBackend, memoryBackend, cloudBackend } from '../js/store.js';
import { monthlyReport, DEFAULT_SETTINGS } from '../js/calc.js';

// Telegram CloudStorage úlgisi: kalit hám mánis shegaraların tekseredi
function fakeWebApp(db = new Map()) {
  const keyOk = (k) => /^[A-Za-z0-9_-]{1,128}$/.test(k);
  const valOk = (v) => typeof v === 'string' && v.length <= 4096;
  return {
    db,
    initData: 'x', isVersionAtLeast: (v) => v === '6.9' || v === '6.0',
    CloudStorage: {
      setItem(k, v, cb) { if (!keyOk(k) || !valOk(v)) return cb('INVALID'); db.set(k, v); cb(null, true); },
      getItems(keys, cb) { if (!keys.every(keyOk)) return cb('INVALID'); cb(null, Object.fromEntries(keys.map((k) => [k, db.get(k) ?? '']))); },
      removeItems(keys, cb) { if (!keys.every(keyOk)) return cb('INVALID'); keys.forEach((k) => db.delete(k)); cb(null, true); },
    },
  };
}
const inc = (a, d = '2026-12-01') => ({ type: 'income', category: 'salary', amount: a, date: d, note: '' });
const exp = (a, d = '2026-12-02', c = 'daily', note = '') => ({ type: 'expense', category: c, amount: a, date: d, note });

test('cloud: saqlaw, qayta júklew, kalit/mánis shegaraları', async () => {
  const wa = fakeWebApp();
  const s = await new Store(cloudBackend(wa)).load();
  const r1 = await s.addTx(inc('5000000'));
  await s.addTx(exp('100000', '2026-12-05', 'home', 'Elektr tólemi'));
  await s.addTx(exp('50000', '2027-01-03'));
  assert.ok(r1.tx.id);
  const s2 = await new Store(cloudBackend(wa)).load();
  assert.equal(s2.allTx().length, 3);
  assert.deepEqual([...s2.months.keys()].sort(), ['2026-12', '2027-01']);
  assert.equal(monthlyReport(s2.allTx(), DEFAULT_SETTINGS, '2026-12').income, 500000000n);
});

test('kóp jazıw: bir ay bir neshe chunk, 4096 shegarasınan ótpeydi', async () => {
  const wa = fakeWebApp();
  const s = await new Store(cloudBackend(wa)).load();
  const note = 'Úy ushın nárse satıp alındı, ǵ ń á ó ú ı '.repeat(4);
  for (let i = 0; i < 120; i++) await s.addTx(exp('1000', '2026-12-10', 'daily', note));
  assert.ok(s.counts.get('2026-12') > 3);
  for (const v of wa.db.values()) assert.ok(v.length <= 4096);
  const s2 = await new Store(cloudBackend(wa)).load();
  assert.equal(s2.allTx().length, 120);
  assert.equal(s2.allTx()[5].note, note.trim());
});

test('óshiriw: chunk-ler tazalanadı, ay indeksten shıǵadı', async () => {
  const wa = fakeWebApp();
  const s = await new Store(cloudBackend(wa)).load();
  const ids = [];
  for (let i = 0; i < 60; i++) ids.push((await s.addTx(exp('10', '2026-11-10', 'daily', 'x'.repeat(100)))).tx.id);
  const before = [...wa.db.keys()].filter((k) => k.startsWith('m_2026-11_')).length;
  assert.ok(before > 1);
  for (const id of ids.slice(0, 55)) await s.deleteTx(id);
  const mid = [...wa.db.keys()].filter((k) => k.startsWith('m_2026-11_')).length;
  assert.ok(mid < before);
  for (const id of ids.slice(55)) await s.deleteTx(id);
  assert.equal([...wa.db.keys()].filter((k) => k.includes('2026-11')).length, 0);
  assert.equal(wa.db.get('idx'), '[]');
  const s2 = await new Store(cloudBackend(wa)).load();
  assert.equal(s2.allTx().length, 0);
});

test('ózgertiw: basqa aygá kóshirse eki ay da jańalanadı', async () => {
  const s = await new Store(memoryBackend()).load();
  const { tx } = await s.addTx(exp('100', '2026-12-31'));
  const r = await s.updateTx(tx.id, exp('250,50', '2027-01-01'));
  assert.equal(r.tx.amount, '250.50');
  assert.equal(s.months.has('2026-12'), false);
  assert.equal(s.months.get('2027-01').length, 1);
  assert.equal(s.months.get('2027-01')[0].id, tx.id);
  assert.deepEqual((await s.updateTx('joq', exp('1'))).errors, ['error_generic']);
});

test('validaciya qáte: saqlanbaydı', async () => {
  const s = await new Store(memoryBackend()).load();
  assert.ok((await s.addTx(exp('0'))).errors.includes('error_amount'));
  assert.ok((await s.addTx({ ...exp('10'), category: 'salary' })).errors.includes('error_category'));
  assert.equal(s.allTx().length, 0);
});

test('sazlamalar saqlanadı, qáte mánis ótpeydi', async () => {
  const wa = fakeWebApp();
  const s = await new Store(cloudBackend(wa)).load();
  assert.deepEqual((await s.saveSettings({ savingsPercent: '150' })).errors, ['error_percent']);
  assert.equal(s.settings.savingsPercent, '10');
  await s.saveSettings({ savingsMode: 'fixed', savingsAmount: '300000', script: 'cyrl' });
  const s2 = await new Store(cloudBackend(wa)).load();
  assert.equal(s2.settings.savingsMode, 'fixed');
  assert.equal(s2.settings.script, 'cyrl');
});

test('buzılǵan maǵlıwmat ilovanı buzbaydı', async () => {
  const b = memoryBackend();
  await b.set('idx', '["2026-12"]'); await b.set('mc_2026-12', '1'); await b.set('m_2026-12_0', '{buzıq'); await b.set('settings', 'xxx');
  const s = await new Store(b).load();
  assert.equal(s.allTx().length, 0);
  assert.ok(s.loadWarnings >= 2);
  assert.equal(s.settings.savingsMode, 'percent');
});

test('saqlaw qátesi bolsa jazıw yadta qaldırılmaydı (rollback)', async () => {
  const b = memoryBackend();
  const s = await new Store(b).load();
  await s.addTx(exp('10'));
  b.set = async () => { throw new Error('network'); };
  await assert.rejects(s.addTx(exp('20')));
  assert.equal(s.allTx().length, 1);
});

test('pickBackend: telegram -> cloud, brauzer -> local, ıǵıp qalsa memory', () => {
  assert.equal(pickBackend({ Telegram: { WebApp: fakeWebApp() } }).name, 'cloud');
  const ls = new Map();
  const win = { localStorage: { setItem: (k, v) => ls.set(k, v), removeItem: (k) => ls.delete(k), getItem: (k) => ls.get(k) ?? null } };
  assert.equal(pickBackend(win).name, 'local');
  assert.equal(pickBackend({ get localStorage() { throw new Error('blocked'); } }).name, 'memory');
  assert.equal(pickBackend({ Telegram: { WebApp: { ...fakeWebApp(), initData: '' } }, localStorage: win.localStorage }).name, 'local');
});

test('paydalanıwshılar bir-birin kórmeydi (bólek saqlaw)', async () => {
  const a = await new Store(cloudBackend(fakeWebApp())).load();
  const b = await new Store(cloudBackend(fakeWebApp())).load();
  await a.addTx(inc('1000'));
  assert.equal((await new Store(b.backend).load()).allTx().length, 0);
});
