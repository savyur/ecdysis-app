// Спинтрии: сумма, склонение, трата со сдачей, получение, поглощение, монета как источник порога.
import { describe, it, expect } from 'vitest';
import { demoCharacter } from '../src/store/demo';
import { absorbCoin, applyPurse, coinSource, coinSourceId, coinsFor, numberWord, spendCoinSources, total } from '../src/engine/purse';
import { payWithSources } from '../src/engine/occult';
import { checkCatalogs } from '../src/data/catalog';
import spintriae from '../src/data/catalog/spintriae.json';

const c0 = () => ({ ...structuredClone(demoCharacter()), purse: { iron: 2, silver: 1, gold: 1 } });

describe('Спинтрии', () => {
  it('Каталог: 5 номиналов, номинал = значение Аспекта', () => {
    expect(checkCatalogs({ 'spintriae.json': spintriae as never })).toEqual([]);
    expect(spintriae.entries.map(e => e.value)).toEqual([1, 2, 3, 4, 5]);
  });
  it('Сумма и склонение', () => {
    expect(total(c0().purse)).toBe(11);
    expect(total(undefined)).toBe(0);
    expect([1, 2, 5, 11, 21, 22, 25].map(numberWord)).toEqual(['число', 'числа', 'чисел', 'чисел', 'число', 'числа', 'чисел']);
  });
  it('Трата со сдачей: отдать списывается, сдача добавляется, Аспекты не меняются', () => {
    const c = c0();
    const n = applyPurse(c, { iron: 1 }, { gold: 1 });
    expect(n.purse).toMatchObject({ iron: 3, gold: 0, silver: 1 });
    expect(n.aspects).toEqual(c.aspects);
    expect(applyPurse({ ...c, purse: undefined }, { wood: 2 }).purse!.wood).toBe(2);
  });
  it('Поглощение: Аспект монеты +номинал, монета исчезает', () => {
    const c = c0(); const n = absorbCoin(c, 'silver');
    expect(n.aspects.grail.cur).toBe(c.aspects.grail.cur + 4);
    expect(n.purse!.silver).toBe(0);
    expect(absorbCoin(n, 'silver')).toBe(n);
  });
  it('Источник порога: монета с Аспектом, поглощается в пороге', () => {
    const c = c0();
    expect(coinsFor(c, 'lantern')).toEqual(['gold']);
    expect(coinSource(c, coinSourceId('gold'))).toMatchObject({ kind: 'consumable', aspects: { lantern: 5 } });
    expect(spendCoinSources(c, [coinSourceId('iron'), 'item-x']).purse!.iron).toBe(1);
    c.aspects.lantern = { ...c.aspects.lantern, cur: 2 };
    const r = payWithSources(c, 'lantern', 6, 1, [coinSourceId('gold')])!;
    expect(r).not.toBeNull();
    expect(r.c.purse!.gold).toBe(0);
  });
});
