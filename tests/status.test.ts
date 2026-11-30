import { describe, it, expect } from 'vitest';
import { applyStatus, statusWarning, armorHit, hpResult, applyHpArmor } from '../src/engine/status';
import { demoCharacter } from '../src/store/demo';
const loadDemo = () => structuredClone(demoCharacter());

describe('StatusSheet', () => {
  it('предупреждения по порогам', () => {
    expect(statusWarning('hp', 3)).toBeNull();
    expect(statusWarning('hp', 2)).toBe('При 2 ОЗ персонаж теряет сознание');
    expect(statusWarning('hp', 0)).toBe('При 0 ОЗ персонаж умирает');
    expect(statusWarning('wp', 2)).toBe('При 2 ОВ — штраф −10 ко всем проверкам');
    expect(statusWarning('wp', 0)).toBe('При 0 ОВ — срыв: обострение расстройства или трещина');
  });
  it('ОЗ: изменение в границах 0 и максимума', () => {
    const c = loadDemo();
    expect(applyStatus(c, 'hp', -100).c.hp.cur).toBe(0);
    expect(applyStatus({ ...c, hp: { ...c.hp, cur: 1 } }, 'hp', 100).c.hp.cur).toBe(c.hp.cur);
  });
  it('ОВ до 0 — срыв', () => {
    const c = { ...loadDemo(), disorders: [] };
    const r = applyStatus(c, 'wp', -c.wp.cur);
    expect(r.c.wp.cur).toBe(0);
    expect(r.breakdown).toBe('crack');
  });
});

describe('StatusSheet: урон по броне', () => {
  const withArmor = () => {
    const c = loadDemo();
    c.items = [...c.items.filter(i => i.id !== 'i-vest'), { id: 'v', refId: 'armor-police-vest', equipped: true }, { id: 'h', refId: 'armor-helmet', equipped: true, usesLeft: 1 }];
    return c;
  };
  it('сильнейшая броня вычитается, прочность −1', () => {
    const c = withArmor();
    expect(armorHit(c, -5)).toMatchObject({ armor: 2, usesAfter: 3, damage: 3 });
    const n = applyHpArmor(c, -5);
    expect(n.hp.cur).toBe(c.hp.cur - 3);
    expect(n.items.find(i => i.id === 'v')!.usesLeft).toBe(3);
  });
  it('урон не меньше 1', () => {
    expect(hpResult(withArmor(), -1, true)).toBe(withArmor().hp.cur - 1);
  });
  it('разрушенная не принимает; следующая по силе', () => {
    const c = withArmor();
    c.items = c.items.map(i => (i.id === 'v' ? { ...i, usesLeft: 0 } : i));
    expect(armorHit(c, -4)).toMatchObject({ armor: 1, usesAfter: 0, damage: 3 });
  });
  it('без галочки и без брони — как обычно', () => {
    const c = withArmor();
    expect(hpResult(c, -5, false)).toBe(c.hp.cur - 5);
    expect(armorHit({ ...loadDemo(), items: [] }, -5)).toBeNull();
    expect(armorHit(c, 3)).toBeNull();
  });
});
