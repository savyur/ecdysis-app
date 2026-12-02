// Шторка Аспекта: метки, счётчик изменения, предпросмотр качелей, «К базе», «Потратить», «Применить». Имена — как в Figma (AspectSheet).
import { useEffect, useState } from 'react';
import type { AspectId, Character } from '../data/types';
import { ASPECT_CAP, aspectPreview } from '../engine/aspectChange';
import { Icon } from '../ui/icons';
import { SheetTop, SheetActions, Stepper, ChangeRow, Tag, useLongPress } from './kit';
import { AspectBadge, PipRow, aspectName } from './sheet';
import { aspectInfo, useInfo } from './InfoSheet';

const TAG = { overflow: { tone: 'signal', label: 'Избыток' }, alien: { tone: 'muted', label: 'Чуждый' } } as const;

/** Знак Души для предпросмотра (aspect=soul): заливка fill/inverse, звезда on/inverse. */
const SoulBadge = () => <div className="aspect-badge soul"><Icon name="ui/soul" size={20} /></div>;

export function AspectSheet({ c, id, onClose, onApply, onReset, onSpend }: {
  c: Character; id: AspectId; onClose: () => void; onApply: (delta: number) => void; onReset: () => void; onSpend: () => void;
}) {
  const [delta, setDelta] = useState(0);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const { base, cur } = c.aspects[id];
  const p = aspectPreview(c.aspects, id, delta);
  const name = aspectName(id);
  const show = useInfo();
  const hold = useLongPress(() => show(aspectInfo(c, id)));

  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet aspect-sheet" role="dialog" aria-modal="true" aria-label={name} onClick={e => e.stopPropagation()}
        style={{ ['--aspect-current' as string]: `var(--aspect-${id})` }}>
        <SheetTop title={name} lead={<AspectBadge id={id} />} onClose={onClose} />
        <div className="body">
          <div className="pip-hold" {...hold}><PipRow base={base} current={p.self.to} /></div>
          <div className="control-row">
            <span className="name">
              <span className="sans-label muted">Текущее</span><span className="sans-value tnum">{cur}</span>
              <span className="sans-label muted">·</span>
              <span className="sans-label muted">база</span><span className="sans-value tnum">{base}</span>
            </span>
            <Stepper label="Изменение" value={delta} min={-cur} max={ASPECT_CAP - cur} onChange={setDelta} sign />
          </div>
          {delta !== 0 && (
            <div className="preview">
              <ChangeRow lead={<AspectBadge id={id} />} label={name} from={p.self.from} to={p.self.to} effect={p.self.mod}
                tag={p.self.tag ? <Tag {...TAG[p.self.tag]} /> : undefined} />
              {p.contrary && <ChangeRow lead={<AspectBadge id={p.contrary.id} />} label={aspectName(p.contrary.id)} from={p.contrary.from} to={p.contrary.to} effect={p.contrary.mod} />}
              {p.soul && <ChangeRow lead={<SoulBadge />} label="Проверки Души" effect={p.soul} />}
            </div>
          )}
        </div>
        <SheetActions tight actions={[
          { label: 'К базе', disabled: cur === base, onClick: () => { onReset(); onClose(); } },
          { label: 'Потратить', onClick: onSpend },
          { label: 'Применить', kind: 'primary', disabled: delta === 0, onClick: () => { onApply(delta); onClose(); } },
        ]} />
      </div>
    </div>
  );
}
