import { describe, it, expect } from 'vitest';
import { applyStatus, statusWarning } from '../src/engine/status';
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
