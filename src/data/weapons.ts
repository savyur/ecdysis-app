// Оружие: каталог data/catalog/weapons.json (WeaponRef, 30 ноября). Урон зависит от умения атаки (Пётр, 30 ноября).
import type { Dice } from '../engine/damage';
import type { CatalogFile, WeaponRef } from './types';
import file from './catalog/weapons.json';

/** Оружие в атаке: одна атака WeaponRef через выбранное умение. Огнестрел (Дальний бой и есть магазин) — с выстрелами, режимом и патронами. */
export interface Weapon { id: string; name: string; damage: Dice; skill: string; shots: [number, number]; fire: 'none' | 'burst' | 'burst-only'; magazine?: number }

export const WEAPON_REFS: WeaponRef[] = (file as CatalogFile<WeaponRef>).entries;
export const REF_BY_ID: Record<string, WeaponRef> = Object.fromEntries(WEAPON_REFS.map(w => [w.id, w]));

/** «1d10», «2d6+2», «1d4-1» → куб. Неверная строка — ошибка: каталог проверяет тест. */
export function parseDice(s: string): Dice {
  const m = /^(\d+)d(\d+)(?:([+-])(\d+))?$/.exec(s.replace('−', '-').trim());
  if (!m) throw new Error(`Урон «${s}» не по форме NdM±K`);
  return { count: Number(m[1]), sides: Number(m[2]), mod: m[3] ? (m[3] === '-' ? -1 : 1) * Number(m[4]) : 0 };
}

/** Атака оружием через умение; у оружия нет такой атаки — null. */
export function attackWith(ref: WeaponRef, skill: string): Weapon | null {
  const a = ref.attacks.find(x => x.skill === skill);
  if (!a) return null;
  const firearm = skill === 'ranged' && ref.magazine !== undefined;
  return {
    id: ref.id, name: ref.name, damage: parseDice(a.damage), skill,
    shots: firearm ? ref.shots : [1, 1], fire: firearm ? ref.fire : 'none', ...(firearm ? { magazine: ref.magazine } : {}),
  };
}

/** Первая (главная) атака каждого оружия. */
export const WEAPON_BY_ID: Record<string, Weapon> = Object.fromEntries(WEAPON_REFS.map(r => [r.id, attackWith(r, r.attacks[0].skill)!]));

/** Без оружия — не предмет, в каталог не входит. */
export const UNARMED: Weapon = { id: 'unarmed', name: 'Без оружия', damage: { count: 1, sides: 4, mod: -1 }, skill: 'melee', shots: [1, 1], fire: 'none' };

/** Старые refId (до каталога) → id каталога. Для сохранённых предметов. */
export const LEGACY_WEAPON_ID: Record<string, string> = {
  knuckles: 'weapon-knuckles', knife: 'weapon-knife', axe: 'weapon-axe', 'combat-knife': 'weapon-combat-knife', club: 'weapon-club',
  tomahawk: 'weapon-tomahawk', machete: 'weapon-machete', bat: 'weapon-bat', pistol: 'weapon-pistol', revolver: 'weapon-revolver',
  carbine: 'weapon-carbine', rifle: 'weapon-rifle', shotgun: 'weapon-shotgun', smg: 'weapon-thompson', bar: 'weapon-bar', lmg: 'weapon-lewis',
};

/** Боевые умения: открывают бросок атаки. */
export const ATTACK_SKILLS = ['melee', 'ranged', 'sleight'];
