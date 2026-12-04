// Душа: расчёты. Источник: Ядро правил → «Душа: расчёты» (28 ноября).
import type { AspectId, Character, SoulPart } from '../data/types';
import { CRACK_COVER } from './threshold';
import { target, step, isSuccess, type Step } from './roll';
import { knockSoulMod } from './aspects';

/** Клеток трещин у части Души. */
export const CRACK_CELLS = 3;
export const BOND_BONUS = 10;

/** Сжечь Волю: N ОВ от 1 до ОВ − 1 (willRange), цель = N × 5 в границах 10–95. */
export function burnWillTarget(n: number): number {
  return target(n * 5)!;
}

/** Сжечь Волю: ОВ тратятся при любом результате, успех снимает одну трещину. */
export function burnWill(c: Character, n: number, roll: number): { c: Character; step: Step } {
  const k = Math.max(1, Math.min(n, c.wp.cur));
  const s = step(roll, burnWillTarget(k));
  const cracks = isSuccess(s) ? Math.max(0, c.soul.cracks - 1) : c.soul.cracks;
  return { c: { ...c, wp: { ...c.wp, cur: c.wp.cur - k }, soul: { ...c.soul, cracks } }, step: s };
}

/** Проверка Души: Душа × 10 с модификатором Стука; Медитация со Связью рядом — +10. */
export function soulCheckTarget(c: Character, bondNear = false): number | null {
  const mods = [];
  const k = knockSoulMod(c.aspects); if (k) mods.push({ source: 'knock', value: k });
  if (bondNear) mods.push({ source: 'bond', value: BOND_BONUS });
  return target(c.soul.whole * 10, mods);
}

/** Сбросить часть Души: целых −1, трещины стираются. */
export function dropPart(c: Character, part?: SoulPart): Character {
  return { ...c, soul: { whole: Math.max(0, c.soul.whole - 1), cracks: 0, lostParts: part ? [...c.soul.lostParts, part] : c.soul.lostParts } };
}

/** Медитация: успех — трещины стираются; провал — одна часть сброшена, трещины стираются. */
export function meditate(c: Character, roll: number, bondNear = false, part?: SoulPart): { c: Character; step: Step } {
  const t = soulCheckTarget(c, bondNear);
  const s = t === null ? 'fail' : step(roll, t);
  return { c: isSuccess(s) ? { ...c, soul: { ...c.soul, cracks: 0 } } : dropPart(c, part), step: s };
}

/** Трещина: заполнили все клетки — часть сброшена сразу, без проверки. */
export function addCrack(c: Character, part?: SoulPart): Character {
  const cracks = c.soul.cracks + 1;
  return cracks >= CRACK_CELLS ? dropPart(c, part) : { ...c, soul: { ...c.soul, cracks } };
}

// Усложнённые правила: трещины у частей (экран Души, 30 ноября).
export const SOUL_MAX = 9;

/** Перенасыщение (усложнённые правила): текущее значение Аспекта 12 и выше. Переход через порог — бросок Души, провал — трещина. */
export const OVERFLOW = 12;
export const overflowCrossed = (prev: Character['aspects'], next: Character['aspects']) =>
  (Object.keys(next) as (keyof Character['aspects'])[]).filter(a => prev[a] && prev[a].cur < OVERFLOW && next[a].cur >= OVERFLOW);
export type SoulTier = 'human' | 'detached' | 'alien';
/** Ступень: 9–7 Человек, 6–4 Отстранённый, 3–1 Чужой. */
export const soulTier = (whole: number): SoulTier => (whole >= 7 ? 'human' : whole >= 4 ? 'detached' : 'alien');
/** Цена (Связи и ХАР в быту) и дар (Искусства) ступени. */
export const TIER_MODS: Record<SoulTier, { cost: number; gift: number }> = { human: { cost: 0, gift: 0 }, detached: { cost: -10, gift: 10 }, alien: { cost: -20, gift: 20 } };

export const isLost = (c: Character, part: SoulPart) => c.soul.lostParts.includes(part);
export const partCracks = (c: Character, part: SoulPart) => c.soul.partCracks?.[part] ?? 0;

/** Трещины части: 0…CRACK_CELLS − 1. Третья клетка — сброс, его делает castPart. */
export function setPartCracks(c: Character, part: SoulPart, n: number): Character {
  const v = Math.max(0, Math.min(CRACK_CELLS - 1, n));
  return { ...c, soul: { ...c.soul, partCracks: { ...c.soul.partCracks, [part]: v } } };
}

export type Cause = { kind: 'ailment' | 'disorder'; id?: string };
/** Отбросить часть: Душа −1, трещины и Порчи части снимаются, последствие записывается. */
export function castPart(c: Character, part: SoulPart, cause?: Cause): Character {
  if (isLost(c, part)) return withCause(c, part, cause);
  const next: Character = {
    ...c,
    soul: { ...c.soul, whole: Math.max(0, c.soul.whole - 1), lostParts: [...c.soul.lostParts, part], partCracks: { ...c.soul.partCracks, [part]: 0 } },
    taints: c.taints.filter(t => t.part !== part),
  };
  return withCause(next, part, cause);
}

/** Последствие сброшенной части: одно — Недуг или Расстройство. */
function withCause(c: Character, part: SoulPart, cause?: Cause): Character {
  const disorders = c.disorders.filter(d => d.part !== part);
  const ailments = (c.ailments ?? []).filter(a => a.part !== part);
  if (cause?.id) (cause.kind === 'ailment' ? ailments : disorders).push({ id: cause.id, part });
  return { ...c, disorders, ailments };
}

/** Восстановить часть: Душа +1, часть целая, без трещин, последствие снято. */
export function restorePart(c: Character, part: SoulPart): Character {
  if (!isLost(c, part)) return c;
  return {
    ...c,
    soul: { ...c.soul, whole: Math.min(SOUL_MAX, c.soul.whole + 1), lostParts: c.soul.lostParts.filter(p => p !== part), partCracks: { ...c.soul.partCracks, [part]: 0 } },
    disorders: c.disorders.filter(d => d.part !== part),
    ailments: (c.ailments ?? []).filter(a => a.part !== part),
  };
}

/** «На Связь»: трещину принимает Связь, её значение −1d4 (не ниже 0). */
export function deflectToBond(c: Character, bondId: string, loss: number): Character {
  return { ...c, bonds: c.bonds.map(b => (b.id === bondId ? { ...b, value: Math.max(0, b.value - loss) } : b)) };
}

/** «Сжечь Волю»: N — от 1 до ОВ − 1; ОВ ≤ 1 — нельзя. */
export const willRange = (wp: number): [number, number] | null => (wp <= 1 ? null : [1, wp - 1]);

/** Порчи части: только вручную игроком. Порча занимает клетку трещины. */
export function setPartTaints(c: Character, part: SoulPart, ids: string[]): Character {
  return { ...c, taints: [...c.taints.filter(t => t.part !== part), ...ids.map(id => ({ id, part }))] };
}

/** Последствие части сейчас: Недуг или Расстройство. */
export function partCause(c: Character, part: SoulPart): Cause | undefined {
  const a = (c.ailments ?? []).find(x => x.part === part);
  if (a) return { kind: 'ailment', id: a.id };
  const d = c.disorders.find(x => x.part === part);
  return d ? { kind: 'disorder', id: d.id } : undefined;
}

// Лечение (28. Расстройства и недуги): набрать порог Аспекта по правилам сложения; порог списывается.
// Недобор до 4 закрывает одна трещина (допущение: трещина — в лечимую часть).
export type CureNeed = { aspect: AspectId; value: number; have: number; short: number };
export const cureNeed = (c: Character, aspect: AspectId, value: number): CureNeed => {
  const have = c.aspects[aspect].cur;
  return { aspect, value, have, short: Math.max(0, value - have) };
};
/** Можно лечить: порог набран или недобор до 4 с трещиной. */
export const canCure = (n: CureNeed, crack: boolean) => n.short === 0 || (crack && n.short <= CRACK_COVER);

function payCure(c: Character, n: CureNeed): Character {
  return { ...c, aspects: { ...c.aspects, [n.aspect]: { ...c.aspects[n.aspect], cur: Math.max(0, n.have - n.value) } } };
}

/** Порча вылечена: Аспект −порог, Порча снята, клетка свободна. */
export function cureTaint(c: Character, part: SoulPart, taintId: string, n: CureNeed, crack: boolean): Character {
  let next = payCure(c, n);
  next = { ...next, taints: next.taints.filter(t => !(t.id === taintId && t.part === part)) };
  return n.short > 0 && crack ? setPartCracks(next, part, partCracks(next, part) + 1) : next;
}

/** Текущий порог лечения Недуга: свежий — min, за вылазку без лечения +1, до max. */
export const ailmentCure = (c: Character, part: SoulPart, min: number) => (c.ailments ?? []).find(a => a.part === part)?.cure ?? min;
export function setAilmentCure(c: Character, part: SoulPart, v: number): Character {
  return { ...c, ailments: (c.ailments ?? []).map(a => (a.part === part ? { ...a, cure: v } : a)) };
}

/** Недуг исцелён: Аспект −порог, часть возвращается (Душа +1). */
export function cureAilment(c: Character, part: SoulPart, n: CureNeed, crack: boolean): Character {
  const next = restorePart(payCure(c, n), part);
  return n.short > 0 && crack ? setPartCracks(next, part, 1) : next;
}
export { CRACK_COVER as CRACK_COVER_SOUL } from './threshold';
