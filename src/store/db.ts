// Хранилище на телефоне: IndexedDB (решение «Приложение → Хранение»: предложение — IndexedDB).
// База ecdysis, хранилище characters (ключ id) и meta (текущий персонаж). Нет IndexedDB — localStorage.
import type { Character } from '../data/types';

export interface Store {
  get(id: string): Promise<Character | undefined>;
  put(c: Character): Promise<void>;
  all(): Promise<Character[]>;
  getMeta(key: string): Promise<string | undefined>;
  setMeta(key: string, value: string): Promise<void>;
}

const DB = 'ecdysis', VERSION = 1;

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((ok, fail) => { r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); });
}

export async function idbStore(): Promise<Store> {
  const db = await new Promise<IDBDatabase>((ok, fail) => {
    const r = indexedDB.open(DB, VERSION);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('characters')) d.createObjectStore('characters', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta');
    };
    r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); r.onblocked = () => fail(new Error('blocked'));
  });
  const tx = (name: 'characters' | 'meta', mode: IDBTransactionMode) => db.transaction(name, mode).objectStore(name);
  return {
    get: id => req(tx('characters', 'readonly').get(id)),
    put: async c => { await req(tx('characters', 'readwrite').put(c)); },
    all: () => req(tx('characters', 'readonly').getAll()),
    getMeta: key => req(tx('meta', 'readonly').get(key)),
    setMeta: async (key, value) => { await req(tx('meta', 'readwrite').put(value, key)); },
  };
}

/** Запасной путь и тесты: хранилище в памяти поверх Storage-подобного объекта. */
export function kvStore(kv: Pick<Storage, 'getItem' | 'setItem'>): Store {
  const read = (): Record<string, Character> => { try { return JSON.parse(kv.getItem('ecdysis.characters') ?? '{}'); } catch { return {}; } };
  const write = (m: Record<string, Character>) => { try { kv.setItem('ecdysis.characters', JSON.stringify(m)); } catch { /* нет места */ } };
  return {
    get: async id => read()[id],
    put: async c => { write({ ...read(), [c.id]: c }); },
    all: async () => Object.values(read()),
    getMeta: async key => kv.getItem(`ecdysis.meta.${key}`) ?? undefined,
    setMeta: async (key, value) => { try { kv.setItem(`ecdysis.meta.${key}`, value); } catch { /* нет места */ } },
  };
}

export function memoryKV(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const m = new Map<string, string>();
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: k => { m.delete(k); } };
}
