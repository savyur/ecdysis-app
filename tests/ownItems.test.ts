// Свой предмет (С3): карточка в ownRefs, оружие и броня своего предмета работают как из справочника.
import { describe, it, expect } from 'vitest';
import { demoCharacter } from '../src/store/demo';
import { addItems, itemFromOwn, ownGroup, removeOwnRef, updateOwnRef } from '../src/engine/ownItems';
import { armorRef, itemKind, weaponRef } from '../src/engine/items';
import { gearPenalty, wornArmor } from '../src/engine/armor';
import { weaponsFor } from '../src/components/RollSheet';
import type { OwnRef } from '../src/data/types';

const c0 = () => structuredClone(demoCharacter());
const gun: OwnRef = { id: 'own-gun', name: 'Самопал', type: 'gear', aspects: {}, weapon: { attacks: [{ skill: 'ranged', damage: '1d8' }, { skill: 'melee', damage: '1d4' }], range: '20 м', shots: [1, 2], fire: 'none', magazine: 6 } };
const coat: OwnRef = { id: 'own-coat', name: 'Кожанка', type: 'gear', aspects: {}, armor: { value: 2, covers: 'body', uses: 4, penalty: { skills: ['dodge'], value: -10 } } };

describe('Свой предмет', () => {
  it('Добавление заносит карточку в справочник один раз', () => {
    let c = addItems(c0(), [itemFromOwn(gun, 'i1')]);
    c = addItems(c, [itemFromOwn(gun, 'i2')]);
    expect(c.ownRefs?.map(r => r.id)).toEqual(['own-gun']);
    expect(c.items.filter(i => i.refId === 'own-gun')).toHaveLength(2);
    expect(c.items.find(i => i.id === 'i1')?.ammo).toEqual({ cur: 6, max: 6, reserve: 0 });
  });
  it('Оружие: вид, атаки по умению, группа «Снаряжение»', () => {
    const c = addItems(c0(), [itemFromOwn(gun, 'i1')]);
    const i = c.items.find(x => x.id === 'i1')!;
    expect(itemKind(i)).toBe('weapon');
    expect(weaponRef(i)?.name).toBe('Самопал');
    expect(ownGroup(gun)).toBe('gear');
    const w = weaponsFor(c, 'ranged').find(x => x.id === 'own-gun')!;
    expect(w.damage).toEqual({ count: 1, sides: 8, mod: 0 });
    expect(w.magazine).toBe(6);
    expect(weaponsFor(c, 'melee').some(x => x.id === 'own-gun')).toBe(true);
  });
  it('Броня: надетая даёт броню и штраф снаряжения', () => {
    const c = addItems(c0(), [{ ...itemFromOwn(coat, 'i3'), equipped: true }]);
    const i = c.items.find(x => x.id === 'i3')!;
    expect(armorRef(i)?.value).toBe(2);
    expect(wornArmor(c).some(w => w.item.id === 'i3')).toBe(true);
    expect(gearPenalty(c, 'dodge')).toBe(-10);
  });
  it('Правка карточки обновляет предметы; удаление карточки предметы не трогает', () => {
    let c = addItems(c0(), [itemFromOwn(gun, 'i1')]);
    c = updateOwnRef(c, { ...gun, name: 'Обрез', weapon: { ...gun.weapon!, magazine: 2 } });
    const i = c.items.find(x => x.id === 'i1')!;
    expect(i.custom?.name).toBe('Обрез');
    expect(i.ammo).toEqual({ cur: 2, max: 2, reserve: 0 });
    c = removeOwnRef(c, 'own-gun');
    expect(c.ownRefs).toEqual([]);
    expect(c.items.some(x => x.id === 'i1')).toBe(true);
  });
});
