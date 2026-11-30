// Экран игрока: StatusBar сверху, лист в середине, TabBar снизу.
import { useCallback, useEffect, useState } from 'react';
import { useCharacter } from './store/character';
import { StatusBar, SheetHeader, StatGrid, Aspects, TabBar, type Tab } from './components/sheet';
import { RollSheet, type RollSubject } from './components/RollSheet';
import { FreeRollSheet } from './components/FreeRollSheet';
import { markOnFail, spendItemAmmo } from './engine/character';
import { spendWill } from './engine/will';
import { StatusSheet } from './components/StatusSheet';
import { AspectSheet } from './components/AspectSheet';
import { changeAspect, toBase } from './engine/aspectChange';
import { SpendSheet, type SpendStep } from './components/SpendSheet';
import { spendAspects, resetToBase } from './engine/spendAspects';
import type { AspectId } from './data/types';
import { applyStatus, applyHpArmor, type StatusKind } from './engine/status';

export function App() {
  const [c, update] = useCharacter();
  const [tab, setTab] = useState<Tab>('sheet');
  const [roll, setRoll] = useState<RollSubject | null>(null);
  const [free, setFree] = useState(false);
  const [status, setStatus] = useState<StatusKind | null>(null);
  const [aspect, setAspect] = useState<AspectId | null>(null);
  const [spendOpen, setSpendOpen] = useState<{ step: SpendStep; aspect?: AspectId } | null>(null);
  useEffect(() => {
    const m = matchMedia('(prefers-color-scheme: dark)');
    const set = () => { document.documentElement.dataset.theme = m.matches ? 'night' : 'day'; };
    set(); m.addEventListener('change', set);
    return () => m.removeEventListener('change', set);
  }, []);
  const close = useCallback(() => setRoll(null), []);
  const closeFree = useCallback(() => setFree(false), []);
  const closeStatus = useCallback(() => setStatus(null), []);
  const closeAspect = useCallback(() => setAspect(null), []);
  const closeSpend = useCallback(() => setSpendOpen(null), []);

  return (
    <div className="screen">
      <StatusBar c={c} onFreeRoll={() => setFree(true)} onStatus={setStatus} />
      <main className="screen-content">
        {tab === 'sheet' ? <>
          <SheetHeader c={c} />
          <StatGrid c={c} onStat={s => setRoll({ kind: 'stat', id: s, name: s, value: c.stats[s] * 5 })} />
          <Aspects c={c} onAspect={setAspect} onSpend={() => setSpendOpen({ step: 'pick' })} onSkill={s => setRoll({ kind: 'skill', id: s.id, name: s.name, value: c.skills[s.id] ?? 0 })} />
        </> : <p className="sans-label" style={{ color: 'var(--text-secondary)' }}>Вкладка в работе.</p>}
      </main>
      <TabBar active={tab} onTab={setTab} />
      {free && <FreeRollSheet onClose={closeFree} />}
      {aspect && <AspectSheet c={c} id={aspect} onClose={closeAspect}
        onApply={d => update(x => ({ ...x, aspects: changeAspect(x.aspects, aspect, d) }))}
        onReset={() => update(x => ({ ...x, aspects: toBase(x.aspects, aspect) }))}
        onSpend={() => { setSpendOpen({ step: 'spend', aspect }); setAspect(null); }} />}
      {spendOpen && <SpendSheet c={c} start={spendOpen} onClose={closeSpend}
        onBack={spendOpen.aspect ? () => { setAspect(spendOpen.aspect!); setSpendOpen(null); } : undefined}
        onSpend={m => update(x => spendAspects(x, m))}
        onReset={ids => update(x => ({ ...x, aspects: resetToBase(x.aspects, ids) }))} />}
      {status && <StatusSheet c={c} kind={status} onClose={closeStatus} onApply={(d, armor) => update(x => (armor ? applyHpArmor(x, d) : applyStatus(x, status, d).c))} />}
      {roll && <RollSheet c={c} subject={roll} onClose={close}
        onResult={ok => update(x => markOnFail(x, roll.id, ok))}
        onAmmo={(id, n) => update(x => spendItemAmmo(x, id, n))}
        onWill={n => update(x => spendWill(x, n).c)} />}
    </div>
  );
}
