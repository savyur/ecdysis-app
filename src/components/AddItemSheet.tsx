// Шторка «+» группы инвентаря (AddItemSheet): search — поиск по каталогу группы, выбор нескольких, «Добавить N»;
// custom — свой предмет: имя, Аспекты, применения (инструмент), Stat (снаряжение). Тип задаёт группа.
import { useEffect, useMemo, useState } from 'react';
import type { AspectId, Character, ItemInstance } from '../data/types';
import { WEAPON_REFS, parseDice } from '../data/weapons';
import { ARMOR } from '../data/armor';
import { BOOKS, TIER_ROMAN } from '../data/occult';
import { MEMORIES, SUBSTANCES, SUBSTANCE_TYPE, TOOLS, toolUsesFor } from '../data/items';
import { bookTier } from '../engine/occult';
import { diceText } from '../engine/damage';
import { ASPECT_IDS } from '../engine/aspects';
import { GROUPS, itemAspects } from '../engine/inventory';
import { FieldRow, Message, SheetActions, SheetTop, Stepper, useScrollTopOn, type Action } from './kit';
import { AspectBadge, SectionHead, aspectName } from './sheet';
import { ItemRow, type Group } from './InventoryScreen';

type Entry = { id: string; name: string; spec: string; value?: string; make: () => Omit<ItemInstance, 'id'> };

/** Каталог группы: расходники — вещества, растения, свечи; инструменты; снаряжение — оружие и броня; книги; Воспоминания. */
export function catalogFor(g: Group): Entry[] {
  if (g === 'consumable') return SUBSTANCES.filter(s => !s.hidden).map(s => ({ id: s.id, name: s.name, spec: SUBSTANCE_TYPE[s.type], make: () => ({ refId: s.id }) }));
  if (g === 'tool') return TOOLS.filter(t => !t.hidden).map(t => ({ id: t.id, name: t.name, spec: t.artifact ? 'Артефакт' : 'Инструмент', make: () => ({ refId: t.id }) }));
  if (g === 'memory') return MEMORIES.filter(m => !m.hidden).map(m => ({ id: m.id, name: m.name, spec: 'Воспоминание', make: () => ({ refId: m.id }) }));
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

export function AddItemSheet({ c, group, onClose, onAdd }: { c: Character; group: Group; onClose: () => void; onAdd: (items: ItemInstance[]) => void }) {
  const title = GROUPS.find(g => g.kind === group)!.title;
  const list = useMemo(() => catalogFor(group), [group]);
  const type = CUSTOM_TYPE[group];
  const [step, setStep] = useState<'search' | 'custom'>(list.length || !type ? 'search' : 'custom');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [aspects, setAspects] = useState<Partial<Record<AspectId, number>>>({});
  const toggle = (a: AspectId) => setAspects(x => { const n = { ...x }; if (n[a]) delete n[a]; else n[a] = 1; return n; });
  const [usesSet, setUses] = useState<number | null>(null);
  // Применения по умолчанию — по шкале силы, пока игрок не поменял сам.
  const uses = usesSet ?? toolUsesFor(Object.values(aspects).reduce((a, b) => a + (b ?? 0), 0));
  const [stat, setStat] = useState('');
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Фильтр по Аспектам: предмет несёт все выбранные Аспекты.
  const [only, setOnly] = useState<AspectId[]>([]);
  const withAspects = useMemo(() => list.map(e => ({ e, a: new Set(itemAspects({ id: e.id, ...e.make() }).map(([k]) => k)) })), [list]);
  const filterable = withAspects.some(x => x.a.size > 0);
  const listRef = useScrollTopOn<HTMLDivElement>(q, only);
  const shown = withAspects.filter(({ e, a }) => e.name.toLowerCase().includes(q.trim().toLowerCase()) && only.every(x => a.has(x))).map(x => x.e);
  const addPicked = () => { onAdd(picked.map(id => ({ id: newItemId(), ...list.find(e => e.id === id)!.make() }))); onClose(); };
  const addCustom = () => {
    const a = Object.fromEntries(Object.entries(aspects).filter(([, v]) => v! > 0));
    onAdd([{ id: newItemId(), custom: { name: name.trim(), type: type!, aspects: a, ...(type === 'tool' ? { uses } : {}), ...(stat.trim() ? { stat: stat.trim() } : {}) } }]);
    onClose();
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet add-sheet" role="dialog" aria-modal="true" aria-label={`Добавить: ${title}`} onClick={e => e.stopPropagation()}>
        <SheetTop title={step === 'search' ? title : 'Свой предмет'} onClose={onClose} />
        {step === 'search' ? <div className="body search-step">
          <label className="input-field search">
            <input type="search" placeholder="Поиск" aria-label="Поиск" value={q} onChange={e => setQ(e.target.value)} />
          </label>
          {filterable && <div className="picker" role="group" aria-label="Фильтр по Аспектам">
            {ASPECT_IDS.map(a => { const on = only.includes(a); return <button key={a} className={`aspect-pick${on ? ' selected' : ''}`} aria-pressed={on} aria-label={aspectName(a)}
              onClick={() => setOnly(x => (on ? x.filter(y => y !== a) : [...x, a]))}><AspectBadge id={a} /></button>; })}
          </div>}
          <div className="results-list" ref={listRef}>
            {shown.length ? shown.map((e, n) => {
              const on = picked.includes(e.id);
              return <ItemRow key={e.id} c={c} item={{ id: e.id, ...e.make() }} divider={n > 0} selected={on}
                onClick={() => setPicked(p => (on ? p.filter(x => x !== e.id) : [...p, e.id]))} />;
            }) : <Message title="Ничего не нашлось" text={type ? 'В справочнике такого нет. Свой предмет можно добавить кнопкой ниже.' : 'В справочнике такого нет.'} />}
          </div>
        </div> : <div className="body form">
          <label className="input-field">
            <input value={name} onChange={e => setName(e.target.value)} aria-label="Название" />
            <span className="helper sans-caption">Название</span>
          </label>
          <div className="picker" role="group" aria-label="Аспекты">
            {ASPECT_IDS.map(a => <button key={a} className={`aspect-pick${aspects[a] ? ' selected' : ''}`} aria-pressed={!!aspects[a]} aria-label={aspectName(a)} onClick={() => toggle(a)}><AspectBadge id={a} /></button>)}
          </div>
          {Object.keys(aspects).length > 0 && <div className="amounts">
            {ASPECT_IDS.filter(a => aspects[a]).map(a => <FieldRow key={a} lead={<AspectBadge id={a} small />} label={aspectName(a)}
              stepper={<Stepper label={aspectName(a)} value={aspects[a]!} min={1} max={10} onChange={v => setAspects(x => ({ ...x, [a]: v }))} />} />)}
          </div>}
          {type === 'tool' && <FieldRow label="Применений" stepper={<Stepper label="Применений" value={uses} min={1} max={20} onChange={setUses} />} />}
          <label className="input-field">
            <input value={stat} onChange={e => setStat(e.target.value)} aria-label="Урон или броня" />
            <span className="helper sans-caption">Урон или броня: 1d8, +1</span>
          </label>
        </div>}
        <SheetActions tight actions={step === 'search' ? [
          ...(type ? [{ label: 'Свой предмет', icon: 'ui/plus', onClick: () => setStep('custom') } as Action] : []),
          { label: picked.length ? `Добавить ${picked.length}` : 'Добавить', kind: 'primary', disabled: !picked.length, onClick: addPicked },
        ] : [
          ...(list.length ? [{ label: 'Назад', onClick: () => setStep('search') } as Action] : []),
          { label: 'Добавить', kind: 'primary', disabled: !name.trim(), onClick: addCustom },
        ]} />
      </div>
    </div>
  );
}
