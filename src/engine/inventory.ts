// Инвентарь и поглощение. Источник: Экраны → «Инвентарь и поглощение»; Компоненты → ItemSheet, AddItemSheet, BookSheet.
import type { AspectId, Character, ItemInstance, OccultSkill, RulesVersion, Tier } from '../data/types';
import { BOOK_BY_ID, OCCULT_BY_ID } from '../data/occult';
import { CONTRARY, raise, type Aspects } from './aspects';
import { bookTier, earnedTiers } from './occult';
import { RULES, payWithSources, type CastResult } from './occult';
import { isReusable, itemAspectValues, itemAspects, itemKind, itemUses } from './items';
import { markOnFail } from './character';

export { GROUPS, armorRef, weaponRef, itemKind, itemGroup, itemTitle, itemAspectValues, itemAspects, itemDescription, isStrong, isReusable, itemUses, type ItemKind } from './items';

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

/** Поглощаются расходники и инструменты с применениями; многоразовый инструмент и Воспоминание — источник порога, не тратятся. */
export const canAbsorb = (i: ItemInstance) => ['consumable', 'tool'].includes(itemKind(i)) && !isReusable(i) && itemAspects(i).length > 0;

/** Аспекты после поглощения (с качелями). */
export const absorbAspects = (a: Aspects, i: ItemInstance) => raise(a, netAspects(itemAspectValues(i)).net);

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
/** Ступени по книгам после прочтения ещё одной. */
const earnedAfter = (s: OccultSkill, th: number) => earnedTiers([...s.booksRead.map(id => BOOK_BY_ID[id]?.threshold).filter((n): n is number => n !== undefined), th]);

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
    next = { ...next, occult: next.occult.map(s => (s.skillId === ref.id ? { ...s, booksRead: s.booksRead.includes(b.id) ? s.booksRead : [...s.booksRead, b.id], ...(s.tiersEarned !== undefined ? { tiersEarned: Math.max(s.tiersEarned, earnedAfter(s, b.threshold)) } : {}), aspectsOpen: [...new Set([...s.aspectsOpen, ...opens])] } : s)) };
  } else {
    // Навык встаёт сразу; Искусство — самое сильное из Искусств Навыка, без них — первое (0%): ступени ждут Искусства (гл. 23).
    const arts = ref.arts.map(a => a.art).sort((x, y) => (c.arts[y] ?? 0) - (c.arts[x] ?? 0));
    if (arts.length) next = { ...next, occult: [...next.occult, { skillId: ref.id, art: arts[0], tiersOpen: [], aspectsOpen: opens, booksRead: [b.id] }] };
  }
  return next;
}
