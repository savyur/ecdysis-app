// Ручная правка ОЗ и ОВ (StatusSheet). Источник: Компоненты → StatusSheet; Ядро правил → «Раны и Воля».
import type { Character } from '../data/types';
import { hpMax, wpMax } from './character';
import { spendWill, BURNOUT_AT, type Breakdown } from './will';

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
