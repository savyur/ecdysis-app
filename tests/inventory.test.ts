// Инвентарь: поглощение (контрарные пары, качели), Лишиться, перезарядка, броня, изучение книг.
import { BOOKS } from '../src/data/occult';
import { describe, it, expect } from 'vitest';
import { demoCharacter } from '../src/store/demo';
import { absorbItem, canAbsorb, discardItem, finishStudy, isRead, itemAspects, itemGroup, itemKind, itemUses, isStrong, netAspects, payStudy, reload, alienBlock, isAlien, studyTerms, setReserve, studyCost, tierLangMod, toggleEquip } from '../src/engine/inventory';
import { endSortie } from '../src/engine/character';
import { gearPenalty } from '../src/engine/armor';
import { catalogFor } from '../src/components/AddItemSheet';
import { itemSource } from '../src/engine/items';
import { SUBSTANCES, TOOLS, MEMORIES, toolUsesFor } from '../src/data/items';

const c0 = () => structuredClone(demoCharacter());
const item = (c: ReturnType<typeof c0>, id: string) => c.items.find(i => i.id === id)!;

describe('Группы и строки', () => {
  it('Оружие и броня — Снаряжение, книга — Книги, воспоминание — Воспоминания', () => {
    const c = c0();
    expect(itemGroup(item(c, 'i-revolver'))).toBe('gear');
    expect(itemGroup(item(c, 'i-vest'))).toBe('gear');
    expect(itemKind(item(c, 'i-book-kardei'))).toBe('book');
    expect(itemGroup(item(c, 'i-memory'))).toBe('memory');
  });
  it('Аспекты книги — Аспект и порог; «Сильное» от 4', () => {
    const c = c0();
    expect(itemAspects(item(c, 'i-book-kardei'))).toEqual([['knock', 8]]);
    expect(isStrong({ id: 'x', refId: 'substance-labricheskiy-kagor' })).toBe(true);
    expect(isStrong(item(c, 'i-candle'))).toBe(false);
    expect(isStrong({ id: 'b', refId: BOOKS.find(b => b.threshold >= 4)!.id })).toBe(false);
  });
  it('Применения: инструмент и броня', () => {
    const c = c0();
    expect(itemUses(item(c, 'i-chalk'))).toEqual({ left: 3, max: 3 });
    expect(itemUses(item(c, 'i-vest'))).not.toBeNull();
    expect(itemUses(item(c, 'i-candle'))).toBeNull();
  });
});

describe('Поглощение', () => {
  it('Контрарные Аспекты внутри предмета гасят друг друга', () => {
    expect(netAspects({ winter: 4, grail: 1, moth: 1 })).toEqual({ net: { winter: 3, moth: 1 }, cancelled: [['winter', 'grail']] });
  });
  it('Вещество: Аспекты растут, предмет сгорает', () => {
    const c = c0(); const n = absorbItem(c, 'i-tincture'); // Вино из одуванчиков: Нектар 2, Лампада 1 → Нектар +1
    expect(n.aspects.nectar.cur).toBe(c.aspects.nectar.cur + 1);
    expect(n.items.some(i => i.id === 'i-tincture')).toBe(false);
  });
  it('Инструмент теряет одно применение, последнее — исчезает', () => {
    let c = c0();
    c = absorbItem(c, 'i-chalk'); expect(itemUses(item(c, 'i-chalk'))).toEqual({ left: 2, max: 3 });
    c = absorbItem(absorbItem(c, 'i-chalk'), 'i-chalk'); expect(c.items.some(i => i.id === 'i-chalk')).toBe(false);
  });
  it('Воспоминание и книга не поглощаются', () => {
    const c = c0();
    expect(canAbsorb(item(c, 'i-memory'))).toBe(false);
    expect(canAbsorb(item(c, 'i-book-kardei'))).toBe(false);
    expect(absorbItem(c, 'i-memory')).toBe(c);
  });
});

describe('Лишиться, патроны, броня', () => {
  it('Лишиться: одно применение или весь предмет', () => {
    const c = c0();
    expect(itemUses(item(discardItem(c, 'i-chalk', true), 'i-chalk'))!.left).toBe(2);
    expect(discardItem(c, 'i-chalk').items.some(i => i.id === 'i-chalk')).toBe(false);
    expect(discardItem(c, 'i-tincture').aspects).toEqual(c.aspects);
  });
  it('Перезарядка — из запаса до магазина; запас не ниже 0', () => {
    let c = c0();
    c = { ...c, items: c.items.map(i => (i.id === 'i-revolver' ? { ...i, ammo: { cur: 2, max: 6, reserve: 3 } } : i)) };
    expect(item(reload(c, 'i-revolver'), 'i-revolver').ammo).toEqual({ cur: 5, max: 6, reserve: 0 });
    expect(item(setReserve(c, 'i-revolver', -4), 'i-revolver').ammo!.reserve).toBe(0);
  });
  it('Снятая броня не даёт штрафа', () => {
    const c = c0();
    const off = toggleEquip(c, 'i-vest');
    expect(item(off, 'i-vest').equipped).toBe(false);
    for (const s of ['dodge', 'stealth', 'athletics']) expect(gearPenalty(off, s)).toBe(0);
  });
});

describe('Книги', () => {
  it('Прочитана — по booksRead Навыка', () => {
    const c = c0();
    expect(isRead(c, item(c, 'i-book-horis'))).toBe(true);
    expect(isRead(c, item(c, 'i-book-kardei'))).toBe(false);
  });
  it('Ярус и бросок языка: I +20, IV −10; трата в усложнённых — ярус', () => {
    expect(tierLangMod(1)).toBe(20); expect(tierLangMod(4)).toBe(-10);
    expect(studyCost(8, 'advanced')).toBe(2); expect(studyCost(8, 'basic')).toBe(1);
  });
  it('Оплата: недобор покрывает трещина, источник поглощается', () => {
    const c = c0(); // Нектар 4, Мазь +2, порог 8 → недобор 2
    const r = payStudy(c, 'i-book-quercuum', ['i-salve'])!;
    expect(r).not.toBeNull();
    expect(r.part).toBeTruthy();
    expect(r.c.items.some(i => i.id === 'i-salve')).toBe(false);
  });
  it('Успех: книга прочитана, добавлена к Навыку', () => {
    const c = finishStudy(c0(), 'i-book-quercuum', true, 'lang-latin');
    expect(c.occult.find(s => s.skillId === 'occult-obryady-korney')!.booksRead).toContain('book-de-ratio-quercuum');
    expect(isRead(c, item(c, 'i-book-quercuum'))).toBe(true);
  });
  it('Провал: повтор после отдыха, отметка языку', () => {
    const c0_ = c0(); const c = finishStudy({ ...c0_, marks: {} }, 'i-book-kardei', false, 'lang-latin');
    expect(item(c, 'i-book-kardei').studyFailed).toBe(true);
    expect(c.marks['lang-latin']).toBe(1);
    expect(isRead(c, item(c, 'i-book-kardei'))).toBe(false);
  });
});

describe('Каталог добавления', () => {
  it('Каталоги групп: снаряжение, книги, расходники, инструменты, Воспоминания', () => {
    expect(catalogFor('gear').some(e => e.spec === 'Броня')).toBe(true);
    expect(catalogFor('book').length).toBeGreaterThan(50);
    expect(catalogFor('consumable').some(e => e.spec === 'Свеча')).toBe(true);
    expect(catalogFor('tool').length).toBeGreaterThan(0);
    expect(catalogFor('memory').length).toBeGreaterThan(0);
    const w = catalogFor('gear').find(e => e.id === 'weapon-revolver')!.make();
    expect(w.ammo).toEqual({ cur: 6, max: 6, reserve: 0 });
  });
});

describe('Предметы из каталога', () => {
  const withRef = (refId: string) => { const c = c0(); return { ...c, items: [...c.items, { id: 'x', refId }] }; };
  it('Вещество из каталога поглощается и сгорает', () => {
    const s = SUBSTANCES.find(x => x.type === 'substance' && Object.keys(x.aspects).length)!;
    const c = withRef(s.id); const i = item(c, 'x');
    expect(itemKind(i)).toBe('consumable');
    expect(canAbsorb(i)).toBe(true);
    expect(absorbItem(c, 'x').items.some(x => x.id === 'x')).toBe(false);
  });
  it('Инструмент из каталога: применения по шкале силы, тратит одно за поглощение', () => {
    for (const t of TOOLS) expect(t.uses).toBe(toolUsesFor(Object.values(t.aspects).reduce((x, y) => x + (y ?? 0), 0)));
    const t = TOOLS.find(x => x.uses === 3)!;
    const c = withRef(t.id); const i = item(c, 'x');
    expect(canAbsorb(i)).toBe(true);
    expect(itemSource(i)!.kind).toBe('tool');
    expect(itemUses(item(absorbItem(c, 'x'), 'x'))).toEqual({ left: 2, max: 3 });
  });
  it('Воспоминание из каталога — источник «место»', () => {
    const m = MEMORIES[0]; const i = item(withRef(m.id), 'x');
    expect(itemGroup(i)).toBe('memory');
    expect(itemSource(i)!.kind).toBe('place');
    expect(itemSource(i)!.aspects).toEqual(m.aspects);
  });
});

describe('Чтение вне Искусства', () => {
  // Книга яруса I «De horis I» (порог 4, Нектар) — Навык «Обряды корней» (Пуща / Сохранение).
  const alien = () => { const b = c0(); return { ...b, arts: {}, occult: b.occult.filter(s => s.skillId !== 'occult-obryady-korney'), items: [...b.items, { id: 'i-horis', refId: 'book-de-horis-kniga-i' }] }; };
  it('Книга чуждая: порог +4, трата 2', () => {
    const c = alien();
    expect(isAlien(c, 'book-de-horis-kniga-i')).toBe(true);
    expect(studyTerms(c, 'book-de-horis-kniga-i', 'basic')).toEqual({ alien: true, threshold: 8, cost: 2 });
    expect(studyTerms(c0(), 'book-de-ratio-quercuum', 'basic')).toEqual({ alien: false, threshold: 8, cost: 1 });
  });
  it('Ярус выше I: читать нельзя', () => {
    expect(alienBlock(alien(), 'book-de-ratio-quercuum')).toBe('tier');
    expect(alienBlock(alien(), 'book-de-horis-kniga-i')).toBeUndefined();
  });
  it('Успех: выбранное Искусство 20%, Навык на ступени I, одно за вылазку', () => {
    const c = finishStudy(alien(), 'i-horis', true, 'lang-latin', 'preservation');
    expect(c.arts.preservation).toBe(20);
    const sk = c.occult.find(s => s.skillId === 'occult-obryady-korney')!;
    expect(sk.art).toBe('preservation');
    expect(sk.aspectsOpen).toEqual(['nectar']);
    expect(c.alienArt).toBe(true);
    const c2 = { ...c, arts: {}, items: [...c.items, { id: 'i-horis2', refId: 'book-tantra-lesnykh-zaves' }] };
    expect(alienBlock(c2, 'book-tantra-lesnykh-zaves')).toBe('sortie');
    expect(alienBlock(endSortie(c2, {}), 'book-tantra-lesnykh-zaves')).toBeUndefined();
  });
  it('Провал: трещина, отметка языку, повтор после отдыха', () => {
    const c0_ = { ...alien(), marks: {} };
    const basic = finishStudy(c0_, 'i-horis', false, 'lang-latin', undefined, 'basic');
    expect(basic.soul.cracks).toBe(c0_.soul.cracks + 1);
    expect(basic.marks['lang-latin']).toBe(1);
    expect(item(basic, 'i-horis').studyFailed).toBe(true);
    const plain = finishStudy({ ...c0(), marks: {} }, 'i-book-quercuum', false, 'lang-latin', undefined, 'basic');
    expect(plain.soul.cracks).toBe(c0().soul.cracks);
  });
});
