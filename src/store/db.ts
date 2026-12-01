// Хранилище на телефоне: IndexedDB (решение «Приложение → Хранение»: предложение — IndexedDB).
// База ecdysis, хранилища characters (ключ id), meta (текущий персонаж) и log (журнал, индекс characterId). Нет IndexedDB — localStorage.
import type { Character, RollLogEntry } from '../data/types';

export interface Store {
  get(id: string): Promise<Character | undefined>;
  put(c: Character): Promise<void>;
  all(): Promise<Character[]>;
  getMeta(key: string): Promise<string | undefined>;
  setMeta(key: string, value: string): Promise<void>;
  /** Журнал: запись и все записи персонажа. */
  addLog(e: RollLogEntry): Promise<void>;
  logFor(characterId: string): Promise<RollLogEntry[]>;
  /** Удаление персонажа вместе с журналом. */
  remove(id: string): Promise<void>;
}

const DB = 'ecdysis', VERSION = 2;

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
      if (!d.objectStoreNames.contains('log')) d.createObjectStore('log', { keyPath: 'id' }).createIndex('characterId', 'characterId');
    };
    r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); r.onblocked = () => fail(new Error('blocked'));
  });
  const tx = (name: 'characters' | 'meta' | 'log', mode: IDBTransactionMode) => db.transaction(name, mode).objectStore(name);
  return {
    get: id => req(tx('characters', 'readonly').get(id)),
    put: async c => { await req(tx('characters', 'readwrite').put(c)); },
    all: () => req(tx('characters', 'readonly').getAll()),
    getMeta: key => req(tx('meta', 'readonly').get(key)),
    setMeta: async (key, value) => { await req(tx('meta', 'readwrite').put(value, key)); },
    addLog: async e => { await req(tx('log', 'readwrite').put(e)); },
    logFor: id => req(tx('log', 'readonly').index('characterId').getAll(id)) as Promise<RollLogEntry[]>,
    remove: async id => {
      await req(tx('characters', 'readwrite').delete(id));
      const keys = await req(tx('log', 'readonly').index('characterId').getAllKeys(id));
      const log = tx('log', 'readwrite');
      await Promise.all(keys.map(k => req(log.delete(k))));
    },
  };
}

/** Запасной путь (localStorage): журнал хранит последние LOG_KEEP записей. */
export const LOG_KEEP = 500;

/** Запасной путь и тесты: хранилище в памяти поверх Storage-подобного объекта. */
export function kvStore(kv: Pick<Storage, 'getItem' | 'setItem'>): Store {
  const read = (): Record<string, Character> => { try { return JSON.parse(kv.getItem('ecdysis.characters') ?? '{}'); } catch { return {}; } };
  const readLog = (): RollLogEntry[] => { try { return JSON.parse(kv.getItem('ecdysis.log') ?? '[]'); } catch { return []; } };
  const write = (m: Record<string, Character>) => { try { kv.setItem('ecdysis.characters', JSON.stringify(m)); } catch { /* нет места */ } };
  return {
    get: async id => read()[id],
    put: async c => { write({ ...read(), [c.id]: c }); },
    all: async () => Object.values(read()),
    getMeta: async key => kv.getItem(`ecdysis.meta.${key}`) ?? undefined,
    setMeta: async (key, value) => { try { kv.setItem(`ecdysis.meta.${key}`, value); } catch { /* нет места */ } },
    addLog: async e => { const all = readLog(); all.push(e); try { kv.setItem('ecdysis.log', JSON.stringify(all.slice(-LOG_KEEP))); } catch { /* нет места */ } },
    logFor: async id => readLog().filter(e => e.characterId === id),
    remove: async id => {
      const m = read(); delete m[id]; write(m);
      try { kv.setItem('ecdysis.log', JSON.stringify(readLog().filter(e => e.characterId !== id))); } catch { /* нет места */ }
    },
  };
}

export function memoryKV(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const m = new Map<string, string>();
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); }, removeItem: k => { m.delete(k); } };
}
