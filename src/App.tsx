// Экран игрока: StatusBar сверху, лист в середине, TabBar снизу.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useCharacter } from './store/character';
import type { Store } from './store/db';
import type { Character } from './data/types';
import { StatusBar, SheetHeader, StatGrid, Aspects, TabBar, type Tab } from './components/sheet';
import { RollSheet, type RollSubject } from './components/RollSheet';
import { FreeRollSheet } from './components/FreeRollSheet';
import { markOnFail, spendItemAmmo } from './engine/character';
import { spendWill } from './engine/will';
import { StatusSheet } from './components/StatusSheet';
import { AspectSheet } from './components/AspectSheet';
import { changeAspect, toBase } from './engine/aspectChange';
import { MenuSheet, type MenuTarget } from './components/MenuSheet';
import { PageScreen, type Page } from './components/Pages';
import { SpendSheet, type SpendStep } from './components/SpendSheet';
import { spendAspects, resetToBase } from './engine/spendAspects';
import type { AspectId, SoulPart } from './data/types';
import { SoulScreen } from './components/SoulScreen';
import { SoulPartSheet } from './components/SoulPartSheet';
import { applyStatus, applyHpArmor, type StatusKind } from './engine/status';

export function App({ initial, store }: { initial: Character; store: Store }) {
  const [c, update] = useCharacter(initial, store);
  const [tab, setTab] = useState<Tab>('sheet');
  const [roll, setRoll] = useState<RollSubject | null>(null);
  const [free, setFree] = useState(false);
  const [status, setStatus] = useState<StatusKind | null>(null);
  const [aspect, setAspect] = useState<AspectId | null>(null);
  const [spendOpen, setSpendOpen] = useState<{ step: SpendStep; aspect?: AspectId } | null>(null);
  const [menu, setMenu] = useState(false);
  const [page, setPage] = useState<Page | null>(null);
  const [soulPart, setSoulPart] = useState<SoulPart | null>(null);
  // Прокрутка (Экраны, 27 ноября): новый экран — с начала; «←» возвращает прежнюю позицию.
  const content = useRef<HTMLElement>(null);
  const saved = useRef(0);
  const restore = useRef(false);
  const toTab = (t: Tab) => { if (t !== tab) { setTab(t); restore.current = false; saved.current = 0; } };
  const openPage = (p: Page) => { saved.current = content.current?.scrollTop ?? 0; setPage(p); };
  const back = () => { restore.current = true; setPage(null); };
  useLayoutEffect(() => {
    if (!content.current) return;
    content.current.scrollTop = restore.current ? saved.current : 0;
    restore.current = false;
  }, [tab, page]);
  const pick = (t: MenuTarget) => { setMenu(false); if (t !== 'rest') openPage(t); };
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
  const closeMenu = useCallback(() => setMenu(false), []);
  const closeSoulPart = useCallback(() => setSoulPart(null), []);

  if (page) return <PageScreen page={page} c={c} onBack={back} />;

  return (
    <div className="screen">
      <StatusBar c={c} onFreeRoll={() => setFree(true)} onStatus={setStatus} onSoul={() => toTab('soul')} />
      <main className="screen-content" ref={content}>
        {tab === 'sheet' ? <>
          <SheetHeader c={c} onMenu={() => setMenu(true)} />
          <StatGrid c={c} onStat={s => setRoll({ kind: 'stat', id: s, name: s, value: c.stats[s] * 5 })} />
          <Aspects c={c} onAspect={setAspect} onSpend={() => setSpendOpen({ step: 'pick' })} onSkill={s => setRoll({ kind: 'skill', id: s.id, name: s.name, value: c.skills[s.id] ?? 0 })} />
        </> : tab === 'soul' ? <SoulScreen c={c} onPart={setSoulPart} onCheck={() => setRoll({ kind: 'soul', id: 'soul', name: 'Проверка Души', value: c.soul.whole * 10 })} />
        : <p className="sans-label" style={{ color: 'var(--text-secondary)' }}>Вкладка в работе.</p>}
      </main>
      <TabBar active={tab} onTab={toTab} />
      {menu && <MenuSheet onClose={closeMenu} onPick={pick} ready={['log', 'characters', 'settings']} />}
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
        onResult={ok => { if (roll.kind === 'skill') update(x => markOnFail(x, roll.id, ok)); }}
        onAmmo={(id, n) => update(x => spendItemAmmo(x, id, n))}
        onWill={n => update(x => spendWill(x, n).c)} />}
      {soulPart && <SoulPartSheet c={c} part={soulPart} onClose={closeSoulPart} onApply={update} onWill={n => update(x => spendWill(x, n).c)} />}
    </div>
  );
}
