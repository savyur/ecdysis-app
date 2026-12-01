// Шторка воздействия (EffectPicker): add / edit / delete. Название, «Явное» / «Незримое», цель и модификатор,
// сдвиг Аспектов, длительность «Ходы» / «До сна» / «До снятия». Компоненты → EffectPicker.
import { useEffect, useState } from 'react';
import type { AspectId, Duration, Effect } from '../data/types';
import { SKILL_BY_ID } from '../data/skills';
import { ASPECT_IDS } from '../engine/aspects';
import { effectKind, resolveTarget } from '../engine/effects';
import { FieldRow, Segment, SheetActions, SheetTop, Stepper, signed, type Action } from './kit';
import { AspectBadge, aspectName } from './sheet';

const VALUES = [-20, -10, 0, 10, 20];
type Dur = 'turn' | 'until-sleep' | 'until-removed';
const toDur = (d: Duration): Dur => (d === 'turn' || d === 'until-removed' ? d : 'until-sleep');
/** Цель для поля: название умения или Аспекта вместо id. */
const targetText = (t?: string) => (!t ? '' : SKILL_BY_ID[t]?.name ?? (ASPECT_IDS.includes(t as AspectId) ? aspectName(t as AspectId) : t));

let seq = 0;
const newId = () => `e-${Date.now().toString(36)}-${(seq++).toString(36)}`;

export function EffectPicker({ effect, onClose, onBack, onSave, onRemove }: {
  effect?: Effect; onClose: () => void; onBack?: () => void; onSave: (e: Effect) => void; onRemove: (id: string) => void;
}) {
  const [name, setName] = useState(effect?.source ?? '');
  const [nature, setNature] = useState<'explicit' | 'unseen'>(effect?.nature ?? 'explicit');
  const [target, setTarget] = useState(targetText(effect?.target));
  const [value, setValue] = useState(effect?.kind === 'modifier' ? effect.value ?? 0 : 0);
  const [aspects, setAspects] = useState<Partial<Record<AspectId, number>>>(effect?.aspects ?? {});
  const [dur, setDur] = useState<Dur>(effect ? toDur(effect.duration) : 'until-sleep');
  const [turns, setTurns] = useState(effect?.turns ?? 1);
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const mode = !effect ? 'add' : armed ? 'delete' : 'edit';
  const toggle = (a: AspectId) => setAspects(x => { const n = { ...x }; if (n[a] !== undefined) delete n[a]; else n[a] = 1; return n; });
  const ok = !!name.trim() && (value === 0 || !!target.trim());
  const save = () => {
    const shift = Object.fromEntries(Object.entries(aspects).filter(([, v]) => v)) as Partial<Record<AspectId, number>>;
    const e: Effect = {
      id: effect?.id ?? newId(), source: name.trim(), nature, duration: dur,
      ...(value ? { target: resolveTarget(target), value } : target.trim() ? { target: resolveTarget(target) } : {}),
      ...(Object.keys(shift).length ? { aspects: shift } : {}),
      ...(dur === 'turn' ? { turns } : {}),
      kind: effectKind({ value, aspects: shift }),
    };
    onSave(e);
    (onBack ?? onClose)();
  };
  const actions: Action[] = mode === 'add'
    ? [{ label: 'Отмена', onClick: onBack ?? onClose }, { label: 'Добавить', kind: 'primary', disabled: !ok, onClick: save }]
    : [{ label: 'Снять', kind: armed ? 'signal' : undefined, onClick: () => { if (armed) { onRemove(effect!.id); (onBack ?? onClose)(); } else setArmed(true); } },
      { label: 'Готово', kind: 'primary', disabled: !ok, onClick: save }];

  return (
    <div className="overlay" onClick={onClose}>
      <div className={`sheet effect-picker${armed ? ' signal-line' : ''}`} role="dialog" aria-modal="true" aria-label={mode === 'add' ? 'Новое воздействие' : name} onClick={e => e.stopPropagation()}>
        <SheetTop title={mode === 'add' ? 'Новое воздействие' : effect!.source} onBack={onBack} onClose={onClose}
          handle={mode === 'delete' ? 'crestSignal' : mode === 'edit' ? 'crest' : 'grip'} />
        <div className="body">
          <label className="input-field">
            <input value={name} onChange={e => setName(e.target.value)} aria-label="Название" />
            <span className="helper sans-caption">Название</span>
          </label>
          <Segment label="Природа" value={nature} onChange={setNature} options={[{ value: 'explicit', label: 'Явное' }, { value: 'unseen', label: 'Незримое' }]} />
          <label className="input-field">
            <input value={target} onChange={e => setTarget(e.target.value)} aria-label="На что" />
            <span className="helper sans-caption">На что: умение, характеристика, Аспект</span>
          </label>
          <Segment label="Модификатор" value={value} onChange={setValue} options={VALUES.map(v => ({ value: v, label: signed(v) }))} />
          <div className="picker" role="group" aria-label="Сдвиг Аспектов">
            {ASPECT_IDS.map(a => <button key={a} className={`aspect-pick${aspects[a] !== undefined ? ' selected' : ''}`} aria-pressed={aspects[a] !== undefined} aria-label={aspectName(a)} onClick={() => toggle(a)}><AspectBadge id={a} /></button>)}
          </div>
          {Object.keys(aspects).length > 0 && <div className="amounts">
            {ASPECT_IDS.filter(a => aspects[a] !== undefined).map(a => <FieldRow key={a} lead={<AspectBadge id={a} small />} label={aspectName(a)}
              stepper={<Stepper label={aspectName(a)} sign value={aspects[a]!} min={-10} max={10} onChange={v => setAspects(x => ({ ...x, [a]: v }))} />} />)}
          </div>}
          <Segment label="Длительность" value={dur} onChange={setDur} options={[{ value: 'turn', label: 'Ходы' }, { value: 'until-sleep', label: 'До сна' }, { value: 'until-removed', label: 'До снятия' }]} />
          {dur === 'turn' && <FieldRow label="Ходов" stepper={<Stepper label="Ходов" value={turns} min={1} max={99} onChange={setTurns} />} />}
        </div>
        <SheetActions tight warning={armed ? 'Воздействие снимется. Нажмите «Снять» ещё раз' : undefined} actions={actions} />
      </div>
    </div>
  );
}
