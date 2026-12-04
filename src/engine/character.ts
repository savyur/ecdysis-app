// Производные значения и отдых. Источник: Данные → «Что считает приложение», глава «Создание персонажа».
import { gearPenalty } from './armor';
import type { Character, Stat, Effect } from '../data/types';
import { SKILL_BY_ID } from '../data/skills';
import { aspectMod } from './aspects';
import { d100, target, type Mod } from './roll';
import { burnoutMod } from './will';
import { effectModFor, effectStatMod } from './effects';

export const STATS: Stat[] = ['СИЛ', 'ТЕЛ', 'ЛОВ', 'ИНТ', 'ВОЛ', 'ХАР'];

/** ОЗ = (СИЛ + ТЕЛ) / 2 вверх; ОВ = ВОЛ. */
export const hpMax = (c: Pick<Character, 'stats'>) => Math.ceil((c.stats['СИЛ'] + c.stats['ТЕЛ']) / 2);
export const wpMax = (c: Pick<Character, 'stats'>) => c.stats['ВОЛ'];

/** Сдвиги Аспектов от воздействий «До снятия»: держатся после сна. */
function lastingAspectShift(effects: Effect[]) {
  const shift: Record<string, number> = {};
  for (const e of effects) {
    if (e.duration !== 'until-removed') continue;
    if (e.kind === 'aspect' && e.target && !e.aspects) shift[e.target] = (shift[e.target] ?? 0) + (e.value ?? 0);
    for (const [a, v] of Object.entries(e.aspects ?? {})) shift[a] = (shift[a] ?? 0) + (v ?? 0);
  }
  return shift;
}

/**
 * Сон: Аспекты к базе (кроме сдвигов «до снятия»), ОВ полностью, ОЗ +1 не выше максимума,
 * снятие воздействий «до сна» (и короче).
 */
export function sleep(c: Character): Character {
  const shift = lastingAspectShift(c.effects);
  const aspects = structuredClone(c.aspects);
  for (const id of Object.keys(aspects) as (keyof typeof aspects)[]) aspects[id].cur = Math.max(0, aspects[id].base + (shift[id] ?? 0));
  return {
    ...c,
    aspects,
    hp: { ...c.hp, cur: Math.min(c.hp.max, c.hp.cur + 1) },
    wp: { ...c.wp, cur: c.wp.max },
    effects: c.effects.filter(e => !['next-roll', 'turn', 'scene', 'until-sleep'].includes(e.duration)),
  };
}

/** Отметок на умение за вылазку — не больше трёх; бросок роста — при трёх. */
export const MARKS_MAX = 3;
export const markOf = (c: Character, id: string) => Number(c.marks[id] ?? 0);
/** Значение умения или языка (для броска роста). */
export const skillValue = (c: Character, id: string) => (id in c.skills ? c.skills[id] : c.languages.find(l => l.id === id)?.pct);

/** Броски роста d100: для каждого умения и языка с тремя отметками. Держатся до «Применить» (RestSheet). */
export function growthRolls(c: Character, roll: () => number = d100): Record<string, number> {
  return Object.fromEntries(Object.keys(c.marks).filter(id => markOf(c, id) >= MARKS_MAX && skillValue(c, id) !== undefined).map(id => [id, roll()]));
}

/** Рост по отметкам: бросок выше умения — +5% (не выше 95). Потом все отметки стираются, и неполные. Конец вылазки и прокачка. */
export function growByMarks(c: Character, rolls: Record<string, number> = growthRolls(c)): Character {
  const up = (id: string, v: number) => (rolls[id] !== undefined && rolls[id] > v ? Math.min(95, v + 5) : v);
  const skills = Object.fromEntries(Object.entries(c.skills).map(([id, v]) => [id, up(id, v)]));
  const languages = c.languages.map(l => ({ ...l, pct: up(l.id, l.pct) }));
  return { ...c, skills, languages, marks: {} };
}

/** Конец вылазки: рост по отметкам, снятие «до сна» и «вылазка», снова можно Чтение вне Искусства. */
export function endSortie(c: Character, rolls?: Record<string, number>): Character {
  return {
    ...growByMarks(c, rolls),
    alienArt: undefined,
    effects: c.effects.filter(e => !['next-roll', 'turn', 'scene', 'until-sleep', 'sortie'].includes(e.duration)),
  };
}

/** Модификаторы к умению: Аспект + воздействия-модификаторы на это умение или его Аспект + выгорание. */
export function skillMods(c: Character, skillId: string, extra: Mod[] = []): Mod[] {
  const ref = SKILL_BY_ID[skillId];
  const mods: Mod[] = [...extra];
  if (ref) { const v = aspectMod(c.aspects, ref.aspect); if (v) mods.push({ source: 'aspect', value: v }); }
  for (const e of c.effects) { const v = effectModFor(e, skillId, ref?.aspect); if (v) mods.push({ source: e.source, value: v }); }
  const g = gearPenalty(c, skillId); if (g) mods.push({ source: 'снаряжение', value: g });
  const b = burnoutMod(c); if (b) mods.push(b);
  return mods;
}

/** Модификаторы к броску характеристики (×5): воздействия на эту характеристику + выгорание. */
export function statMods(c: Character, stat: string): Mod[] {
  const mods: Mod[] = [];
  for (const e of c.effects) { const v = effectStatMod(e, stat); if (v) mods.push({ source: e.source, value: v }); }
  const b = burnoutMod(c); if (b) mods.push(b);
  return mods;
}

/** Цель броска умения или null, если бросать нельзя. */
export function skillTarget(c: Character, skillId: string, extra: Mod[] = []): number | null {
  const ref = SKILL_BY_ID[skillId];
  const unlocked = !!ref && c.aspects[ref.aspect].cur > c.aspects[ref.aspect].base;
  return target(c.skills[skillId] ?? 0, skillMods(c, skillId, extra), unlocked);
}

/** Провал умения или языка ставит отметку, не больше трёх за вылазку. */
export function markOnFail(c: Character, id: string, success: boolean): Character {
  if (success) return c;
  return { ...c, marks: { ...c.marks, [id]: Math.min(MARKS_MAX, markOf(c, id) + 1) } };
}

/** Списать патроны из оружия (предмет Инвентаря). Нет патронов у предмета — без изменений. */
export function spendItemAmmo(c: Character, itemId: string, n: number): Character {
  return { ...c, items: c.items.map(i => (i.id === itemId && i.ammo ? { ...i, ammo: { ...i.ammo, cur: Math.max(0, i.ammo.cur - n) } } : i)) };
}
