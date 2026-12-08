// Схема данных. Версия схемы растёт при любом несовместимом изменении.
// Поля и права — в таблицах выше. Здесь — только форма.
export const SCHEMA_VERSION = 2; // 2 — 4 декабря: Character.purse (спинтрии); у старых персонажей purse нет — все 0

export type AspectId = 'edge'|'heart'|'forge'|'scale'|'lantern'|'nectar'|'moth'|'rose'|'grail'|'winter'|'sky'|'moon'|'knock';
export type Stat = 'СИЛ'|'ТЕЛ'|'ЛОВ'|'ИНТ'|'ВОЛ'|'ХАР';           // порядок как на листе
export type SoulPart = 'Хор'|'Эреб'|'Фет'|'Здоровье'|'Решимость'|'Фост'|'Шапт'|'Трист'|'Вист';
export type RulesVersion = 'basic'|'advanced';                  // основные / усложнённые правила
export type Tier = 1|2|3|4;
export type Duration = 'next-roll'|'turn'|'scene'|'sortie'|'until-sleep'|'until-removed';

export interface Campaign { id: string; masterId: string; playerIds: string[]; rules: RulesVersion; defaultLevel: LevelId; playersMayProgress: boolean; }
export type LevelId = 'novice'|'regular'|'veteran';

export interface Character {
  id: string; campaignId?: string; ownerId: string; schemaVersion: number; updatedAt: string; // ISO; для слияния при синхронизации
  draft: boolean;                                        // черновик создания
  name: string; profession: string; temptation: string; level: LevelId;
  stats: Record<Stat, number>;                           // 3–18
  hp: { cur: number; max: number }; wp: { cur: number; max: number };
  aspects: Record<AspectId, { base: number; cur: number }>;
  skills: Record<string, number>;                        // умения: id → %
  skillTypes?: Record<string, string>;                   // тип умения: Механика (электрик), Утончённость, Наука — один на умение
  marks: Record<string, number>;                         // отметки провала: 0–3 за вылазку на умение или язык
  arts: Record<string, number>;                          // Искусства: id → %
  occult: OccultSkill[];
  languages: { id: string; pct: number; name?: string }[]; // name — свой язык «Другой» (только нарративный)
  bonds: { id: string; name: string; value: number }[];
  soul: { whole: number; cracks: number; lostParts: SoulPart[]; partCracks?: Partial<Record<SoulPart, number>>; rootChecked?: SoulPart[] }; // cracks — общая дорожка (основные правила); partCracks — у частей (усложнённые); rootChecked — части, где проверка укоренения Порчи за эту вылазку пройдена
  disorders: { id: string; part: SoulPart }[];
  taints: { id: string; part: SoulPart }[];
  purse?: Partial<Record<SpintriaId, number>>;           // спинтрии: монет каждого номинала (4 декабря); нет поля — все 0
  ailments?: { id: string; part: SoulPart; cure?: number }[]; // Недуги отброшенных частей; cure — текущий порог лечения (min…max)
  effects: Effect[];
  items: ItemInstance[];
  ownRefs?: OwnRef[];                                    // свои карточки справочника (С3, 3 декабря): поиск показывает их с меткой «Своё»
  memories: string[];
  notes: string;
  alienArt?: boolean;                                    // Чтение вне Искусства: новое Искусство уже открыто в этой вылазке (одно за вылазку)
  create?: import('../engine/create').CreateState;       // черновик: состояние мастера создания
}

export interface OccultSkill { skillId: string; art: string; tiersOpen: Tier[]; aspectsOpen: AspectId[]; booksRead: string[];
  tiersEarned?: number; }                                // правка ступеней в прокачке: заменяет счёт по книгам

export interface Effect {
  id: string; kind: 'modifier'|'aspect'|'damage'|'wp'|'crack'|'bond'|'unlock'|'state'|'condition'|'dot'; // dot — урон за ход в бою (2 декабря)
  target?: string;                                       // умение, Аспект, характеристика
  value?: number;                                        // ±10, ±20, подъём Аспекта…
  duration: Duration; source: string; condition?: string;
  nature?: 'explicit'|'unseen';                           // EffectPicker: «Явное» / «Незримое»
  aspects?: Partial<Record<AspectId, number>>;           // сдвиг Аспектов (вниз — минус); снимается вместе с воздействием
  turns?: number;                                        // duration 'turn': сколько ходов осталось
  refId?: string;                                        // состояние из списка: id в effects.json
  modifiers?: EffectRef['modifiers'];                    // модификаторы состояния по нескольким умениям; 'all' — все умения
  dot?: 'd2'|'d4';                                       // урон за ход — только в боевой сцене мастера; приложение не наносит
}

/** Свой предмет (С3, 3 декабря): поля по виду. weapon / armor — те же поля, что у WeaponRef / ArmorRef. stat — старая строка «урон или броня» (только чтение). */
export interface CustomItem { name: string; type: string; aspects: Partial<Record<AspectId, number>>; uses?: number; stat?: string; description?: string;
  weapon?: Pick<WeaponRef, 'attacks' | 'range' | 'shots' | 'fire' | 'magazine'>; armor?: Pick<ArmorRef, 'value' | 'covers' | 'penalty' | 'uses'> } // type: consumable | tool | gear | memory
/** Своя карточка справочника: id «own-…»; предмет ссылается на неё refId и держит копию полей в custom. */
export type OwnRef = CustomItem & { id: string };
export interface ItemInstance { id: string; refId?: string; usesLeft?: number;
  custom?: CustomItem;
  read?: boolean; studyFailed?: boolean;                 // книга: прочитана; провал изучения — повтор после отдыха
  ammo?: { cur: number; max: number; reserve: number };  // оружие с патронами: в оружии, магазин, запас (28 ноября); калибров нет
  equipped?: boolean; }                                  // броня надета: штраф снаряжения действует; прочность — usesLeft, 0 — разрушена

export interface RollLogEntry {
  id: string; characterId: string; at: string; hidden: boolean; // скрытые видит только мастер
  what: string; target?: number; modifiers?: { source: string; value: number }[];
  result?: number; step?: 'crit-success'|'success'|'fail'|'crit-fail';
  kind?: 'roll'|'edit'; details?: string;                // edit — правка (каст, сон, поглощение, прокачка): без броска, details — что изменилось
}

/** @deprecated с 28 ноября — см. BookRef */
export interface Book { id: string; aspect: AspectId; threshold: number; language: string; skillId: string; }
export interface OccultSkillRef { id: string; name: string; arts: [string, string]; aspects: [AspectId, AspectId]; starterBook: string; }
export interface Language { id: string; name: string; kind: 'open'|'ancient'|'unseen'; aspects?: [AspectId, AspectId]; }
export interface LanguageRef extends CatalogBase { kind: 'open'|'ancient'|'unseen'; quote?: string; aspects?: AspectId[]; arts?: ArtId[]; } // Незримые: quote, aspects, arts из карточки; Явные: description — группа языков
// Каталоги справочников (28 ноября). Один файл на категорию: data/catalog/<kind>.json
export type CatalogKind = 'aspects'|'soul-parts'|'skills'|'occult'|'languages'|'books'|'substances'|'tools'|'weapons'|'armor'|'memories'|'taints'|'ailments'|'disorders'|'manifestations'|'effects'|'arts'|'spintriae';
export interface CatalogFile<T> { schemaVersion: number; kind: CatalogKind; entries: T[]; }
// Голос текста (4 декабря): quote и description — лор (Literata, блок Lore), rule — техника (sans/caption). У записи есть description или rule.
export interface CatalogBase { id: string; name: string; description?: string; rule?: string; hidden?: boolean; source?: string; } // source — файл хранилища
export type AspectValues = Partial<Record<AspectId, number>>;

/** Искусство (arts.json, 2 декабря): описание из 30. lore/32-1, Аспекты-Принципы. */
export interface ArtRef extends CatalogBase { artId: ArtId; aspects: AspectId[] }
export interface AspectRef extends CatalogBase { aspectId: AspectId; symbol: string; contrary?: AspectId; quote: string; } // quote — цитата, показывается перед description курсивом
export interface SoulPartRef extends CatalogBase { part: SoulPart; aspects: AspectId[]; weights: number[]; quote: string; } // aspects — от главного; weights — вес каждого (Хор: Сердце 2, Чаша 1); quote — цитата перед description
export interface BookRef extends CatalogBase { aspect: AspectId; threshold: number; language?: string; skillId?: string; author?: string; } // threshold чётный, ≥ 4; language — id в languages.json; skillId — id в occult.json; description — текст карточки целиком
export type ArtId = 'horomachistry'|'hushery'|'ithastry'|'nyctodromy'|'illumination'|'birdsong'|'bosk'|'skolekosophy'|'preservation'; // Горомахия, Исихастика, Итастрия, Никтодромия, Просветление, Птичья песнь, Пуща, Сколекософия, Сохранение
export interface OccultArtUse { art: ArtId; quote: string; quoteSource?: string; rule: string; } // применение Навыка в Искусстве; quote — лор курсивом, rule — техника
export interface OccultRef extends CatalogBase { aspects: AspectId[]; arts: OccultArtUse[]; use: string; } // оккультный Навык; description — «Концепция»; use — техника: что делает Навык в каждом Искусстве (sans/caption)
export type SubstanceGroup = 'medicine'|'metal'|'drink'|'pigment'|'spirits'|'essence'|'ink'|'poison'; // лекарство, металл, напиток, пигмент, спиртное, субстанция, чернила, яд
export interface SubstanceRef extends CatalogBase { type: 'substance'|'ingredient'|'plant'|'candle'; aspects: AspectValues; group?: SubstanceGroup; craft?: AspectValues; latin?: string; silent?: boolean; } // craft — пороги создания; latin — у растений; silent — Нигилит
export interface ToolRef extends CatalogBase { aspects: AspectValues; uses: number | 'reusable'; artifact?: boolean; }
export interface SkillRef extends CatalogBase { aspect: AspectId; base: number; typed?: boolean; examples: string; notConfuse: string; against: string; } // глава «Прикладные умения»; base — %; typed — умение с типом (Механика, Утончённость, Наука)
export interface WeaponAttack { skill: string; damage: string; } // damage «1d10», «1d4-1»: урон зависит от умения атаки
export interface WeaponRef extends CatalogBase { attacks: WeaponAttack[]; range: string; shots: [number, number]; fire: 'none'|'burst'|'burst-only'; magazine?: number; } // shots [1,3]; range, shots, fire, magazine — для огнестрельной атаки
export interface ArmorRef extends CatalogBase { value: number; covers: 'body'|'head'|'melee'; penalty?: { skills: string[]; value: -10|-20 }; uses: number; } // прочность: попаданий до разрушения; остаток — ItemInstance.usesLeft
export interface MemoryRef extends CatalogBase { aspects: AspectValues; tier: 'simple'|'melody'|'special'|'strong'; }
export interface CureRef { aspect: AspectId; value?: number; min?: number; max?: number; } // Порча: value (7); Недуг: min–max (5–9), порог растёт на 1 за вылазку
export interface TaintRef extends CatalogBase { aspects: AspectId[]; parts: [SoulPart, SoulPart]; ailments: string[]; cure: CureRef; cureSkills: string[]; } // ailments — id в ailments.json; cureSkills — Навыки (occult.json) из карточки; description — цитаты карточки
export interface AilmentRef extends CatalogBase { aspect: AspectId; part: SoulPart; causes: string[]; cure: CureRef; mask: string; effect: string; } // causes — id в taints.json; mask и effect — глава 28; description — цитаты карточки
export interface DisorderRef extends CatalogBase { categories: ('violence'|'helplessness')[]; part: SoulPart; flare: string; } // глава 28; flare — эффект Обострения (последний абзац), может быть пуст
export interface ManifestationRef extends CatalogBase { part: SoulPart; } // глава 27, «Проявления по частям»; name — проявление, rule — что даёт
// Состояние из списка (2 декабря): глава 26 «Состояния»
export interface EffectRef extends CatalogBase {
  nature: 'manifest'|'unseen';                                // description — лор, rule — что делает (техника)
  modifiers: { skills: string[] | 'all'; value: number }[];
  aspectShift?: { aspect?: AspectId; min: number; max: number }; // Проклятие: −1…−3, Аспект выбирает мастер
  dot?: 'd2'|'d4'; onApply?: 'd4';                             // урон за ход — только в боевой сцене мастера
  duration: 'turns'|'sleep'|'removal'; turns?: number | string; // '1d4'
  cure: string; next?: string;                                // next — id сильной ступени
}

// Спинтрии (4 декабря): монеты Незримого мира. Номинал в числах = значение Аспекта монеты. Не ItemInstance: счётчик в Character.purse.
export type SpintriaId = 'iron'|'bronze'|'wood'|'silver'|'gold';
export interface SpintriaRef extends CatalogBase { coin: SpintriaId; short: string; aspect: AspectId; value: number; } // short — подпись ячейки («Железо»)
