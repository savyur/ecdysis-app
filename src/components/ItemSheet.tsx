// Карточка предмета (ItemSheet): main / discard. Поглощение с предпросмотром, «Лишиться», «Перезарядить», запас, «Надеть / Снять».
import { useEffect, useState } from 'react';
import type { AspectId, Character, ItemInstance } from '../data/types';
import { REF_BY_ID, parseDice } from '../data/weapons';
import { ARMOR_BY_ID } from '../data/armor';
import { SKILL_BY_ID } from '../data/skills';
import { diceText } from '../engine/damage';
import { aspectMod, knockSoulMod } from '../engine/aspects';
import { absorbAspects, armorRef, weaponRef, canAbsorb, canReload, isReusable, isStrong, itemAspectValues, itemDescription, itemRule, itemKind, itemTitle, itemUses, netAspects } from '../engine/inventory';
import { SUBSTANCE_BY_ID, SUBSTANCE_TYPE, TOOL_BY_ID } from '../data/items';
import { ASPECT_IDS } from '../engine/aspects';
import { ChangeRow, FieldRow, Hint, Lore, Tech, Segment, SheetActions, SheetTop, Stepper, signed, type Action } from './kit';
import { AspectBadge, SectionHead, aspectName } from './sheet';

export function itemSubtitle(i: ItemInstance): string {
  const k = itemKind(i);
  if (k === 'weapon') {
    const w = weaponRef(i)!;
    const dmg = w.attacks[0] ? diceText(parseDice(w.attacks[0].damage)) : '';
    return ['Оружие', dmg, i.ammo && `в оружии ${i.ammo.cur} из ${i.ammo.max}`, i.ammo && `запас ${i.ammo.reserve}`].filter(Boolean).join(' · ');
  }
  if (k === 'armor') {
    const a = armorRef(i)!; const u = itemUses(i)!;
    const pen = a.penalty ? a.penalty.skills.map(s => `${SKILL_BY_ID[s]?.name ?? s} ${signed(a.penalty!.value)}`).join(', ') : '';
    return [`Броня ${a.value}`, `прочность ${u.left} из ${u.max}`, i.equipped && 'надета', pen].filter(Boolean).join(' · ');
  }
  if (k === 'tool') {
    const u = itemUses(i); const art = i.refId && TOOL_BY_ID[i.refId]?.artifact;
    return [art ? 'Артефакт' : 'Инструмент', u ? `${u.left} из ${u.max} применений` : isReusable(i) && 'не тратится', isStrong(i) && 'сильный'].filter(Boolean).join(' · ');
  }
  if (k === 'consumable') {
    const s = i.refId ? SUBSTANCE_BY_ID[i.refId] : undefined;
    return [s ? SUBSTANCE_TYPE[s.type] : 'Вещество', s?.latin, isStrong(i) && 'сильное'].filter(Boolean).join(' · ');
  }
  if (k === 'memory') return 'Воспоминание · источник порога, не тратится';
  return ['Снаряжение', i.custom?.stat].filter(Boolean).join(' · ');
}

const pairText = ([a, b]: [AspectId, AspectId]) => `${aspectName(a)} и ${aspectName(b)} гасят друг друга`;

export function ItemSheet({ c, item, onClose, onAbsorb, onDiscard, onReload, onReserve, onEquip, onEdit }: {
  c: Character; item: ItemInstance; onClose: () => void;
  onAbsorb: () => void; onDiscard: (one: boolean) => void; onReload: () => void; onReserve: (n: number) => void; onEquip: () => void;
  /** Своя карточка (С3): «Править» открывает её форму. */
  onEdit?: () => void;
}) {
  const [step, setStep] = useState<'main' | 'discard'>('main');
  const [one, setOne] = useState(true);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const k = itemKind(item);
  const uses = itemUses(item);
  const absorb = canAbsorb(item);
  const next = absorb ? absorbAspects(c.aspects, item) : c.aspects;
  const changed = ASPECT_IDS.filter(a => next[a].cur !== c.aspects[a].cur);
  const soulMod = absorb && knockSoulMod(next) !== knockSoulMod(c.aspects) ? knockSoulMod(next) : 0;
  const { cancelled } = netAspects(itemAspectValues(item));
  const desc = itemDescription(item);
  const rule = itemRule(item);
  const multi = k === 'tool' && !!uses && uses.left > 1;
  const note = k === 'tool' && uses ? (uses.left > 1 ? `Останется ${uses.left - 1} ${uses.left - 1 === 1 ? 'применение' : uses.left - 1 < 5 ? 'применения' : 'применений'}` : 'Инструмент исчезает') : k === 'consumable' && item.refId && SUBSTANCE_BY_ID[item.refId] ? `${SUBSTANCE_TYPE[SUBSTANCE_BY_ID[item.refId].type]} сгорает` : 'Вещество сгорает';

  const main: Action[] = [{ label: 'Убрать', onClick: () => setStep('discard') }];
  if (absorb) main.push({ label: 'Поглотить', kind: 'primary', onClick: () => { onAbsorb(); onClose(); } });
  if (k === 'weapon' && item.ammo) main.push({ label: 'Перезарядить', disabled: !canReload(item), onClick: onReload });
  if (k === 'armor') main.push({ label: item.equipped ? 'Снять' : 'Надеть', onClick: onEquip });
  if (onEdit) main.splice(1, 0, { label: 'Править', onClick: onEdit });

  return (
    <div className="overlay" onClick={onClose}>
      <div className={`sheet item-sheet${step === 'discard' ? ' signal-line' : ''}`} role="dialog" aria-modal="true" aria-label={itemTitle(item)} onClick={e => e.stopPropagation()}>
        <SheetTop title={itemTitle(item)} subtitle={itemSubtitle(item)} onClose={onClose} handle={step === 'main' ? 'crest' : 'crestSignal'} />
        {step === 'main' ? <div className="body">
          {desc && <Lore text={desc.split('\n\n')[0]} full={desc.includes('\n\n') ? desc.split('\n\n').slice(1).join('\n') : undefined} />}
          {rule && <Tech text={rule} />}
          {k === 'weapon' && item.ammo && <FieldRow label="Запас патронов" stepper={<Stepper label="Запас патронов" value={item.ammo.reserve} min={0} max={999} onChange={onReserve} />} />}
          {k === 'weapon' && item.ammo && !canReload(item) && <Hint text={item.ammo.cur >= item.ammo.max ? 'Магазин полон.' : 'Нет патронов в запасе.'} />}
          {absorb && <section className="block">
            <SectionHead title="При поглощении" />
            <div className="preview">
              {changed.map(a => <ChangeRow key={a} lead={<AspectBadge id={a} />} label={aspectName(a)} from={c.aspects[a].cur} to={next[a].cur} effect={aspectMod(next, a)} />)}
              {soulMod ? <ChangeRow label="Проверки Души" effect={soulMod} /> : null}
            </div>
            <div className="notes">
              {cancelled.map(p => <span key={p.join()} className="sans-caption muted">{pairText(p)}</span>)}
              <span className="sans-caption">{note}</span>
            </div>
          </section>}
        </div> : <div className="body confirm">
          <div className="copy">
            <span className="sans-label signal">Убрать из инвентаря?</span>
            <span className="sans-caption muted">Аспекты не поглощаются.</span>
          </div>
          {multi && <Segment label="Что убрать" value={one ? 'one' : 'all'} onChange={v => setOne(v === 'one')}
            options={[{ value: 'one', label: 'Одно применение' }, { value: 'all', label: 'Весь предмет' }]} />}
        </div>}
        <SheetActions tight actions={step === 'main' ? main : [
          { label: 'Назад', onClick: () => setStep('main') },
          { label: 'Убрать', kind: 'signal', onClick: () => { onDiscard(multi && one); onClose(); } },
        ]} />
      </div>
    </div>
  );
}
