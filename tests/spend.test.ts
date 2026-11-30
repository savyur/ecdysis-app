import { describe, it, expect } from 'vitest';
import { shortfall, rowMax, canSpend, spendAspects, resetToBase } from '../src/engine/spendAspects';
import { demoCharacter } from '../src/store/demo';

const c0 = () => { const c = structuredClone(demoCharacter()); c.soul = { whole: 9, cracks: 0, lostParts: [] }; return c; }; // Лампада 5, Стук 3, Сердце 0

describe('Трата', () => {
  it('без недобора: списывается, трещины нет', () => {
    const c = spendAspects(c0(), { lantern: 3 });
    expect(c.aspects.lantern.cur).toBe(2); expect(c.soul.cracks).toBe(0);
  });
  it('недобор ≤ 4 по всем строкам, нужна трещина', () => {
    const a = c0().aspects;
    expect(shortfall(a, { lantern: 7, knock: 4 })).toBe(3);
    expect(rowMax(a, { lantern: 7, knock: 4 }, 'knock')).toBe(3 + 2);
    expect(rowMax(a, {}, 'heart')).toBe(4);
    expect(canSpend(a, { lantern: 7 }, false)).toBe(false);
    expect(canSpend(a, { lantern: 7 }, true)).toBe(true);
    expect(canSpend(a, {}, true)).toBe(false);
    const c = spendAspects(c0(), { lantern: 7 });
    expect(c.aspects.lantern.cur).toBe(0); expect(c.soul.cracks).toBe(1);
  });
  it('«К базе» — в обе стороны', () => {
    const a = c0().aspects; a.lantern.cur = 1; a.knock.cur = 6;
    const b = resetToBase(a, ['lantern', 'knock']);
    expect(b.lantern.cur).toBe(5); expect(b.knock.cur).toBe(3);
  });
});
