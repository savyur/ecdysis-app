// Свои карточки справочника (С3, 3 декабря): свой предмет сохраняется в персонаже (ownRefs) и виден в поиске своей группы с меткой «Своё».
// Предмет ссылается на карточку через refId («own-…») и держит копию полей в custom. Правка карточки обновляет её предметы. Удаление карточки предметы не трогает.
import type { Character, CustomItem, ItemInstance, OwnRef } from '../data/types';
import { itemGroup } from './items';

export const OWN_PREFIX = 'own-';
export const isOwnId = (id?: string) => !!id && id.startsWith(OWN_PREFIX);

/** Поля карточки без id. */
export const ownData = (r: OwnRef): CustomItem => { const { id: _id, ...rest } = r; return rest; };

/** Новый предмет из карточки: у оружия с магазином — полный магазин, запас 0; у брони — полная прочность. */
export function itemFromOwn(r: OwnRef, id: string): ItemInstance {
  const mag = r.weapon?.magazine;
  return { id, refId: r.id, custom: ownData(r), ...(mag ? { ammo: { cur: mag, max: mag, reserve: 0 } } : {}) };
}

/** Группа экрана для карточки: оружие и броня — «Снаряжение». */
export const ownGroup = (r: OwnRef) => itemGroup({ id: r.id, custom: ownData(r) });

/** Добавить предметы. Свой предмет с новой карточкой («own-…») заносит её в ownRefs. */
export function addItems(c: Character, items: ItemInstance[]): Character {
  const have = new Set((c.ownRefs ?? []).map(r => r.id));
  const fresh: OwnRef[] = [];
  for (const i of items) if (i.custom && isOwnId(i.refId) && !have.has(i.refId!)) { fresh.push({ id: i.refId!, ...i.custom }); have.add(i.refId!); }
  return { ...c, items: [...c.items, ...items], ...(fresh.length ? { ownRefs: [...(c.ownRefs ?? []), ...fresh] } : {}) };
}

/** Править карточку: её предметы получают новые поля. Магазин меняется — патроны в оружии не выше нового магазина; прочность — не выше новой. */
export function updateOwnRef(c: Character, r: OwnRef): Character {
  const data = ownData(r);
  const mag = r.weapon?.magazine;
  const items = c.items.map(i => {
    if (i.refId !== r.id) return i;
    const next: ItemInstance = { ...i, custom: data };
    if (mag) next.ammo = i.ammo ? { ...i.ammo, max: mag, cur: Math.min(i.ammo.cur, mag) } : { cur: mag, max: mag, reserve: 0 };
    else delete next.ammo;
    if (r.armor && next.usesLeft !== undefined) next.usesLeft = Math.min(next.usesLeft, r.armor.uses);
    if (!r.armor && !(r.type === 'tool' && r.uses)) delete next.usesLeft;
    return next;
  });
  return { ...c, items, ownRefs: (c.ownRefs ?? []).map(x => (x.id === r.id ? r : x)) };
}

/** Удалить карточку из справочника. Предметы остаются в инвентаре. */
export const removeOwnRef = (c: Character, id: string): Character => ({ ...c, ownRefs: (c.ownRefs ?? []).filter(r => r.id !== id) });
