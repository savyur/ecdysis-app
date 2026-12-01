// Экран «Оккультное» и каст: ступени Навыка, созвучие, источники, трещина за недобор.
import { describe, it, expect } from 'vitest';
import { demoCharacter } from '../src/store/demo';
import { skillTiers, tierState, consonant, castSkill, partFor, itemSource } from '../src/engine/occult';
import { OCCULT_BY_ID } from '../src/data/occult';
import { partCracks } from '../src/engine/soul';

const c0 = () => structuredClone(demoCharacter());
const sk = (c: ReturnType<typeof c0>, id: string) => c.occult.find(s => s.skillId === id)!;

describe('Ступени Навыка', () => {
  it('Книги 4 и 8 при Искусстве 60% — открыты I и II', () => {
    const c = c0(); const t = skillTiers(c, sk(c, 'occult-ochishchenie-i-vozvyshenie'));
    expect(t).toEqual({ earned: 2, open: 2, pending: 0 });
    expect([1, 2, 3].map(n => tierState(t, n))).toEqual(['open', 'open', 'closed']);
  });
  it('Искусство 20% — потолок I, вторая ступень ждёт', () => {
    const c = c0(); const t = skillTiers(c, sk(c, 'occult-travy-i-nastoyki'));
    expect(tierState(t, 2)).toBe('pending');
  });
});

describe('Созвучие', () => {
  it('Незримый язык от 20% с общим Аспектом', () => {
    const c = c0();
    expect(consonant(c, OCCULT_BY_ID['occult-travy-i-nastoyki'])).toBe(true);   // Крактак: Нектар
    expect(consonant(c, OCCULT_BY_ID['occult-ochishchenie-i-vozvyshenie'])).toBe(false);
    c.languages = c.languages.map(l => (l.id === 'lang-kraktak' ? { ...l, pct: 10 } : l));
    expect(consonant(c, OCCULT_BY_ID['occult-travy-i-nastoyki'])).toBe(false);
  });
});

describe('Каст', () => {
  it('Порог набран: −1 (основные) / −ступень (усложнённые), расходник исчезает', () => {
    const c = c0(); // Лампада 5
    const r = castSkill(c, 'lantern', 1, [], 'basic')!;
    expect(r.to).toBe(4); expect(r.part).toBeUndefined();
    const r2 = castSkill(c, 'lantern', 2, ['i-candle'], 'advanced')!;
    expect(r2.c.items.some(i => i.id === 'i-candle')).toBe(false);
    expect(r2.part).toBe('Фост'); expect(partCracks(r2.c, 'Фост')).toBe(1);
  });
  it('Недобор больше 4 — каст невозможен', () => {
    expect(castSkill(c0(), 'heart', 2, [], 'advanced')).toBeNull(); // Сердце 0, порог 8
  });
  it('Часть для трещины: где Аспект главный, иначе первая с Аспектом', () => {
    const c = c0();
    expect(partFor(c, 'knock')).toBe('Шапт'); expect(partFor(c, 'sky')).toBe('Фост');
  });
  it('Свой предмет — источник по своим Аспектам', () => {
    expect(itemSource({ id: 'x', custom: { name: 'Свеча', type: 'consumable', aspects: { lantern: 1 } } })?.kind).toBe('consumable');
    expect(itemSource({ id: 'y', refId: 'weapon-revolver' })).toBeNull();
  });
});
