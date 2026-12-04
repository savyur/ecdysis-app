// Спинтрии: кошелёк, трата со сдачей, получение, поглощение монеты, монета как источник порога (4 декабря).
// Спецификация: design-work/spec/Спинтрии 2026-12-04.md. Трата чисел Аспекты не меняет; поглощение — как расходник.
import type { AspectId, Character, SpintriaId } from '../data/types';
import { COIN_BY_ID, COIN_IDS } from '../data/spintriae';
import type { Source } from './threshold';

export type Coins = Partial<Record<SpintriaId, number>>;

export const coinCount = (c: Character, id: SpintriaId) => c.purse?.[id] ?? 0;
/** Сумма в числах: номинал × монеты. */
export const total = (coins: Coins = {}) => COIN_IDS.reduce((s, id) => s + (coins[id] ?? 0) * COIN_BY_ID[id].value, 0);
export const coinsNumber = (coins: Coins) => COIN_IDS.reduce((s, id) => s + (coins[id] ?? 0), 0);

/** «1 число», «2 числа», «5 чисел». */
export function numberWord(n: number): string {
  const a = Math.abs(n) % 100, b = a % 10;
  return a > 10 && a < 20 ? 'чисел' : b === 1 ? 'число' : b >= 2 && b <= 4 ? 'числа' : 'чисел';
}
export const numbers = (n: number) => `${n} ${numberWord(n)}`;

/** Трата и получение: take списывается (не больше, чем есть), give добавляется. */
export function applyPurse(c: Character, give: Coins, take: Coins = {}): Character {
  const purse: Coins = {};
  for (const id of COIN_IDS) purse[id] = Math.max(0, coinCount(c, id) - (take[id] ?? 0)) + (give[id] ?? 0);
  return { ...c, purse };
}

/** Поглотить одну монету: Аспект монеты +номинал, монета исчезает. */
export function absorbCoin(c: Character, id: SpintriaId): Character {
  if (coinCount(c, id) < 1) return c;
  const r = COIN_BY_ID[id];
  const next = applyPurse(c, {}, { [id]: 1 });
  return { ...next, aspects: { ...next.aspects, [r.aspect]: { ...next.aspects[r.aspect], cur: next.aspects[r.aspect].cur + r.value } } };
}

// Монета как источник порога (В1 А): id источника «coin:<номинал>», одна монета номинала на порог.
export const COIN_PREFIX = 'coin:';
export const coinSourceId = (id: SpintriaId) => `${COIN_PREFIX}${id}`;
export const coinOf = (sourceId: string): SpintriaId | undefined => (sourceId.startsWith(COIN_PREFIX) ? sourceId.slice(COIN_PREFIX.length) as SpintriaId : undefined);
export function coinSource(c: Character, sourceId: string): Source | null {
  const id = coinOf(sourceId);
  if (!id || coinCount(c, id) < 1) return null;
  const r = COIN_BY_ID[id];
  return { id: sourceId, kind: 'consumable', aspects: { [r.aspect]: r.value } };
}
/** Монеты с Аспектом порога: номинал есть в кошельке. */
export const coinsFor = (c: Character, aspect: AspectId) => COIN_IDS.filter(id => COIN_BY_ID[id].aspect === aspect && coinCount(c, id) > 0);
/** Списать монеты, ушедшие в порог. */
export const spendCoinSources = (c: Character, sourceIds: string[]): Character => {
  const take: Coins = {};
  for (const s of sourceIds) { const id = coinOf(s); if (id) take[id] = (take[id] ?? 0) + 1; }
  return Object.keys(take).length ? applyPurse(c, {}, take) : c;
};
