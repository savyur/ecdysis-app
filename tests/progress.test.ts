// Прокачка: черновик, «Сохранить N», по отметкам, характеристики, ступени, добавление.
import { describe, it, expect } from 'vitest';
import { demoCharacter } from '../src/store/demo';
import { addSkill, addableSkills, changeCount, syncSkillArts, growByMarks, setStat, toggleTier } from '../src/engine/progress';
import { addPicked } from '../src/components/ProgressScreen';
import { skillTiers } from '../src/engine/occult';
import { OCCULT } from '../src/data/occult';

const c0 = () => structuredClone(demoCharacter());

describe('Прокачка', () => {
  it('Без правок — 0; каждая изменённая строка — +1', () => {
    const c = c0();
    expect(changeCount(c, c)).toBe(0);
    const d = { ...c, skills: { ...c.skills, medicine: c.skills.medicine + 5 }, stats: { ...c.stats, 'СИЛ': c.stats['СИЛ'] + 1 } };
    expect(changeCount(c, d)).toBe(2);
  });
  it('По отметкам: бросок роста при трёх отметках, отметки сняты', () => {
    const c = { ...c0(), marks: { 'lang-latin': 3 } };
    const n = growByMarks(c, { 'lang-latin': 99 });
    expect(n.marks).toEqual({});
    expect(n.languages.find(l => l.id === 'lang-latin')!.pct).toBe(45);
    expect(changeCount(c, n)).toBeGreaterThan(0);
    expect(growByMarks({ ...c0(), marks: { 'lang-latin': 2 } }).languages.find(l => l.id === 'lang-latin')!.pct).toBe(40);
  });
  it('Характеристика пересчитывает максимумы ОЗ и ОВ, Связи не выше ХАР', () => {
    const c = c0(); c.bonds = [{ id: 'b1', name: 'Брат', value: c.stats['ХАР'] }];
    const n = setStat(setStat(c, 'ВОЛ', c.stats['ВОЛ'] - 2), 'ХАР', c.stats['ХАР'] - 1);
    expect(n.wp.max).toBe(c.stats['ВОЛ'] - 2);
    expect(n.wp.cur).toBeLessThanOrEqual(n.wp.max);
    expect(n.bonds[0].value).toBe(c.stats['ХАР'] - 1);
    expect(setStat(c, 'СИЛ', 30).stats['СИЛ']).toBe(18);
  });
  it('Ступень: следующая открывается, последняя закрывается, другие не нажимаются', () => {
    const c = c0(); const sk = c.occult[0];
    const e = skillTiers(c, sk).earned;
    const up = toggleTier(c, sk.skillId, e + 1);
    expect(skillTiers(up, up.occult[0]).earned).toBe(e + 1);
    const down = toggleTier(up, sk.skillId, e + 1);
    expect(skillTiers(down, down.occult[0]).earned).toBe(e);
    if (e + 3 <= 4) expect(toggleTier(c, sk.skillId, e + 3)).toBe(c);
  });
  it('Навык добавляется только из открытого Искусства', () => {
    const c = c0();
    for (const o of addableSkills(c)) expect(o.arts.some(a => (c.arts[a.art] ?? 0) > 0)).toBe(true);
    const closed = OCCULT.find(o => o.arts.every(a => !(c.arts[a.art] > 0)));
    if (closed) expect(addSkill(c, closed.id)).toBe(c);
    const open = addableSkills(c)[0];
    if (open) expect(addSkill(c, open.id).occult.some(s => s.skillId === open.id)).toBe(true);
  });
  it('Новые Искусство и язык — 5%', () => {
    const c = c0();
    const n = addPicked(addPicked(c, 'art', ['hushery']), 'language', ['lang-test']);
    expect(n.arts.hushery).toBe(5);
    expect(n.languages.at(-1)).toEqual({ id: 'lang-test', pct: 5 });
  });
});

describe('Навык без Искусства', () => {
  const ref = OCCULT.find(o => o.arts.length > 1)!;
  const [a1, a2] = ref.arts.map(a => a.art as string);
  const base = { ...demoCharacter(), arts: {}, occult: [{ skillId: ref.id, art: a1, tiersOpen: [], aspectsOpen: [], booksRead: [], tiersEarned: 1 }] };
  it('Искусство 0%: ступени ждут, каст закрыт', () => {
    const t = skillTiers(base, base.occult[0]);
    expect(t.open).toBe(0); expect(t.pending).toBe(1);
  });
  it('Мастер открыл второе Искусство: Навык переходит на него, ступень открыта', () => {
    const c = syncSkillArts({ ...base, arts: { [a2]: 20 } });
    expect(c.occult[0].art).toBe(a2);
    expect(skillTiers(c, c.occult[0]).open).toBe(1);
  });
  it('Своё Искусство открыто: без изменений', () => {
    const c0 = { ...base, arts: { [a1]: 20, [a2]: 40 } };
    expect(syncSkillArts(c0)).toBe(c0);
  });
});

import { upgradeMarks } from '../src/store/character';
describe('Отметки прежней версии', () => {
  it('true → 1, false убирается', () => {
    const c = { ...c0(), marks: { melee: true, dodge: false } as unknown as Record<string, number> };
    expect(upgradeMarks(c).marks).toEqual({ melee: 1 });
  });
});

describe('ХАР и Связи', () => {
  it('Падает ХАР — каждая Связь падает на столько же; возврат ХАР в черновике возвращает Связи', () => {
    const c = structuredClone(demoCharacter());
    c.stats['ХАР'] = 10; c.bonds = [{ id: 'b1', name: 'А', value: 10 }, { id: 'b2', name: 'Б', value: 6 }];
    const down = setStat(c, 'ХАР', 8, c);
    expect(down.bonds.map(b => b.value)).toEqual([8, 4]);
    const back = setStat(down, 'ХАР', 10, c);
    expect(back.bonds.map(b => b.value)).toEqual([10, 6]);
    const up = setStat(c, 'ХАР', 12, c);
    expect(up.bonds.map(b => b.value)).toEqual([10, 6]);
  });
});
