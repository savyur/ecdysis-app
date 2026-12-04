// Демо-персонаж для прототипа, пока нет создания персонажа (П7). Значения — как на макете листа.
import type { Character, AspectId } from '../data/types';
import { SKILLS } from '../data/skills';
import { SCHEMA_VERSION } from '../data/types';

const aspects = (vals: Record<AspectId, number>) =>
  Object.fromEntries(Object.entries(vals).map(([k, v]) => [k, { base: v, cur: v }])) as Character['aspects'];

/** Оружие и броня демо-персонажа. */
export const DEMO_ITEMS = [
  { id: 'i-knife', refId: 'weapon-combat-knife' },
  { id: 'i-revolver', refId: 'weapon-revolver', ammo: { cur: 6, max: 6, reserve: 12 } },
  { id: 'i-smg', refId: 'weapon-thompson', ammo: { cur: 20, max: 20, reserve: 40 } },
  { id: 'i-vest', refId: 'armor-police-vest', equipped: true },
];

/** Инвентарь демо: книги (одна прочитана), инструмент с применениями, вещество с контрарной парой, Воспоминание — из каталогов. */
export const DEMO_INVENTORY = [
  { id: 'i-book-horis', refId: 'book-de-horis-kniga-i' },
  { id: 'i-book-quercuum', refId: 'book-de-ratio-quercuum' },
  { id: 'i-book-kardei', refId: 'book-radosti-kardei' },
  { id: 'i-chalk', refId: 'tool-bronzovyy-nozh' },
  { id: 'i-tincture', refId: 'substance-vino-iz-oduvanchikov' },
  { id: 'i-memory', refId: 'memory-otdokhnovenie' },
];

/** Оккультное демо: Искусства, Навыки с прочитанными книгами, языки (шаг 11). */
export const DEMO_ARTS: Record<string, number> = { illumination: 60, preservation: 20, bosk: 20 };
export const DEMO_OCCULT: Character['occult'] = [
  { skillId: 'occult-ochishchenie-i-vozvyshenie', art: 'illumination', tiersOpen: [], aspectsOpen: ['lantern'], booksRead: ['book-son-mastera-zamkov-i-svet-v-zamochnoy-skvazhine', 'book-zorkaya-tantra'] },
  { skillId: 'occult-travy-i-nastoyki', art: 'preservation', tiersOpen: [], aspectsOpen: ['nectar', 'heart'], booksRead: ['book-preizryadno-pechalnyy-konets-ledi-nonny', 'book-napitki-sogrevayushchie-i-uteshayushchie-serdtse'] },
  { skillId: 'occult-obryady-korney', art: 'bosk', tiersOpen: [], aspectsOpen: ['nectar'], booksRead: ['book-de-horis-kniga-i'] },
];
export const DEMO_LANGUAGES = [{ id: 'lang-french', pct: 50 }, { id: 'lang-latin', pct: 40 }, { id: 'lang-kraktak', pct: 40 }, { id: 'lang-greek', pct: 20 }];
/** Источники порога демо — предметы каталога. */
export const DEMO_SOURCES = [
  { id: 'i-candle', refId: 'candle-voskovaya-svecha' },
  { id: 'i-lockpick', refId: 'plant-orkhideya-motylek' },
  { id: 'i-salve', refId: 'substance-buzinnaya-nastoyka' },
];

/** Свои предметы прежнего демо → предметы каталога (те же id). */
export const DEMO_CATALOG_IDS: Record<string, string> = Object.fromEntries([...DEMO_SOURCES, ...DEMO_INVENTORY].map(i => [i.id, i.refId]));

/** Связи демо (как в Figma, SoulPartSheet / Bond). */
export const DEMO_BONDS = [{ id: 'bond-father', name: 'Отец', value: 4 }, { id: 'bond-sister', name: 'Сестра', value: 6 }];

export function demoCharacter(): Character {
  const skills: Record<string, number> = {};
  for (const s of SKILLS) skills[s.id] = 10;
  Object.assign(skills, { melee: 20, medicine: 50, 'first-aid': 40, chemistry: 30, analysis: 40, insight: 30, encyclopedia: 30, mechanics: 35, science: 40 });
  return {
    id: 'demo', ownerId: 'local', schemaVersion: SCHEMA_VERSION, updatedAt: new Date().toISOString(), draft: false,
    name: 'Джастин Мэннеринг', profession: 'Хирург', temptation: 'Истина', level: 'novice',
    stats: { 'СИЛ': 10, 'ТЕЛ': 11, 'ЛОВ': 12, 'ИНТ': 15, 'ВОЛ': 14, 'ХАР': 10 },
    hp: { cur: 11, max: 11 }, wp: { cur: 14, max: 14 },
    aspects: aspects({ edge: 4, heart: 0, forge: 3, scale: 2, lantern: 5, nectar: 4, moth: 2, rose: 1, grail: 0, winter: 3, sky: 3, moon: 0, knock: 3 }),
    skills, marks: { 'lang-latin': 1 }, arts: { ...DEMO_ARTS }, occult: structuredClone(DEMO_OCCULT), languages: DEMO_LANGUAGES.map(l => ({ ...l })), bonds: DEMO_BONDS.map(b => ({ ...b })),
    soul: { whole: 9, cracks: 0, lostParts: [] }, disorders: [], taints: [], purse: { iron: 3, bronze: 1, silver: 1 }, effects: [], items: [...DEMO_ITEMS.map(i => ({ ...i })), ...structuredClone(DEMO_SOURCES), ...structuredClone(DEMO_INVENTORY)], memories: [], notes: '',
  };
}
