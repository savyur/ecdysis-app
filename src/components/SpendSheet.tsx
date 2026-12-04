// Шторка траты Аспектов: pick → spend, «Все» → all. Имена — как в Figma (SpendSheet). Логика — Компоненты → «Трата».
import { useEffect, useState } from 'react';
import type { AspectId, Character } from '../data/types';
import { ASPECT_IDS } from '../engine/aspects';
import { rowMax, shortfall, canSpend, type Amounts } from '../engine/spendAspects';
import { Icon } from '../ui/icons';
import { SheetTop, SheetActions, Stepper, FieldRow, CheckRow } from './kit';
import { AspectBadge, aspectName } from './sheet';

export type SpendStep = 'pick' | 'spend' | 'all';

export function SpendSheet({ c, start, onClose, onBack, onSpend, onReset }: {
  c: Character; start: { step: SpendStep; aspect?: AspectId };
  onClose: () => void; onBack?: () => void;
  onSpend: (amounts: Amounts) => void; onReset: (ids: AspectId[]) => void;
}) {
  const [step, setStep] = useState<SpendStep>(start.step);
  const [prev, setPrev] = useState<SpendStep>(start.step);
  const [picked, setPicked] = useState<AspectId[]>(start.aspect ? [start.aspect] : []);
  const [amounts, setAmounts] = useState<Amounts>({});
  const [crack, setCrack] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const a = c.aspects;
  const ordered = ASPECT_IDS.filter(id => picked.includes(id));
  const rows = step === 'all' ? ASPECT_IDS : ordered;
  const short = shortfall(a, amounts);
  const toggle = (id: AspectId) => setPicked(p => (p.includes(id) ? p.filter(x => x !== id) : [...p, id]));
  const goAll = () => { setPrev(step); setStep('all'); };
  // Назад: из «Все» — на прежний шаг; со spend, открытого из шторки Аспекта, — в неё.
  const back = step === 'all' ? () => setStep(prev) : onBack;
  const touched = (Object.keys(amounts) as AspectId[]).filter(id => (amounts[id] ?? 0) > 0);

  return (
    <div className="overlay" onClick={onClose}>
      <div className={`sheet spend-sheet ${step}`} role="dialog" aria-modal="true" aria-label="Потратить" onClick={e => e.stopPropagation()}>
        <SheetTop title={step === 'pick' ? 'Потратить Аспекты' : 'Потратить'} onBack={back} onClose={onClose} />
        {step === 'pick' ? (
          <div className="picker" role="group" aria-label="Аспекты">
            {ASPECT_IDS.map(id => (
              <button key={id} className={`aspect-pick${picked.includes(id) ? ' selected' : ''}${a[id].cur === 0 ? ' zero' : ''}`}
                aria-pressed={picked.includes(id)} aria-label={aspectName(id)} onClick={() => toggle(id)}>
                <AspectBadge id={id} />
              </button>
            ))}
          </div>
        ) : (
          <div className="body">
            {rows.map(id => {
              const n = amounts[id] ?? 0;
              return (
                <FieldRow key={id} lead={<AspectBadge id={id} />} label={aspectName(id)} avail={a[id].cur}
                  tone={n > a[id].cur ? 'short' : a[id].cur === 0 ? 'zero' : 'normal'}
                  stepper={<Stepper label={aspectName(id)} value={n} min={0} max={rowMax(a, amounts, id)} onChange={v => setAmounts(m => ({ ...m, [id]: v }))} />} />
              );
            })}
            {step === 'spend' && (
              <button className="button slot sans-button" onClick={() => setStep('pick')}><Icon name="ui/plus" size={20} />Добавить Аспекты</button>
            )}
          </div>
        )}
        {step !== 'pick' && short > 0 && <div className="crack"><CheckRow label="Взять трещину" checked={crack} onChange={setCrack} /></div>}
        {step === 'pick'
          ? <SheetActions actions={[
              { label: 'Все Аспекты', onClick: goAll },
              { label: 'Далее', kind: 'primary', disabled: !picked.length, onClick: () => setStep('spend') },
            ]} />
          : <SheetActions actions={[
              { label: 'К базе', onClick: () => { onReset(step === 'all' ? [...new Set([...ordered, ...touched])] : ordered); onClose(); } },
              { label: 'Потратить', kind: 'primary', disabled: !canSpend(a, amounts, crack), onClick: () => { onSpend(amounts); onClose(); } },
            ]} />}
      </div>
    </div>
  );
}
