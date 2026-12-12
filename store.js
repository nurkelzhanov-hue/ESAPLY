// ESAPLY: saqlaw qatlamı.
// Telegram ishinde: Telegram CloudStorage (paydalanıwshıǵa baylanıslı, qurılmalar arasında sinxron).
// Basqa jerde (brauzer): localStorage; ol da bolmasa tek yad (memory).
// Maǵlıwmat ay boyınsha bólekke bólinip saqlanadı (CloudStorage mánisi <= 4096 belgi).
import { DEFAULT_SETTINGS, DEFAULT_TOOLS, validateTx, validateSettings, validateTools, monthOf } from './calc.js';

const CHUNK = 3500;
const SETTINGS_KEY = 'settings';
const INDEX_KEY = 'idx';
const TOOLS_KEY = 'tools';
const chunkKey = (m, i) => `m_${m}_${i}`;
const countKey = (m) => `mc_${m}`;

/* ---------------- backends ---------------- */

export function cloudBackend(webApp) {
  const cs = webApp.CloudStorage;
  const wrap = (fn) => new Promise((resolve, reject) => {
    fn((err, res) => (err ? reject(new Error(String(err))) : resolve(res)));
  });
  return {
    name: 'cloud',
    async getMany(keys) {
      if (!keys.length) return {};
      const out = {};
      for (let i = 0; i < keys.length; i += 50) {
        const part = keys.slice(i, i + 50);
        const res = await wrap((cb) => cs.getItems(part, cb));
        for (const k of part) out[k] = res?.[k] ? res[k] : null;
      }
      return out;
    },
    async set(key, value) { await wrap((cb) => cs.setItem(key, value, cb)); },
    async removeMany(keys) {
      for (let i = 0; i < keys.length; i += 50) {
        const part = keys.slice(i, i + 50);
        if (part.length) await wrap((cb) => cs.removeItems(part, cb));
      }
    },
  };
}

export function localBackend(storage, prefix = 'esaply_') {
  return {
    name: 'local',
    async getMany(keys) {
      const out = {};
      for (const k of keys) out[k] = storage.getItem(prefix + k);
      return out;
    },
    async set(key, value) { storage.setItem(prefix + key, value); },
    async removeMany(keys) { keys.forEach((k) => storage.removeItem(prefix + k)); },
  };
}

export function memoryBackend() {
  const m = new Map();
  return {
    name: 'memory',
    async getMany(keys) { return Object.fromEntries(keys.map((k) => [k, m.has(k) ? m.get(k) : null])); },
    async set(k, v) { m.set(k, v); },
    async removeMany(keys) { keys.forEach((k) => m.delete(k)); },
  };
}

/** Eń jaqsı qolaylı saqlawdı tańlaydı. */
export function pickBackend(win = globalThis) {
  try {
    const wa = win.Telegram?.WebApp;
    if (wa?.CloudStorage && wa.initData && wa.isVersionAtLeast?.('6.9')) return cloudBackend(wa);
  } catch { /* keyingi variant */ }
  try {
    const ls = win.localStorage;
    ls.setItem('__t', '1'); ls.removeItem('__t');
    return localBackend(ls);
  } catch { /* keyingi variant */ }
  return memoryBackend();
}

/* ---------------- store ---------------- */

const newId = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID()
  : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));

export class Store {
  constructor(backend) {
    this.backend = backend;
    this.months = new Map();   // 'YYYY-MM' -> tx[]
    this.counts = new Map();   // 'YYYY-MM' -> saqlanǵan chunk sanı
    this.settings = { ...DEFAULT_SETTINGS };
    this.tools = structuredClone(DEFAULT_TOOLS);
    this.queue = Promise.resolve();
    this.loadWarnings = 0;
  }

  async load() {
    const first = await this.backend.getMany([SETTINGS_KEY, INDEX_KEY, TOOLS_KEY]);
    this.settings = this.#parseSettings(first[SETTINGS_KEY]);
    this.tools = this.#parseTools(first[TOOLS_KEY]);
    let months = [];
    try { months = JSON.parse(first[INDEX_KEY] || '[]'); } catch { this.loadWarnings++; }
    months = Array.isArray(months) ? months.filter((m) => /^\d{4}-\d{2}$/.test(m)) : [];
    const counts = await this.backend.getMany(months.map(countKey));
    const chunkKeys = [];
    for (const m of months) {
      const n = parseInt(counts[countKey(m)] || '0', 10) || 0;
      this.counts.set(m, n);
      for (let i = 0; i < n; i++) chunkKeys.push(chunkKey(m, i));
    }
    const chunks = await this.backend.getMany(chunkKeys);
    for (const m of months) {
      const n = this.counts.get(m);
      let json = '';
      for (let i = 0; i < n; i++) json += chunks[chunkKey(m, i)] ?? '';
      try {
        const arr = json ? JSON.parse(json) : [];
        this.months.set(m, Array.isArray(arr) ? arr : []);
      } catch {
        this.loadWarnings++;
        this.months.set(m, []);
      }
    }
    return this;
  }

  #parseSettings(raw) {
    if (!raw) return { ...DEFAULT_SETTINGS };
    try {
      const s = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
      return validateSettings(s).length ? { ...DEFAULT_SETTINGS } : s;
    } catch { this.loadWarnings++; return { ...DEFAULT_SETTINGS }; }
  }

  #parseTools(raw) {
    if (!raw) return structuredClone(DEFAULT_TOOLS);
    try {
      const t = { ...structuredClone(DEFAULT_TOOLS), ...JSON.parse(raw) };
      return validateTools(t).errors.length ? structuredClone(DEFAULT_TOOLS) : t;
    } catch { this.loadWarnings++; return structuredClone(DEFAULT_TOOLS); }
  }

  allTx() {
    return [...this.months.values()].flat();
  }

  txForMonth(month) {
    return [...(this.months.get(month) ?? [])].sort(
      (a, b) => b.date.localeCompare(a.date) || (b.createdAt ?? 0) - (a.createdAt ?? 0));
  }

  #enqueue(fn) {
    const run = this.queue.then(fn);
    this.queue = run.catch(() => {});
    return run;
  }

  async #persistMonth(month) {
    const items = this.months.get(month) ?? [];
    const oldCount = this.counts.get(month) ?? 0;
    if (!items.length) {
      const keys = [countKey(month)];
      for (let i = 0; i < oldCount; i++) keys.push(chunkKey(month, i));
      await this.backend.removeMany(keys);
      this.counts.delete(month);
      this.months.delete(month);
      await this.backend.set(INDEX_KEY, JSON.stringify([...this.months.keys()].sort()));
      return;
    }
    const json = JSON.stringify(items);
    const parts = [];
    for (let i = 0; i < json.length; i += CHUNK) parts.push(json.slice(i, i + CHUNK));
    for (let i = 0; i < parts.length; i++) await this.backend.set(chunkKey(month, i), parts[i]);
    await this.backend.set(countKey(month), String(parts.length));
    if (oldCount > parts.length) {
      const extra = [];
      for (let i = parts.length; i < oldCount; i++) extra.push(chunkKey(month, i));
      await this.backend.removeMany(extra);
    }
    this.counts.set(month, parts.length);
    await this.backend.set(INDEX_KEY, JSON.stringify([...this.months.keys()].sort()));
  }

  /** Jazıw qosadı. Validaciya qáte bolsa { errors } qaytaradı. */
  addTx(input) {
    const { errors, value } = validateTx(input);
    if (errors.length) return Promise.resolve({ errors });
    const tx = { id: newId(), ...value, createdAt: Date.now() };
    return this.#enqueue(async () => {
      const m = monthOf(tx.date);
      const prev = this.months.get(m);
      this.months.set(m, [...(prev ?? []), tx]);
      try { await this.#persistMonth(m); } catch (e) {
        prev ? this.months.set(m, prev) : this.months.delete(m);
        throw e;
      }
      return { tx };
    });
  }

  updateTx(id, input) {
    const { errors, value } = validateTx(input);
    if (errors.length) return Promise.resolve({ errors });
    return this.#enqueue(async () => {
      const oldMonth = [...this.months.entries()].find(([, a]) => a.some((t) => t.id === id))?.[0];
      if (!oldMonth) return { errors: ['error_generic'] };
      const old = this.months.get(oldMonth).find((t) => t.id === id);
      const tx = { ...old, ...value };
      const newMonth = monthOf(tx.date);
      const snapOld = this.months.get(oldMonth);
      const snapNew = this.months.get(newMonth);
      this.months.set(oldMonth, snapOld.filter((t) => t.id !== id));
      this.months.set(newMonth, [...(this.months.get(newMonth) ?? []), tx]);
      try {
        await this.#persistMonth(newMonth);
        if (newMonth !== oldMonth) await this.#persistMonth(oldMonth);
      } catch (e) {
        this.months.set(oldMonth, snapOld);
        snapNew ? this.months.set(newMonth, snapNew) : this.months.delete(newMonth);
        throw e;
      }
      return { tx };
    });
  }

  deleteTx(id) {
    return this.#enqueue(async () => {
      const m = [...this.months.entries()].find(([, a]) => a.some((t) => t.id === id))?.[0];
      if (!m) return { ok: false };
      const snap = this.months.get(m);
      this.months.set(m, snap.filter((t) => t.id !== id));
      try { await this.#persistMonth(m); } catch (e) { this.months.set(m, snap); throw e; }
      return { ok: true };
    });
  }

  saveSettings(next) {
    const merged = { ...this.settings, ...next };
    const errors = validateSettings(merged);
    if (errors.length) return Promise.resolve({ errors });
    return this.#enqueue(async () => {
      const prev = this.settings;
      this.settings = merged;
      try { await this.backend.set(SETTINGS_KEY, JSON.stringify(merged)); } catch (e) { this.settings = prev; throw e; }
      return { settings: merged };
    });
  }

  /** Qurallar maǵlıwmatın (qor, qarız, maqsetler...) bólekshe saqlaydı. */
  saveTools(next) {
    const merged = { ...this.tools, ...next };
    const { errors } = validateTools(merged);
    if (errors.length) return Promise.resolve({ errors });
    return this.#enqueue(async () => {
      const prev = this.tools;
      this.tools = merged;
      try { await this.backend.set(TOOLS_KEY, JSON.stringify(merged)); } catch (e) { this.tools = prev; throw e; }
      return { tools: merged };
    });
  }
}
