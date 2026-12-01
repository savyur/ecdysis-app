// Шторка «+» группы инвентаря (AddItemSheet): search — поиск по каталогу группы, выбор нескольких, «Добавить N»;
// custom — свой предмет: имя, Аспекты, применения (инструмент), Stat (снаряжение). Тип задаёт группа.
import { useEffect, useState } from 'react';
import type { AspectId, ItemInstance } from '../data/types';
import { WEAPON_REFS, parseDice } from '../data/weapons';
import { ARMOR } from '../data/armor';
import { BOOKS, TIER_ROMAN } from '../data/occult';
import { bookTier } from '../engine/occult';
import { diceText } from '../engine/damage';
import { ASPECT_IDS } from '../engine/aspects';
import { GROUPS } from '../engine/inventory';
import { FieldRow, ListRow, Message, SheetActions, SheetTop, Stepper, ValueText } from './kit';
import { AspectBadge, SectionHead, aspectName } from './sheet';
import type { Group } from './InventoryScreen';

type Entry = { id: string; name: string; spec: string; value?: string; make: () => Omit<ItemInstance, 'id'> };

/** Каталог группы. Вещества, инструменты и воспоминания — после каталогов (сбор данных). */
export function catalogFor(g: Group): Entry[] {
  if (g === 'gear') return [
    ...WEAPON_REFS.filter(w => !w.hidden).map(w => ({ id: w.id, name: w.name, spec: 'Оружие', value: w.attacks[0] ? diceText(parseDice(w.attacks[0].damage)) : undefined,
      make: () => ({ refId: w.id, ...(w.magazine ? { ammo: { cur: w.magazine, max: w.magazine, reserve: 0 } } : {}) }) })),
    ...ARMOR.filter(a => !a.hidden).map(a => ({ id: a.id, name: a.name, spec: 'Броня', value: String(a.value), make: () => ({ refId: a.id }) })),
  ];
  if (g === 'book') return BOOKS.filter(b => !b.hidden).map(b => ({ id: b.id, name: b.name, spec: `${aspectName(b.aspect)} ${b.threshold} · ярус ${TIER_ROMAN[bookTier(b.threshold) - 1]}`, make: () => ({ refId: b.id }) }));
  return [];
}

const CUSTOM_TYPE: Record<Group, 'consumable' | 'tool' | 'gear' | 'memory' | null> = { consumable: 'consumable', tool: 'tool', gear: 'gear', memory: 'memory', book: null };
let seq = 0;
export const newItemId = () => `i-${Date.now().toString(36)}-${(seq++).toString(36)}`;

export function AddItemSheet({ group, onClose, onAdd }: { group: Group; onClose: () => void; onAdd: (items: ItemInstance[]) => void }) {
  const title = GROUPS.find(g => g.kind === group)!.title;
  const list = catalogFor(group);
  const type = CUSTOM_TYPE[group];
  const [step, setStep] = useState<'search' | 'custom'>(list.length || !type ? 'search' : 'custom');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [aspects, setAspects] = useState<Partial<Record<AspectId, number>>>({});
  const [uses, setUses] = useState(1);
  const [stat, setStat] = useState('');
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const shown = list.filter(e => e.name.toLowerCase().includes(q.trim().toLowerCase()));
  const addPicked = () => { onAdd(picked.map(id => ({ id: newItemId(), ...list.find(e => e.id === id)!.make() }))); onClose(); };
  const addCustom = () => {
    const a = Object.fromEntries(Object.entries(aspects).filter(([, v]) => v! > 0));
    onAdd([{ id: newItemId(), custom: { name: name.trim(), type: type!, aspects: a, ...(type === 'tool' ? { uses } : {}), ...(type === 'gear' && stat.trim() ? { stat: stat.trim() } : {}) } }]);
    onClose();
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet add-sheet" role="dialog" aria-modal="true" aria-label={`Добавить: ${title}`} onClick={e => e.stopPropagation()}>
        <SheetTop title={step === 'search' ? title : 'Свой предмет'} subtitle={step === 'search' ? 'Добавить из каталога' : title}
          onBack={step === 'custom' && list.length ? () => setStep('search') : undefined} onClose={onClose} />
        {step === 'search' ? <div className="body results">
          <label className="input-field">
            <input type="search" placeholder="Поиск" aria-label="Поиск" value={q} onChange={e => setQ(e.target.value)} />
          </label>
          {shown.length ? shown.map((e, n) => {
            const on = picked.includes(e.id);
            return <ListRow key={e.id} name={e.name} spec={e.spec} role="checkbox" ariaChecked={on} selected={on} divider={n > 0}
              meta={e.value ? <ValueText value={e.value} /> : undefined} onClick={() => setPicked(p => (on ? p.filter(x => x !== e.id) : [...p, e.id]))} />;
          }) : <Message title={list.length ? 'Ничего не найдено' : 'Каталог пока пуст'} text={type ? 'Можно добавить свой предмет.' : undefined} />}
        </div> : <div className="body">
          <label className="input-field">
            <span className="sans-label">Название</span>
            <input value={name} onChange={e => setName(e.target.value)} aria-label="Название" />
          </label>
          {type === 'tool' && <FieldRow label="Применения" stepper={<Stepper label="Применения" value={uses} min={1} max={20} onChange={setUses} />} />}
          {type === 'gear' && <label className="input-field">
            <span className="sans-label">Значение</span>
            <input value={stat} onChange={e => setStat(e.target.value)} aria-label="Значение" placeholder="1d8" />
          </label>}
          <section className="block">
            <SectionHead title="Аспекты" />
            {ASPECT_IDS.map(a => <FieldRow key={a} lead={<AspectBadge id={a} small />} label={aspectName(a)} tone={aspects[a] ? 'normal' : 'zero'}
              stepper={<Stepper label={aspectName(a)} value={aspects[a] ?? 0} min={0} max={10} onChange={v => setAspects(x => ({ ...x, [a]: v }))} />} />)}
          </section>
        </div>}
        <SheetActions tight actions={step === 'search' ? [
          ...(type ? [{ label: 'Свой', onClick: () => setStep('custom') }] : []),
          { label: `Добавить ${picked.length}`, kind: 'primary' as const, disabled: !picked.length, onClick: addPicked },
        ] : [{ label: 'Добавить', kind: 'primary' as const, disabled: !name.trim(), onClick: addCustom }]} />
      </div>
    </div>
  );
}
