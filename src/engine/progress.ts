// Прокачка (Player / Progress): черновик правок, «Сохранить N», «По отметкам», ступени, добавление Искусств, Навыков, Языков, Связи.
// Данные → «Оккультное и прокачка: логика»; Экраны → Player / Progress.
import type { Character, OccultSkill, Stat } from '../data/types';
import { OCCULT, OCCULT_BY_ID } from '../data/occult';
import { MARKS_MAX, STATS, growByMarks, hpMax, wpMax, markOf } from './character';
import { skillTiers } from './occult';

/** Шаг Stepper: умения, Искусства и языки — 5; характеристики и Связи — 1. */
export const STEP = { skill: 5, stat: 1, bond: 1 } as const;
export const SKILL_MAX = 95;
export const STAT_MIN = 3;
export const STAT_MAX = 18;
/** Начальное значение нового Искусства и языка. */
export const NEW_PCT = 5;

export { growByMarks };

/** Умения и языки с отметками; ready — с тремя (бросок роста). */
export const markCount = (c: Character) => Object.values(c.marks).filter(v => Number(v) > 0).length;
export const readyCount = (c: Character) => Object.keys(c.marks).filter(id => markOf(c, id) >= MARKS_MAX).length;

/** Характеристика: максимумы ОЗ и ОВ пересчитываются, текущие — не выше максимума; Связи: падает ХАР — каждая Связь падает на столько же, и не выше ХАР.
 *  base — сохранённый персонаж (черновик Прокачки): падение ХАР считается от него, возврат ХАР в черновике возвращает Связи. */
export function setStat(c: Character, s: Stat, v: number, base: Character = c): Character {
  const stats = { ...c.stats, [s]: Math.max(STAT_MIN, Math.min(STAT_MAX, v)) };
  const hp = hpMax({ stats }); const wp = wpMax({ stats });
  // Связь от сохранённой: base − падение ХАР, в границах 0…ХАР; правка Связи в черновике сохраняется как разница.
  const fall = (x: number) => Math.max(0, base.stats['ХАР'] - x);
  const fit = (v: number, cha: number) => Math.max(0, Math.min(cha, v));
  const bondAt = (b: Character['bonds'][number], cha: number) => fit((base.bonds.find(x => x.id === b.id)?.value ?? b.value) - fall(cha), cha);
  return {
    ...c, stats,
    hp: { max: hp, cur: Math.min(c.hp.cur, hp) },
    wp: { max: wp, cur: Math.min(c.wp.cur, wp) },
    bonds: s !== 'ХАР' ? c.bonds : c.bonds.map(b => ({ ...b, value: fit(bondAt(b, stats['ХАР']) + b.value - bondAt(b, c.stats['ХАР']), stats['ХАР']) })),
  };
}

/** Ступень: нажатие на следующую открывает её, на последнюю — закрывает. Выше потолка Искусства ступень ждёт (pending). */
export function toggleTier(c: Character, skillId: string, n: number): Character {
  const sk = c.occult.find(s => s.skillId === skillId);
  if (!sk) return c;
  const { earned } = skillTiers(c, sk);
  const next = n === earned + 1 ? n : n === earned ? n - 1 : null;
  if (next === null) return c;
  return { ...c, occult: c.occult.map(s => (s.skillId === skillId ? { ...s, tiersEarned: next } : s)) };
}

/** Навыки, которые можно добавить: из открытых Искусств, ещё не у персонажа. */
export const addableSkills = (c: Character) =>
  OCCULT.filter(o => !o.hidden && !c.occult.some(s => s.skillId === o.id) && o.arts.some(a => (c.arts[a.art] ?? 0) > 0));

export function addSkill(c: Character, skillId: string): Character {
  const ref = OCCULT_BY_ID[skillId];
  if (!ref || c.occult.some(s => s.skillId === skillId)) return c;
  const art = ref.arts.map(a => a.art).filter(a => (c.arts[a] ?? 0) > 0).sort((x, y) => (c.arts[y] ?? 0) - (c.arts[x] ?? 0))[0];
  if (!art) return c;
  const sk: OccultSkill = { skillId, art, tiersOpen: [], aspectsOpen: [], booksRead: [], tiersEarned: 0 };
  return { ...c, occult: [...c.occult, sk] };
}

/** Искусство Навыка 0%, а второе Искусство Навыка открыто — Навык переходит на открытое (гл. 23: ступени ждут Искусства). */
export function syncSkillArts(c: Character): Character {
  let changed = false;
  const occult = c.occult.map(s => {
    if ((c.arts[s.art] ?? 0) > 0) return s;
    const art = OCCULT_BY_ID[s.skillId]?.arts.map(a => a.art as string).filter(a => (c.arts[a] ?? 0) > 0).sort((x, y) => (c.arts[y] ?? 0) - (c.arts[x] ?? 0))[0];
    if (!art || art === s.art) return s;
    changed = true;
    return { ...s, art };
  });
  return changed ? { ...c, occult } : c;
}

/** Число правок черновика против сохранённого: каждое изменённое значение, добавление, удаление, переименование. */
export function changeCount(saved: Character, draft: Character): number {
  let n = 0;
  for (const s of STATS) if (saved.stats[s] !== draft.stats[s]) n++;
  const keys = (a: Record<string, number>, b: Record<string, number>) => new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys(saved.skills, draft.skills)) if ((saved.skills[k] ?? 0) !== (draft.skills[k] ?? 0)) n++;
  for (const k of keys(saved.arts, draft.arts)) if ((saved.arts[k] ?? 0) !== (draft.arts[k] ?? 0)) n++;
  for (const l of draft.languages) if (saved.languages.find(x => x.id === l.id)?.pct !== l.pct) n++;
  n += saved.languages.filter(l => !draft.languages.some(x => x.id === l.id)).length;
  for (const sk of draft.occult) {
    const was = saved.occult.find(s => s.skillId === sk.skillId);
    if (!was) { n++; continue; }
    if (skillTiers(saved, was).earned !== skillTiers(draft, sk).earned) n++;
  }
  for (const b of draft.bonds) { const was = saved.bonds.find(x => x.id === b.id); if (!was || was.name !== b.name || was.value !== b.value) n++; }
  n += saved.bonds.filter(b => !draft.bonds.some(x => x.id === b.id)).length;
  return n;
}

/** ChangedBar: значение отличается от сохранённого. */
export const changed = {
  stat: (s: Character, d: Character, k: Stat) => s.stats[k] !== d.stats[k],
  skill: (s: Character, d: Character, id: string) => (s.skills[id] ?? 0) !== (d.skills[id] ?? 0),
  art: (s: Character, d: Character, id: string) => (s.arts[id] ?? 0) !== (d.arts[id] ?? 0),
  lang: (s: Character, d: Character, id: string) => s.languages.find(l => l.id === id)?.pct !== d.languages.find(l => l.id === id)?.pct,
  skillTiers: (s: Character, d: Character, id: string) => {
    const a = s.occult.find(x => x.skillId === id); const b = d.occult.find(x => x.skillId === id);
    return !a || !b || skillTiers(s, a).earned !== skillTiers(d, b).earned;
  },
  bond: (s: Character, d: Character, id: string) => { const a = s.bonds.find(x => x.id === id); const b = d.bonds.find(x => x.id === id); return !a || !b || a.name !== b.name || a.value !== b.value; },
};
