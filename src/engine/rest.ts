// Отдых (RestSheet): сон и конец вылазки, строки изменений, Медитация. Компоненты → RestSheet; Ядро → «Отдых», «Медитация».
import type { AspectId, Character, SoulPart } from '../data/types';
import { AILMENTS, AILMENT_BY_ID } from '../data/soulCatalog';
import { castPart, isLost } from './soul';
import { SKILL_BY_ID } from '../data/skills';
import { LANG_BY_ID } from '../data/occult';
import { ASPECT_IDS } from './aspects';
import { endSortie, skillValue, sleep } from './character';
import { itemTitle } from './items';

export type RestMode = 'sleep' | 'end';

/** Запрет повторного изучения книги снимается любым отдыхом. */
const clearStudy = (c: Character): Character =>
  c.items.some(i => i.studyFailed) ? { ...c, items: c.items.map(i => (i.studyFailed ? { ...i, studyFailed: false } : i)) } : c;

/** Порог лечения Недуга растёт на 1 за вылазку, до max карточки. */
function raiseAilmentCures(c: Character): Character {
  if (!c.ailments?.length) return c;
  return { ...c, ailments: c.ailments.map(a => {
    const ref = AILMENT_BY_ID[a.id]?.cure;
    if (!ref || ref.min === undefined || ref.max === undefined) return a;
    return { ...a, cure: Math.min(ref.max, (a.cure ?? ref.min) + 1) };
  }) };
}

/** Сон: Аспекты к базе, ОВ полностью, ОЗ +1, снять «До сна». Конец вылазки: рост по отметкам, снять «До сна» и «вылазка», порог Недугов +1, проверки укоренения сброшены. */
export function rest(c: Character, mode: RestMode, rolls?: Record<string, number>): Character {
  if (mode === 'sleep') return clearStudy(sleep(c));
  const next = raiseAilmentCures(endSortie(c, rolls));
  return clearStudy({ ...next, soul: { ...next.soul, rootChecked: undefined } });
}

const nameOf = (id: string) => SKILL_BY_ID[id]?.name ?? LANG_BY_ID[id]?.name ?? id;

export type RestChange = { key: string; label: string; aspect?: AspectId; from?: number; to?: number };

/** Строки броска роста: умение или язык, бросок, рост «от → до» или «без роста». RestSheet и Прокачка. */
export function growthChanges(c: Character, next: Character, rolls: Record<string, number>): RestChange[] {
  const out: RestChange[] = [];
  for (const [id, v] of Object.entries(next.skills)) if (v !== c.skills[id]) out.push({ key: id, label: `${nameOf(id)} · бросок ${rolls[id] ?? '—'}`, from: c.skills[id], to: v });
  for (const l of next.languages) { const was = c.languages.find(x => x.id === l.id)?.pct; if (was !== undefined && was !== l.pct) out.push({ key: l.id, label: `${nameOf(l.id)} · бросок ${rolls[l.id] ?? '—'}`, from: was, to: l.pct }); }
  // Бросок роста не выше умения — без роста.
  for (const [id, r] of Object.entries(rolls)) { const v = skillValue(c, id); if (v !== undefined && skillValue(next, id) === v) out.push({ key: `g-${id}`, label: `${nameOf(id)} · бросок ${r}, без роста` }); }
  return out;
}

/** Имена умений и языков, которые идут на бросок роста. */
export const growthNames = (rolls: Record<string, number>) => Object.keys(rolls).map(nameOf);

/** Строки Changes: Аспект не на базе, ОЗ и ОВ, умения и языки по отметкам, снятые воздействия, Недуги, книги. */
export function restChanges(c: Character, next: Character, rolls: Record<string, number> = {}): RestChange[] {
  const out: RestChange[] = [];
  for (const a of ASPECT_IDS) if (next.aspects[a].cur !== c.aspects[a].cur) out.push({ key: a, label: '', aspect: a, from: c.aspects[a].cur, to: next.aspects[a].cur });
  if (next.hp.cur !== c.hp.cur) out.push({ key: 'hp', label: 'ОЗ', from: c.hp.cur, to: next.hp.cur });
  if (next.wp.cur !== c.wp.cur) out.push({ key: 'wp', label: 'ОВ', from: c.wp.cur, to: next.wp.cur });
  out.push(...growthChanges(c, next, rolls));
  const marked = Object.values(c.marks).some(v => Number(v) > 0);
  if (marked && !Object.keys(next.marks).length) out.push({ key: 'marks', label: 'Отметки стёрты' });
  for (const e of c.effects) if (!next.effects.some(x => x.id === e.id)) out.push({ key: `e-${e.id}`, label: `Снять: ${e.source}` });
  for (const a of next.ailments ?? []) {
    const was = c.ailments?.find(x => x.id === a.id && x.part === a.part);
    const ref = AILMENT_BY_ID[a.id]?.cure;
    const from = was?.cure ?? ref?.min; const to = a.cure ?? ref?.min;
    if (from !== undefined && to !== undefined && from !== to) out.push({ key: `a-${a.id}`, label: `Порог лечения: ${AILMENT_BY_ID[a.id]?.name ?? a.id}`, from, to });
  }
  for (const i of c.items) if (i.studyFailed && !next.items.find(x => x.id === i.id)?.studyFailed) out.push({ key: `b-${i.id}`, label: `Можно изучать: ${itemTitle(i)}` });
  return out;
}

/** Общая дорожка (основные правила): трещины стираются при любом исходе. */
export const wipeTrack = (c: Character): Character => ({ ...c, soul: { ...c.soul, cracks: 0 } });

/** Проверки Души в конце вылазки: Медитация за общую дорожку и за каждую часть с трещинами; укоренение — за каждую часть с Порчей. */
export type SoulCheck = { kind: 'meditation' | 'root'; part?: SoulPart; count: number };
export function soulChecks(c: Character): SoulCheck[] {
  const out: SoulCheck[] = [];
  if (c.soul.cracks > 0) out.push({ kind: 'meditation', count: c.soul.cracks });
  for (const [p, n] of Object.entries(c.soul.partCracks ?? {}) as [SoulPart, number][]) if (n > 0 && !isLost(c, p)) out.push({ kind: 'meditation', part: p, count: n });
  const tainted = [...new Set(c.taints.map(t => t.part))].filter(p => !isLost(c, p) && !(c.soul.rootChecked ?? []).includes(p));
  for (const p of tainted) out.push({ kind: 'root', part: p, count: c.taints.filter(t => t.part === p).length });
  return out;
}

/** Медитация за часть: успех — трещины части стёрты; провал — часть сброшена (трещины стираются вместе с ней). */
export const meditatePart = (c: Character, part: SoulPart, ok: boolean): Character =>
  (ok ? { ...c, soul: { ...c.soul, partCracks: { ...c.soul.partCracks, [part]: 0 } } } : castPart(c, part));

/** Недуг, которым укореняется Порча части (первая Порча части). */
export const rootAilment = (c: Character, part: SoulPart) => {
  const t = c.taints.find(x => x.part === part);
  return t ? AILMENTS.find(a => a.causes.includes(t.id)) : undefined;
};

/** Укоренение Порчи (глава 28): успех — проверка за вылазку пройдена; провал — часть сброшена, последствие — Недуг Порчи. */
export function rootTaint(c: Character, part: SoulPart, ok: boolean): Character {
  if (ok) return { ...c, soul: { ...c.soul, rootChecked: [...(c.soul.rootChecked ?? []), part] } };
  const a = rootAilment(c, part);
  return castPart(c, part, a ? { kind: 'ailment', id: a.id } : undefined);
}
