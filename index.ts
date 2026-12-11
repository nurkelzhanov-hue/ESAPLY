import { useSyncExternalStore } from 'react';
import { latn, type Dict } from './kaa-latn';
import { cyrl } from './kaa-cyrl';

export type Script = 'latn' | 'cyrl';

const dicts: Record<Script, Dict> = { latn, cyrl };
const KEY = 'waqit_script';

function load(): Script {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'latn' || v === 'cyrl') return v;
  } catch {
    // brauzer saqlawına ruxsat joq: standart latın
  }
  return 'latn';
}

let current: Script = load();
const listeners = new Set<() => void>();

export function setScript(s: Script): void {
  current = s;
  try {
    localStorage.setItem(KEY, s);
  } catch {
    // ádeyi qáte bildirilmeydi
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Komponentlerde: const { t, script, setScript } = useI18n(); t('btn_save') */
export function useI18n() {
  const script = useSyncExternalStore(subscribe, () => current);
  const t = (key: keyof Dict): string => dicts[script][key];
  return { t, script, setScript };
}
