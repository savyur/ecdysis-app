// Ручная правка ОЗ и ОВ (StatusSheet). Источник: Компоненты → StatusSheet; Ядро правил → «Раны и Воля».
import type { Character } from '../data/types';
import { hpMax, wpMax } from './character';
import { spendWill, BURNOUT_AT, type Breakdown } from './will';
import { wornArmor, strongestIntact, type Worn } from './armor';

export type StatusKind = 'hp' | 'wp';
export const STATUS_MAX = { hp: hpMax, wp: wpMax };

/** Предупреждение по итогу: порог 2 и 0. */
export function statusWarning(kind: StatusKind, next: number): string | null {
  if (kind === 'hp') return next <= 0 ? 'При 0 ОЗ персонаж умирает' : next <= 2 ? 'При 2 ОЗ персонаж теряет сознание' : null;
  return next <= 0 ? 'При 0 ОВ — срыв: обострение расстройства или трещина' : next <= BURNOUT_AT ? 'При 2 ОВ — штраф −10 ко всем проверкам' : null;
}

/** Применить изменение. ОВ вниз — через spendWill (срыв при 0). Границы 0 и максимум. */
export function applyStatus(c: Character, kind: StatusKind, delta: number): { c: Character; breakdown: Breakdown } {
  const max = STATUS_MAX[kind](c);
  const cur = c[kind].cur;
  const next = Math.max(0, Math.min(max, cur + delta));
  if (kind === 'wp' && next < cur) return spendWill(c, cur - next);
  return { c: { ...c, [kind]: { ...c[kind], cur: next } }, breakdown: null };
}

export interface ArmorHit { worn: Worn; armor: number; usesAfter: number; damage: number }

/**
 * Урон по броне: одно «Применить» — одно попадание. Из урона вычитается значение сильнейшей целой надетой брони,
 * итог не меньше 1; с неё снимается 1 прочности (Компоненты → StatusSheet, «Правки 28 ноября»).
 */
export function armorHit(c: Character, delta: number): ArmorHit | null {
  if (delta >= 0) return null;
  const worn = wornArmor(c);
  const i = strongestIntact(worn);
  if (i < 0) return null;
  const w = worn[i];
  return { worn: w, armor: w.ref.value, usesAfter: w.usesLeft - 1, damage: Math.max(1, -delta - w.ref.value) };
}

/** Итог ОЗ с учётом брони. */
export function hpResult(c: Character, delta: number, onArmor: boolean): number {
  const hit = onArmor ? armorHit(c, delta) : null;
  const max = STATUS_MAX.hp(c);
  return Math.max(0, Math.min(max, c.hp.cur + (hit ? -hit.damage : delta)));
}

/** Применить урон по броне: ОЗ и прочность сильнейшей брони вместе. */
export function applyHpArmor(c: Character, delta: number): Character {
  const hit = armorHit(c, delta);
  if (!hit) return applyStatus(c, 'hp', delta).c;
  const hp = { ...c.hp, cur: hpResult(c, delta, true) };
  const items = c.items.map(it => (it === hit.worn.item ? { ...it, usesLeft: hit.usesAfter } : it));
  return { ...c, hp, items };
}
