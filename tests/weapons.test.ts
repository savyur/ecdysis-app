import { describe, it, expect } from 'vitest';
import { WEAPON_REFS, REF_BY_ID, parseDice, attackWith, ATTACK_SKILLS, LEGACY_WEAPON_ID } from '../src/data/weapons';
import { upgradeRefs } from '../src/store/character';
import { demoCharacter } from '../src/store/demo';

describe('Оружие из каталога', () => {
  it('Урон строкой → куб', () => {
    expect(parseDice('1d10')).toEqual({ count: 1, sides: 10, mod: 0 });
    expect(parseDice('1d12+2')).toEqual({ count: 1, sides: 12, mod: 2 });
    expect(parseDice('1d4-1')).toEqual({ count: 1, sides: 4, mod: -1 });
    expect(() => parseDice('d6')).toThrow();
  });
  it('Каталог: урон разбирается, умения атак — боевые, у огнестрела есть магазин', () => {
    for (const w of WEAPON_REFS) {
      expect(w.attacks.length).toBeGreaterThan(0);
      for (const a of w.attacks) { expect(ATTACK_SKILLS).toContain(a.skill); expect(() => parseDice(a.damage)).not.toThrow(); }
      if (w.fire !== 'none') expect(w.magazine).toBeGreaterThan(0);
    }
  });
  it('Урон по умению атаки: револьвер — выстрел 1d10, удар 1d4 без патронов', () => {
    const shot = attackWith(REF_BY_ID['weapon-revolver'], 'ranged')!;
    expect(shot.damage).toEqual({ count: 1, sides: 10, mod: 0 });
    expect(shot.magazine).toBe(6); expect(shot.shots).toEqual([1, 2]);
    const hit = attackWith(REF_BY_ID['weapon-revolver'], 'melee')!;
    expect(hit.damage).toEqual({ count: 1, sides: 4, mod: 0 });
    expect(hit.magazine).toBeUndefined(); expect(hit.shots).toEqual([1, 1]); expect(hit.fire).toBe('none');
  });
  it('Метательное: Ловкость рук; у кастета её нет', () => {
    expect(attackWith(REF_BY_ID['weapon-knife'], 'sleight')?.damage.sides).toBe(4);
    expect(attackWith(REF_BY_ID['weapon-knuckles'], 'sleight')).toBeNull();
  });
  it('Старые refId переводятся на каталог', () => {
    for (const id of Object.values(LEGACY_WEAPON_ID)) expect(REF_BY_ID[id]).toBeDefined();
    const c = { ...demoCharacter(), items: [{ id: 'a', refId: 'smg' }, { id: 'b', refId: 'armor-helmet' }] };
    expect(upgradeRefs(c).items.map(i => i.refId)).toEqual(['weapon-thompson', 'armor-helmet']);
  });
});

import { weaponsFor } from '../src/components/RollSheet';
describe('Оружие в шторке атаки', () => {
  it('Ближний бой демо: нож 1d6, револьвер и Томпсон ударом, без оружия', () => {
    const ws = weaponsFor(demoCharacter(), 'melee');
    expect(ws.map(w => `${w.name} ${w.damage.count}d${w.damage.sides}`)).toEqual(['Боевой нож 1d6', 'Револьвер 1d4', 'Пистолет-пулемёт Томпсон 1d6', 'Без оружия 1d4']);
    expect(ws.every(w => w.magazine === undefined)).toBe(true);
  });
});
