import { describe, it, expect } from 'vitest';
import { changeAspect, toBase, aspectPreview } from '../src/engine/aspectChange';
import { demoCharacter } from '../src/store/demo';

const a0 = () => structuredClone(demoCharacter().aspects); // Грань 4, Сердце 0, Стук 3

describe('AspectSheet', () => {
  it('«+» — качели, «−» — без качелей', () => {
    const a = a0(); a.heart = { base: 3, cur: 3 };
    expect(changeAspect(a, 'edge', 2).heart.cur).toBe(2);
    const b = changeAspect(a, 'edge', -2);
    expect(b.edge.cur).toBe(2); expect(b.heart.cur).toBe(3);
  });
  it('пример из Figma: Грань 4 → 6 +10, Сердце 3 → 2 −10', () => {
    const a = a0(); a.heart = { base: 3, cur: 3 };
    const p = aspectPreview(a, 'edge', 2);
    expect(p.self).toMatchObject({ from: 4, to: 6, mod: 10, tag: null });
    expect(p.contrary).toMatchObject({ id: 'heart', from: 3, to: 2, mod: -10 });
    expect(p.soul).toBeNull();
  });
  it('метки: Чуждый при базе 0, Избыток с 12', () => {
    expect(aspectPreview(a0(), 'heart', 1).self.tag).toBe('alien');
    expect(aspectPreview(a0(), 'edge', 8).self.tag).toBe('overflow');
  });
  it('Стук: штраф проверкам Души, контрарного нет', () => {
    const p = aspectPreview(a0(), 'knock', 5);
    expect(p.contrary).toBeNull(); expect(p.soul).toBe(-20);
    expect(aspectPreview(a0(), 'knock', -1).soul).toBeNull();
  });
  it('«К базе»', () => {
    const a = changeAspect(a0(), 'edge', 3);
    expect(toBase(a, 'edge').edge.cur).toBe(4);
  });
});
