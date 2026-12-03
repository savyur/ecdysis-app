// Воздействия (EffectPicker): добавить, изменить, снять. Сдвиг Аспектов ложится на текущие значения и уходит при снятии.
// Компоненты → EffectPicker; Ядро → «Воздействия», «Длительность».
import type { AspectId, Character, Effect, EffectRef } from '../data/types';
import { EFFECT_BY_ID } from '../data/effects';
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

// ——— Состояния из списка (2 декабря).
const DUR: Record<EffectRef['duration'], Effect['duration']> = { turns: 'turn', sleep: 'until-sleep', removal: 'until-removed' };
/** Ходов: число или «1d4» — бросок. */
export const rollTurns = (t: number | string | undefined, rnd: () => number = Math.random) => {
  if (typeof t === 'number') return t;
  const m = /^(\d*)d(\d+)$/.exec(t ?? '');
  if (!m) return 1;
  let n = 0; for (let i = 0; i < Number(m[1] || 1); i++) n += 1 + Math.floor(rnd() * Number(m[2]));
  return n;
};

/** Воздействие из записи справочника: природа, модификаторы, урон за ход, длительность (ходы «1d4» — бросок). */
export function effectFromRef(ref: EffectRef, id: string, rnd: () => number = Math.random): Effect {
  const mods = ref.modifiers.filter(m => m.value);
  return {
    id, refId: ref.id, source: ref.name, nature: ref.nature === 'unseen' ? 'unseen' : 'explicit',
    kind: mods.length ? 'modifier' : ref.dot ? 'dot' : 'state',
    ...(mods.length ? { modifiers: mods.map(m => ({ skills: m.skills === 'all' ? 'all' : [...m.skills], value: m.value })), value: mods[0].value } : {}),
    ...(ref.dot ? { dot: ref.dot } : {}),
    duration: DUR[ref.duration], ...(ref.duration === 'turns' ? { turns: rollTurns(ref.turns, rnd) } : {}),
  };
}

/** Модификатор воздействия к умению: список модификаторов состояния или одна цель (умение или его Аспект). */
export function effectModFor(e: Effect, skillId: string, aspect?: AspectId): number {
  // Группа целей: умение или Аспект умения (С1: несколько Аспектов пишутся группой).
  if (e.modifiers?.length) return e.modifiers.filter(m => m.skills === 'all' || m.skills.includes(skillId) || (!!aspect && m.skills.includes(aspect))).reduce((a, m) => a + m.value, 0);
  return e.kind === 'modifier' && e.value && (e.target === skillId || (aspect && e.target === aspect)) ? e.value : 0;
}

/** Модификатор воздействия к броску характеристики (×5): цель — эта характеристика. «Все умения» на характеристики не действует. */
export function effectStatMod(e: Effect, stat: string): number {
  if (e.modifiers?.length) return e.modifiers.filter(m => m.skills !== 'all' && m.skills.includes(stat)).reduce((a, m) => a + m.value, 0);
  return e.kind === 'modifier' && e.value && e.target === stat ? e.value : 0;
}

/** Вид цели воздействия (EffectPicker, выбор «На что»). */
export type TargetKind = 'skill' | 'aspect' | 'stat' | 'all';
export const targetKindOf = (id: string): Exclude<TargetKind, 'all'> =>
  (STATS as string[]).includes(id) ? 'stat' : ASPECT_IDS.includes(id as AspectId) ? 'aspect' : 'skill';
/** Цели воздействия: все умения или список id (умения, Аспекты, характеристики). */
export function effectTargets(e?: Pick<Effect, 'modifiers' | 'target'>): { kind: TargetKind; ids: string[] } {
  const m = e?.modifiers?.[0];
  if (m?.skills === 'all') return { kind: 'all', ids: [] };
  const ids = m ? m.skills : e?.target ? [e.target] : [];
  return { kind: ids.length ? targetKindOf(ids[0]) : 'skill', ids };
}

/** Добавить состояние: повтор слабой ступени переводит её в сильную (Кровотечение → Сильное кровотечение). */
export function addState(c: Character, e: Effect, rnd: () => number = Math.random): { c: Character; stepped?: string } {
  const ref = e.refId ? EFFECT_BY_ID[e.refId] : undefined;
  const same = ref?.next ? c.effects.find(x => x.refId === ref.id) : undefined;
  if (!same || !ref?.next) return { c: addEffect(c, e) };
  const next = EFFECT_BY_ID[ref.next];
  return { c: addEffect(removeEffect(c, same.id), effectFromRef(next, same.id, rnd)), stepped: next.name };
}

/** Цели из текста через запятую: «все» / «все умения» — все умения; иначе — умения, характеристики, Аспекты. */
export function parseTargets(text: string): string[] | 'all' {
  const t = text.trim().toLowerCase();
  if (t === 'все' || t === 'все умения') return 'all';
  return text.split(',').map(resolveTarget).filter((x): x is string => !!x);
}

/** Модификаторы для строки: «Ближний бой, Уклонение −20; Дальний бой −40»; все — «все умения −10». */
export function modifiersText(mods: NonNullable<Effect['modifiers']>, name: (id: string) => string): string {
  const sign = (v: number) => (v > 0 ? `+${v}` : `−${-v}`);
  return mods.map(m => `${m.skills === 'all' ? 'все умения' : m.skills.map(name).join(', ')} ${sign(m.value)}`).join('; ');
}
