// Воздействия: цель из текста, сдвиг Аспектов при добавлении и снятии, модификатор к умению, сон.
import { describe, it, expect } from 'vitest';
import { demoCharacter } from '../src/store/demo';
import { addEffect, effectKind, removeEffect, resolveTarget, updateEffect } from '../src/engine/effects';
import { skillMods, sleep } from '../src/engine/character';
import type { Effect } from '../src/data/types';

const c0 = () => structuredClone(demoCharacter());

describe('Воздействия', () => {
  it('Цель из текста: умение, характеристика, Аспект', () => {
    expect(resolveTarget('Медицина')).toBe('medicine');
    expect(resolveTarget('сил')).toBe('СИЛ');
    expect(resolveTarget('Грань')).toBe('edge');
    expect(resolveTarget('  ')).toBeUndefined();
  });
  it('Вид: модификатор, сдвиг Аспектов, состояние', () => {
    expect(effectKind({ value: -10 })).toBe('modifier');
    expect(effectKind({ aspects: { edge: -1 } })).toBe('aspect');
    expect(effectKind({})).toBe('state');
  });
  it('Модификатор попадает в бросок умения', () => {
    const e: Effect = { id: 'b', kind: 'modifier', source: 'Кровотечение', target: 'medicine', value: -10, duration: 'until-sleep' };
    expect(skillMods(addEffect(c0(), e), 'medicine')).toContainEqual({ source: 'Кровотечение', value: -10 });
  });
  it('Сдвиг Аспектов: ложится при добавлении, уходит при снятии, меняется при правке', () => {
    const c = c0();
    const e: Effect = { id: 'p', kind: 'aspect', source: 'Проклятие', aspects: { edge: -2 }, duration: 'until-removed' };
    const a = addEffect(c, e);
    expect(a.aspects.edge.cur).toBe(c.aspects.edge.cur - 2);
    expect(updateEffect(a, { ...e, aspects: { edge: -1 } }).aspects.edge.cur).toBe(c.aspects.edge.cur - 1);
    expect(removeEffect(a, 'p').aspects.edge.cur).toBe(c.aspects.edge.cur);
  });
  it('Сон: сдвиг «До снятия» держится, «До сна» снимается', () => {
    const c = c0();
    const keep: Effect = { id: 'k', kind: 'aspect', source: 'Проклятие', aspects: { edge: -2 }, duration: 'until-removed' };
    const gone: Effect = { id: 'g', kind: 'aspect', source: 'Опьянение', aspects: { heart: 1 }, duration: 'until-sleep' };
    const s = sleep(addEffect(addEffect(c, keep), gone));
    expect(s.aspects.edge.cur).toBe(c.aspects.edge.base - 2);
    expect(s.aspects.heart.cur).toBe(c.aspects.heart.base);
    expect(s.effects.map(e => e.id)).toEqual(['k']);
  });
});
