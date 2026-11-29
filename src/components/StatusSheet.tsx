// Шторка ОЗ и ОВ: ручная правка. Имена — как в Figma (StatusSheet). До «Применить» ничего не сохраняется.
import { useEffect, useState } from 'react';
import type { Character } from '../data/types';
import { STATUS_MAX, statusWarning, type StatusKind } from '../engine/status';
import { Icon } from '../ui/icons';
import { SheetTop, SheetActions, Stepper } from './kit';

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

export function StatusSheet({ c, kind, onClose, onApply }: {
  c: Character; kind: StatusKind; onClose: () => void; onApply: (delta: number) => void;
}) {
  const [delta, setDelta] = useState(0);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const cur = c[kind].cur;
  const max = STATUS_MAX[kind](c);
  const next = cur + delta;
  const t = TEXT[kind];
  const warning = delta !== 0 ? statusWarning(kind, next) : null;

  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet status-sheet" role="dialog" aria-modal="true" aria-label={t.title} onClick={e => e.stopPropagation()}>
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
          {warning && <span className="warning sans-caption">{warning}</span>}
        </div>
        <SheetActions actions={[
          { label: 'К максимуму', disabled: next === max, onClick: () => setDelta(max - cur) },
          { label: 'Применить', kind: 'primary', disabled: delta === 0, onClick: () => { onApply(delta); onClose(); } },
        ]} />
      </div>
    </div>
  );
}
