// Усложнённые правила Души: трещины у частей, сброс, восстановление, отвод трещины (экран Души).
import { describe, it, expect } from 'vitest';
import { demoCharacter } from '../src/store/demo';
import { soulTier, setPartCracks, partCracks, castPart, restorePart, deflectToBond, willRange, setPartTaints, partCause, isLost, cureNeed, canCure, cureTaint, cureAilment, ailmentCure, setAilmentCure } from '../src/engine/soul';
import { SOUL_PARTS } from '../src/data/soulParts';
import { taintsOf, ailmentsOf, disordersOf, manifestationOf } from '../src/data/soulCatalog';

const c0 = () => { const c = structuredClone(demoCharacter()); c.soul = { whole: 7, cracks: 0, lostParts: [] }; return c; };

describe('Ступень Души', () => {
  it('9–7 Человек, 6–4 Отстранённый, 3–1 Чужой', () => {
    expect([9, 7, 6, 4, 3, 1].map(soulTier)).toEqual(['human', 'human', 'detached', 'detached', 'alien', 'alien']);
  });
});

describe('Трещины части', () => {
  it('0…2: третья клетка — сброс, его делает castPart', () => {
    expect(partCracks(setPartCracks(c0(), 'Фост', 5), 'Фост')).toBe(2);
    expect(partCracks(setPartCracks(c0(), 'Фост', -1), 'Фост')).toBe(0);
  });
  it('Порчи части ставит игрок; другие части не трогаются', () => {
    let c = setPartTaints(c0(), 'Хор', ['taint-blednyy-strup']);
    c = setPartTaints(c, 'Фост', ['taint-aktinicheskaya-teoplazma']);
    expect(c.taints).toHaveLength(2);
    expect(setPartTaints(c, 'Фост', []).taints.map(t => t.part)).toEqual(['Хор']);
  });
});

describe('Сброс и восстановление', () => {
  it('Сброс: Душа −1, трещины и Порчи части сняты, Недуг записан', () => {
    let c = setPartTaints(setPartCracks(c0(), 'Фост', 2), 'Фост', ['taint-aktinicheskaya-teoplazma']);
    c = castPart(c, 'Фост', { kind: 'ailment', id: 'ailment-fiksatsiya' });
    expect(c.soul.whole).toBe(6); expect(isLost(c, 'Фост')).toBe(true);
    expect(partCracks(c, 'Фост')).toBe(0); expect(c.taints).toEqual([]);
    expect(partCause(c, 'Фост')).toEqual({ kind: 'ailment', id: 'ailment-fiksatsiya' });
  });
  it('Смена последствия у сброшенной части не снимает Душу ещё раз', () => {
    let c = castPart(c0(), 'Фост', { kind: 'ailment', id: 'ailment-fiksatsiya' });
    c = castPart(c, 'Фост', { kind: 'disorder', id: 'disorder-paranoyya' });
    expect(c.soul.whole).toBe(6); expect(c.ailments).toEqual([]); expect(partCause(c, 'Фост')?.kind).toBe('disorder');
  });
  it('Восстановление: Душа +1, последствие снято', () => {
    const c = restorePart(castPart(c0(), 'Фост', { kind: 'ailment', id: 'ailment-fiksatsiya' }), 'Фост');
    expect(c.soul.whole).toBe(7); expect(isLost(c, 'Фост')).toBe(false); expect(partCause(c, 'Фост')).toBeUndefined();
  });
});

describe('Отвод трещины', () => {
  it('На Связь: значение −1d4, не ниже 0', () => {
    const c = c0();
    expect(deflectToBond(c, 'bond-father', 3).bonds[0].value).toBe(1);
    expect(deflectToBond(c, 'bond-father', 9).bonds[0].value).toBe(0);
  });
  it('Сжечь Волю: N от 1 до ОВ − 1', () => {
    expect(willRange(1)).toBeNull(); expect(willRange(8)).toEqual([1, 7]);
  });
});

describe('Каталоги Души', () => {
  it('У каждой части есть Расстройство', () => {
    for (const p of SOUL_PARTS.map(x => x.part)) expect(disordersOf(p).length, p).toBeGreaterThan(0);
  });
  it('У Решимости только Расстройства: нет Недугов, Порчи и Проявления', () => {
    expect(disordersOf('Решимость').length).toBeGreaterThan(0);
    expect(ailmentsOf('Решимость')).toEqual([]); expect(taintsOf('Решимость')).toEqual([]);
    expect(manifestationOf('Решимость')).toBeUndefined();
    expect(taintsOf('Фост').map(t => t.name)).toEqual(['Актиническая теоплазма', 'Проклятие пятого глаза']);
  });
});

describe('Лечение', () => {
  it('Порча: порог списывается, Порча снята', () => {
    let c = setPartTaints(c0(), 'Фост', ['taint-aktinicheskaya-teoplazma']);
    c.aspects.knock.cur = 9;
    c = cureTaint(c, 'Фост', 'taint-aktinicheskaya-teoplazma', cureNeed(c, 'knock', 7), false);
    expect(c.aspects.knock.cur).toBe(2); expect(c.taints).toEqual([]);
  });
  it('Недобор до 4 — трещина в часть; больше 4 — нельзя', () => {
    let c = setPartTaints(c0(), 'Фост', ['taint-aktinicheskaya-teoplazma']);
    c.aspects.knock.cur = 4;
    const n = cureNeed(c, 'knock', 7);
    expect(canCure(n, false)).toBe(false); expect(canCure(n, true)).toBe(true);
    c = cureTaint(c, 'Фост', 'taint-aktinicheskaya-teoplazma', n, true);
    expect(c.aspects.knock.cur).toBe(0); expect(partCracks(c, 'Фост')).toBe(1);
    c.aspects.knock.cur = 2; expect(canCure(cureNeed(c, 'knock', 7), true)).toBe(false);
  });
  it('Недуг: порог от min, исцеление возвращает часть', () => {
    let c = castPart(c0(), 'Фост', { kind: 'ailment', id: 'ailment-fiksatsiya' });
    expect(ailmentCure(c, 'Фост', 5)).toBe(5);
    c = setAilmentCure(c, 'Фост', 7); expect(ailmentCure(c, 'Фост', 5)).toBe(7);
    c.aspects.nectar.cur = 8;
    c = cureAilment(c, 'Фост', cureNeed(c, 'nectar', 7), false);
    expect(c.soul.whole).toBe(7); expect(isLost(c, 'Фост')).toBe(false); expect(c.aspects.nectar.cur).toBe(1);
  });
});
