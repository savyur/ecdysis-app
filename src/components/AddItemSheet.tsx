// Шторка «+» группы инвентаря (AddItemSheet): search — поиск по каталогу группы, выбор нескольких, «Добавить N»;
// custom — свой предмет (С3, 3 декабря): поля по виду. Снаряжение: «Оружие / Броня / Прочее». Сохраняется своей карточкой (ownRefs), в поиске — метка «Своё».
import { useEffect, useMemo, useState } from 'react';
import type { AspectId, Character, CustomItem, ItemInstance, OwnRef, WeaponAttack } from '../data/types';
import { ATTACK_SKILLS, WEAPON_REFS, parseDice } from '../data/weapons';
import { SKILLS, SKILL_BY_ID } from '../data/skills';
import { OWN_PREFIX, itemFromOwn, ownGroup } from '../engine/ownItems';
import { ARMOR } from '../data/armor';
import { BOOKS, TIER_ROMAN } from '../data/occult';
import { MEMORIES, SUBSTANCES, SUBSTANCE_TYPE, TOOLS, toolUsesFor } from '../data/items';
import { bookTier } from '../engine/occult';
import { diceText } from '../engine/damage';
import { ASPECT_IDS } from '../engine/aspects';
import { GROUPS, itemAspects } from '../engine/inventory';
import { CheckRow, FieldRow, Message, Segment, SheetActions, SheetTop, Stepper, useScrollTopOn, type Action } from './kit';
import { AspectBadge, SectionHead, aspectName } from './sheet';
import { ItemRow, type Group } from './InventoryScreen';
import { Icon } from '../ui/icons';

type Entry = { id: string; name: string; spec: string; value?: string; make: () => Omit<ItemInstance, 'id'> };

/** Свои карточки группы: метка «Своё». */
export const ownEntries = (c: Character, g: Group): Entry[] => (c.ownRefs ?? []).filter(r => ownGroup(r) === g)
  .map(r => ({ id: r.id, name: r.name, spec: 'Своё', make: () => { const { id: _i, ...rest } = itemFromOwn(r, ''); return rest; } }));

/** Урон по форме NdM±K (1d8, 2d6+2, 1d4-1). */
export const isDice = (t: string) => { try { parseDice(t); return true; } catch { return false; } };
type Sub = 'weapon' | 'armor' | 'other';
const subOf = (x?: CustomItem): Sub => (x?.weapon ? 'weapon' : x?.armor ? 'armor' : 'other');
const COVERS = [{ value: 'body', label: 'Тело' }, { value: 'head', label: 'Голова' }, { value: 'melee', label: 'Ближний бой' }] as const;
const FIRE = [{ value: 'none', label: 'Нет' }, { value: 'burst', label: 'Есть' }, { value: 'burst-only', label: 'Только очередь' }] as const;
/** Умения штрафа из текста через запятую, по названию. Неизвестное имя — null. */
export function parseSkills(t: string): string[] | null {
  const names = t.split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  const ids = names.map(n => SKILLS.find(k => k.name.toLowerCase() === n)?.id);
  return ids.every(Boolean) ? ids as string[] : null;
}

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

export function AddItemSheet({ c, group, edit, onClose, onAdd, onSaveRef, onRemoveRef }: {
  c: Character; group: Group; onClose: () => void; onAdd: (items: ItemInstance[]) => void;
  /** Правка своей карточки (из ItemSheet «Править»): сразу шаг custom, «Сохранить» / «Удалить из справочника». */
  edit?: OwnRef; onSaveRef?: (r: OwnRef) => void; onRemoveRef?: (id: string) => void;
}) {
  const title = GROUPS.find(g => g.kind === group)!.title;
  const list = useMemo(() => [...ownEntries(c, group), ...catalogFor(group)], [c, group]);
  const type = CUSTOM_TYPE[group];
  const [step, setStep] = useState<'search' | 'custom'>(!edit && (list.length || !type) ? 'search' : 'custom');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [name, setName] = useState(edit?.name ?? '');
  const [aspects, setAspects] = useState<Partial<Record<AspectId, number>>>(edit?.aspects ?? {});
  const [desc, setDesc] = useState(edit?.description ?? '');
  const [sub, setSub] = useState<Sub>(subOf(edit));
  const [attacks, setAttacks] = useState<WeaponAttack[]>(edit?.weapon?.attacks ?? [{ skill: 'melee', damage: '' }]);
  const [range, setRange] = useState(edit?.weapon?.range ?? '');
  const [shots, setShots] = useState(edit?.weapon?.shots[1] ?? 1);
  const [fire, setFire] = useState<'none' | 'burst' | 'burst-only'>(edit?.weapon?.fire ?? 'none');
  const [magazine, setMagazine] = useState(edit?.weapon?.magazine ?? 0);
  const [armorValue, setArmorValue] = useState(edit?.armor?.value ?? 1);
  const [covers, setCovers] = useState<'body' | 'head' | 'melee'>(edit?.armor?.covers ?? 'body');
  const [durability, setDurability] = useState(edit?.armor?.uses ?? 3);
  const [penalty, setPenalty] = useState<-10 | -20>(edit?.armor?.penalty?.value ?? -10);
  const [penaltyText, setPenaltyText] = useState((edit?.armor?.penalty?.skills ?? []).map(id => SKILL_BY_ID[id]?.name ?? id).join(', '));
  const penaltySkills = parseSkills(penaltyText);
  const [armed, setArmed] = useState(false);
  const toggle = (a: AspectId) => setAspects(x => { const n = { ...x }; if (n[a]) delete n[a]; else n[a] = 1; return n; });
  const [usesSet, setUses] = useState<number | null>(edit?.uses ?? null);
  // Применения по умолчанию — по шкале силы, пока игрок не поменял сам.
  const uses = usesSet ?? toolUsesFor(Object.values(aspects).reduce((a, b) => a + (b ?? 0), 0));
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
  const ranged = attacks.some(a => a.skill === 'ranged');
  const weaponOk = attacks.every(a => isDice(a.damage));
  const customOk = !!name.trim() && (sub !== 'weapon' || weaponOk) && (sub !== 'armor' || penaltySkills !== null);
  /** Поля своего предмета по виду. Старая строка stat не переносится. */
  const customData = (): CustomItem => {
    const a = Object.fromEntries(Object.entries(aspects).filter(([, v]) => v! > 0));
    const base: CustomItem = { name: name.trim(), type: type!, aspects: sub === 'other' ? a : {}, ...(desc.trim() ? { description: desc.trim() } : {}) };
    if (sub === 'weapon') return { ...base, weapon: { attacks: attacks.map(x => ({ skill: x.skill, damage: x.damage.replace('−', '-').trim() })),
      range: ranged ? range.trim() : 'ближний бой', shots: [1, ranged ? shots : 1], fire: ranged ? fire : 'none', ...(ranged && magazine ? { magazine } : {}) } };
    if (sub === 'armor') return { ...base, armor: { value: armorValue, covers, uses: durability, ...(penaltySkills?.length ? { penalty: { skills: penaltySkills, value: penalty } } : {}) } };
    return { ...base, ...(type === 'tool' ? { uses } : {}) };
  };
  const addCustom = () => {
    const ref: OwnRef = { id: edit?.id ?? `${OWN_PREFIX}${newItemId()}`, ...customData() };
    if (edit) onSaveRef?.(ref); else onAdd([itemFromOwn(ref, newItemId())]);
    onClose();
  };
  const setAttack = (n: number, x: Partial<WeaponAttack>) => setAttacks(list => list.map((a, i) => (i === n ? { ...a, ...x } : a)));

  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet add-sheet" role="dialog" aria-modal="true" aria-label={`Добавить: ${title}`} onClick={e => e.stopPropagation()}>
        <SheetTop title={step === 'search' ? title : edit ? edit.name : 'Свой предмет'} onClose={onClose} />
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
          {type === 'gear' && <Segment label="Вид" value={sub} onChange={setSub} options={[{ value: 'weapon', label: 'Оружие' }, { value: 'armor', label: 'Броня' }, { value: 'other', label: 'Прочее' }]} />}
          {sub === 'weapon' && <>
            {attacks.map((a, n) => <section key={n} className="block">
              <div className="labeled">
                <span className="sans-label label head">{attacks.length > 1 ? `Умение атаки ${n + 1}` : 'Умение атаки'}
                  {n > 0 && <button className="icon-button" aria-label={`Убрать атаку ${n + 1}`} onClick={() => setAttacks(l => l.filter((_, k) => k !== n))}><Icon name="ui/close" /></button>}</span>
                <Segment label={`Умение атаки ${n + 1}`} value={a.skill} onChange={v => setAttack(n, { skill: v })} options={ATTACK_SKILLS.map(id => ({ value: id, label: SKILL_BY_ID[id]?.name ?? id }))} />
              </div>
              <label className={`input-field${a.damage && !isDice(a.damage) ? ' error' : ''}`}>
                <input value={a.damage} onChange={e => setAttack(n, { damage: e.target.value })} aria-label={`Урон ${n + 1}`} placeholder="1d8" />
                <span className="helper sans-caption">{a.damage && !isDice(a.damage) ? 'Урон по форме: 1d8, 2d6+2, 1d4-1' : 'Урон: 1d8, 1d4-1'}</span>
              </label>
            </section>)}
            {attacks.length < 2 && <button className="button sans-button" onClick={() => setAttacks(l => [...l, { skill: l[0].skill === 'melee' ? 'ranged' : 'melee', damage: '' }])}>+ атака</button>}
            {ranged && <>
              <label className="input-field">
                <input value={range} onChange={e => setRange(e.target.value)} aria-label="Дальность" placeholder="50 м" />
                <span className="helper sans-caption">Дальность</span>
              </label>
              <FieldRow label="Выстрелов" stepper={<Stepper label="Выстрелов" value={shots} min={1} max={5} onChange={setShots} />} />
              <div className="labeled"><span className="sans-label label">Очередь</span><Segment label="Очередь" value={fire} onChange={setFire} options={[...FIRE]} /></div>
              <FieldRow label="Магазин" stepper={<Stepper label="Магазин" value={magazine} min={0} max={100} onChange={setMagazine} />} />
            </>}
          </>}
          {sub === 'armor' && <>
            <FieldRow label="Броня" stepper={<Stepper label="Броня" value={armorValue} min={1} max={10} onChange={setArmorValue} />} />
            <div className="labeled"><span className="sans-label label">Закрывает</span><Segment label="Закрывает" value={covers} onChange={setCovers} options={[...COVERS]} /></div>
            <FieldRow label="Прочность" stepper={<Stepper label="Прочность" value={durability} min={1} max={20} onChange={setDurability} />} />
            <div className="labeled">
              <span className="sans-label label">Штраф (необязательно)</span>
              <label className={`input-field${penaltySkills === null ? ' error' : ''}`}>
                <input value={penaltyText} onChange={e => setPenaltyText(e.target.value)} aria-label="Умения штрафа" placeholder="Уклонение" />
                <span className="helper sans-caption">{penaltySkills === null ? 'Нет такого умения. Умения через запятую' : 'Умения'}</span>
              </label>
              <Segment label="Штраф" value={penalty} onChange={setPenalty} options={[{ value: -10, label: '−10' }, { value: -20, label: '−20' }]} />
            </div>
          </>}
          {sub === 'other' && <>
            <div className="picker" role="group" aria-label="Аспекты">
              {ASPECT_IDS.map(a => <button key={a} className={`aspect-pick${aspects[a] ? ' selected' : ''}`} aria-pressed={!!aspects[a]} aria-label={aspectName(a)} onClick={() => toggle(a)}><AspectBadge id={a} /></button>)}
            </div>
            {Object.keys(aspects).length > 0 && <div className="amounts">
              {ASPECT_IDS.filter(a => aspects[a]).map(a => <FieldRow key={a} lead={<AspectBadge id={a} small />} label={aspectName(a)}
                stepper={<Stepper label={aspectName(a)} value={aspects[a]!} min={1} max={10} onChange={v => setAspects(x => ({ ...x, [a]: v }))} />} />)}
            </div>}
            {type === 'tool' && <FieldRow label="Применений" stepper={<Stepper label="Применений" value={uses} min={1} max={20} onChange={setUses} />} />}
          </>}
          <label className="input-field">
            <input value={desc} onChange={e => setDesc(e.target.value)} aria-label="Описание" />
            <span className="helper sans-caption">Описание</span>
          </label>
        </div>}
        <SheetActions tight actions={step === 'search' ? [
          ...(type ? [{ label: 'Свой предмет', icon: 'ui/plus', onClick: () => setStep('custom') } as Action] : []),
          { label: picked.length ? `Добавить ${picked.length}` : 'Добавить', kind: 'primary', disabled: !picked.length, onClick: addPicked },
        ] : edit ? [
          { label: 'Удалить', kind: armed ? 'signal' : undefined, onClick: () => { if (armed) { onRemoveRef?.(edit.id); onClose(); } else setArmed(true); } },
          { label: 'Сохранить', kind: 'primary', disabled: !customOk, onClick: addCustom },
        ] : [
          ...(list.length ? [{ label: 'Назад', onClick: () => setStep('search') } as Action] : []),
          { label: 'Добавить', kind: 'primary', disabled: !customOk, onClick: addCustom },
        ]} warning={armed ? 'Карточка удалится из справочника. Предметы останутся. Нажмите «Удалить» ещё раз' : undefined} />
      </div>
    </div>
  );
}
