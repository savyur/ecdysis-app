// Демо-кампания для дашборда мастера (шаг 1: без сервера). Значения — как на макетах Figma «05 Экраны — мастер».
import type { AspectId, Character, Effect } from '../data/types';
import { demoCharacter } from '../store/demo';
import { EFFECT_BY_ID } from '../data/effects';
import type { Conflict, SessionEdit } from '../engine/gm';
import type { InitCard } from '../engine/initiative';
import type { Step } from '../engine/roll';

export const CAMPAIGN = { id: 'demo-campaign', name: 'Меридиан, осень 1931', master: 'Орсон', rules: 'Основные', level: 'Завсегдатай', code: 'K7M4QX' };
export const SCENE = { title: 'Кабинет доктора Ферри', since: '13:40' };

const ZERO: Record<AspectId, number> = { edge: 0, heart: 0, forge: 0, scale: 0, lantern: 0, nectar: 0, moth: 0, rose: 0, grail: 0, winter: 0, sky: 0, moon: 0, knock: 0 };
const asp = (base: Partial<Record<AspectId, number>>, cur: Partial<Record<AspectId, number>> = {}) =>
  Object.fromEntries(Object.entries({ ...ZERO, ...base }).map(([k, v]) => [k, { base: v, cur: cur[k as AspectId] ?? v }])) as Character['aspects'];
const fx = (id: string, source: string, duration: Effect['duration'], more: Partial<Effect> = {}): Effect => ({ id, kind: 'state', source, duration, ...more });

function member(id: string, name: string, profession: string, level: Character['level'], over: Partial<Character>): Character {
  return { ...demoCharacter(), id, name, profession, level, campaignId: CAMPAIGN.id, items: [], ...over };
}

/** Партия. Последний бросок и «в сети» — поля стола, не листа. */
export interface Seat { c: Character; online: boolean; last?: { what: string; roll: number; step: Step; at: string } | { what: string; tag: string; at: string } }
export function demoParty(): Seat[] {
  return [
    { online: true, last: { what: 'Ближний бой · цель 60', roll: 34, step: 'success', at: '14:06' }, c: member('gm-ada', 'Ада Ларсен', 'Журналистка', 'regular', {
      temptation: 'Память', stats: { 'СИЛ': 10, 'ТЕЛ': 11, 'ЛОВ': 13, 'ИНТ': 15, 'ВОЛ': 10, 'ХАР': 12 },
      hp: { cur: 9, max: 11 }, wp: { cur: 6, max: 10 }, soul: { whole: 7, cracks: 0, lostParts: [] },
      aspects: asp({ edge: 6, lantern: 5, knock: 3, moth: 3 }, { edge: 4, knock: 2 }),
      skills: { melee: 60, stealth: 45, alertness: 55, intimidation: 35, dodge: 40, analysis: 30 }, marks: { melee: 1, stealth: 2, dodge: 3 },
      effects: [fx('e-ada-blind', 'Ослепление', 'scene', { refId: 'effect-blind', modifiers: EFFECT_BY_ID['effect-blind'].modifiers }), fx('e-ada-aim', 'Целится', 'next-roll', { kind: 'modifier', target: 'ranged', value: 10 })],
    }) },
    { online: true, last: { what: 'Медицина · цель 70', roll: 88, step: 'fail', at: '14:06' }, c: member('gm-tim', 'Тимофей Грин', 'Врач', 'veteran', {
      temptation: 'Истина', stats: { 'СИЛ': 12, 'ТЕЛ': 12, 'ЛОВ': 11, 'ИНТ': 15, 'ВОЛ': 9, 'ХАР': 11 }, hp: { cur: 4, max: 12 }, wp: { cur: 9, max: 9 }, soul: { whole: 9, cracks: 0, lostParts: [] },
      aspects: asp({ heart: 7, grail: 3 }), skills: { medicine: 70, 'first-aid': 60, chemistry: 40, insight: 35 }, marks: { medicine: 1 },
      effects: [fx('e-tim-bleed', 'Кровотечение', 'until-removed', { refId: 'effect-bleeding', dot: 'd2' })],
    }) },
    { online: false, last: { what: 'Бдительность · цель 55', tag: 'Ждёт', at: '14:06' }, c: member('gm-vera', 'Вера Клод', 'Антиквар', 'novice', {
      temptation: 'Власть', stats: { 'СИЛ': 9, 'ТЕЛ': 11, 'ЛОВ': 12, 'ИНТ': 16, 'ВОЛ': 8, 'ХАР': 13 }, hp: { cur: 7, max: 10 }, wp: { cur: 3, max: 8 }, soul: { whole: 5, cracks: 0, lostParts: [] },
      aspects: asp({ forge: 4, moon: 6 }), skills: { alertness: 55, encyclopedia: 50, refinement: 40 }, marks: {},
      effects: [fx('e-vera-poison', 'Отравление', 'until-sleep', { refId: 'effect-poison', dot: 'd2' })],
    }) },
    { online: true, last: { what: 'Каст · Барабаны и пляски I', tag: 'Сердце −1', at: '14:06' }, c: member('gm-sol', 'Сол Мейер', 'Сыщик', 'regular', {
      temptation: 'Месть', stats: { 'СИЛ': 11, 'ТЕЛ': 11, 'ЛОВ': 12, 'ИНТ': 13, 'ВОЛ': 10, 'ХАР': 12 }, hp: { cur: 11, max: 11 }, wp: { cur: 2, max: 10 }, soul: { whole: 8, cracks: 0, lostParts: [] },
      aspects: asp({ heart: 3, winter: 5 }), skills: { insight: 55, intimidation: 40, law: 45, ranged: 50 }, marks: {}, effects: [],
    }) },
  ];
}

/** Лента и запросы бросков: строки ListRow lines=two + Tag. */
export interface FeedRow { id: string; name: string; details: string; tag?: { tone: 'inverse' | 'strong' | 'default' | 'signal' | 'muted'; label: string } }
export const DEMO_FEED: FeedRow[] = [
  { id: 'f1', name: 'Ада Ларсен', details: 'Ближний бой 60 · 14:06', tag: { tone: 'strong', label: '34 · Успех' } },
  { id: 'f2', name: 'Мастер · скрыто', details: 'Бдительность стража 50 · 14:05', tag: { tone: 'default', label: '71 · Провал' } },
  { id: 'f3', name: 'Тимофей Грин', details: 'ОЗ 11 → 4 · правка игрока · 14:03' },
  { id: 'f4', name: 'Вера Клод', details: 'Кузня 5 → 4 · без сети · 13:58', tag: { tone: 'default', label: 'Без сети' } },
  { id: 'f5', name: 'Сол Мейер', details: 'Каст «Барабаны и пляски» I · 13:52', tag: { tone: 'default', label: 'Сердце −1' } },
];
export interface RollRequest { id: string; charId: string; who: string; what: string; target: number; mod?: { source: string; value: number }; at: string; result?: { roll: number; step: Step } }
export const DEMO_REQUESTS: RollRequest[] = [
  { id: 'r1', charId: 'gm-vera', who: 'Вера Клод', what: 'Бдительность', target: 55, mod: { source: 'темнота', value: -10 }, at: '14:06' },
  { id: 'r2', charId: 'gm-sol', who: 'Сол Мейер', what: 'Давление', target: 40, at: '14:01', result: { roll: 34, step: 'success' } },
];

/** Конфликты Веры: правки мастера без сети против правок игрока. */
export const DEMO_CONFLICTS: Conflict[] = [
  { id: 'k1', charId: 'gm-vera', field: 'Кузня, текущее', path: 'aspect', aspect: 'forge', here: { value: 4, by: 'мастер', at: '13:58', offline: true }, server: { value: 5, by: 'игрок', at: '14:03' } },
  { id: 'k2', charId: 'gm-vera', field: 'ОЗ, текущее', path: 'hp', here: { value: 7, by: 'мастер', at: '13:59', offline: true }, server: { value: 9, by: 'игрок', at: '14:04' } },
];
export const CONFLICT_SINCE = '13:58';

export const DEMO_EDITS: SessionEdit[] = [
  { key: 'aspect:edge', charId: 'gm-ada', label: 'Грань', from: 6, to: 4, by: 'player', at: '14:02' },
];

/** Бой (вкладка «Скоро»): карты хода и противники сцены — только вид. */
export const DEMO_INIT: InitCard[] = [
  { rank: 13, suit: '♠', who: 'Ада Ларсен' }, { rank: 10, suit: '♣', who: 'Громилы ×3' }, { rank: 10, suit: '♥', who: 'Сол Мейер' },
  { rank: 7, suit: '♦', who: 'Вера Клод' }, { rank: 4, suit: '♠', who: 'Тимофей' }, { rank: 2, suit: '♣', who: 'Привратник' },
];
export interface Enemy { id: string; name: string; threat: string; chips: { label: string; value: string }[]; line: string; skills: { name: string; value: number }[] }
export const DEMO_ENEMIES: Enemy[] = [
  { id: 'en-thug', name: 'Наёмный громила ×3', threat: 'Противник', chips: [{ label: 'В строю', value: '3 из 3' }, { label: 'Броня', value: '0' }, { label: 'Воля', value: '40%' }],
    line: 'Кастет 60% · 1d4 · Револьвер 40% · 1d10', skills: [{ name: 'Бдительность', value: 40 }, { name: 'Ближний бой', value: 60 }] },
  { id: 'en-gate', name: 'Привратник', threat: 'Незримое', chips: [{ label: 'ОЗ', value: '20 / 20' }, { label: 'Броня', value: '6' }, { label: 'Сила', value: '60%' }],
    line: 'Стук 10 · Луна 8', skills: [{ name: 'Бдительность', value: 50 }] },
];
