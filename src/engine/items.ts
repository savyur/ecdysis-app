// Предмет инвентаря: вид, название, Аспекты, описание, применения — из своего предмета (custom) или каталога (refId).
import type { ArmorRef, AspectId, AspectValues, ItemInstance, WeaponRef } from '../data/types';
import { ARMOR_BY_ID } from '../data/armor';
import { REF_BY_ID } from '../data/weapons';
import { BOOK_BY_ID } from '../data/occult';
import { MEMORY_BY_ID, SUBSTANCE_BY_ID, TOOL_BY_ID } from '../data/items';
import type { Source } from './threshold';

export type ItemKind = 'consumable' | 'tool' | 'weapon' | 'armor' | 'book' | 'memory' | 'gear';
export const GROUPS: { kind: 'consumable' | 'tool' | 'gear' | 'book' | 'memory'; title: string }[] = [
  { kind: 'consumable', title: 'Расходники' }, { kind: 'tool', title: 'Инструменты' }, { kind: 'gear', title: 'Снаряжение' },
  { kind: 'book', title: 'Книги' }, { kind: 'memory', title: 'Воспоминания' },
];

/** Карточка оружия предмета: свой предмет (custom.weapon) или справочник. id — refId, иначе id предмета. */
export function weaponRef(i: ItemInstance): WeaponRef | undefined {
  if (i.custom?.weapon) return { id: i.refId ?? i.id, name: i.custom.name, description: i.custom.description ?? '', ...i.custom.weapon };
  return i.refId ? REF_BY_ID[i.refId] : undefined;
}
/** Карточка брони предмета: свой предмет (custom.armor) или справочник. */
export function armorRef(i: ItemInstance): ArmorRef | undefined {
  if (i.custom?.armor) return { id: i.refId ?? i.id, name: i.custom.name, description: i.custom.description ?? '', ...i.custom.armor };
  return i.refId ? ARMOR_BY_ID[i.refId] : undefined;
}

export function itemKind(i: ItemInstance): ItemKind {
  if (i.custom?.weapon) return 'weapon';
  if (i.custom?.armor) return 'armor';
  const id = i.refId;
  if (id) {
    if (REF_BY_ID[id]) return 'weapon';
    if (ARMOR_BY_ID[id]) return 'armor';
    if (BOOK_BY_ID[id]) return 'book';
    if (SUBSTANCE_BY_ID[id]) return 'consumable';
    if (TOOL_BY_ID[id]) return 'tool';
    if (MEMORY_BY_ID[id]) return 'memory';
  }
  const t = i.custom?.type;
  return t === 'tool' || t === 'memory' || t === 'gear' || t === 'consumable' ? t : 'gear';
}
/** Группа экрана: оружие и броня — «Снаряжение». */
export const itemGroup = (i: ItemInstance) => { const k = itemKind(i); return k === 'weapon' || k === 'armor' ? 'gear' : k; };

const refOf = (i: ItemInstance) => {
  const id = i.refId ?? '';
  return REF_BY_ID[id] ?? ARMOR_BY_ID[id] ?? BOOK_BY_ID[id] ?? SUBSTANCE_BY_ID[id] ?? TOOL_BY_ID[id] ?? MEMORY_BY_ID[id];
};
export const itemTitle = (i: ItemInstance): string => i.custom?.name ?? refOf(i)?.name ?? i.refId ?? i.id;
export const itemDescription = (i: ItemInstance): string => i.custom?.description ?? refOf(i)?.description ?? '';
/** Техника карточки предмета (rule, 4 декабря): свойства с числами (Кросс-сталь). */
export const itemRule = (i: ItemInstance): string => (i.custom ? '' : refOf(i)?.rule ?? '');

/** Свои Аспекты предмета (без книги: у книги — Аспект порога, не поглощается). */
export function itemAspectValues(i: ItemInstance): AspectValues {
  if (i.custom) return i.custom.aspects ?? {};
  const id = i.refId ?? '';
  return (SUBSTANCE_BY_ID[id] ?? TOOL_BY_ID[id] ?? MEMORY_BY_ID[id])?.aspects ?? {};
}

/** Аспекты строки: свои предмета; у книги — Аспект и порог. По убыванию, до 6. */
export function itemAspects(i: ItemInstance): [AspectId, number][] {
  const b = i.refId ? BOOK_BY_ID[i.refId] : undefined;
  const a: AspectValues = b ? { [b.aspect]: b.threshold } : itemAspectValues(i);
  return (Object.entries(a) as [AspectId, number][]).filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]).slice(0, 6);
}
/** «Сильное»: любой Аспект ≥ 4. */
/** Сильный предмет: Аспект от 4. У книг метки нет: их Аспект — порог изучения, а не сила. */
export const isStrong = (i: ItemInstance) => itemKind(i) !== 'book' && itemAspects(i).some(([, v]) => v >= 4);

/** Многоразовый инструмент (uses «reusable» в каталоге): не тратится и не поглощается. */
export const isReusable = (i: ItemInstance) => itemKind(i) === 'tool' && (i.refId ? TOOL_BY_ID[i.refId]?.uses === 'reusable' : !i.custom?.uses);

/** Применения: инструмент и броня — «осталось / всего». */
export function itemUses(i: ItemInstance): { left: number; max: number } | null {
  const armor = armorRef(i);
  if (armor) return { left: i.usesLeft ?? armor.uses, max: armor.uses };
  if (itemKind(i) !== 'tool') return null;
  const ref = i.refId ? TOOL_BY_ID[i.refId]?.uses : i.custom?.uses;
  return typeof ref === 'number' && ref > 0 ? { left: i.usesLeft ?? ref, max: ref } : null;
}

/** Предмет как источник порога. Расходник поглощается, инструмент тратит применение; многоразовый и Воспоминание — «место», не тратятся. */
export function itemSource(i: ItemInstance): Source | null {
  const k = itemKind(i);
  if (k !== 'consumable' && k !== 'tool' && k !== 'memory') return null;
  const aspects = itemAspectValues(i);
  if (!Object.values(aspects).some(v => v! > 0)) return null;
  const kind: Source['kind'] = k === 'memory' || isReusable(i) ? 'place' : k === 'tool' ? 'tool' : 'consumable';
  return { id: i.id, kind, aspects, usesLeft: itemUses(i)?.left };
}
