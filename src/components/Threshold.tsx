// Порог с источниками: ThresholdBlock («ПОРОГ», Sum, AddSource, Shortfall с CheckRow) и шаг «Источники».
// Общие для OccultSheet и BookSheet (Компоненты → OccultSheet, BookSheet `study` / `source`).
import { useState } from 'react';
import type { AspectId, Character } from '../data/types';
import { itemSource } from '../engine/occult';
import { itemKind, itemTitle } from '../engine/inventory';
import { CRACK_COVER, checkThreshold, sums, type Source } from '../engine/threshold';
import { CheckRow, ListRow, Message, SheetActions, SheetTop, ValueText } from './kit';
import { AspectBadge, SectionHead, aspectName } from './sheet';
import { Icon } from '../ui/icons';

const srcOf = (c: Character, ids: string[]) => c.items.filter(i => ids.includes(i.id)).map(itemSource).filter((s): s is Source => !!s);

/** Недобор по порогу с источниками (без трещины). */
export function shortfallOf(c: Character, aspect: AspectId, need: number, ids: string[]) {
  const chk = checkThreshold([[{ aspect, value: need }]], sums(c.aspects, srcOf(c, ids)), false);
  return chk.met ? 0 : chk.shortfall;
}
export const thresholdOk = (short: number, crack: boolean) => short === 0 || (crack && short <= CRACK_COVER);

export function ThresholdBlock({ c, aspect, need, sources, crack, onSources, onCrack, onAdd }: {
  c: Character; aspect: AspectId; need: number; sources: string[]; crack: boolean;
  onSources: (ids: string[]) => void; onCrack: (v: boolean) => void; onAdd: () => void;
}) {
  const srcs = srcOf(c, sources);
  const total = sums(c.aspects, srcs)[aspect];
  const short = shortfallOf(c, aspect, need, sources);
  return (
    <section className="block">
      <SectionHead title="Порог" />
      <div className="sum">
        <span className="parts sans-label">{[`${aspectName(aspect)} ${c.aspects[aspect].cur}`, ...srcs.map(s => `${itemTitle(c.items.find(i => i.id === s.id)!)} ${s.aspects[aspect] ?? 0}`)].join(' + ')}</span>
        <span className="total sans-value tnum">{total} / {need}</span>
      </div>
      {sources.map(id => <ListRow key={id} name={itemTitle(c.items.find(i => i.id === id)!)} meta={<ValueText value="✕" muted />} onClick={() => { onSources(sources.filter(x => x !== id)); onCrack(false); }} />)}
      <button className="button slot sans-button" onClick={onAdd}><Icon name="ui/plus" size={20} />Источник</button>
      {short > 0 && <span className="warning sans-caption">{short <= CRACK_COVER ? `Не хватает ${short}` : `Не хватает ${short}: трещина покрывает до ${CRACK_COVER}`}</span>}
      {short > 0 && short <= CRACK_COVER && <CheckRow label="Взять трещину" checked={crack} signal onChange={onCrack} />}
    </section>
  );
}

/** Шаг «Источники»: предметы с Аспектом порога, по убыванию; выбор нескольких; «Добавить N». */
export function SourceStep({ c, aspect, need, sources, className, onBack, onAdd, onClose }: {
  c: Character; aspect: AspectId; need: number; sources: string[]; className: string;
  onBack: () => void; onAdd: (ids: string[]) => void; onClose: () => void;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  // В один порог — одно воспоминание (2 декабря): после выбора остальные воспоминания disabled.
  const isMemory = (id: string) => { const i = c.items.find(x => x.id === id); return !!i && itemKind(i) === 'memory'; };
  const memoryTaken = [...sources, ...picked].some(isMemory);
  const left = Math.max(0, need - sums(c.aspects, srcOf(c, [...sources, ...picked]))[aspect]);
  const list = c.items.filter(i => !sources.includes(i.id) && (itemSource(i)?.aspects[aspect] ?? 0) > 0)
    .sort((a, b) => (itemSource(b)!.aspects[aspect] ?? 0) - (itemSource(a)!.aspects[aspect] ?? 0));
  return (
    <div className="overlay" onClick={onClose}>
      <div className={`sheet ${className}`} role="dialog" aria-modal="true" aria-label="Источники" onClick={e => e.stopPropagation()}>
        <SheetTop title="Источники" subtitle={left > 0 ? `${aspectName(aspect)} · не хватает ${left}` : `${aspectName(aspect)} · ${need} из ${need}`} onClose={onClose} />
        <div className="body results">
          {list.length ? list.map(i => {
            const on = picked.includes(i.id);
            return <ListRow key={i.id} name={itemTitle(i)} role="checkbox" ariaChecked={on} selected={on} disabled={!on && memoryTaken && isMemory(i.id)}
              meta={<span className="aspect-num"><AspectBadge id={aspect} small /><span className="sans-value tnum">{itemSource(i)!.aspects[aspect]}</span></span>}
              onClick={() => setPicked(p => (on ? p.filter(x => x !== i.id) : [...p, i.id]))} />;
          }) : <Message title={`Нет предметов с Аспектом ${aspectName(aspect)}`} />}
        </div>
        <SheetActions actions={[
          { label: 'Назад', onClick: onBack },
          { label: picked.length ? `Добавить ${picked.length}` : 'Добавить', kind: 'primary', disabled: !picked.length, onClick: () => onAdd(picked) },
        ]} />
      </div>
    </div>
  );
}
