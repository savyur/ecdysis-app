// Надетая броня персонажа: предметы Инвентаря с equipped и справочником брони. Источник: Ядро правил → «Броня»; Компоненты → StatusSheet hp.
import type { ArmorRef, Character, ItemInstance } from '../data/types';
import { ARMOR_BY_ID } from '../data/armor';
import type { ArmorPiece } from './combat';

export interface Worn { item: ItemInstance; ref: ArmorRef; usesLeft: number }

/** Надетая броня; прочность — usesLeft предмета, иначе полная (uses). */
export function wornArmor(c: Pick<Character, 'items'>): Worn[] {
  return c.items.flatMap(item => {
    const ref = item.equipped && item.refId ? ARMOR_BY_ID[item.refId] : undefined;
    return ref ? [{ item, ref, usesLeft: item.usesLeft ?? ref.uses }] : [];
  });
}

export const toPiece = (w: Worn): ArmorPiece => ({ value: w.ref.value, covers: w.ref.covers, penalty: w.ref.penalty, usesLeft: w.usesLeft });

/** Сильнейший целый надетый предмет: он принимает попадание (Правки 28 ноября). −1 — нечем. */
export function strongestIntact(worn: Worn[]): number {
  let index = -1;
  worn.forEach((w, i) => { if (w.usesLeft > 0 && (index < 0 || w.ref.value > worn[index].ref.value)) index = i; });
  return index;
}

/** Штраф снаряжения: модификатор «снаряжение» от надетой брони (сильнейший штраф по умению). */
export function gearPenalty(c: Pick<Character, 'items'>, skillId: string): number {
  let v = 0;
  for (const i of c.items) {
    const p = i.equipped && i.refId ? ARMOR_BY_ID[i.refId]?.penalty : undefined;
    if (p && p.skills.includes(skillId)) v = Math.min(v, p.value);
  }
  return v;
}

