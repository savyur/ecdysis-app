// Описания по удержанию: тексты из справочников.
import { describe, it, expect } from 'vitest';
import { SKILL_BY_ID } from '../src/data/skills';
import { ARTS, ART_NAME } from '../src/data/occult';
import { OCCULT } from '../src/data/occult';
import { artInfo, aspectInfo, occultInfo, skillInfo } from '../src/components/InfoSheet';
import { demoCharacter } from '../src/store/demo';

describe('Описания', () => {
  it('Умение: абзац, база, «Примеры», «Не путать», «Против»', () => {
    const i = skillInfo(SKILL_BY_ID.melee, 35);
    expect(i.subtitle).toBe('Грань · база 20% · сейчас 35%');
    expect(i.rule).toBeTruthy();
    expect(i.details!.map(d => d[0])).toEqual(['Примеры', 'Не путать', 'Против']);
  });
  it('Каждое Искусство имеет описание и Аспекты', () => {
    expect(ARTS.map(a => a.artId).sort()).toEqual(Object.keys(ART_NAME).sort());
    for (const a of ARTS) { expect(artInfo(a.artId).text).toBeTruthy(); expect(a.aspects.length).toBeGreaterThan(0); }
  });
  it('Навык: два Искусства, по умолчанию — Искусство персонажа', () => {
    const i = occultInfo('occult-barabany-i-plyaski');
    expect(i.arts!.length).toBe(2);
    expect(i.art).toBe(i.arts![0].id);
  });
  it('Навык: техника use у каждого Навыка каталога', () => {
    expect(occultInfo('occult-barabany-i-plyaski').use).toMatch(/^Горомахия: /);
    for (const r of OCCULT) expect(r.use, r.id).toBeTruthy();
  });
  it('Аспект: текущее и база, цитата, контрарный', () => {
    const c = demoCharacter();
    const i = aspectInfo(c, 'edge');
    expect(i.subtitle).toBe(`Аспект · текущее ${c.aspects.edge.cur}, база ${c.aspects.edge.base}`);
    expect(i.quote).toBeTruthy();
    expect(i.details!.find(d => d[0] === 'Контрарный')![1]).toBe('Сердце');
  });
});

describe('Описания Души', () => {
  it('Часть Души, Недуг, Порча, Расстройство', async () => {
    const { soulPartInfo, ailmentInfo, taintInfo, disorderInfo } = await import('../src/components/InfoSheet');
    const c = demoCharacter();
    const p = soulPartInfo(c, 'Хор');
    expect(p.subtitle).toBe('Часть Души · цела');
    expect(p.details![0][0]).toBe('Аспекты');
    expect(ailmentInfo('ailment-akuziya').details!.map(d => d[0])).toEqual(['Маска', 'Эффект', 'Лечение']);
    expect(ailmentInfo('ailment-akuziya').subtitle).toBe('Недуг · Шапт');
    const t = taintInfo('taint-aktinicheskaya-teoplazma');
    expect(t.subtitle).toBe('Порча · Фост, Трист');
    expect(t.details!.find(d => d[0] === 'Лечение')![1]).toBe('Стук 7');
    expect(disorderInfo('disorder-zavisimost').details![0][0]).toBe('Обострение');
  });
});
