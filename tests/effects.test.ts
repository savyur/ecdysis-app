// Воздействия: цель из текста, сдвиг Аспектов при добавлении и снятии, модификатор к умению, сон.
import { describe, it, expect } from 'vitest';
import { demoCharacter } from '../src/store/demo';
import { addEffect, effectKind, effectTargets, removeEffect, resolveTarget, updateEffect } from '../src/engine/effects';
import { skillMods, sleep, statMods } from '../src/engine/character';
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
  it('С1: модификатор к характеристике попадает в бросок характеристики; «все умения» — нет', () => {
    const one: Effect = { id: 'a', kind: 'modifier', target: 'СИЛ', value: -10, duration: 'until-sleep', source: 'Ушиб' };
    const many: Effect = { id: 'b', kind: 'modifier', modifiers: [{ skills: ['СИЛ', 'ЛОВ'], value: 20 }], value: 20, duration: 'until-sleep', source: 'Отвар' };
    const all: Effect = { id: 'c', kind: 'modifier', modifiers: [{ skills: 'all', value: -10 }], value: -10, duration: 'until-sleep', source: 'Шок' };
    const c = { ...c0(), effects: [one, many, all] };
    expect(statMods(c, 'СИЛ').filter(m => m.source !== 'выгорание')).toEqual([{ source: 'Ушиб', value: -10 }, { source: 'Отвар', value: 20 }]);
    expect(statMods(c, 'ЛОВ').map(m => m.source)).not.toContain('Шок');
    expect(c.stats['СИЛ']).toBe(c0().stats['СИЛ']);
  });
  it('С1: цели воздействия по виду', () => {
    expect(effectTargets({ target: 'СИЛ' })).toEqual({ kind: 'stat', ids: ['СИЛ'] });
    expect(effectTargets({ target: 'moon' })).toEqual({ kind: 'aspect', ids: ['moon'] });
    expect(effectTargets({ modifiers: [{ skills: ['melee', 'dodge'], value: -20 }] })).toEqual({ kind: 'skill', ids: ['melee', 'dodge'] });
    expect(effectTargets({ modifiers: [{ skills: 'all', value: -10 }] })).toEqual({ kind: 'all', ids: [] });
    expect(effectTargets(undefined)).toEqual({ kind: 'skill', ids: [] });
  });
  it('С1: несколько Аспектов — модификатор ко всем умениям этих Аспектов', () => {
    const e: Effect = { id: 'm', kind: 'modifier', modifiers: [{ skills: ['edge', 'moon'], value: -10 }], value: -10, duration: 'until-sleep', source: 'Дурман' };
    const c = { ...c0(), effects: [e] };
    expect(skillMods(c, 'melee').some(m => m.source === 'Дурман' && m.value === -10)).toBe(true);
  });
});
