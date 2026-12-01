// Воздействия (EffectPicker): добавить, изменить, снять. Сдвиг Аспектов ложится на текущие значения и уходит при снятии.
// Компоненты → EffectPicker; Ядро → «Воздействия», «Длительность».
import type { AspectId, Character, Effect } from '../data/types';
import { SKILLS } from '../data/skills';
import { STATS } from './character';
import { ASPECT_IDS } from './aspects';

const ASPECT_NAME: Record<string, AspectId> = {
  грань: 'edge', сердце: 'heart', кузня: 'forge', чешуя: 'scale', лампада: 'lantern', нектар: 'nectar', мотылёк: 'moth', мотылек: 'moth',
  роза: 'rose', чаша: 'grail', зима: 'winter', небо: 'sky', луна: 'moon', стук: 'knock',
};

/** Цель из текста: умение (по названию), характеристика (СИЛ…), Аспект (по названию); иначе — как есть. */
export function resolveTarget(text: string): string | undefined {
  const t = text.trim();
  if (!t) return undefined;
  const low = t.toLowerCase();
  const skill = SKILLS.find(s => s.name.toLowerCase() === low);
  if (skill) return skill.id;
  const stat = STATS.find(s => s.toLowerCase() === low);
  if (stat) return stat;
  return ASPECT_NAME[low] ?? (ASPECT_IDS.includes(t as AspectId) ? t : t);
}

function shift(c: Character, aspects: Effect['aspects'], sign: 1 | -1): Character {
  if (!aspects || !Object.keys(aspects).length) return c;
  const next = structuredClone(c.aspects);
  for (const [a, v] of Object.entries(aspects) as [AspectId, number][]) next[a].cur = Math.max(0, next[a].cur + sign * v);
  return { ...c, aspects: next };
}

/** Вид записи: модификатор при значении ≠ 0, сдвиг Аспектов, иначе состояние («В захвате»). */
export const effectKind = (e: Pick<Effect, 'value' | 'aspects'>): Effect['kind'] =>
  e.value ? 'modifier' : e.aspects && Object.keys(e.aspects).length ? 'aspect' : 'state';

export const addEffect = (c: Character, e: Effect): Character => shift({ ...c, effects: [...c.effects, e] }, e.aspects, 1);

export function updateEffect(c: Character, e: Effect): Character {
  const old = c.effects.find(x => x.id === e.id);
  if (!old) return addEffect(c, e);
  return shift(shift({ ...c, effects: c.effects.map(x => (x.id === e.id ? e : x)) }, old.aspects, -1), e.aspects, 1);
}

export function removeEffect(c: Character, id: string): Character {
  const old = c.effects.find(x => x.id === id);
  return old ? shift({ ...c, effects: c.effects.filter(x => x.id !== id) }, old.aspects, -1) : c;
}
