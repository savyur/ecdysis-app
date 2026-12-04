// Экран «Инвентарь» (Player / Inventory): Расходники, Спинтрии, Инструменты, Снаряжение, Книги, Воспоминания. «+» у группы — AddItemSheet.
import { Fragment } from 'react';
import type { Character, ItemInstance, SpintriaId } from '../data/types';
import { PurseGrid } from './PurseSheet';
import { isOwnId } from '../engine/ownItems';
import { GROUPS, armorRef, weaponRef, isRead, isStrong, itemAspects, itemGroup, itemKind, itemTitle, itemUses } from '../engine/inventory';
import { REF_BY_ID } from '../data/weapons';
import { ARMOR_BY_ID } from '../data/armor';
import { diceText } from '../engine/damage';
import { parseDice } from '../data/weapons';
import { Icon } from '../ui/icons';
import { Message, Tag, signed } from './kit';
import { SKILL_BY_ID } from '../data/skills';
import { AspectBadge, SectionHead, Group as GroupBlock } from './sheet';

export type Group = (typeof GROUPS)[number]['kind'];

/** Stat строки: урон оружия, значение брони, «Прочитана» у книги, свой «1d8». */
function itemStat(c: Character, i: ItemInstance): string | undefined {
  const k = itemKind(i);
  if (k === 'weapon') { const w = weaponRef(i)!; return w.attacks[0] ? diceText(parseDice(w.attacks[0].damage)) : undefined; }
  if (k === 'armor') return `Броня ${armorRef(i)!.value}`;
  if (k === 'book') return isRead(c, i) ? 'Прочитана' : undefined;
  return i.custom?.stat || undefined;
}

/** Note строки: штраф брони («Уклонение −10»). */
function itemNote(i: ItemInstance): string | undefined {
  const a = itemKind(i) === 'armor' ? armorRef(i) : undefined;
  const pen = a?.penalty ? a.penalty.skills.map(s => `${SKILL_BY_ID[s]?.name ?? s} ${signed(a.penalty!.value)}`).join(', ') : undefined;
  // Своя карточка (С3, Figma 3 декабря): Note «Своё».
  return [isOwnId(i.refId) && 'Своё', pen].filter(Boolean).join(' · ') || undefined;
}

/** ItemRow: имя, Note, Аспекты (по убыванию, до 6); справа «Сильное», Stat, Uses. */
export function ItemRow({ c, item, divider = true, selected, onClick }: { c: Character; item: ItemInstance; divider?: boolean; selected?: boolean; onClick: () => void }) {
  const aspects = itemAspects(item);
  const uses = itemUses(item);
  const stat = itemStat(c, item);
  const note = itemNote(item);
  const broken = itemKind(item) === 'armor' && uses?.left === 0; // разрушенная броня — «0 / 4», state=disabled
  return (
    <button className={`item-row${divider ? '' : ' no-divider'}${selected ? ' selected' : ''}${broken ? ' disabled' : ''}`} onClick={onClick} aria-pressed={selected}>
      <span className="info">
        <span className="name sans-label">{itemTitle(item)}</span>
        {note && <span className="note sans-caption">{note}</span>}
        {aspects.length > 0 && <span className="aspects">{aspects.map(([a, v]) => <span key={a} className="aspect-num"><AspectBadge id={a} small /><span className="sans-value tnum">{v}</span></span>)}</span>}
      </span>
      <span className="meta">
        {isStrong(item) && <Tag tone="strong" label="Сильное" />}
        {stat && <span className="stat sans-value">{stat}</span>}
        {uses && <span className="uses sans-value tnum">{uses.left} из {uses.max}</span>}
      </span>
    </button>
  );
}

const EMPTY: Record<Group, string> = {
  consumable: 'Веществ, ингредиентов и свечей нет.', tool: 'Инструментов нет.', gear: 'Оружия и брони нет.',
  book: 'Книг нет.', memory: 'Воспоминаний нет. Они дают Аспекты порогу и не тратятся.',
};

export function InventoryScreen({ c, onItem, onAdd, onPurse, onCoin }: {
  c: Character; onItem: (i: ItemInstance) => void; onAdd: (g: Group) => void; onPurse: (mode: 'spend' | 'gain') => void; onCoin: (id: SpintriaId) => void;
}) {
  return <>{GROUPS.map(g => {
    const items = c.items.filter(i => itemGroup(i) === g.kind);
    return (
      <Fragment key={g.kind}><GroupBlock key={g.kind} id={`inventory:${g.title}`} title={g.title} action={<button className="icon-button head-action" aria-label={`Добавить: ${g.title}`} onClick={() => onAdd(g.kind)}><Icon name="ui/plus" /></button>}>
        <div className="card-content">
          {items.length ? items.map((i, n) => <ItemRow key={i.id} c={c} item={i} divider={n > 0} onClick={() => onItem(i)} />)
            : <Message title={EMPTY[g.kind]} />}
        </div>
      </GroupBlock>
      {/* Спинтрии (4 декабря, В4 Б): после «РАСХОДНИКИ», перед «ИНСТРУМЕНТЫ». */}
      {g.kind === 'consumable' && <PurseGrid c={c} onSpend={() => onPurse('spend')} onGain={() => onPurse('gain')} onCoin={onCoin} />}</Fragment>
    );
  })}</>;
}
