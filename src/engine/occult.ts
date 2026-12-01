// Книги и ступени Навыка. Источник: Ядро правил, «Ступени и книги».
import type { Tier } from '../data/types';
import type { AspectId, Character, ItemInstance, OccultSkill, OccultRef, RulesVersion, SoulPart } from '../data/types';
import { BOOK_BY_ID, LANG_BY_ID } from '../data/occult';
import { SOUL_PARTS } from '../data/soulParts';
import { castAt, castCost, castThreshold, type Source } from './threshold';
import { addCrack, castPart, isLost, partCracks, setPartCracks, CRACK_CELLS } from './soul';

/** Ярус книги по порогу: 4–6 I, 8–10 II, 12–14 III, 16+ IV. */
export function bookTier(threshold: number): Tier {
  if (threshold < 4) throw new Error('Порог книги не ниже 4');
  if (threshold < 8) return 1;
  if (threshold < 12) return 2;
  if (threshold < 16) return 3;
  return 4;
}

/** Модификатор броска языка при чтении: I +20, II +10, III 0, IV −10. */
export const bookLanguageMod = (tier: Tier) => [20, 10, 0, -10][tier - 1];

/** Потолок ступени по Искусству: 20% — I … 80% — IV; ниже 20% — 0. */
export const artCeiling = (art: number): 0 | Tier => Math.min(4, Math.floor(art / 20)) as 0 | Tier;

/**
 * Заработанные ступени по прочитанным книгам (по порядку).
 * Каждая книга открывает следующую ступень, не выше своего яруса; первая — всегда I.
 */
export function earnedTiers(bookThresholds: number[]): number {
  let earned = 0;
  for (const th of bookThresholds) {
    const next = earned + 1;
    if (next > 4) break;
    if (earned === 0 || bookTier(th) >= next) earned = next;
  }
  return earned;
}

/** Открытые и ожидающие (`pending`) ступени с учётом потолка Искусства. */
export function tiers(bookThresholds: number[], art: number) {
  const earned = earnedTiers(bookThresholds);
  const open = Math.min(earned, artCeiling(art));
  return { earned, open, pending: earned - open };
}

// ——— Экран «Оккультное» и каст (шаг 11). Источник: Данные → «Оккультное и прокачка: логика».

/** Правила до экрана настроек: усложнённые (как экран Души). */
export const RULES: RulesVersion = 'advanced';

export type TierState = 'open' | 'pending' | 'closed';
/** Ступени Навыка: по прочитанным книгам и потолку Искусства; без книг — по tiersOpen. */
export function skillTiers(c: Character, sk: OccultSkill) {
  const th = sk.booksRead.map(id => BOOK_BY_ID[id]?.threshold).filter((n): n is number => n !== undefined);
  const art = c.arts[sk.art] ?? 0;
  if (th.length) return tiers(th, art);
  const earned = Math.max(0, ...sk.tiersOpen);
  const open = Math.min(earned, artCeiling(art));
  return { earned, open, pending: earned - open };
}
export const tierState = (t: { open: number; earned: number }, n: number): TierState => (n <= t.open ? 'open' : n <= t.earned ? 'pending' : 'closed');

/** Открытые Аспекты Навыка (платят порог); если не записаны — первый Аспект Навыка. */
export const openAspects = (sk: OccultSkill, ref: OccultRef): AspectId[] => {
  const open = ref.aspects.filter(a => sk.aspectsOpen.includes(a));
  return open.length ? open : ref.aspects.slice(0, 1);
};

/** Созвучие: Незримый язык от 20% с Аспектом, общим с Навыком, — +20 к встречной. */
export const consonant = (c: Character, ref: OccultRef) =>
  c.languages.some(l => { const L = LANG_BY_ID[l.id]; return L?.kind === 'unseen' && l.pct >= 20 && (L.aspects ?? []).some(a => ref.aspects.includes(a)); });
export const CONSONANCE = 20;

/** Предмет инвентаря как источник порога: свои Аспекты (custom); тип — расходник, инструмент или место. */
export function itemSource(i: ItemInstance): Source | null {
  const aspects = i.custom?.aspects;
  if (!aspects || !Object.keys(aspects).length) return null;
  const t = i.custom!.type;
  const kind: Source['kind'] = t === 'tool' ? 'tool' : t === 'place' || t === 'memory' ? 'place' : 'consumable';
  return { id: i.id, kind, aspects, usesLeft: i.usesLeft };
}
export const itemName = (i: ItemInstance) => i.custom?.name ?? i.refId ?? i.id;

/** Часть Души для трещины от Аспекта (усложнённые): где Аспект главный, иначе первая с этим Аспектом; сброшенные пропускаются. */
export function partFor(c: Character, aspect: AspectId): SoulPart | undefined {
  const live = SOUL_PARTS.filter(p => !isLost(c, p.part));
  return (live.find(p => p.aspects[0] === aspect) ?? live.find(p => p.aspects.includes(aspect)))?.part;
}

/** Трещина за недобор: усложнённые — в часть Аспекта (третья клетка сбрасывает часть), основные — общая дорожка. */
export function crackFor(c: Character, aspect: AspectId, rules: RulesVersion = RULES): { c: Character; part?: SoulPart } {
  if (rules === 'basic') return { c: addCrack(c) };
  const part = partFor(c, aspect);
  if (!part) return { c: addCrack(c) };
  const n = partCracks(c, part) + c.taints.filter(t => t.part === part).length + 1;
  return { c: n >= CRACK_CELLS ? castPart(c, part) : setPartCracks(c, part, partCracks(c, part) + 1), part };
}

export interface CastResult { c: Character; from: number; to: number; part?: SoulPart }

/** Порог с источниками: поглощение (расходник исчезает, инструмент −1 применение), трата cost, трещина за недобор. */
export function payWithSources(c: Character, aspect: AspectId, threshold: number, cost: number, sourceIds: string[], rules: RulesVersion = RULES): CastResult | null {
  const sources = c.items.filter(i => sourceIds.includes(i.id)).map(itemSource).filter((s): s is Source => !!s);
  const r = castAt(c.aspects, aspect, threshold, cost, sources);
  if (!r) return null;
  const left = new Map(r.sources.map(s => [s.id, s]));
  const used = new Set(sources.map(s => s.id));
  const itemsNext = c.items.flatMap(i => (!used.has(i.id) ? [i] : left.has(i.id) ? [{ ...i, usesLeft: left.get(i.id)!.usesLeft }] : []));
  let next: Character = { ...c, aspects: r.aspects, items: itemsNext };
  let part: SoulPart | undefined;
  if (r.crack) ({ c: next, part } = crackFor(next, aspect, rules));
  return { c: next, from: c.aspects[aspect].cur, to: r.aspects[aspect].cur, part };
}

/** Каст: порог ступени, Аспект −1 (усложнённые — номер ступени). */
export const castSkill = (c: Character, aspect: AspectId, tier: Tier, sourceIds: string[], rules: RulesVersion = RULES) =>
  payWithSources(c, aspect, castThreshold(tier), castCost(tier, rules), sourceIds, rules);
