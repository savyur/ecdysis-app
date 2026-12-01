// Журнал (Player / Log): броски и правки персонажа. Запись — сразу в хранилище; экран читает по персонажу, новые сверху.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { RollLogEntry } from '../data/types';
import type { Store } from './db';

export type LogInput = Omit<RollLogEntry, 'id' | 'characterId' | 'at' | 'hidden'>;
let seq = 0;
const newId = () => `l-${Date.now().toString(36)}-${(seq++).toString(36)}`;

export function makeEntry(characterId: string, e: LogInput, at = new Date()): RollLogEntry {
  return { id: newId(), characterId, at: at.toISOString(), hidden: false, ...e };
}

/** Записи персонажа и запись новой; новые — в начале списка. */
export function useLog(store: Store, characterId: string) {
  const [entries, setEntries] = useState<RollLogEntry[]>([]);
  useEffect(() => { let on = true; setEntries([]); store.logFor(characterId).then(l => { if (on) setEntries(newestFirst(l)); }).catch(() => {}); return () => { on = false; }; }, [store, characterId]);
  const add = useCallback((e: LogInput) => {
    const entry = makeEntry(characterId, e);
    setEntries(l => [entry, ...l]);
    store.addLog(entry).catch(() => { /* нет места — запись остаётся в памяти */ });
  }, [store, characterId]);
  const clear = useCallback(() => setEntries([]), []);
  return [entries, add, clear] as const;
}

export const newestFirst = (l: RollLogEntry[]) => [...l].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));

/** Запись в журнал из глубины шторок (RollSheet внутри BookSheet и SoulPartSheet). */
export const LogContext = createContext<(e: LogInput) => void>(() => {});
export const useLogWrite = () => useContext(LogContext);
