// Трата Аспектов (SpendSheet). Источник: Компоненты → «Трата».
import type { AspectId, Character } from '../data/types';
import { spend, type Aspects } from './aspects';
import { addCrack } from './soul';

/** Недобор: сверх доступного — всего не больше 4 по всем строкам; закрывает трещина. */
export const SHORTFALL_MAX = 4;
export type Amounts = Partial<Record<AspectId, number>>;

/** Недобор по всем строкам: сумма превышений над текущим. */
export const shortfall = (a: Aspects, amounts: Amounts) =>
  (Object.entries(amounts) as [AspectId, number][]).reduce((s, [id, n]) => s + Math.max(0, n - a[id].cur), 0);

/** Предел счётчика строки: текущее + остаток недобора без этой строки. */
export function rowMax(a: Aspects, amounts: Amounts, id: AspectId): number {
  const others = shortfall(a, { ...amounts, [id]: 0 });
  return a[id].cur + (SHORTFALL_MAX - others);
}

/** «Потратить» доступна: есть что тратить; при недоборе — отмечена трещина. */
export const canSpend = (a: Aspects, amounts: Amounts, crack: boolean) =>
  Object.values(amounts).some(n => (n ?? 0) > 0) && (shortfall(a, amounts) === 0 || crack);

/** Трата: из текущего, без качелей, не ниже 0; при недоборе — трещина сразу. */
export function spendAspects(c: Character, amounts: Amounts): Character {
  const next = { ...c, aspects: spend(c.aspects, amounts) };
  return shortfall(c.aspects, amounts) > 0 ? addCrack(next) : next;
}

/** «К базе»: выбранные Аспекты на базу в обе стороны, без качелей. */
export function resetToBase(a: Aspects, ids: AspectId[]): Aspects {
  const next = structuredClone(a);
  for (const id of ids) next[id].cur = next[id].base;
  return next;
}
