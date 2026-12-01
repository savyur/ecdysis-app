// Инвентарь и поглощение. Источник: Экраны → «Инвентарь и поглощение»; Компоненты → ItemSheet, AddItemSheet, BookSheet.
import type { AspectId, Character, ItemInstance, RulesVersion, Tier } from '../data/types';
import { ARMOR_BY_ID } from '../data/armor';
import { REF_BY_ID } from '../data/weapons';
import { BOOK_BY_ID, OCCULT_BY_ID } from '../data/occult';
import { CONTRARY, raise, type Aspects } from './aspects';
import { bookTier } from './occult';
import { RULES, payWithSources, type CastResult } from './occult';
import { markOnFail } from './character';

export type ItemKind = 'consumable' | 'tool' | 'weapon' | 'armor' | 'book' | 'memory' | 'gear';
export const GROUPS: { kind: 'consumable' | 'tool' | 'gear' | 'book' | 'memory'; title: string }[] = [
  { kind: 'consumable', title: 'Расходники' }, { kind: 'tool', title: 'Инструменты' }, { kind: 'gear', title: 'Снаряжение' },
  { kind: 'book', title: 'Книги' }, { kind: 'memory', title: 'Воспоминания' },
];

export function itemKind(i: ItemInstance): ItemKind {
  if (i.refId) {
    if (REF_BY_ID[i.refId]) return 'weapon';
    if (ARMOR_BY_ID[i.refId]) return 'armor';
    if (BOOK_BY_ID[i.refId]) return 'book';
  }
  const t = i.custom?.type;
  return t === 'tool' || t === 'memory' || t === 'gear' ? t : t === 'consumable' ? 'consumable' : 'gear';
}
/** Группа экрана: оружие и броня — «Снаряжение». */
export const itemGroup = (i: ItemInstance) => { const k = itemKind(i); return k === 'weapon' || k === 'armor' ? 'gear' : k; };

export function itemTitle(i: ItemInstance): string {
  const id = i.refId ?? '';
  return i.custom?.name ?? REF_BY_ID[id]?.name ?? ARMOR_BY_ID[id]?.name ?? BOOK_BY_ID[id]?.name ?? id;
}

/** Аспекты строки: свои предмета; у книги — Аспект и порог. По убыванию, до 6. */
export function itemAspects(i: ItemInstance): [AspectId, number][] {
  const b = i.refId ? BOOK_BY_ID[i.refId] : undefined;
  const a: Partial<Record<AspectId, number>> = b ? { [b.aspect]: b.threshold } : i.custom?.aspects ?? {};
  return (Object.entries(a) as [AspectId, number][]).filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]).slice(0, 6);
}
/** «Сильное»: любой Аспект ≥ 4. */
export const isStrong = (i: ItemInstance) => itemAspects(i).some(([, v]) => v >= 4);

/** Применения: инструмент и броня — «осталось / всего». */
export function itemUses(i: ItemInstance): { left: number; max: number } | null {
  const armor = i.refId ? ARMOR_BY_ID[i.refId] : undefined;
  if (armor) return { left: i.usesLeft ?? armor.uses, max: armor.uses };
  const max = i.custom?.uses;
  return itemKind(i) === 'tool' && max ? { left: i.usesLeft ?? max, max } : null;
}

/** Контрарные Аспекты внутри предмета гасят друг друга; персонажу — остаток. */
export function netAspects(a: Partial<Record<AspectId, number>>): { net: Partial<Record<AspectId, number>>; cancelled: [AspectId, AspectId][] } {
  const net: Partial<Record<AspectId, number>> = { ...a };
  const cancelled: [AspectId, AspectId][] = [];
  for (const id of Object.keys(a) as AspectId[]) {
    const c = CONTRARY[id];
    if (!c || !(net[id]! > 0) || !(net[c]! > 0)) continue;
    const m = Math.min(net[id]!, net[c]!);
    net[id]! -= m; net[c]! -= m;
    cancelled.push([id, c]);
  }
  for (const k of Object.keys(net) as AspectId[]) if (!net[k]) delete net[k];
  return { net, cancelled };
}

/** Поглощаются расходники и инструменты с Аспектами; Воспоминание — источник порога, не тратится. */
export const canAbsorb = (i: ItemInstance) => ['consumable', 'tool'].includes(itemKind(i)) && itemAspects(i).length > 0;

/** Аспекты после поглощения (с качелями). */
export const absorbAspects = (a: Aspects, i: ItemInstance) => raise(a, netAspects(i.custom?.aspects ?? {}).net);

/** Поглотить: Аспекты растут; расходник исчезает, инструмент теряет одно применение (последнее — исчезает). */
export function absorbItem(c: Character, itemId: string): Character {
  const i = c.items.find(x => x.id === itemId);
  if (!i || !canAbsorb(i)) return c;
  return { ...c, aspects: absorbAspects(c.aspects, i), items: useUp(c.items, i, true) };
}

function useUp(items: ItemInstance[], i: ItemInstance, one: boolean): ItemInstance[] {
  const u = itemUses(i);
  if (one && u && itemKind(i) === 'tool' && u.left > 1) return items.map(x => (x.id === i.id ? { ...x, usesLeft: u.left - 1 } : x));
  return items.filter(x => x.id !== i.id);
}
/** Лишиться: Аспекты не поглощаются; у инструмента — одно применение или весь предмет. */
export const discardItem = (c: Character, itemId: string, one = false): Character => {
  const i = c.items.find(x => x.id === itemId);
  return i ? { ...c, items: useUp(c.items, i, one) } : c;
};

/** Перезарядить: из запаса в оружие до магазина. */
export function reload(c: Character, itemId: string): Character {
  return { ...c, items: c.items.map(i => {
    if (i.id !== itemId || !i.ammo) return i;
    const n = Math.min(i.ammo.reserve, i.ammo.max - i.ammo.cur);
    return { ...i, ammo: { ...i.ammo, cur: i.ammo.cur + n, reserve: i.ammo.reserve - n } };
  }) };
}
export const canReload = (i: ItemInstance) => !!i.ammo && i.ammo.reserve > 0 && i.ammo.cur < i.ammo.max;
export const setReserve = (c: Character, itemId: string, n: number): Character =>
  ({ ...c, items: c.items.map(i => (i.id === itemId && i.ammo ? { ...i, ammo: { ...i.ammo, reserve: Math.max(0, n) } } : i)) });

/** Надеть / Снять броню. */
export const toggleEquip = (c: Character, itemId: string): Character =>
  ({ ...c, items: c.items.map(i => (i.id === itemId ? { ...i, equipped: !i.equipped } : i)) });

// ——— Книги (BookSheet). Данные → «Оккультное и прокачка: логика», Ядро → «Ступени и книги».
/** Книга прочитана: отметка у предмета или книга в booksRead Навыка. */
export const isRead = (c: Character, i: ItemInstance) => !!i.read || c.occult.some(s => s.booksRead.includes(i.refId ?? ''));
/** Модификатор броска языка по ярусу книги: I +20, II +10, III 0, IV −10. */
export const tierLangMod = (tier: Tier) => [20, 10, 0, -10][tier - 1];
/** Трата при чтении: 1 Аспект, в усложнённых правилах — ярус книги. */
export const studyCost = (threshold: number, rules: RulesVersion = RULES) => (rules === 'advanced' ? bookTier(threshold) : 1);

/** Оплата изучения: Аспект книги добирается до порога, списывается трата; источники поглощаются. */
export function payStudy(c: Character, itemId: string, sourceIds: string[], rules: RulesVersion = RULES): CastResult | null {
  const b = BOOK_BY_ID[c.items.find(i => i.id === itemId)?.refId ?? ''];
  return b ? payWithSources(c, b.aspect, b.threshold, studyCost(b.threshold, rules), sourceIds, rules) : null;
}

/**
 * Итог изучения. Успех — книга прочитана; Навык книги встаёт в «ОККУЛЬТНЫЕ НАВЫКИ», если развито одно из его Искусств
 * (книга открывает свой Аспект, если он Аспект Навыка). Провал — повтор после отдыха, отметка языку.
 */
export function finishStudy(c: Character, itemId: string, ok: boolean, langId?: string): Character {
  const item = c.items.find(i => i.id === itemId);
  const b = item?.refId ? BOOK_BY_ID[item.refId] : undefined;
  if (!item || !b) return c;
  if (!ok) return { ...(langId ? markOnFail(c, langId, false) : c), items: c.items.map(i => (i.id === itemId ? { ...i, studyFailed: true } : i)) };
  let next: Character = { ...c, items: c.items.map(i => (i.id === itemId ? { ...i, read: true, studyFailed: false } : i)) };
  const ref = b.skillId ? OCCULT_BY_ID[b.skillId] : undefined;
  if (!ref) return next;
  const opens = ref.aspects.includes(b.aspect) ? [b.aspect] : [];
  const have = next.occult.find(s => s.skillId === ref.id);
  if (have) {
    next = { ...next, occult: next.occult.map(s => (s.skillId === ref.id ? { ...s, booksRead: s.booksRead.includes(b.id) ? s.booksRead : [...s.booksRead, b.id], aspectsOpen: [...new Set([...s.aspectsOpen, ...opens])] } : s)) };
  } else {
    const arts = ref.arts.map(a => a.art).filter(a => (c.arts[a] ?? 0) > 0).sort((x, y) => (c.arts[y] ?? 0) - (c.arts[x] ?? 0));
    if (arts.length) next = { ...next, occult: [...next.occult, { skillId: ref.id, art: arts[0], tiersOpen: [], aspectsOpen: opens, booksRead: [b.id] }] };
  }
  return next;
}
