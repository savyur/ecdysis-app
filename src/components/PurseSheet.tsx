// Спинтрии (4 декабря): ячейки на Инвентаре (CoinCell, PurseGrid), шторка траты и получения (PurseSheet), шторка монеты (CoinSheet).
// Спецификация: design-work/spec/Спинтрии 2026-12-04.md. Итог траты — Hint над кнопками (Пётр 4 декабря), кнопка «Потратить»; получение — «Получить N».
import { useState } from 'react';
import type { Character, SpintriaId } from '../data/types';
import { COIN_BY_ID, COIN_IDS } from '../data/spintriae';
import { coinCount, coinsNumber, numbers, total, type Coins } from '../engine/purse';
import { FieldRow, Lore, SheetActions, SheetTop, Stepper, useLongPress } from './kit';
import { AspectBadge, Group, SectionHead, aspectName } from './sheet';
import { Icon } from '../ui/icons';

/** CoinCell: основа StatusChip. Label «ЖЕЛЕЗО ×1», Value — AspectBadge s и число монет. Удержание — CoinSheet. */
function CoinCell({ c, id, onHold }: { c: Character; id: SpintriaId; onHold: () => void }) {
  const r = COIN_BY_ID[id];
  const hold = useLongPress(onHold);
  return (
    <div className="status-chip coin-cell" {...hold} aria-label={`${r.name}: ${coinCount(c, id)}`}>
      <span className="label sans-section">{r.short.toUpperCase()} ×{r.value}</span>
      <span className="value"><AspectBadge id={r.aspect} small /><span className="sans-stat tnum">{coinCount(c, id)}</span></span>
    </div>
  );
}

/** PurseGrid: группа «СПИНТРИИ» после «РАСХОДНИКИ». Сетка 3 × 2 (5 номиналов и «ВСЕГО»), «Потратить» и «Получить». */
export function PurseGrid({ c, onSpend, onGain, onCoin }: { c: Character; onSpend: () => void; onGain: () => void; onCoin: (id: SpintriaId) => void }) {
  const sum = total(c.purse);
  return (
    <Group id="inventory:Спинтрии" title="Спинтрии">
      <div className="purse-grid">
        <div className="cells">
          {COIN_IDS.map(id => <CoinCell key={id} c={c} id={id} onHold={() => onCoin(id)} />)}
          <div className="status-chip coin-cell"><span className="label sans-section">ВСЕГО</span><span className="value"><span className="sans-stat tnum">{sum}</span></span></div>
        </div>
        <div className="actions">
          <button className="button sans-button" disabled={sum === 0} onClick={onSpend}>Потратить</button>
          <button className="button sans-button primary" onClick={onGain}>Получить</button>
        </div>
      </div>
    </Group>
  );
}

const rows = (coins: Coins, set: (c: Coins) => void, max?: (id: SpintriaId) => number) => COIN_IDS.map(id => {
  const r = COIN_BY_ID[id]; const m = max ? max(id) : 99;
  return <FieldRow key={id} lead={<AspectBadge id={r.aspect} small />} label={r.name.split(' ')[0]} tone={max && m === 0 ? 'zero' : 'normal'} avail={max ? m : undefined}
    stepper={<Stepper label={r.name} value={coins[id] ?? 0} min={0} max={m} onChange={v => set({ ...coins, [id]: v })} />} />;
});

/** PurseSheet: spend — «ОТДАТЬ» из кошелька и по кнопке «Сдача» раздел «СДАЧА»; gain — 5 строк от 0. Итог — Hint над кнопками. */
export function PurseSheet({ c, mode, onClose, onApply }: { c: Character; mode: 'spend' | 'gain'; onClose: () => void; onApply: (give: Coins, take: Coins, net: number) => void }) {
  const [take, setTake] = useState<Coins>({});
  const [give, setGive] = useState<Coins>({});
  const [change, setChange] = useState(false);
  const paid = total(take), back = total(give);
  if (mode === 'gain') {
    const got = total(give);
    return (
      <div className="overlay" onClick={onClose}>
        <div className="sheet purse-sheet" role="dialog" aria-modal="true" aria-label="Получить спинтрии" onClick={e => e.stopPropagation()}>
          <SheetTop title="Получить спинтрии" subtitle={`Есть ${numbers(total(c.purse))}`} onClose={onClose} />
          <div className="body">{rows(give, setGive)}</div>
          <SheetActions actions={[
            { label: 'Отмена', onClick: onClose },
            { label: got ? `Получить ${got}` : 'Получить', kind: 'primary', disabled: coinsNumber(give) === 0, onClick: () => { onApply(give, {}, got); onClose(); } },
          ]} />
        </div>
      </div>
    );
  }
  const over = change && back > paid;
  // Hint (Figma 4 декабря): «Отдано 10 чисел.» или «Отдано 10 · сдача 1 · итог −9 чисел.»
  const hint = !paid ? undefined : change && back ? `Отдано ${paid} · сдача ${back} · итог −${numbers(paid - back)}.` : `Отдано ${numbers(paid)}.`;
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet purse-sheet" role="dialog" aria-modal="true" aria-label="Потратить числа" onClick={e => e.stopPropagation()}>
        <SheetTop title="Потратить числа" subtitle={`Есть ${numbers(total(c.purse))}`} onClose={onClose} />
        <div className="body">
          <section className="block"><SectionHead title="Отдать" />{rows(take, setTake, id => coinCount(c, id))}</section>
          {change ? <section className="block"><SectionHead title="Сдача" />{rows(give, setGive)}</section>
            : <button className="button slot sans-button" onClick={() => setChange(true)}><Icon name="ui/plus" size={20} />Сдача</button>}
        </div>
        <SheetActions warning={over ? 'Сдача больше отданного.' : undefined} hint={hint} actions={[
          { label: 'Отмена', onClick: onClose },
          { label: 'Потратить', kind: 'primary', disabled: paid === 0 || over, onClick: () => { onApply(change ? give : {}, take, -(paid - (change ? back : 0))); onClose(); } },
        ]} />
      </div>
    </div>
  );
}

/** CoinSheet: шторка монеты (удержание ячейки): Аспект и номинал, описание (лор), «Поглотить» — как в ItemSheet. */
export function CoinSheet({ c, id, onClose, onAbsorb }: { c: Character; id: SpintriaId; onClose: () => void; onAbsorb: () => void }) {
  const r = COIN_BY_ID[id];
  const n = coinCount(c, id);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet item-sheet" role="dialog" aria-modal="true" aria-label={r.name} onClick={e => e.stopPropagation()}>
        <SheetTop title={r.name} subtitle={`${aspectName(r.aspect)} ${r.value} · ${numbers(r.value)} · монет: ${n}`} onClose={onClose} />
        <div className="body"><Lore text={r.description} /></div>
        <SheetActions warning={n === 0 ? 'Монет этого номинала нет.' : undefined} actions={[
          { label: 'Поглотить', kind: 'primary', disabled: n === 0, onClick: () => { onAbsorb(); onClose(); } },
        ]} />
      </div>
    </div>
  );
}
