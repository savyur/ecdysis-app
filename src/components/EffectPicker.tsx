// Шторка воздействия (EffectPicker): add / edit / delete. В add — «Из списка» (состояния effects.json) / «Своё».
// Название, «Явное» / «Незримое», цель и модификатор, сдвиг Аспектов, длительность «Ходы» / «До сна» / «До снятия». Компоненты → EffectPicker.
import { useEffect, useState } from 'react';
import type { AspectId, Duration, Effect, EffectRef } from '../data/types';
import { EFFECTS, EFFECT_BY_ID } from '../data/effects';
import { SKILL_BY_ID } from '../data/skills';
import { ASPECT_IDS } from '../engine/aspects';
import { effectKind, effectFromRef, parseTargets, resolveTarget } from '../engine/effects';
import { FieldRow, ListRow, Message, Segment, SheetActions, SheetTop, Stepper, signed, type Action } from './kit';
import { AspectBadge, aspectName } from './sheet';

const VALUES = [-20, -10, 0, 10, 20];
type Dur = 'turn' | 'until-sleep' | 'until-removed';
const toDur = (d: Duration): Dur => (d === 'turn' || d === 'until-removed' ? d : 'until-sleep');
/** Цель для поля: название умения или Аспекта вместо id. */
const targetText = (t?: string) => (!t ? '' : SKILL_BY_ID[t]?.name ?? (ASPECT_IDS.includes(t as AspectId) ? aspectName(t as AspectId) : t));
/** Поле «На что» для состояния: первая группа модификаторов через запятую; все умения — «все умения». */
const modsTarget = (e?: Pick<Effect, 'modifiers' | 'target'>) => {
  const m = e?.modifiers?.[0];
  return m ? (m.skills === 'all' ? 'все умения' : m.skills.map(targetText).join(', ')) : targetText(e?.target);
};

let seq = 0;
const newId = () => `e-${Date.now().toString(36)}-${(seq++).toString(36)}`;

export function EffectPicker({ effect, onClose, onBack, onSave, onRemove }: {
  effect?: Effect; onClose: () => void; onBack?: () => void; onSave: (e: Effect) => void; onRemove: (id: string) => void;
}) {
  const [name, setName] = useState(effect?.source ?? '');
  const [nature, setNature] = useState<'explicit' | 'unseen'>(effect?.nature ?? 'explicit');
  const [target, setTarget] = useState(modsTarget(effect));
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
    setBase(e); setName(e.source); setNature(e.nature ?? 'explicit'); setTarget(modsTarget(e)); setValue(e.value ?? 0);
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
  const ok = !!name.trim() && (value === 0 || !!target.trim());
  const save = () => {
    const shift = nature === 'explicit' ? {} : Object.fromEntries(Object.entries(aspects).filter(([, v]) => v)) as Partial<Record<AspectId, number>>;
    const keep = !!base?.modifiers && target === modsTarget(base) && value === (base.value ?? 0);
    const targets = parseTargets(target);
    const many = targets === 'all' || targets.length > 1;
    const mods = keep ? base!.modifiers! : value && many ? [{ skills: targets, value }] : undefined;
    const e: Effect = {
      id: effect?.id ?? base?.id ?? newId(), source: name.trim(), nature, duration: dur,
      ...(base?.refId ? { refId: base.refId } : {}), ...(base?.dot ? { dot: base.dot } : {}),
      ...(mods ? { modifiers: mods, value: mods[0].value } : value ? { target: resolveTarget(target), value } : target.trim() && !many ? { target: resolveTarget(target) } : {}),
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
          <label className="input-field">
            <input value={target} onChange={e => setTarget(e.target.value)} aria-label="На что" />
            <span className="helper sans-caption">На что: умение, характеристика, Аспект</span>
          </label>
          <Segment label="Модификатор" value={value} onChange={setValue} options={VALUES.map(v => ({ value: v, label: signed(v) }))} />
          {/* Явное (кровотечение, яд, травма) Аспекты не сдвигает: выбор только у Незримого. */}
          {nature === 'unseen' ? <div className="picker" role="group" aria-label="Сдвиг Аспектов">
            {ASPECT_IDS.map(a => <button key={a} className={`aspect-pick${aspects[a] !== undefined ? ' selected' : ''}`} aria-pressed={aspects[a] !== undefined} aria-label={aspectName(a)} onClick={() => toggle(a)}><AspectBadge id={a} /></button>)}
          </div> : <span className="hint sans-caption">Явное воздействие не сдвигает Аспекты. Сдвиг Аспектов — у Незримого.</span>}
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
