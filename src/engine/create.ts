// Создание персонажа (Create, 8 шагов): правила шагов, проверки, итоговый персонаж.
// Экраны → «Экраны Create / * / 375», «Для кода, шаг N»; Данные → «Проверки при создании»; глава 24 «Создание персонажа».
import type { AspectId, Character, LevelId, Stat } from '../data/types';
import { SCHEMA_VERSION } from '../data/types';
import skillsFile from '../data/catalog/skills.json';
import { LANGUAGES, OCCULT, OCCULT_BY_ID } from '../data/occult';
import { ASPECT_IDS, CONTRARY } from './aspects';
import { STATS, hpMax, wpMax } from './character';

export const STEP_TITLES = ['Основа', 'Характеристики', 'Аспекты', 'Умения', 'Искусства', 'Языки', 'Связи', 'Итог'] as const;
export const STEPS = STEP_TITLES.length;

// note — лор (Lore); техника — Hint «Сумма Аспектов N.» (4 декабря, Л1).
export const LEVELS: { id: LevelId; name: string; sum: number; note: string }[] = [
  { id: 'novice', name: 'Новичок', sum: 30, note: 'Первые шаги в Клубе.' },
  { id: 'regular', name: 'Завсегдатай', sum: 40, note: 'В Клубе давно, Незримое уже встречалось.' },
  { id: 'veteran', name: 'Опытный', sum: 50, note: 'Годы практики, цена знания известна.' },
];

// ——— Шаг 2. Характеристики: 3–18, сумма 72.
export const STAT_SUM = 72;
export const STAT_RANGE = [3, 18] as const;
export const ARCHETYPES = [
  { name: 'Сбалансированный', values: [13, 13, 12, 12, 11, 11] },
  { name: 'Устремлённый', values: [15, 14, 12, 11, 10, 10] },
  { name: 'Сконцентрированный', values: [17, 14, 12, 10, 10, 9] },
];
export type StatMethod = 'manual' | 'archetype' | 'random';
export const statsFrom = (values: number[]) => Object.fromEntries(STATS.map((s, i) => [s, values[i]])) as Record<Stat, number>;
/** «Вручную» без значений: по 12 (сумма 72). */
export const MANUAL_START = statsFrom([12, 12, 12, 12, 12, 12]);
export const statTotal = (s: Record<Stat, number>) => STATS.reduce((a, k) => a + s[k], 0);
/** Случайная раскладка: каждая 3–18, сумма 72, равномерно по допустимым раскладкам (отбор). */
export function randomStats(rnd: () => number = Math.random): Record<Stat, number> {
  for (;;) {
    const v = STATS.map(() => 3 + Math.floor(rnd() * 16));
    if (v.reduce((a, b) => a + b, 0) === STAT_SUM) return statsFrom(v);
  }
}
/** Обмен значений двух ключей (характеристики, Аспекты). */
export const swap = <K extends string>(r: Record<K, number>, a: K, b: K): Record<K, number> => ({ ...r, [a]: r[b], [b]: r[a] });

// ——— Шаг 3. Аспекты.
const LEAD: Record<LevelId, [number, number]> = { novice: [8, 6], regular: [10, 8], veteran: [10, 8] };
const REST9: Record<LevelId, number[]> = { novice: [2, 2, 2, 2, 2, 2, 2, 1, 1], regular: [4, 3, 3, 2, 2, 2, 2, 2, 2], veteran: [6, 4, 4, 4, 3, 3, 3, 3, 2] };
const REST10: Record<LevelId, number[]> = { novice: [2, 2, 2, 2, 2, 2, 1, 1, 1, 1], regular: [4, 3, 3, 2, 2, 2, 2, 2, 1, 1], veteran: [6, 4, 4, 3, 3, 3, 3, 2, 2, 2] };
/** Чуждые — контрарные ведущему и вторичному (у Стука пары нет). */
export const aliensOf = (lead: AspectId, second: AspectId) => [CONTRARY[lead], CONTRARY[second]].filter((a): a is AspectId => !!a);
/** Остальные Аспекты в порядке листа. */
export const restOf = (lead: AspectId, second: AspectId) => ASPECT_IDS.filter(a => a !== lead && a !== second && !aliensOf(lead, second).includes(a));
/** Вторичный: не ведущий и не его контрарный. */
export const secondAllowed = (lead: AspectId | undefined, a: AspectId) => !lead || (a !== lead && a !== CONTRARY[lead]);
/** Раскладка Аспектов: ведущий, вторичный, остальные по убыванию в порядке листа, чуждые 0. Сумма = уровень. */
export function aspectLayout(level: LevelId, lead: AspectId, second: AspectId): Record<AspectId, number> {
  const rest = restOf(lead, second);
  const vals = rest.length === 10 ? REST10[level] : REST9[level];
  const out = Object.fromEntries(ASPECT_IDS.map(a => [a, 0])) as Record<AspectId, number>;
  out[lead] = LEAD[level][0]; out[second] = LEAD[level][1];
  rest.forEach((a, i) => { out[a] = vals[i] ?? 0; });
  return out;
}

// ——— Шаг 4. Умения: запас по уровню.
type SkillCatalog = { entries: { id: string; name: string; base: number }[] };
export const SKILL_BASE: Record<string, number> = Object.fromEntries((skillsFile as SkillCatalog).entries.map(e => [e.id, e.base]));
export const SKILL_POOL: Record<LevelId, [number, number][]> = {
  novice: [[50, 1], [40, 2], [30, 3], [20, 4]],
  regular: [[60, 1], [50, 2], [40, 3], [30, 4], [20, 5]],
  veteran: [[70, 1], [60, 2], [50, 3], [40, 4], [30, 5]],
};
/** Остаток запаса: значение → сколько осталось. */
export function poolLeft(pool: [number, number][], assigned: Record<string, number>): Map<number, number> {
  const left = new Map(pool);
  for (const v of Object.values(assigned)) left.set(v, (left.get(v) ?? 0) - 1);
  return left;
}
export const poolEmpty = (left: Map<number, number>) => [...left.values()].every(n => n <= 0);
/** Наибольшее значение с остатком. */
export const firstLeft = (left: Map<number, number>) => [...left.entries()].filter(([, n]) => n > 0).map(([v]) => v).sort((a, b) => b - a)[0];
/** «умение / умения / умений». */
export const plural = (n: number, [one, few, many]: [string, string, string]) => {
  const m10 = n % 10, m100 = n % 100;
  return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many;
};

// ——— Шаг 5. Искусства и Навыки.
export const ART_SPREADS: Record<LevelId, { label: string; values: number[] }[]> = {
  novice: [{ label: '40', values: [40] }],
  regular: [{ label: '40 и 20', values: [40, 20] }, { label: '60', values: [60] }],
  veteran: [{ label: '60 и 40', values: [60, 40] }, { label: '60, 20 и 20', values: [60, 20, 20] }],
};
export const occultCount = (level: LevelId, spread: number[]) => (level === 'novice' ? 1 : level === 'regular' ? 2 : spread.length >= 3 ? 5 : 4);
/** Ступень выше у одного Навыка: Завсегдатай — II при Искусстве 40%+, Опытный — III при 60%+. */
export const bumpTier = (level: LevelId): { tier: number; art: number } | null => (level === 'regular' ? { tier: 2, art: 40 } : level === 'veteran' ? { tier: 3, art: 60 } : null);
/** Искусство Навыка — открытое с большим %. */
export const skillArt = (skillId: string, arts: Record<string, number>) =>
  OCCULT_BY_ID[skillId]?.arts.map(a => a.art as string).filter(a => (arts[a] ?? 0) > 0).sort((x, y) => (arts[y] ?? 0) - (arts[x] ?? 0))[0];
export const occultChoices = (arts: Record<string, number>, have: string[]) =>
  OCCULT.filter(o => !o.hidden && !have.includes(o.id) && o.arts.some(a => (arts[a.art] ?? 0) > 0)).sort((a, b) => a.name.localeCompare(b.name, 'ru'));

// ——— Шаг 6. Языки.
export type LangSlot = 'open' | 'ancient' | 'unseen';
export const LANG_VALUES: Record<LevelId, Record<LangSlot, number>> = {
  novice: { open: 40, ancient: 20, unseen: 20 }, regular: { open: 50, ancient: 30, unseen: 30 }, veteran: { open: 50, ancient: 40, unseen: 40 },
};
export const EXTRA_LANG = 20;
/** Языки справочника для шага (без «Другие»: своя строка «Другой»). */
export const langsOf = (kind: LangSlot) => LANGUAGES.filter(l => !l.hidden && l.kind === kind && l.id !== 'lang-other');
export const OTHER_LANG = 'lang-custom';

// ——— Состояние мастера (черновик).
export interface CreateState {
  step: number;
  name: string; profession: string; temptation: string; level?: LevelId;
  statMethod: StatMethod; stats?: Record<Stat, number>; archetype?: number;
  /** Значения каждой вкладки шага 2: при переключении способа своё не теряется (тест 2 декабря). */
  statsBy?: Partial<Record<StatMethod, { stats?: Record<Stat, number>; archetype?: number }>>;
  lead?: AspectId; second?: AspectId; aspects?: Record<AspectId, number>;
  skills: Record<string, number>; skillTypes: Record<string, string>;
  spread: number; arts: Record<string, number>; occult: { skillId: string; tier: number }[];
  langs: Partial<Record<LangSlot, string>>; extraLang?: string; otherLang?: string;
  bonds: { id: string; name: string }[];
}
/** Смена способа шага 2: прежняя вкладка запоминает свои значения, новая возвращает свои. */
export function switchStatMethod(x: CreateState, m: StatMethod): CreateState {
  if (x.statMethod === m) return x;
  const statsBy = { ...x.statsBy, [x.statMethod]: { stats: x.stats, archetype: x.archetype } };
  const back = statsBy[m];
  return { ...x, statMethod: m, statsBy, stats: back?.stats, archetype: back?.archetype };
}

export const emptyState = (): CreateState => ({ step: 1, name: '', profession: '', temptation: '', statMethod: 'manual', skills: {}, skillTypes: {}, spread: 0, arts: {}, occult: [], langs: {}, bonds: [] });
/** Смена уровня сбрасывает шаги 3–7 (Связи остаются: их число от уровня не зависит, значение = ХАР). */
export const resetFromLevel = (s: CreateState, level: LevelId): CreateState =>
  ({ ...s, level, lead: undefined, second: undefined, aspects: undefined, skills: {}, skillTypes: {}, spread: 0, arts: {}, occult: [], langs: {}, extraLang: undefined });

/** Первая невыполненная проверка шага; нет — шаг выполнен. */
export function stepWarning(s: CreateState, step: number): string | undefined {
  const level = s.level ?? 'novice';
  switch (step) {
    case 1:
      if (!s.name.trim()) return 'Введите имя';
      if (!s.profession.trim()) return 'Введите профессию';
      if (!s.temptation) return 'Выберите Соблазн';
      if (!s.level) return 'Выберите уровень';
      return;
    case 2: {
      const st = s.stats ?? (s.statMethod === 'manual' ? MANUAL_START : undefined);
      if (!st) return s.statMethod === 'random' ? 'Нажмите «Распределить случайно»' : s.statMethod === 'archetype' ? 'Выберите типаж' : 'Распределите характеристики';
      const d = STAT_SUM - statTotal(st);
      if (d > 0) return `Осталось распределить ${d}`;
      if (d < 0) return `Перебор на ${-d}`;
      return;
    }
    case 3:
      if (!s.lead) return 'Выберите ведущий Аспект';
      if (!s.second) return 'Выберите вторичный Аспект';
      return;
    case 4: {
      const left = [...poolLeft(SKILL_POOL[level], s.skills).values()].reduce((a, n) => a + Math.max(0, n), 0);
      return left ? `Осталось распределить ${left} ${plural(left, ['значение', 'значения', 'значений'])}` : undefined;
    }
    case 5: {
      const spread = ART_SPREADS[level][s.spread]?.values ?? [];
      if (Object.values(s.arts).filter(v => v > 0).length < spread.length) return 'Распределите Искусства';
      const need = occultCount(level, spread) - s.occult.length;
      if (need > 0) return `Выберите Навыки: ещё ${need}`;
      return;
    }
    case 6:
      // Обязателен только Незримый язык; явный, древний и второй язык ветерана — по желанию (тест 2 декабря). Лимиты прежние.
      if (!s.langs.unseen) return 'Выберите Незримый язык';
      return;
    case 7:
      if (s.bonds.length < 2) return 'Добавьте хотя бы 2 Связи';
      return;
  }
}

/** Значения Искусств из раскладки: какие ещё не назначены. */
export const artPool = (s: CreateState): [number, number][] => {
  const vals = ART_SPREADS[s.level ?? 'novice'][s.spread]?.values ?? [];
  const m = new Map<number, number>(); for (const v of vals) m.set(v, (m.get(v) ?? 0) + 1);
  return [...m.entries()];
};

/** Языки черновика: id → значение. */
export function langValues(s: CreateState): { id: string; pct: number; name?: string }[] {
  const lv = LANG_VALUES[s.level ?? 'novice'];
  const out: { id: string; pct: number; name?: string }[] = [];
  for (const k of ['open', 'ancient', 'unseen'] as LangSlot[]) {
    const id = s.langs[k]; if (!id) continue;
    out.push({ id, pct: lv[k], ...(id === OTHER_LANG && s.otherLang ? { name: s.otherLang } : {}) });
  }
  if (s.extraLang) out.push({ id: s.extraLang, pct: EXTRA_LANG });
  return out;
}

let seq = 0;
export const newCharacterId = () => `c-${Date.now().toString(36)}-${(seq++).toString(36)}`;

/** Черновик или персонаж из состояния мастера. Базы Аспектов = текущие. */
export function buildCharacter(id: string, s: CreateState, draft: boolean): Character {
  const level = s.level ?? 'novice';
  const stats = s.stats ?? MANUAL_START;
  const aspects = Object.fromEntries(ASPECT_IDS.map(a => { const v = s.aspects?.[a] ?? 0; return [a, { base: v, cur: v }]; })) as Character['aspects'];
  const skills = { ...SKILL_BASE, ...s.skills };
  const hp = hpMax({ stats }); const wp = wpMax({ stats });
  return {
    id, ownerId: 'local', schemaVersion: SCHEMA_VERSION, updatedAt: new Date().toISOString(), draft,
    name: s.name.trim(), profession: s.profession.trim(), temptation: s.temptation, level,
    stats, hp: { cur: hp, max: hp }, wp: { cur: wp, max: wp }, aspects, skills,
    ...(Object.keys(s.skillTypes).length ? { skillTypes: { ...s.skillTypes } } : {}),
    marks: {}, arts: Object.fromEntries(Object.entries(s.arts).filter(([, v]) => v > 0)),
    occult: s.occult.map(o => ({ skillId: o.skillId, art: skillArt(o.skillId, s.arts) ?? '', tiersOpen: [], aspectsOpen: [], booksRead: [], tiersEarned: o.tier })),
    languages: langValues(s),
    bonds: s.bonds.map(b => ({ id: b.id, name: b.name, value: stats['ХАР'] })),
    soul: { whole: 9, cracks: 0, lostParts: [] }, disorders: [], taints: [], effects: [], items: [], memories: [], notes: '',
    ...(draft ? { create: s } : {}),
  };
}
