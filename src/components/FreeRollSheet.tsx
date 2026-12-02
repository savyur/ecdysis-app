// Шторка «Свободный бросок»: setup → result. В лист ничего не пишется.
import { Drum } from '../ui/Drum';
import { useEffect, useState } from 'react';
import { DICE, COUNT_MIN, COUNT_MAX, MOD_MIN, MOD_MAX, notation, rollDice, type Sides } from '../engine/dice';
import { SheetTop, SheetActions, Segment, Stepper, Chip, signed } from './kit';

export function FreeRollSheet({ onClose }: { onClose: () => void }) {
  const [sides, setSides] = useState<Sides>(100);
  const [count, setCount] = useState(1);
  const [mod, setMod] = useState(0);
  const [res, setRes] = useState<{ dice: number[]; total: number } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const note = notation(count, sides, mod);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet roll-sheet free" role="dialog" aria-modal="true" aria-label="Свободный бросок" onClick={e => e.stopPropagation()}>
        <SheetTop title="Свободный бросок" onClose={onClose} />
        {!res ? <>
          <div className="calc free-calc">
            <span className="sans-display tnum notation">{note}</span>
            <Segment label="Куб" value={sides} onChange={setSides} options={DICE.map(d => ({ value: d, label: `d${d}` }))} />
            <div className="params">
              <div className="field"><span className="sans-label">Кубов</span><Stepper label="Кубов" value={count} min={COUNT_MIN} max={COUNT_MAX} onChange={setCount} /></div>
              <div className="field"><span className="sans-label">Модификатор</span><Stepper label="Модификатор" value={mod} min={MOD_MIN} max={MOD_MAX} onChange={setMod} sign /></div>
            </div>
          </div>
          <SheetActions actions={[{ label: 'Бросить', icon: 'ui/die', kind: 'primary', onClick: () => setRes(rollDice(count, sides, mod)) }]} />
        </> : <>
          <div className="calc free-result">
            <span className="sans-display tnum"><Drum mode="roll" spin value={res.total} /></span>
            <span className="sans-label against tnum">{note}</span>
            <div className="dice">
              {res.dice.map((d, i) => <Chip key={i} value={d} rollAt={i} />)}
              {mod !== 0 && <span className="mod sans-value tnum">{signed(mod)}</span>}
            </div>
          </div>
          <SheetActions actions={[{ label: 'Ещё раз', onClick: () => setRes(null) }, { label: 'Готово', kind: 'primary', onClick: onClose }]} />
        </>}
      </div>
    </div>
  );
}
