// Облачное сохранение (С1): телефон — главная копия, сервер — резервная и второй телефон.
// Правка пишется на телефон сразу и встаёт в очередь отправки. Без сети очередь ждёт; при сети — уходит.
// Id на сервере — `<uid>:<id>`: у разных аккаунтов могут быть одинаковые местные id (демо «demo»).
import type { Character, RollLogEntry } from '../data/types';
import type { Store } from './db';

/** Сервер для облака. Реализация — supabaseRemote; в тестах — память. */
export interface Remote {
  uid: string;
  pushCharacters(list: Character[]): Promise<void>;
  deleteCharacter(id: string): Promise<void>;
  /** Новые записи журнала; повтор той же записи не ошибка. */
  pushLog(list: RollLogEntry[], campaignOf?: Record<string, string | undefined>): Promise<void>;
  pullCharacters(): Promise<Character[]>;
  pullLog(): Promise<RollLogEntry[]>;
}

export const cloudId = (uid: string, id: string) => `${uid}:${id}`;
export const localId = (uid: string, id: string) => (id.startsWith(`${uid}:`) ? id.slice(uid.length + 1) : id);

const DIRTY = 'sync:dirty', LOG = 'sync:log', DELETED = 'sync:deleted', AT = 'sync:at';
const readList = async <T>(s: Store, key: string): Promise<T[]> => { try { return JSON.parse((await s.getMeta(key)) || '[]'); } catch { return []; } };
const writeList = (s: Store, key: string, l: unknown[]) => s.setMeta(key, JSON.stringify(l));

export interface SyncState { at?: string; pending: number }
export interface CloudStore extends Store {
  /** Отправить очередь. Ошибка сети — очередь остаётся. */
  flush(): Promise<boolean>;
  /** После входа: взять с сервера новее, отправить своё. */
  pull(): Promise<void>;
  syncState(): Promise<SyncState>;
}

/** Хранилище с облаком: чтение — с телефона, запись — на телефон и в очередь. */
export function cloudStore(local: Store, remote: Remote, now = () => new Date().toISOString()): CloudStore {
  let chain = Promise.resolve(true);
  const serial = (f: () => Promise<boolean>) => (chain = chain.then(f, f));
  const mark = async (key: string, add: unknown) => { const l = await readList<unknown>(local, key); if (!l.some(x => JSON.stringify(x) === JSON.stringify(add))) await writeList(local, key, [...l, add]); };

  const flush = () => serial(async () => {
    try {
      const deleted = await readList<string>(local, DELETED);
      for (const id of deleted) await remote.deleteCharacter(id);
      if (deleted.length) await writeList(local, DELETED, []);
      const dirty = await readList<string>(local, DIRTY);
      const list = (await Promise.all(dirty.map(id => local.get(id)))).filter((c): c is Character => !!c);
      if (list.length) await remote.pushCharacters(list);
      // Правка во время отправки снова пометит персонажа: снимаются только отправленные.
      const left = (await readList<string>(local, DIRTY)).filter(id => !dirty.includes(id));
      await writeList(local, DIRTY, left);
      const log = await readList<RollLogEntry>(local, LOG);
      // Запись журнала в кампании видна мастеру: campaign_id — кампания персонажа.
      const campaignOf = Object.fromEntries(await Promise.all([...new Set(log.map(e => e.characterId))].map(async id => [id, (await local.get(id))?.campaignId] as const)));
      if (log.length) await remote.pushLog(log, campaignOf);
      const logLeft = (await readList<RollLogEntry>(local, LOG)).filter(e => !log.some(x => x.id === e.id));
      await writeList(local, LOG, logLeft);
      await local.setMeta(AT, now());
      return true;
    } catch { return false; }
  });

  const mine = (c: Character) => c.ownerId === 'local' || c.ownerId === remote.uid;
  return {
    ...local,
    put: async c => {
      const own = c.ownerId === 'local' ? { ...c, ownerId: remote.uid } : c;
      await local.put(own); await mark(DIRTY, own.id); void flush();
    },
    addLog: async e => { await local.addLog(e); await mark(LOG, e); void flush(); },
    remove: async id => {
      await local.remove(id);
      await writeList(local, DIRTY, (await readList<string>(local, DIRTY)).filter(x => x !== id));
      await writeList(local, LOG, (await readList<RollLogEntry>(local, LOG)).filter(e => e.characterId !== id));
      await mark(DELETED, id); void flush();
    },
    flush,
    pull: async () => {
      const [server, log] = await Promise.all([remote.pullCharacters(), remote.pullLog()]);
      const here = await local.all();
      for (const s of server) {
        const h = here.find(c => c.id === s.id);
        if (!h || h.updatedAt < s.updatedAt) await local.put(s);
      }
      for (const h of here.filter(mine)) {
        const s = server.find(c => c.id === h.id);
        if (!s || s.updatedAt < h.updatedAt || h.ownerId !== remote.uid) { await local.put({ ...h, ownerId: remote.uid }); await mark(DIRTY, h.id); }
      }
      // Журнал: недостающие записи сервера — на телефон; свои записи телефона — в очередь (повтор не ошибка).
      for (const e of log) { const have = await local.logFor(e.characterId); if (!have.some(x => x.id === e.id)) await local.addLog(e); }
      for (const h of here.filter(mine)) for (const e of await local.logFor(h.id)) if (!log.some(x => x.id === e.id)) await mark(LOG, e);
      await flush();
    },
    syncState: async () => ({ at: (await local.getMeta(AT)) || undefined, pending: (await readList(local, DIRTY)).length + (await readList(local, LOG)).length }),
  };
}

const hhmm = (iso: string) => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
/** Строка «Синхронизация» в Настройках. */
export const syncText = (s: SyncState) =>
  s.pending ? `Ждёт отправки: ${s.pending}${s.at ? ` · отправлено в ${hhmm(s.at)}` : ''}` : s.at ? `Отправлено в ${hhmm(s.at)}` : 'Ещё не отправлено';
