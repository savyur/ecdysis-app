// Шторка ОЗ и ОВ: ручная правка. Имена — как в Figma (StatusSheet). До «Применить» ничего не сохраняется.
import { useEffect, useState } from 'react';
import type { Character } from '../data/types';
import { STATUS_MAX, statusWarning, armorHit, hpResult, type StatusKind } from '../engine/status';
import { wornArmor } from '../engine/armor';
import { SKILL_BY_ID } from '../data/skills';
import { aspectName, SectionHead } from './sheet';
import { Icon } from '../ui/icons';
import { SheetTop, SheetActions, Stepper, ListRow, Badge, Message } from './kit';
import type { AspectId, Duration, Effect } from '../data/types';

const TEXT: Record<StatusKind, { title: string; short: string }> = {
  hp: { title: 'Очки здоровья', short: 'ОЗ' },
  wp: { title: 'Очки воли', short: 'ОВ' },
};

/** ChangeRow без знака Аспекта: «ОЗ 11 → 14». */
export function ChangeRow({ label, from, to }: { label: string; from: number; to: number }) {
  return (
    <div className="change-row">
      <span className="label sans-label">{label}</span>
      <span className="values">
        <span className="from sans-value tnum">{from}</span>
        <Icon name="ui/arrow-forward" size={20} />
        <span className="to sans-value tnum">{to}</span>
      </span>
    </div>
  );
}

/** CheckRow: строка-флажок 44, нажимается вся строка. */
export function CheckRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button className="check-row" role="checkbox" aria-checked={checked} onClick={() => onChange(!checked)}>
      <span className="label sans-label">{label}</span>
      <span className={`checkbox${checked ? ' checked' : ''}`}>{checked && <Icon name="ui/check" size={20} />}</span>
    </button>
  );
}

const DURATION: Record<Duration, string> = {
  'next-roll': 'следующий бросок', turn: 'ход', scene: 'сцена', sortie: 'вылазка', 'until-sleep': 'до сна', 'until-removed': 'до снятия',
};
const ASPECT_IDS_SET = new Set(['edge', 'heart', 'forge', 'scale', 'lantern', 'nectar', 'moth', 'rose', 'grail', 'winter', 'sky', 'moon', 'knock']);
const targetName = (t?: string) => (!t ? '' : SKILL_BY_ID[t]?.name ?? (ASPECT_IDS_SET.has(t) ? aspectName(t as AspectId) : t));
const effectDetails = (e: Effect) => [targetName(e.target), DURATION[e.duration]].filter(Boolean).join(' · ');

/** ArmorBlock: надетая броня, только чтение. Строка: название, штраф, значение, прочность. */
function ArmorBlock({ c }: { c: Character }) {
  const worn = wornArmor(c);
  return (
    <section className="group">
      <SectionHead title="Броня" />
      <div className="card-content">
        {worn.length ? worn.map(w => {
          const p = w.ref.penalty;
          return (
            <div key={w.item.id} className={`item-row${w.usesLeft === 0 ? ' disabled' : ''}`}>
              <span className="info">
                <span className="name sans-label">{w.ref.name}</span>
                {p && <span className="note sans-caption">{p.skills.map(s => SKILL_BY_ID[s]?.name ?? s).join(', ')} {p.value < 0 ? '−' : '+'}{Math.abs(p.value)}</span>}
              </span>
              <span className="meta sans-value tnum"><span>{w.ref.value}</span><span>{w.usesLeft} / {w.ref.uses}</span></span>
            </div>
          );
        }) : <Message title="Броня не надета" />}
      </div>
    </section>
  );
}

/** EffectsBlock: как «ВОЗДЕЙСТВИЯ» листа. «+» и строки откроют EffectPicker — его ещё нет. */
function EffectsBlock({ c }: { c: Character }) {
  return (
    <section className="group">
      <SectionHead title="Воздействия" action={<button className="icon-button head-action" aria-label="Добавить воздействие" disabled><Icon name="ui/plus" /></button>} />
      <div className="card-content">
        {c.effects.length ? c.effects.map((e, i) => (
          <ListRow key={i} name={e.source} details={effectDetails(e)} divider={false}
            meta={e.value && e.kind === 'modifier' ? <Badge value={e.value} /> : undefined} />
        )) : <Message title="Воздействий нет" />}
      </div>
    </section>
  );
}

export function StatusSheet({ c, kind, onClose, onApply }: {
  c: Character; kind: StatusKind; onClose: () => void; onApply: (delta: number, onArmor: boolean) => void;
}) {
  const [delta, setDelta] = useState(0);
  const [onArmor, setOnArmor] = useState(true);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const cur = c[kind].cur;
  const max = STATUS_MAX[kind](c);
  const hit = kind === 'hp' ? armorHit(c, delta) : null;
  const next = kind === 'hp' ? hpResult(c, delta, onArmor) : cur + delta;
  const t = TEXT[kind];
  const warning = delta !== 0 ? statusWarning(kind, next) : null;

  return (
    <div className="overlay" onClick={onClose}>
      <div className={`sheet status-sheet ${kind}`} role="dialog" aria-modal="true" aria-label={t.title} onClick={e => e.stopPropagation()}>
        <SheetTop title={t.title} onClose={onClose} />
        <div className="body">
          <div className="control-row">
            <span className="name">
              <span className="sans-label muted">Текущее</span><span className="sans-value tnum">{cur}</span>
              <span className="sans-label muted">·</span>
              <span className="sans-label muted">макс.</span><span className="sans-value tnum">{max}</span>
            </span>
            <Stepper label="Изменение" value={delta} min={-cur} max={max - cur} onChange={setDelta} sign />
          </div>
          <ChangeRow label={t.short} from={cur} to={next} />
          {hit && (
            <div className="armor-toggle">
              <CheckRow label="Урон приходится на броню" checked={onArmor} onChange={setOnArmor} />
              <span className="armor-note sans-caption">{hit.worn.ref.name} {hit.armor} · прочность {hit.worn.usesLeft} → {hit.usesAfter}</span>
            </div>
          )}
          {warning && <span className="warning sans-caption">{warning}</span>}
        </div>
        {kind === 'hp' && <div className="blocks"><ArmorBlock c={c} /><EffectsBlock c={c} /></div>}
        <SheetActions actions={[
          { label: 'К максимуму', disabled: next === max, onClick: () => setDelta(max - cur) },
          { label: 'Применить', kind: 'primary', disabled: delta === 0, onClick: () => { onApply(delta, !!hit && onArmor); onClose(); } },
        ]} />
      </div>
    </div>
  );
}
