// Шторка воздействия (EffectPicker): add / edit / delete. В add — «Из списка» (состояния effects.json) / «Своё».
// Название, «Явное» / «Незримое», цель и модификатор, сдвиг Аспектов, длительность «Ходы» / «До сна» / «До снятия». Компоненты → EffectPicker.
import { useEffect, useState } from 'react';
import type { AspectId, Duration, Effect, EffectRef } from '../data/types';
import { EFFECTS, EFFECT_BY_ID } from '../data/effects';
import { SKILLS } from '../data/skills';
import { STATS } from '../engine/character';
import { ASPECT_IDS } from '../engine/aspects';
import { effectKind, effectFromRef, effectTargets, type TargetKind } from '../engine/effects';
import { CheckRow, FieldRow, ListRow, Message, Segment, SheetActions, SheetTop, Stepper, signed, type Action } from './kit';
import { AspectBadge, aspectName } from './sheet';

const VALUES = [-20, -10, 0, 10, 20];
type Dur = 'turn' | 'until-sleep' | 'until-removed';
const toDur = (d: Duration): Dur => (d === 'turn' || d === 'until-removed' ? d : 'until-sleep');
const STAT_NAME: Record<string, string> = { СИЛ: 'Сила', ТЕЛ: 'Телосложение', ЛОВ: 'Ловкость', ИНТ: 'Интеллект', ВОЛ: 'Воля', ХАР: 'Харизма' };
// «Все умения» — первая строка списка умений (в Segment четыре подписи не помещаются).
const KIND_OPTIONS: { value: TargetKind; label: string }[] = [{ value: 'skill', label: 'Умение' }, { value: 'aspect', label: 'Аспект' }, { value: 'stat', label: 'Характеристика' }];
const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every(x => b.includes(x));

let seq = 0;
const newId = () => `e-${Date.now().toString(36)}-${(seq++).toString(36)}`;

export function EffectPicker({ effect, onClose, onBack, onSave, onRemove }: {
  effect?: Effect; onClose: () => void; onBack?: () => void; onSave: (e: Effect) => void; onRemove: (id: string) => void;
}) {
  const [name, setName] = useState(effect?.source ?? '');
  const [nature, setNature] = useState<'explicit' | 'unseen'>(effect?.nature ?? 'explicit');
  const [tKind, setTKind] = useState<TargetKind>(effectTargets(effect).kind);
  const [tIds, setTIds] = useState<string[]>(effectTargets(effect).ids);
  const [tq, setTq] = useState('');
  const toggleTarget = (id: string) => setTIds(x => (x.includes(id) ? x.filter(y => y !== id) : [...x, id]));
  const setTargets = (e?: Effect) => { const t = effectTargets(e); setTKind(t.kind); setTIds(t.ids); };
  const [value, setValue] = useState(effect?.kind === 'modifier' ? effect.value ?? 0 : 0);
  const [aspects, setAspects] = useState<Partial<Record<AspectId, number>>>(effect?.aspects ?? {});
  const [dur, setDur] = useState<Dur>(effect ? toDur(effect.duration) : 'until-sleep');
  const [turns, setTurns] = useState(effect?.turns ?? 1);
  const [armed, setArmed] = useState(false);
  // «Из списка» / «Своё» (только add). base — состояние, которым заполнена форма; его модификаторы держатся, пока «На что» и модификатор не правили.
  const [from, setFrom] = useState<'list' | 'own'>(effect ? 'own' : 'list');
  const [q, setQ] = useState('');
  const [base, setBase] = useState<Effect | undefined>(effect?.refId ? effect : undefined);
  const ref: EffectRef | undefined = base?.refId ? EFFECT_BY_ID[base.refId] : undefined;
  const pick = (r: EffectRef) => {
    const e = effectFromRef(r, effect?.id ?? newId());
    setBase(e); setName(e.source); setNature(e.nature ?? 'explicit'); setTargets(e); setValue(e.value ?? 0);
    setAspects({}); setDur(toDur(e.duration)); setTurns(e.turns ?? 1); setFrom('own');
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const mode = !effect ? 'add' : armed ? 'delete' : 'edit';
  // Проклятие: сдвиг вниз, −1 по умолчанию (−1…−3).
  const toggle = (a: AspectId) => setAspects(x => { const n = { ...x }; if (n[a] !== undefined) delete n[a]; else n[a] = ref?.aspectShift ? ref.aspectShift.max : 1; return n; });
  const ok = !!name.trim() && (value === 0 || tKind === 'all' || tIds.length > 0);
  const save = () => {
    const shift = nature === 'explicit' ? {} : Object.fromEntries(Object.entries(aspects).filter(([, v]) => v)) as Partial<Record<AspectId, number>>;
    const bt = effectTargets(base);
    const keep = !!base?.modifiers && bt.kind === tKind && sameIds(bt.ids, tIds) && value === (base.value ?? 0);
    const targets: string[] | 'all' = tKind === 'all' ? 'all' : tIds;
    const many = targets === 'all' || targets.length > 1;
    const mods = keep ? base!.modifiers! : value && many ? [{ skills: targets, value }] : undefined;
    const e: Effect = {
      id: effect?.id ?? base?.id ?? newId(), source: name.trim(), nature, duration: dur,
      ...(base?.refId ? { refId: base.refId } : {}), ...(base?.dot ? { dot: base.dot } : {}),
      ...(mods ? { modifiers: mods, value: mods[0].value } : value && tIds[0] ? { target: tIds[0], value } : tIds[0] && !many ? { target: tIds[0] } : {}),
      ...(Object.keys(shift).length ? { aspects: shift } : {}),
      ...(dur === 'turn' ? { turns } : {}),
      kind: mods || value ? 'modifier' : effectKind({ value, aspects: shift }) === 'state' && base?.dot ? 'dot' : effectKind({ value, aspects: shift }),
    };
    onSave(e);
    (onBack ?? onClose)();
  };
  const actions: Action[] = mode === 'add'
    ? [{ label: 'Отмена', onClick: onBack ?? onClose }, { label: 'Добавить', kind: 'primary', disabled: !ok || from === 'list', onClick: save }]
    : [{ label: 'Снять', kind: armed ? 'signal' : undefined, onClick: () => { if (armed) { onRemove(effect!.id); (onBack ?? onClose)(); } else setArmed(true); } },
      { label: 'Готово', kind: 'primary', disabled: !ok, onClick: save }];

  return (
    <div className="overlay" onClick={onClose}>
      <div className={`sheet effect-picker${armed ? ' signal-line' : ''}`} role="dialog" aria-modal="true" aria-label={mode === 'add' ? 'Новое воздействие' : name} onClick={e => e.stopPropagation()}>
        <SheetTop title={mode === 'add' ? 'Новое воздействие' : effect!.source} onBack={onBack} onClose={onClose}
          handle={mode === 'delete' ? 'crestSignal' : mode === 'edit' ? 'crest' : 'grip'} />
        <div className="body">
          {mode === 'add' && <Segment label="Откуда" value={from} onChange={setFrom} options={[{ value: 'list', label: 'Из списка' }, { value: 'own', label: 'Своё' }]} />}
          {from === 'list' ? <>
            <label className="input-field search"><input type="search" placeholder="Поиск" aria-label="Поиск" value={q} onChange={e => setQ(e.target.value)} /></label>
            <div className="card-content effect-list">
              {(() => { const list = EFFECTS.filter(r => r.name.toLowerCase().includes(q.trim().toLowerCase()));
                return list.length ? list.map((r, i) => <ListRow key={r.id} name={r.name} details={r.description} divider={i > 0} onClick={() => pick(r)} />)
                  : <Message title="Ничего не нашлось" text="Выберите «Своё», чтобы описать воздействие." />; })()}
            </div>
          </> : <>
          <label className="input-field">
            <input value={name} onChange={e => setName(e.target.value)} aria-label="Название" />
            <span className="helper sans-caption">Название</span>
          </label>
          {ref && <span className="hint sans-caption">{ref.text}</span>}
          <Segment label="Природа" value={nature} onChange={setNature} options={[{ value: 'explicit', label: 'Явное' }, { value: 'unseen', label: 'Незримое' }]} />
          {/* ShiftNote (Figma 3 декабря): под «Природой», только у Явного. */}
          {nature === 'explicit' && <span className="hint sans-caption">Явное воздействие не сдвигает Аспекты. Сдвиг Аспектов — у Незримого.</span>}
          <div className="labeled">
            <span className="sans-label label">На что</span>
          <Segment label="На что" value={tKind === 'all' ? 'skill' : tKind} onChange={k => { setTKind(k); setTIds([]); setTq(''); }} options={KIND_OPTIONS} />
          {tKind === 'aspect' && <div className="picker" role="group" aria-label="На что: Аспекты">
            {ASPECT_IDS.map(a => <button key={a} className={`aspect-pick${tIds.includes(a) ? ' selected' : ''}`} aria-pressed={tIds.includes(a)} aria-label={aspectName(a)} onClick={() => toggleTarget(a)}><AspectBadge id={a} /></button>)}
          </div>}
          {tKind === 'stat' && <div className="target-list">
            {STATS.map(k => <CheckRow key={k} label={STAT_NAME[k]} checked={tIds.includes(k)} onChange={() => toggleTarget(k)} />)}
          </div>}
          {(tKind === 'skill' || tKind === 'all') && <>
            <label className="input-field search"><input type="search" placeholder="Поиск умения" aria-label="Поиск умения" value={tq} onChange={e => setTq(e.target.value)} /></label>
            <div className="target-list">
              <CheckRow label="Все умения" checked={tKind === 'all'} onChange={v => { setTKind(v ? 'all' : 'skill'); setTIds([]); }} />
              {/* Выбранные — сверху. При «Все умения» список скрыт. */}
              {tKind === 'skill' && [...SKILLS].filter(k => tIds.includes(k.id) || k.name.toLowerCase().includes(tq.trim().toLowerCase()))
                .sort((a, b) => Number(tIds.includes(b.id)) - Number(tIds.includes(a.id)))
                .map(k => <CheckRow key={k.id} label={k.name} checked={tIds.includes(k.id)} onChange={() => toggleTarget(k.id)} />)}
            </div>
          </>}
          </div>
          <Segment label="Модификатор" value={value} onChange={setValue} options={VALUES.map(v => ({ value: v, label: signed(v) }))} />
          {/* Явное (кровотечение, яд, травма) Аспекты не сдвигает: выбор только у Незримого. */}
          {nature === 'unseen' ? <div className="picker" role="group" aria-label="Сдвиг Аспектов">
            {ASPECT_IDS.map(a => <button key={a} className={`aspect-pick${aspects[a] !== undefined ? ' selected' : ''}`} aria-pressed={aspects[a] !== undefined} aria-label={aspectName(a)} onClick={() => toggle(a)}><AspectBadge id={a} /></button>)}
          </div> : null}
          {nature === 'unseen' && Object.keys(aspects).length > 0 && <div className="amounts">
            {ASPECT_IDS.filter(a => aspects[a] !== undefined).map(a => <FieldRow key={a} lead={<AspectBadge id={a} small />} label={aspectName(a)}
              stepper={<Stepper label={aspectName(a)} sign value={aspects[a]!} min={-10} max={10} onChange={v => setAspects(x => ({ ...x, [a]: v }))} />} />)}
          </div>}
          <Segment label="Длительность" value={dur} onChange={setDur} options={[{ value: 'turn', label: 'Ходы' }, { value: 'until-sleep', label: 'До сна' }, { value: 'until-removed', label: 'До снятия' }]} />
          {dur === 'turn' && <FieldRow label="Ходов" stepper={<Stepper label="Ходов" value={turns} min={1} max={99} onChange={setTurns} />} />}
          </>}
        </div>
        <SheetActions tight warning={armed ? 'Воздействие снимется. Нажмите «Снять» ещё раз' : undefined} actions={actions} />
      </div>
    </div>
  );
}
