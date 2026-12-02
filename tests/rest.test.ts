// Отдых: сон и конец вылазки, строки изменений, Медитация.
import { describe, it, expect } from 'vitest';
import { demoCharacter } from '../src/store/demo';
import { growthChanges, growthNames, meditationCracks, rest, restChanges, wipeCracks } from '../src/engine/rest';
import { growByMarks } from '../src/engine/character';
import { AILMENTS } from '../src/data/soulCatalog';

const c0 = () => structuredClone(demoCharacter());

describe('Отдых', () => {
  it('Сон: Аспекты к базе, ОВ полностью, ОЗ +1 — строки изменений', () => {
    const c = c0();
    c.aspects.edge.cur = 6; c.wp.cur = 3; c.hp.cur = 9;
    const rows = restChanges(c, rest(c, 'sleep'));
    expect(rows.find(r => r.aspect === 'edge')).toMatchObject({ from: 6, to: 4 });
    expect(rows.find(r => r.key === 'wp')).toMatchObject({ from: 3, to: 14 });
    expect(rows.find(r => r.key === 'hp')).toMatchObject({ from: 9, to: 10 });
  });
  it('Нечего менять — строк нет', () => {
    const c = c0(); c.marks = {};
    expect(restChanges(c, rest(c, 'sleep'))).toEqual([]);
  });
  it('Конец вылазки: бросок роста (язык +5 при броске выше), отметки стёрты', () => {
    const c = { ...c0(), marks: { 'lang-latin': 3 } };
    const n = rest(c, 'end', { 'lang-latin': 80 });
    expect(n.languages.find(l => l.id === 'lang-latin')!.pct).toBe(45);
    expect(n.marks).toEqual({});
    expect(restChanges(c, n, { 'lang-latin': 80 }).find(r => r.key === 'lang-latin')?.label).toContain('бросок 80');
    const miss = rest(c, 'end', { 'lang-latin': 12 });
    expect(restChanges(c, miss, { 'lang-latin': 12 }).map(r => r.key)).toEqual(expect.arrayContaining(['g-lang-latin', 'marks']));
  });
  it('Прокачка: строки броска роста — имя, бросок, 40 → 45 или без роста', () => {
    const c = { ...c0(), marks: { 'lang-latin': 3 } };
    expect(growthNames({ 'lang-latin': 0 })).toEqual(['Латынь']);
    const up = growthChanges(c, growByMarks(c, { 'lang-latin': 80 }), { 'lang-latin': 80 });
    expect(up).toEqual([{ key: 'lang-latin', label: 'Латынь · бросок 80', from: 40, to: 45 }]);
    expect(growthChanges(c, growByMarks(c, { 'lang-latin': 12 }), { 'lang-latin': 12 })[0].label).toBe('Латынь · бросок 12, без роста');
  });
  it('Отдых снимает запрет изучения книги', () => {
    const c = c0(); c.items = c.items.map(i => (i.id === 'i-book-kardei' ? { ...i, studyFailed: true } : i));
    const n = rest(c, 'sleep');
    expect(n.items.find(i => i.id === 'i-book-kardei')!.studyFailed).toBe(false);
    expect(restChanges(c, n).some(r => r.key === 'b-i-book-kardei')).toBe(true);
  });
  it('Конец вылазки: порог лечения Недуга +1, не выше max', () => {
    const a = AILMENTS.find(x => x.cure.min !== undefined && x.cure.max !== undefined)!;
    const c = { ...c0(), ailments: [{ id: a.id, part: a.part }] };
    expect(rest(c, 'end').ailments![0].cure).toBe(a.cure.min! + 1);
    const top = { ...c0(), ailments: [{ id: a.id, part: a.part, cure: a.cure.max }] };
    expect(rest(top, 'end').ailments![0].cure).toBe(a.cure.max);
    expect(rest(c, 'sleep').ailments![0].cure).toBeUndefined();
  });
});

describe('Медитация', () => {
  it('Стирает общую дорожку и клетки частей', () => {
    const c = c0(); c.soul = { ...c.soul, cracks: 1, partCracks: { Фет: 2 } };
    expect(meditationCracks(c)).toBe(3);
    const n = wipeCracks(c);
    expect(meditationCracks(n)).toBe(0);
    expect(n.soul.whole).toBe(c.soul.whole);
  });
});
