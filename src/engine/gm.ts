// Мастерский дашборд (спецификация «Мастер и сервер», 4 декабря): правила стола без сервера.
import type { Character, Effect } from '../data/types';
import { removeEffect } from './effects';
import { opposed, step, type Step } from './roll';

/** Метка воздействия на карточке партии: имя и срок («сцена», «до сна») или урон за ход («d2»). */
const SHORT: Partial<Record<Effect['duration'], string>> = { scene: 'сцена', sortie: 'вылазка', 'until-sleep': 'до сна' };
export function effectTag(e: Effect): string {
  const tail = SHORT[e.duration] ?? (e.duration === 'turn' && e.turns ? `${e.turns} х.` : e.dot);
  return tail ? `${e.source} · ${tail}` : e.source;
}

/** «Закончить сцену»: воздействия со сроком «сцена» снимаются (сдвиги Аспектов — вместе с ними). */
export const endScene = (c: Character): Character =>
  c.effects.filter(e => e.duration === 'scene').reduce((x, e) => removeEffect(x, e.id), c);

/** Правка сессии: одна строка на поле, «было» — значение до первой правки. Вернулось к началу — строки нет. */
export interface SessionEdit { key: string; charId: string; label: string; from: number; to: number; by: 'master' | 'player'; at: string }
export function upsertEdit(list: SessionEdit[], e: SessionEdit): SessionEdit[] {
  const old = list.find(x => x.key === e.key && x.charId === e.charId && x.by === e.by);
  const rest = list.filter(x => x !== old);
  const next = { ...e, from: old ? old.from : e.from };
  return next.from === next.to ? rest : [next, ...rest];
}

/** Встречный бросок (22, «Противостояние»): ступени обеих сторон, победитель и причина. */
export interface OpposedResult { a: Step; d: Step; winner: 'seeker' | 'enemy' | 'none' | 'reroll'; text: string }
export function opposedResult(seeker: string, enemy: string, aRoll: number, aTgt: number, dRoll: number, dTgt: number): OpposedResult {
  const a = step(aRoll, aTgt), d = step(dRoll, dTgt);
  const r = opposed(aRoll, aTgt, dRoll, dTgt);
  if (r === 'none') return { a, d, winner: 'none', text: 'Победителя нет. У обеих сторон провал.' };
  if (r === 'reroll') return { a, d, winner: 'reroll', text: 'Ступени и броски равны — переброс обеих сторон.' };
  const who = r === 'attacker' ? seeker : enemy;
  return { a, d, winner: r === 'attacker' ? 'seeker' : 'enemy', text: `Побеждает ${who}. ${a === d ? 'Ступени равны — больший бросок.' : 'Ступень выше.'}` };
}

/** Конфликт (В3 Б): два значения одного поля после общей версии. Пока не разобран, на сервере остаётся его значение. */
export interface Conflict {
  id: string; charId: string; field: string; path: 'aspect' | 'hp' | 'wp'; aspect?: string;
  here: { value: number; by: string; at: string; offline?: boolean };
  server: { value: number; by: string; at: string };
}
export type ConflictPick = 'here' | 'server';
/** Разбор: «Здесь» — значение этого устройства уходит на сервер; «С сервера» — значение сервера ставится в лист. */
export function resolveConflict(c: Character, k: Conflict, pick: ConflictPick): Character {
  const v = pick === 'here' ? k.here.value : k.server.value;
  if (k.path === 'hp') return { ...c, hp: { ...c.hp, cur: v } };
  if (k.path === 'wp') return { ...c, wp: { ...c.wp, cur: v } };
  const id = k.aspect as keyof Character['aspects'];
  return { ...c, aspects: { ...c.aspects, [id]: { ...c.aspects[id], cur: v } } };
}

/** Код кампании: 6 знаков, буквы и цифры, без учёта регистра. */
export const normCode = (s: string) => s.replace(/[^0-9a-z]/gi, '').toUpperCase().slice(0, 6);
