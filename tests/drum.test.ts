// Барабан: какие разряды крутятся, направление, разделители стоят.
import { describe, it, expect } from 'vitest';
import { drumDirection, drumSlots, drumTiming } from '../src/ui/Drum';

const spinning = (from: string | null, to: string, roll = false) => drumSlots(from, to, roll).filter(s => s.from !== undefined).map(s => `${s.from}>${s.to}`);

describe('Барабан', () => {
  it('Крутится только изменившийся разряд', () => {
    expect(spinning('11', '12')).toEqual(['1>2']);
    expect(spinning('19', '20')).toEqual(['1>2', '9>0']);
  });
  it('Разряд появляется и уходит: 9 → 10', () => {
    expect(spinning('9', '10')).toEqual(['>1', '9>0']);
  });
  it('Знаки «/», «%», «+» не крутятся', () => {
    expect(spinning('5 / 10', '4 / 10')).toEqual(['5>4']);
    expect(drumSlots('40%', '45%', false).find(s => s.to === '%')!.from).toBeUndefined();
  });
  it('Направление: выросло — вверх, уменьшилось — вниз', () => {
    expect(drumDirection('5 / 10', '6 / 10')).toBe(1);
    expect(drumDirection('12', '9')).toBe(-1);
  });
  it('Бросок крутит все разряды: единицы ~500, десятки ~800', () => {
    expect(spinning('07', '07', true)).toHaveLength(2);
    expect(drumTiming('roll', 0)).toBe(500);
    expect(drumTiming('roll', 1)).toBe(800);
    expect(drumTiming('step', 0)).toBe(120);
    expect(drumTiming('fast', 0)).toBe(200);
  });
  it('Другая разметка — без анимации', () => {
    expect(spinning('5', '−5')).toEqual([]);
  });
});
