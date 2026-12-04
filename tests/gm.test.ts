import { describe, expect, it } from 'vitest';
import { cardText, dealInitiative, initOrder } from '../src/engine/initiative';
import { effectTag, endScene, normCode, opposedResult, resolveConflict, upsertEdit, type SessionEdit } from '../src/engine/gm';
import { demoParty, DEMO_CONFLICTS } from '../src/gm/demo';
import { findCampaign } from '../src/components/JoinScreen';

describe('инициатива', () => {
  it('старшая карта первой, при равном достоинстве ♠ → ♣ → ♥ → ♦', () => {
    const order = initOrder([{ rank: 10, suit: '♦', who: 'a' }, { rank: 10, suit: '♠', who: 'b' }, { rank: 13, suit: '♥', who: 'c' }, { rank: 10, suit: '♣', who: 'd' }]);
    expect(order.map(c => c.who)).toEqual(['c', 'b', 'd', 'a']);
  });
  it('раздача без повторов, по карте на участника', () => {
    let i = 0; const rnd = () => ((i++ * 7) % 52) / 52;
    const cards = dealInitiative(['a', 'b', 'c', 'd', 'e'], rnd);
    expect(cards).toHaveLength(5);
    expect(new Set(cards.map(cardText)).size).toBe(5);
    expect(cards).toEqual(initOrder(cards));
  });
  it('подпись карты', () => { expect(cardText({ rank: 13, suit: '♠' })).toBe('К ♠'); expect(cardText({ rank: 10, suit: '♣' })).toBe('10 ♣'); });
});

describe('встречный бросок', () => {
  it('ступень выше побеждает', () => { expect(opposedResult('Ада', 'Громила', 23, 40, 38, 40).text).toBe('Побеждает Громила. Ступени равны — больший бросок.'); });
  it('крит. успех против успеха', () => { const r = opposedResult('Ада', 'Громила', 22, 40, 9, 40); expect(r.winner).toBe('seeker'); expect(r.text).toBe('Побеждает Ада. Ступень выше.'); });
  it('оба провала — победителя нет', () => { expect(opposedResult('Ада', 'Громила', 80, 40, 70, 40).winner).toBe('none'); });
  it('равные броски при равной ступени — переброс', () => { expect(opposedResult('Ада', 'Громила', 30, 40, 30, 50).winner).toBe('reroll'); });
});

describe('стол мастера', () => {
  it('метка воздействия: срок или урон за ход', () => {
    const [ada, tim, vera] = demoParty();
    expect(ada.c.effects.map(effectTag)).toEqual(['Ослепление · сцена', 'Целится']);
    expect(effectTag(tim.c.effects[0])).toBe('Кровотечение · d2');
    expect(effectTag(vera.c.effects[0])).toBe('Отравление · до сна');
  });
  it('«Закончить сцену» снимает только воздействия «сцена»', () => {
    const ada = demoParty()[0].c;
    expect(endScene(ada).effects.map(e => e.source)).toEqual(['Целится']);
  });
  it('правка сессии: одна строка на поле, «было» — до первой правки; возврат к началу убирает строку', () => {
    const e = (from: number, to: number): SessionEdit => ({ key: 'skill:stealth', charId: 'a', label: 'Скрытность', from, to, by: 'master', at: '14:10' });
    let l = upsertEdit([], e(45, 50));
    l = upsertEdit(l, e(50, 55));
    expect(l).toHaveLength(1); expect(l[0].from).toBe(45); expect(l[0].to).toBe(55);
    expect(upsertEdit(l, e(55, 45))).toEqual([]);
  });
  it('конфликт: «здесь» или «с сервера»', () => {
    const vera = demoParty()[2].c;
    const [forge, hp] = DEMO_CONFLICTS;
    expect(resolveConflict(vera, forge, 'server').aspects.forge.cur).toBe(5);
    expect(resolveConflict(vera, forge, 'here').aspects.forge.cur).toBe(4);
    expect(resolveConflict(vera, hp, 'server').hp.cur).toBe(9);
  });
  it('код кампании: 6 знаков без учёта регистра', () => {
    expect(normCode('k7m-4qx')).toBe('K7M4QX');
    expect(findCampaign('k7m4qx')?.name).toBe('Меридиан, осень 1931');
    expect(findCampaign('AAAAAA')).toBeNull();
  });
});
