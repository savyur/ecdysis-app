// Настройки: правила в расчётах, удаление персонажа с журналом.
import { describe, it, expect } from 'vitest';
import { kvStore, memoryKV } from '../src/store/db';
import { makeEntry } from '../src/store/log';
import { deleteCurrent, loadCurrent } from '../src/store/character';
import { demoCharacter } from '../src/store/demo';
import { studyCost } from '../src/engine/inventory';
import { castCost } from '../src/engine/threshold';

describe('Настройки', () => {
  it('Базовые правила: каст и изучение забирают 1; усложнённые — номер ступени', () => {
    expect(castCost(3, 'basic')).toBe(1);
    expect(castCost(3, 'advanced')).toBe(3);
    expect(studyCost(12, 'basic')).toBe(1);
    expect(studyCost(12, 'advanced')).toBe(3);
  });
  it('Удаление: персонаж и его журнал удалены, текущего нет', async () => {
    const s = kvStore(memoryKV());
    const c = { ...demoCharacter(), id: 'x1' };
    await s.put(c);
    await s.addLog(makeEntry('x1', { kind: 'edit', what: 'Сон' }));
    await s.addLog(makeEntry('other', { kind: 'edit', what: 'Сон' }));
    await deleteCurrent(s, 'x1');
    expect(await s.get('x1')).toBeUndefined();
    expect(await s.logFor('x1')).toEqual([]);
    expect((await s.logFor('other')).length).toBe(1);
    expect(await s.getMeta('current')).toBe('');
    expect(await loadCurrent(s)).toBeNull();
  });
});
