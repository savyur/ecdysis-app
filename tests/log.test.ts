// Журнал: хранение, дни, строка.
import { describe, it, expect } from 'vitest';
import { kvStore, memoryKV, LOG_KEEP } from '../src/store/db';
import { makeEntry } from '../src/store/log';
import { dayTitle, groupByDay, logDetails } from '../src/components/Pages';

const now = new Date(2026, 11, 1, 23, 0);
const at = (d: number, h: number, m = 0, mon = 11) => new Date(2026, mon, d, h, m);

describe('Журнал', () => {
  it('Хранилище: запись и выборка по персонажу', async () => {
    const s = kvStore(memoryKV());
    await s.addLog(makeEntry('a', { kind: 'roll', what: 'Медицина', target: 60, modifiers: [], result: 34, step: 'success' }));
    await s.addLog(makeEntry('b', { kind: 'edit', what: 'Сон' }));
    expect((await s.logFor('a')).map(e => e.what)).toEqual(['Медицина']);
  });
  it('Запасное хранилище держит последние записи', async () => {
    const s = kvStore(memoryKV());
    for (let i = 0; i < LOG_KEEP + 3; i++) await s.addLog(makeEntry('a', { kind: 'edit', what: `e${i}` }));
    const l = await s.logFor('a');
    expect(l.length).toBe(LOG_KEEP);
    expect(l[0].what).toBe('e3');
  });
  it('Дни: Сегодня, Вчера, дата; новые сверху', () => {
    const log = [makeEntry('a', { what: 'старый' }, at(21, 10, 0, 10)), makeEntry('a', { what: 'вчера' }, at(30, 12, 0, 10)),
      makeEntry('a', { what: 'утро' }, at(1, 9)), makeEntry('a', { what: 'вечер' }, at(1, 22))];
    const days = groupByDay(log, now);
    expect(days.map(d => d.title)).toEqual(['Сегодня', 'Вчера', '21 ноября']);
    expect(days[0].entries.map(e => e.what)).toEqual(['вечер', 'утро']);
    expect(dayTitle(new Date(2025, 10, 21), now)).toBe('21 ноября 2025');
  });
  it('Строка: бросок — результат, цель, модификаторы, время; правка — что изменилось', () => {
    expect(logDetails(makeEntry('a', { kind: 'roll', what: 'Медицина', target: 60, modifiers: [{ source: 'Ситуация', value: 10 }], result: 4, step: 'success' }, at(1, 22, 5))))
      .toBe('04 из 60 · Ситуация +10 · 22:05');
    expect(logDetails(makeEntry('a', { kind: 'edit', what: 'Сон', details: 'ОВ 3 → 14' }, at(1, 9)))).toBe('ОВ 3 → 14 · 9:00');
  });
});
