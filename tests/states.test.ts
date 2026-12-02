// Состояния из списка (2 декабря): каталог, модификаторы по умениям, ступени, сон.
import { describe, it, expect } from 'vitest';
import { demoCharacter } from '../src/store/demo';
import { EFFECTS, EFFECT_BY_ID } from '../src/data/effects';
import { SKILL_BY_ID } from '../src/data/skills';
import { addState, effectFromRef, modifiersText, parseTargets, rollTurns } from '../src/engine/effects';
import { skillMods, sleep } from '../src/engine/character';

const c0 = () => { const c = structuredClone(demoCharacter()); c.effects = []; return c; };
const fixed = (v: number) => () => v;

describe('Состояния', () => {
  it('Каталог: 21 состояние, умения и ступени существуют', () => {
    expect(EFFECTS.length).toBe(21);
    for (const e of EFFECTS) {
      for (const m of e.modifiers) if (m.skills !== 'all') for (const s of m.skills) expect(SKILL_BY_ID[s], `${e.id}: ${s}`).toBeDefined();
      if (e.next) expect(EFFECT_BY_ID[e.next]).toBeDefined();
      expect(e.text).toBeTruthy();
    }
  });
  it('Перелом руки: −20 к рукам, Уклонение без штрафа', () => {
    const c = addState(c0(), effectFromRef(EFFECT_BY_ID['effect-broken-arm'], 'e1')).c;
    expect(skillMods(c, 'mechanics')).toContainEqual({ source: 'Перелом руки', value: -20 });
    expect(skillMods(c, 'dodge').some(m => m.source === 'Перелом руки')).toBe(false);
  });
  it('Ослепление: −20 и Дальний бой −40; ходы 1d4', () => {
    const e = effectFromRef(EFFECT_BY_ID['effect-blind'], 'e2', fixed(0.99));
    expect(e.turns).toBe(4); expect(e.duration).toBe('turn');
    const c = addState(c0(), e).c;
    expect(skillMods(c, 'ranged')).toContainEqual({ source: 'Ослепление', value: -40 });
    expect(skillMods(c, 'dodge')).toContainEqual({ source: 'Ослепление', value: -20 });
  });
  it('Усталость: все −10, до сна; сон снимает', () => {
    const c = addState(c0(), effectFromRef(EFFECT_BY_ID['effect-fatigue'], 'e3')).c;
    expect(skillMods(c, 'law')).toContainEqual({ source: 'Усталость', value: -10 });
    expect(sleep(c).effects).toEqual([]);
  });
  it('Повтор слабой ступени — сильная', () => {
    const ref = EFFECT_BY_ID['effect-bleeding'];
    const a = addState(c0(), effectFromRef(ref, 'b1')).c;
    const r = addState(a, effectFromRef(ref, 'b2'));
    expect(r.stepped).toBe('Сильное кровотечение');
    expect(r.c.effects.map(e => e.refId)).toEqual(['effect-bleeding-heavy']);
    expect(r.c.effects[0].dot).toBe('d4');
  });
  it('Урон за ход приложение не наносит', () => {
    const c = c0(); const hp = c.hp.cur;
    expect(addState(c, effectFromRef(EFFECT_BY_ID['effect-burning'], 'f')).c.hp.cur).toBe(hp);
  });
  it('Цели и текст', () => {
    expect(parseTargets('все умения')).toBe('all');
    expect(parseTargets('Медицина, Химия')).toEqual(['medicine', 'chemistry']);
    expect(rollTurns('1d4', fixed(0))).toBe(1);
    expect(modifiersText([{ skills: ['dodge'], value: -20 }, { skills: 'all', value: -10 }], id => SKILL_BY_ID[id]?.name ?? id)).toBe('Уклонение −20; все умения −10');
  });
});
