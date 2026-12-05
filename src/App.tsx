// Экран игрока: StatusBar сверху, лист в середине, TabBar снизу.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useCharacter } from './store/character';
import { RulesContext, useMotionEffect, useSettings, useThemeEffect } from './store/settings';
import { LogContext, useLog } from './store/log';
import type { Store } from './store/db';
import { syncText, type CloudStore } from './store/cloud';
import type { Watch } from './store/supabase';
import type { Character, OwnRef } from './data/types';
import { StatusBar, SheetHeader, StatGrid, Aspects, TabBar, type Tab } from './components/sheet';
import { RollSheet, type RollSubject } from './components/RollSheet';
import { FreeRollSheet } from './components/FreeRollSheet';
import { markOnFail, spendItemAmmo } from './engine/character';
import { spendWill } from './engine/will';
import { EffectsBlock, StatusSheet } from './components/StatusSheet';
import { AspectSheet } from './components/AspectSheet';
import { changeAspect, toBase } from './engine/aspectChange';
import { MenuSheet, type MenuTarget } from './components/MenuSheet';
import { PageScreen, type Page } from './components/Pages';
import { SpendSheet, type SpendStep } from './components/SpendSheet';
import { spendAspects, resetToBase } from './engine/spendAspects';
import type { AspectId, SoulPart, SpintriaId } from './data/types';
import { SoulScreen } from './components/SoulScreen';
import { SoulPartSheet } from './components/SoulPartSheet';
import { OccultScreen } from './components/OccultScreen';
import { OccultSheet } from './components/OccultSheet';
import { Toast } from './components/kit';
import { Drum } from './ui/Drum';
import { AspectBadge } from './components/sheet';
import { LANG_BY_ID, artName } from './data/occult';
import { itemName } from './engine/occult';
import { isLost, overflowCrossed } from './engine/soul';
import { crackFor } from './engine/occult';
import { InventoryScreen, type Group } from './components/InventoryScreen';
import { CoinSheet, PurseSheet } from './components/PurseSheet';
import { absorbCoin, applyPurse, coinOf, numbers } from './engine/purse';
import { COIN_BY_ID } from './data/spintriae';
import { ItemSheet } from './components/ItemSheet';
import { BookSheet } from './components/BookSheet';
import { AddItemSheet } from './components/AddItemSheet';
import { addItems, ownGroup, removeOwnRef, updateOwnRef } from './engine/ownItems';
import { absorbItem, discardItem, finishStudy, itemKind, itemTitle, reload, setReserve, toggleEquip } from './engine/inventory';
import { ASPECT_IDS } from './engine/aspects';
import { RestSheet } from './components/RestSheet';
import { ProgressScreen } from './components/ProgressScreen';
import { EffectPicker } from './components/EffectPicker';
import { addState, removeEffect, updateEffect } from './engine/effects';
import type { Effect } from './data/types';
import { meditatePart, restChanges, rootTaint, wipeTrack, type RestMode } from './engine/rest';
import { aspectName } from './components/sheet';
import { changeCount, syncSkillArts } from './engine/progress';

/** «Трещина в Шапте»: предложный падеж частей Души. */
const PART_IN: Record<string, string> = { Хор: 'Хоре', Эреб: 'Эребе', Фет: 'Фете', Здоровье: 'Здоровье', Решимость: 'Решимости', Фост: 'Фосте', Шапт: 'Шапте', Трист: 'Тристе', Вист: 'Висте' };
type ToastState = { title: string; price: { aspect: AspectId; from: number; to: number }[]; source?: string; crack?: string; prev: Character };
import { applyStatus, applyHpArmor, type StatusKind } from './engine/status';

/** onCharacters — «Персонажи» в меню (с последним состоянием листа); onDelete — второе нажатие «Удалить персонажа». */
export function App({ initial, store, onCharacters, onDelete, email, onSignOut }: {
  initial: Character; store: Store; onCharacters?: (c: Character) => void; onDelete?: (id: string) => void; email?: string; onSignOut?: () => void;
}) {
  const [c, update, replace] = useCharacter(initial, store);
  const [log, addLog] = useLog(store, c.id);
  const { settings, setRules, setTheme, setFastRolls } = useSettings(store);
  useThemeEffect(settings.theme);
  useMotionEffect(settings.fastRolls);
  /** Правка в журнал: Аспекты «Грань 4 → 6» и прочее через «·». */
  const priceText = (p: { aspect: AspectId; from: number; to: number }[]) => p.map(x => `${aspectName(x.aspect)} ${x.from} → ${x.to}`);
  const logEdit = (what: string, parts: (string | undefined)[]) => addLog({ kind: 'edit', what, details: parts.filter(Boolean).join(' · ') || undefined });
  const [tab, setTab] = useState<Tab>('sheet');
  const [roll, setRoll] = useState<RollSubject | null>(null);
  const [free, setFree] = useState(false);
  const [status, setStatus] = useState<StatusKind | null>(null);
  const [aspect, setAspect] = useState<AspectId | null>(null);
  const [spendOpen, setSpendOpen] = useState<{ step: SpendStep; aspect?: AspectId } | null>(null);
  const [menu, setMenu] = useState(false);
  const [page, setPage] = useState<Page | null>(null);
  const [progress, setProgress] = useState(false);
  const [soulPart, setSoulPart] = useState<SoulPart | null>(null);
  const [occult, setOccult] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [itemId, setItemId] = useState<string | null>(null);
  // Спинтрии: шторка траты / получения и шторка монеты (удержание ячейки).
  const [purse, setPurse] = useState<'spend' | 'gain' | null>(null);
  const [coin, setCoin] = useState<SpintriaId | null>(null);
  const [addTo, setAddTo] = useState<Group | null>(null);
  const [editOwn, setEditOwn] = useState<OwnRef | null>(null);
  const [effectOpen, setEffectOpen] = useState<{ effect?: Effect; from?: StatusKind } | null>(null);
  const [restOpen, setRestOpen] = useState<RestMode | null>(null);
  const [notice, setNotice] = useState<{ title: string; prev: Character } | null>(null);
  // Живая связь (С2): правка мастера приходит сразу и пишется на телефон; «Отменить» здесь нет — значение мастера сильнее.
  const watch = (store as CloudStore & { watch?: Watch }).watch;
  const latest = useRef(c); latest.current = c;
  useEffect(() => {
    if (!watch || !c.campaignId) return;
    return watch(latest.current, next => {
      if (next.updatedAt <= latest.current.updatedAt) return;
      store.put(next).catch(() => {}); replace(next); setMasterNote(true);
    });
  }, [watch, c.id, c.campaignId, store, replace]);
  const [masterNote, setMasterNote] = useState(false);
  useEffect(() => { if (!masterNote) return; const id = setTimeout(() => setMasterNote(false), 5000); return () => clearTimeout(id); }, [masterNote]);
  // Синхронизация в Настройках: время последней отправки на сервер или очередь без сети.
  const [sync, setSync] = useState<string>();
  useEffect(() => {
    if (page !== 'settings' || !('syncState' in store)) return;
    let on = true;
    (store as CloudStore).syncState().then(s => { if (on) setSync(syncText(s)); }).catch(() => {});
    return () => { on = false; };
  }, [page, store, c.updatedAt]);
  useEffect(() => { if (!notice) return; const id = setTimeout(() => setNotice(null), 5000); return () => clearTimeout(id); }, [notice]);
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(null), 5000); return () => clearTimeout(id); }, [toast]);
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
  }, [tab, page, progress]);
  const pick = (t: MenuTarget) => { setMenu(false); if (t === 'rest') setRestOpen('sleep'); else if (t === 'characters') onCharacters?.(c); else openPage(t); };
  const close = useCallback(() => setRoll(null), []);
  // Проверки Души конца вылазки (Медитация, укоренение): после проверки части «Готово» возвращает в «Отдых».
  const backToRest = useRef(false);
  const endCheck = roll?.kind === 'soul' && (!!roll.meditation || !!roll.root);
  // Перенасыщение (усложнённые): Аспект перешёл через 12 — бросок Души, провал — трещина. Несколько Аспектов — по очереди.
  const prevAspects = useRef(c.aspects);
  const [overflowQueue, setOverflowQueue] = useState<AspectId[]>([]);
  useEffect(() => {
    const crossed = settings.rules === 'advanced' ? overflowCrossed(prevAspects.current, c.aspects) : [];
    prevAspects.current = c.aspects;
    if (crossed.length) setOverflowQueue(q => [...q, ...crossed.filter(a => !q.includes(a))]);
  }, [c.aspects, settings.rules]);
  useEffect(() => {
    if (roll || !overflowQueue.length) return;
    const a = overflowQueue[0];
    setOverflowQueue(q => q.slice(1));
    setRoll({ kind: 'soul', id: 'soul', name: `Перенасыщение: ${aspectName(a)}`, value: c.soul.whole * 10, overflow: a });
  }, [roll, overflowQueue, c.soul.whole]);
  const closeFree = useCallback(() => setFree(false), []);
  const closeStatus = useCallback(() => setStatus(null), []);
  const closeAspect = useCallback(() => setAspect(null), []);
  const closeSpend = useCallback(() => setSpendOpen(null), []);
  const closeMenu = useCallback(() => setMenu(false), []);
  const closeSoulPart = useCallback(() => setSoulPart(null), []);
  const closeOccult = useCallback(() => setOccult(null), []);
  const closeItem = useCallback(() => setItemId(null), []);
  const closeAdd = useCallback(() => setAddTo(null), []);
  const closeRest = useCallback(() => setRestOpen(null), []);
  const occultSk = occult ? c.occult.find(s => s.skillId === occult) : undefined;
  const item = itemId ? c.items.find(i => i.id === itemId) : undefined;

  if (page) return <PageScreen key={page} page={page} c={c} log={log} onBack={back}
    settings={{ settings, onRules: setRules, onTheme: setTheme, onFastRolls: setFastRolls,
      onDelete: () => onDelete?.(c.id), email, onSignOut, sync }} />;
  if (progress) return <ProgressScreen c={c} onBack={() => { restore.current = true; setProgress(false); }}
    onSave={next => { logEdit('Прокачка', [`Правок: ${changeCount(c, next)}`]); update(() => syncSkillArts(next)); }} />;

  return (
    <RulesContext.Provider value={settings.rules}>
    <LogContext.Provider value={addLog}>
    <div className="screen">
      <StatusBar c={c} onFreeRoll={() => setFree(true)} onStatus={setStatus} onSoul={() => toTab('soul')} />
      <main className="screen-content" ref={content}>
        {tab === 'sheet' ? <>
          <SheetHeader c={c} onMenu={() => setMenu(true)} onEdit={() => { saved.current = content.current?.scrollTop ?? 0; setProgress(true); }} />
          <StatGrid c={c} onStat={s => setRoll({ kind: 'stat', id: s, name: s, value: c.stats[s] * 5 })} />
          <EffectsBlock c={c} onEffect={e => setEffectOpen({ effect: e })} fold />
          <Aspects c={c} onAspect={setAspect} onSpend={() => setSpendOpen({ step: 'pick' })} onSkill={s => setRoll({ kind: 'skill', id: s.id, name: s.name, value: c.skills[s.id] ?? 0 })} />
        </> : tab === 'soul' ? <SoulScreen c={c} onPart={setSoulPart} onCheck={() => setRoll({ kind: 'soul', id: 'soul', name: 'Проверка Души', value: c.soul.whole * 10 })} />
        : tab === 'occult' ? <OccultScreen c={c}
          onArt={id => setRoll({ kind: 'art', id, name: artName(id), value: c.arts[id] ?? 0 })}
          onSkill={sk => setOccult(sk.skillId)}
          onLanguage={id => setRoll({ kind: 'skill', id, name: LANG_BY_ID[id]?.name ?? id, value: c.languages.find(l => l.id === id)?.pct ?? 0 })} />
        : <InventoryScreen c={c} onItem={i => setItemId(i.id)} onAdd={setAddTo} onPurse={setPurse} onCoin={setCoin} />}
      </main>
      <TabBar active={tab} onTab={toTab} />
      {menu && <MenuSheet onClose={closeMenu} onPick={pick} ready={['rest', 'log', 'characters', 'settings']} />}
      {free && <FreeRollSheet onClose={closeFree} />}
      {aspect && <AspectSheet c={c} id={aspect} onClose={closeAspect}
        onApply={d => update(x => ({ ...x, aspects: changeAspect(x.aspects, aspect, d) }))}
        onReset={() => update(x => ({ ...x, aspects: toBase(x.aspects, aspect) }))}
        onSpend={() => { setSpendOpen({ step: 'spend', aspect }); setAspect(null); }} />}
      {spendOpen && <SpendSheet c={c} start={spendOpen} onClose={closeSpend}
        onBack={spendOpen.aspect ? () => { setAspect(spendOpen.aspect!); setSpendOpen(null); } : undefined}
        onSpend={m => update(x => spendAspects(x, m))}
        onReset={ids => update(x => ({ ...x, aspects: resetToBase(x.aspects, ids) }))} />}
      {status && <StatusSheet c={c} kind={status} onClose={closeStatus} onEffect={e => { setEffectOpen({ effect: e, from: status }); setStatus(null); }} onApply={(d, armor) => update(x => (armor ? applyHpArmor(x, d) : applyStatus(x, status, d).c))} />}
      {roll && <RollSheet c={c} subject={roll} onClose={endCheck ? () => { setRoll(null); if (backToRest.current) setRestOpen('end'); } : close}
        onBack={endCheck ? () => { setRoll(null); setRestOpen('end'); } : undefined}
        onResult={ok => {
          if (roll.kind === 'skill') update(x => markOnFail(x, roll.id, ok));
          if (roll.kind === 'soul' && roll.overflow && !ok) { const a = roll.overflow; update(x => crackFor(x, a, settings.rules).c); }
          // Медитация за часть: успех — трещины части стёрты, провал — часть сброшена. Общая дорожка: трещины стёрты, провал — часть выбирает игрок на экране Души.
          // Укоренение Порчи: провал — часть сброшена, последствие — Недуг Порчи. После проверки части — назад в «Отдых».
          if (roll.kind === 'soul' && (roll.meditation || roll.root)) {
            const prev = c; const part = roll.part;
            backToRest.current = !!part;
            if (part) update(x => (roll.root ? rootTaint(x, part, ok) : meditatePart(x, part, ok)));
            else { update(x => wipeTrack(x)); if (!ok) { toTab('soul'); setNotice({ title: 'Выберите часть Души для сброса', prev }); } }
            if (part && !ok) setNotice({ title: `Часть сброшена: ${part}`, prev });
          }
        }}
        onAmmo={(id, n) => update(x => spendItemAmmo(x, id, n))}
        onWill={n => update(x => spendWill(x, n).c)} />}
      {occultSk && <OccultSheet c={c} sk={occultSk} onClose={closeOccult}
        onArt={art => update(x => ({ ...x, occult: x.occult.map(s => (s.skillId === occultSk.skillId ? { ...s, art } : s)) }))}
        onOppose={(art, cons) => { setOccult(null); setRoll({ kind: 'art', id: art, name: artName(art), value: c.arts[art] ?? 0, consonant: cons }); }}
        onCast={(r, info) => {
          const prev = c;
          update(() => r.c);
          setOccult(null);
          const crack = r.part ? (isLost(r.c, r.part) && !isLost(prev, r.part) ? `Часть сброшена: ${r.part}` : `Трещина в ${PART_IN[r.part] ?? r.part}`) : undefined;
          const names = info.sources.map(id => { const k = coinOf(id); if (k) return `${COIN_BY_ID[k].name} −1`; const i = prev.items.find(x => x.id === id); return i ? `${itemName(i)} −1` : undefined; }).filter(Boolean);
          setToast({ title: info.title, price: [{ aspect: info.aspect, from: r.from, to: r.to }], source: names.join(', ') || undefined, crack, prev });
          logEdit(info.title, [...priceText([{ aspect: info.aspect, from: r.from, to: r.to }]), names.join(', ') || undefined, crack]);
        }} />}
      {purse && <PurseSheet c={c} mode={purse} onClose={() => setPurse(null)}
        onApply={(give, take, net) => {
          const prev = c; update(x => applyPurse(x, give, take));
          const title = net < 0 ? `Потрачено ${numbers(-net)}` : net > 0 ? `Получено ${numbers(net)}` : 'Спинтрии: обмен';
          setNotice({ title, prev });
          logEdit('Спинтрии', [`${net > 0 ? '+' : net < 0 ? '−' : ''}${numbers(Math.abs(net))}`]);
        }} />}
      {coin && <CoinSheet c={c} id={coin} onClose={() => setCoin(null)}
        onAbsorb={() => {
          const prev = c; const next = absorbCoin(c, coin); const a = COIN_BY_ID[coin].aspect;
          update(() => next);
          const price = [{ aspect: a, from: prev.aspects[a].cur, to: next.aspects[a].cur }];
          setToast({ title: `Поглощено: ${COIN_BY_ID[coin].name}`, price, prev });
          logEdit(`Поглощено: ${COIN_BY_ID[coin].name}`, priceText(price));
        }} />}
      {item && itemKind(item) !== 'book' && <ItemSheet c={c} item={item} onClose={closeItem}
        onAbsorb={() => {
          const prev = c; const next = absorbItem(c, item.id);
          update(() => next);
          const price = ASPECT_IDS.filter(a => next.aspects[a].cur !== prev.aspects[a].cur).map(a => ({ aspect: a, from: prev.aspects[a].cur, to: next.aspects[a].cur }));
          setToast({ title: `Поглощено: ${itemTitle(item)}`, price, prev });
          logEdit(`Поглощено: ${itemTitle(item)}`, priceText(price));
        }}
        onDiscard={one => update(x => discardItem(x, item.id, one))}
        onReload={() => update(x => reload(x, item.id))}
        onReserve={n => update(x => setReserve(x, item.id, n))}
        onEquip={() => update(x => toggleEquip(x, item.id))}
        onEdit={c.ownRefs?.find(r => r.id === item.refId) ? () => { setEditOwn(c.ownRefs!.find(r => r.id === item.refId)!); setItemId(null); } : undefined} />}
      {item && itemKind(item) === 'book' && <BookSheet c={c} item={item} onClose={closeItem}
        onPay={r => update(() => r.c)}
        onFinish={(ok, lang, art) => update(x => finishStudy(x, item.id, ok, lang, art, settings.rules))} />}
      {addTo && <AddItemSheet c={c} group={addTo} onClose={closeAdd} onAdd={items => update(x => addItems(x, items))} />}
      {editOwn && <AddItemSheet c={c} group={ownGroup(editOwn) as Group} edit={editOwn} onClose={() => setEditOwn(null)} onAdd={() => {}}
        onSaveRef={r => update(x => updateOwnRef(x, r))} onRemoveRef={id => update(x => removeOwnRef(x, id))} />}
      {effectOpen && <EffectPicker key={effectOpen.effect?.id ?? 'new'} effect={effectOpen.effect} onClose={() => setEffectOpen(null)}
        onBack={effectOpen.from ? () => { setStatus(effectOpen.from!); setEffectOpen(null); } : undefined}
        onSave={e => {
          if (c.effects.some(y => y.id === e.id)) return update(x => updateEffect(x, e));
          const prev = c; const r = addState(c, e);
          update(() => r.c);
          if (r.stepped) setNotice({ title: `Ступень выше: ${r.stepped}`, prev });
        }}
        onRemove={id => update(x => removeEffect(x, id))} />}
      {restOpen && <RestSheet c={c} initial={restOpen} onClose={closeRest}
        onApply={(next, mode) => { logEdit(mode === 'sleep' ? 'Сон' : 'Конец вылазки', restChanges(c, next).map(r => r.aspect ? `${aspectName(r.aspect)} ${r.from} → ${r.to}` : r.from !== undefined ? `${r.label} ${r.from} → ${r.to}` : r.label)); update(() => next); }}
        onCheck={k => { setRestOpen(null); backToRest.current = false; setRoll({ kind: 'soul', id: 'soul', name: k.kind === 'root' ? `Укоренение · ${k.part}` : k.part ? `Медитация · ${k.part}` : 'Медитация', value: c.soul.whole * 10, meditation: k.kind === 'meditation', root: k.kind === 'root', part: k.part }); }} />}
      {masterNote && !notice && !toast && <div className="toast" role="status"><div className="info"><span className="title sans-label">Изменено мастером</span></div></div>}
      {notice && !toast && <Toast title={notice.title} price={null} onUndo={() => { const p = notice.prev; update(() => p); setNotice(null); }} />}
      {toast && <Toast title={toast.title} price={<>{toast.price.map(p => <span key={p.aspect} className="price"><AspectBadge id={p.aspect} small /><span className="sans-value tnum">{p.from} → <Drum from={p.from} value={p.to} /></span></span>)}</>}
        source={toast.source} crack={toast.crack} onUndo={() => { const p = toast.prev; update(() => p); logEdit(`Отменено: ${toast.title}`, []); setToast(null); }} />}
      {soulPart && <SoulPartSheet c={c} part={soulPart} onClose={closeSoulPart} onApply={update} onWill={n => update(x => spendWill(x, n).c)} />}
    </div>
    </LogContext.Provider>
    </RulesContext.Provider>
  );
}
