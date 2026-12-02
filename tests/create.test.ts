// Создание персонажа: проверки шагов, раскладки, итоговый персонаж.
import { describe, it, expect } from 'vitest';
import { ASPECT_IDS, CONTRARY } from '../src/engine/aspects';
import {
  ARCHETYPES, LEVELS, SKILL_POOL, STAT_SUM, aliensOf, aspectLayout, buildCharacter, emptyState, langValues, plural, poolLeft, firstLeft,
  randomStats, resetFromLevel, restOf, secondAllowed, statTotal, statsFrom, stepWarning, swap, OTHER_LANG, type CreateState,
  switchStatMethod,
} from '../src/engine/create';
import { sortCharacters } from '../src/components/CharactersScreen';
import { demoCharacter } from '../src/store/demo';

const full = (): CreateState => ({
  ...emptyState(), step: 8, name: 'Ада', profession: 'Врач', temptation: 'Истина', level: 'regular',
  statMethod: 'archetype', archetype: 1, stats: statsFrom(ARCHETYPES[1].values),
  lead: 'forge', second: 'lantern', aspects: aspectLayout('regular', 'forge', 'lantern'),
  skills: { medicine: 60, mechanics: 50 }, skillTypes: { mechanics: 'электрик' },
  spread: 0, arts: { bosk: 40, hushery: 20 }, occult: [],
  langs: { open: OTHER_LANG, ancient: 'lang-latin' }, otherLang: 'Идиш', bonds: [{ id: 'b1', name: 'Жена' }, { id: 'b2', name: 'Взвод' }],
});

describe('Создание: характеристики', () => {
  it('Типажи дают 72', () => { for (const a of ARCHETYPES) expect(a.values.reduce((x, y) => x + y)).toBe(STAT_SUM); });
  it('Случайно: 3–18, сумма 72', () => {
    for (let i = 0; i < 50; i++) { const s = randomStats(); expect(statTotal(s)).toBe(72); for (const v of Object.values(s)) { expect(v).toBeGreaterThanOrEqual(3); expect(v).toBeLessThanOrEqual(18); } }
  });
  it('Обмен значений', () => { expect(swap(statsFrom([17, 14, 12, 10, 10, 9]), 'СИЛ', 'ХАР')).toMatchObject({ СИЛ: 9, ХАР: 17 }); });
  it('Вручную: по 12, Warning при недоборе и переборе', () => {
    const s = { ...emptyState(), statMethod: 'manual' as const };
    expect(stepWarning(s, 2)).toBeUndefined();
    expect(stepWarning({ ...s, stats: statsFrom([12, 12, 12, 12, 12, 10]) }, 2)).toBe('Осталось распределить 2');
    expect(stepWarning({ ...s, stats: statsFrom([12, 12, 12, 12, 12, 13]) }, 2)).toBe('Перебор на 1');
    expect(stepWarning({ ...s, statMethod: 'random' }, 2)).toBe('Нажмите «Распределить случайно»');
  });
});

describe('Создание: Аспекты', () => {
  it('Сумма равна уровню при любом выборе; чуждые 0', () => {
    for (const lv of LEVELS) for (const lead of ASPECT_IDS) for (const second of ASPECT_IDS) {
      if (!secondAllowed(lead, second)) continue;
      const a = aspectLayout(lv.id, lead, second);
      expect(ASPECT_IDS.reduce((x, k) => x + a[k], 0)).toBe(lv.sum);
      for (const al of aliensOf(lead, second)) expect(a[al]).toBe(0);
    }
  });
  it('Стук без пары: чуждый один, остальных 10', () => {
    expect(aliensOf('knock', 'edge')).toEqual(['heart']);
    expect(restOf('knock', 'edge').length).toBe(10);
    expect(restOf('forge', 'lantern').length).toBe(9);
  });
  it('Вторичный: не ведущий и не его контрарный', () => {
    expect(secondAllowed('edge', 'edge')).toBe(false);
    expect(secondAllowed('edge', CONTRARY.edge!)).toBe(false);
    expect(secondAllowed('edge', 'sky')).toBe(true);
  });
});

describe('Создание: умения, слова', () => {
  it('Запас: остаток и наибольшее значение', () => {
    const left = poolLeft(SKILL_POOL.novice, { a: 50, b: 40 });
    expect(left.get(50)).toBe(0); expect(left.get(40)).toBe(1);
    expect(firstLeft(left)).toBe(40);
    expect(stepWarning({ ...emptyState(), level: 'novice' }, 4)).toBe('Осталось распределить 10 значений');
  });
  it('Склонение', () => { expect([1, 2, 5, 11, 21, 22].map(n => plural(n, ['умение', 'умения', 'умений']))).toEqual(['умение', 'умения', 'умений', 'умений', 'умение', 'умения']); });
});

describe('Создание: проверки и итог', () => {
  it('Шаг 1: обязательные поля по порядку', () => {
    const s = emptyState();
    expect(stepWarning(s, 1)).toBe('Введите имя');
    expect(stepWarning({ ...s, name: 'А', profession: 'Б', temptation: 'Тайна' }, 1)).toBe('Выберите уровень');
  });
  it('Смена уровня сбрасывает шаги 3–7, кроме Связей', () => {
    const s = resetFromLevel(full(), 'veteran');
    expect(s.level).toBe('veteran'); expect(s.lead).toBeUndefined(); expect(s.skills).toEqual({}); expect(s.bonds.length).toBe(2);
  });
  it('Языки: обязателен только Незримый; второй язык Опытного — по желанию', () => {
    const s = { ...full(), level: 'veteran' as const, langs: { open: 'lang-french', ancient: 'lang-latin', unseen: 'lang-vak' } };
    expect(stepWarning(s, 6)).toBeUndefined();
    expect(stepWarning({ ...s, langs: { unseen: 'lang-vak' } }, 6)).toBeUndefined();
    expect(stepWarning({ ...s, langs: { open: 'lang-french' } }, 6)).toBe('Выберите Незримый язык');
    expect(langValues({ ...s, extraLang: 'lang-greek' }).at(-1)).toEqual({ id: 'lang-greek', pct: 20 });
  });
  it('Связи: хотя бы 2', () => { expect(stepWarning({ ...full(), bonds: [] }, 7)).toBe('Добавьте хотя бы 2 Связи'); });
  it('Персонаж: базы Аспектов = текущие, Связи = ХАР, свой язык с названием', () => {
    const c = buildCharacter('c1', full(), false);
    expect(c.draft).toBe(false); expect(c.create).toBeUndefined();
    expect(c.aspects.forge).toEqual({ base: 10, cur: 10 });
    expect(c.bonds.every(b => b.value === c.stats['ХАР'])).toBe(true);
    expect(c.languages[0]).toEqual({ id: OTHER_LANG, pct: 50, name: 'Идиш' });
    expect(c.skills.medicine).toBe(60); expect(c.skillTypes).toEqual({ mechanics: 'электрик' });
    expect(c.hp.max).toBe(15); expect(c.wp.max).toBe(10);
    const d = buildCharacter('c1', full(), true);
    expect(d.draft).toBe(true); expect(d.create?.name).toBe('Ада');
  });
  it('Список: персонажи, потом черновики', () => {
    const a = { ...demoCharacter(), id: 'a', draft: true, updatedAt: '2026-12-02' };
    const b = { ...demoCharacter(), id: 'b', updatedAt: '2026-12-01' };
    expect(sortCharacters([a, b]).map(c => c.id)).toEqual(['b', 'a']);
  });
  it('Шаг 2: у каждой вкладки свои значения', () => {
    const a = { ...full(), statMethod: 'manual' as const, stats: { СИЛ: 18, ТЕЛ: 10, ЛОВ: 10, ИНТ: 12, ВОЛ: 12, ХАР: 10 } };
    const b = switchStatMethod(a, 'archetype');
    expect(b.stats).toBeUndefined();
    const c = switchStatMethod({ ...b, archetype: 1, stats: { ...a.stats, СИЛ: 3 } }, 'manual');
    expect(c.stats).toEqual(a.stats);
    expect(switchStatMethod(c, 'archetype').archetype).toBe(1);
  });
});
