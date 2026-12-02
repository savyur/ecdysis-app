// Персонаж на телефоне: IndexedDB, перенос из прежнего localStorage, демо при первом запуске.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Character } from '../data/types';
import { demoCharacter, DEMO_ITEMS, DEMO_BONDS, DEMO_ARTS, DEMO_OCCULT, DEMO_LANGUAGES, DEMO_SOURCES, DEMO_INVENTORY, DEMO_CATALOG_IDS } from './demo';
import { idbStore, kvStore, type Store } from './db';
import { LEGACY_WEAPON_ID } from '../data/weapons';

/** Ключ прежней версии (localStorage, до шага 9). */
export const LEGACY_KEY = 'ecdysis.character.v1';
const CURRENT = 'current';

/** Старые refId оружия (до каталога) → id каталога. */
export function upgradeRefs(c: Character): Character {
  if (!c.items.some(i => i.refId && LEGACY_WEAPON_ID[i.refId])) return c;
  return { ...c, items: c.items.map(i => (i.refId && LEGACY_WEAPON_ID[i.refId] ? { ...i, refId: LEGACY_WEAPON_ID[i.refId] } : i)) };
}

/** Демо из прежней версии: добавить недостающие демо-предметы и патроны к ним. */
/** Отметки прежней версии (true) → число отметок (1). */
export function upgradeMarks(c: Character): Character {
  if (!Object.values(c.marks).some(v => typeof v !== 'number')) return c;
  return { ...c, marks: Object.fromEntries(Object.entries(c.marks).filter(([, v]) => v).map(([id, v]) => [id, typeof v === 'number' ? v : 1])) };
}

export function upgradeDemo(c0: Character): Character {
  const c = upgradeMarks(upgradeRefs(c0));
  if (c.id !== 'demo') return c;
  let items = c.items.map(i => { const d = DEMO_ITEMS.find(x => x.id === i.id); return d?.ammo && !i.ammo ? { ...i, ammo: { ...d.ammo } } : i; });
  items = [...items, ...DEMO_ITEMS.filter(d => !items.some(i => i.id === d.id)).map(i => ({ ...i, ...(i.ammo ? { ammo: { ...i.ammo } } : {}) }))];
  const bonds = c.bonds.length ? c.bonds : DEMO_BONDS.map(b => ({ ...b }));
  // Инвентарь демо (шаг 12): добавляется один раз, по первой книге.
  if (!items.some(i => i.id === 'i-book-horis')) items = [...items, ...structuredClone(DEMO_INVENTORY)];
  // Свои предметы прежнего демо заменены предметами каталога.
  items = items.map(i => (i.custom && DEMO_CATALOG_IDS[i.id] ? { id: i.id, refId: DEMO_CATALOG_IDS[i.id] } : i));
  // Оккультное демо (шаг 11): добавляется один раз, если у демо ещё нет Навыков.
  if (c.occult.length) return { ...c, items, bonds };
  return { ...c, items: [...items, ...structuredClone(DEMO_SOURCES).filter(d => !items.some(i => i.id === d.id))], bonds,
    arts: Object.keys(c.arts).length ? c.arts : { ...DEMO_ARTS }, occult: structuredClone(DEMO_OCCULT),
    languages: c.languages.length ? c.languages : DEMO_LANGUAGES.map(l => ({ ...l })) };
}

/**
 * Текущий персонаж: из хранилища; нет — перенос из localStorage прежней версии; нет и его — демо (только при первом запуске).
 * После удаления текущего (метка пуста) — null: открывается список персонажей.
 * Перенесённый ключ удаляется только после записи в хранилище.
 */
export async function loadCurrent(store: Store, legacy?: Pick<Storage, 'getItem' | 'removeItem'>): Promise<Character | null> {
  const id = await store.getMeta(CURRENT);
  const found = id ? await store.get(id) : undefined;
  if (found) return upgradeDemo(found);
  if (id === '') return null;
  let c: Character | undefined;
  try { const s = legacy?.getItem(LEGACY_KEY); if (s) c = JSON.parse(s) as Character; } catch { /* битая запись */ }
  c = upgradeDemo(c ?? demoCharacter());
  await store.put(c); await store.setMeta(CURRENT, c.id);
  try { legacy?.removeItem(LEGACY_KEY); } catch { /* нет хранилища */ }
  return c;
}

/** Аккаунт: почта входа на телефоне (сервера пока нет). Пусто — экран входа. */
const ACCOUNT = 'account';
export const loadAccount = async (store: Store) => (await store.getMeta(ACCOUNT)) || undefined;
export const saveAccount = (store: Store, email: string) => store.setMeta(ACCOUNT, email);

/** Сделать персонажа текущим. */
export const setCurrent = (store: Store, id: string) => store.setMeta(CURRENT, id);

/** Удалить персонажа и журнал; текущего больше нет — откроется список персонажей. */
export async function deleteCurrent(store: Store, id: string): Promise<void> {
  await store.remove(id);
  await store.setMeta(CURRENT, '');
}

/** IndexedDB; если браузер её не даёт (частный режим) — localStorage. */
export async function openStore(): Promise<Store> {
  try { return await idbStore(); } catch { return kvStore(localStorage); }
}

/** Запись — после каждой правки, по очереди: следующая ждёт предыдущую. */
export function useCharacter(initial: Character, store: Store) {
  const [c, setC] = useState<Character>(initial);
  const queue = useRef(Promise.resolve());
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    queue.current = queue.current.then(() => store.put(c)).catch(() => { /* нет места — правка остаётся в памяти */ });
  }, [c, store]);
  const update = useCallback((f: (c: Character) => Character) => setC(prev => ({ ...f(prev), updatedAt: new Date().toISOString() })), []);
  /** Другой персонаж целиком (после удаления): без updatedAt-правки. */
  const replace = useCallback((next: Character) => setC(next), []);
  return [c, update, replace] as const;
}
