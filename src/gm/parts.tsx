// Компоненты мастера. Имена и свойства — как в Figma «05 Экраны — мастер», секция «Компоненты мастера» (4 декабря).
import { useEffect, useState } from 'react';
import type { AspectId } from '../data/types';
import { ASPECT_IDS } from '../engine/aspects';
import { hpMax, wpMax } from '../engine/character';
import { effectTag, opposedResult, type Conflict, type ConflictPick } from '../engine/gm';
import { cardText, type InitCard as Card } from '../engine/initiative';
import { Icon } from '../ui/icons';
import { Hint, KeyValueRow, Labeled, ListRow, Segment, SheetActions, Stepper, Tag, type TagTone } from '../components/kit';
import { AspectBadge, StatusChip } from '../components/sheet';
import { STEP_TAG } from '../components/RollSheet';
import type { Step } from '../engine/roll';
import { LEVELS } from '../engine/create';
import type { Enemy, Seat } from './demo';

export type GMTab = 'table' | 'combat' | 'enemies' | 'log' | 'campaign';
const TABS: { id: GMTab; label: string; soon?: boolean }[] = [
  { id: 'table', label: 'Стол' }, { id: 'combat', label: 'Бой', soon: true }, { id: 'enemies', label: 'Противники' }, { id: 'log', label: 'Журнал' }, { id: 'campaign', label: 'Кампания' },
];

const pad = (n: number) => (n === 100 ? '100' : String(n).padStart(2, '0'));
/** Tag исхода с броском: «34 · Успех». Тон — как в журнале (StepTag). */
export const rollTag = (roll: number, s: Step): { tone: TagTone; label: string } => ({ tone: STEP_TAG[s].tone, label: `${pad(roll)} · ${STEP_TAG[s].label}` });
export const levelName = (id: string) => LEVELS.find(l => l.id === id)?.name ?? '';

/** TopTab: вкладка верхней панели, вид как у Option. hasSoon — Tag muted «Скоро». */
function TopTab({ label, selected, soon, onClick }: { label: string; selected: boolean; soon?: boolean; onClick: () => void }) {
  return <button role="tab" aria-selected={selected} className={`top-tab sans-button${selected ? ' selected' : ''}`} onClick={onClick}>
    {label}{soon && <Tag tone="muted" label="Скоро" />}
  </button>;
}

/** TopBar: кампания, вкладки, синхронизация, «Конфликты: N». */
export function TopBar({ campaign, role, tab, onTab, sync, conflicts, onConflicts }: {
  campaign: string; role: string; tab: GMTab; onTab: (t: GMTab) => void; sync: string; conflicts: number; onConflicts: () => void;
}) {
  return (
    <header className="top-bar">
      <div className="campaign"><span className="sans-stat">{campaign}</span><span className="sans-caption muted">{role}</span></div>
      <nav className="tabs" role="tablist">{TABS.map(t => <TopTab key={t.id} label={t.label} soon={t.soon} selected={t.id === tab} onClick={() => onTab(t.id)} />)}</nav>
      <span className="spacer" />
      <div className="sync"><span className="sans-caption muted">Синхронизация</span><span className="sans-label">{sync}</span></div>
      {conflicts > 0 && <button className="tag-button" onClick={onConflicts} aria-label={`Конфликты: ${conflicts}`}><Tag tone="signal" label={`Конфликты: ${conflicts}`} /></button>}
    </header>
  );
}

/** Знак Аспекта s и текущее значение (AspectNum). */
export const AspectNum = ({ id, value }: { id: AspectId; value: number }) =>
  <span className="aspect-num"><AspectBadge id={id} small /><span className="sans-value tnum">{value}</span></span>;

/** GMCharacterCard: default / conflict. Нажатие — экран персонажа. */
export function GMCharacterCard({ seat, conflicts, onOpen }: { seat: Seat; conflicts: number; onOpen: () => void }) {
  const { c, last } = seat;
  const aspects = ASPECT_IDS.filter(a => c.aspects[a].base > 0 || c.aspects[a].cur > 0);
  const tag = last && ('roll' in last ? rollTag(last.roll, last.step) : { tone: 'default' as const, label: last.tag });
  return (
    <div className={`gm-card${conflicts ? ' conflict' : ''}`} role="button" tabIndex={0} aria-label={c.name}
      onClick={onOpen} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } }}>
      <div className="head">
        <div className="who"><span className="sans-stat">{c.name}</span><span className="sans-caption muted">{[c.profession, levelName(c.level)].filter(Boolean).join(' · ')}</span></div>
        {conflicts ? <Tag tone="signal" label={`Конфликт: ${conflicts}`} /> : <span className="sans-caption muted">{seat.online ? 'в сети' : 'нет сети'}</span>}
      </div>
      <div className="chips">
        <StatusChip label="ОЗ" value={`${c.hp.cur} / ${hpMax(c)}`} danger={c.hp.cur <= 2} />
        <StatusChip label="ОВ" value={`${c.wp.cur} / ${wpMax(c)}`} />
        <StatusChip label="Душа" value={`${c.soul.whole} / 9`} danger={c.soul.whole <= 3} />
      </div>
      {aspects.length > 0 && <div className="aspect-nums">{aspects.map(a => <AspectNum key={a} id={a} value={c.aspects[a].cur} />)}</div>}
      {c.effects.length > 0 && <div className="effects">{c.effects.map(e => <Tag key={e.id} tone="default" label={effectTag(e)} />)}</div>}
      {last && <ListRow name={last.what} details={`последний бросок · ${last.at}`} meta={tag && <Tag {...tag} />} />}
    </div>
  );
}

/** InitCard: default / current. */
export const InitCard = ({ card, current }: { card: Card; current?: boolean }) =>
  <div className={`init-card${current ? ' current' : ''}${card.suit === '♥' || card.suit === '♦' ? ' red' : ''}`}>
    <span className="sans-stat">{cardText(card)}</span><span className="sans-caption muted">{card.who}</span>
  </div>;

/** EnemyCard: как GMCharacterCard без «в сети»; Spec — угроза. */
export const EnemyCard = ({ e }: { e: Enemy }) =>
  <div className="gm-card enemy">
    <div className="head"><div className="who"><span className="sans-stat">{e.name}</span><span className="sans-caption muted">{e.threat}</span></div></div>
    <div className="chips">{e.chips.map(x => <StatusChip key={x.label} label={x.label} value={x.value} />)}</div>
    <span className="sans-caption muted">{e.line}</span>
  </div>;

const d100 = () => Math.floor(Math.random() * 100) + 1;

/** OpposedRoll: «Встречный бросок» (22, «Противостояние»). Против — противник сцены или число. Бросок обеих или ввод вручную. */
export function OpposedRoll({ seeker, skill, value, mods, enemies }: {
  seeker: string; skill?: string; value: number; mods: { source: string; value: number }[]; enemies: Enemy[];
}) {
  const [mode, setMode] = useState<'enemy' | 'number'>(enemies.length ? 'enemy' : 'number');
  const opts = enemies.flatMap(e => e.skills.map(s => ({ key: `${e.id}:${s.name}`, who: e.name.replace(/ ×\d+$/, ''), name: s.name, value: s.value })));
  const [pick, setPick] = useState(opts[0]?.key);
  const [num, setNum] = useState(50);
  const [manual, setManual] = useState(false);
  const [rolls, setRolls] = useState<{ a: number; d: number } | null>(null);
  useEffect(() => setRolls(null), [skill, value, mode, pick, num]);
  const mod = mods.reduce((a, m) => a + m.value, 0);
  const aTgt = Math.max(1, Math.min(95, value + mod));
  const enemy = opts.find(o => o.key === pick);
  const dTgt = mode === 'number' ? num : enemy?.value ?? 50;
  const dWho = mode === 'number' ? 'Противник' : enemy?.who ?? 'Противник';
  const short = seeker.split(' ')[0];
  const r = rolls && opposedResult(short, dWho, rolls.a, aTgt, rolls.d, dTgt);
  return (
    <section className="opposed">
      <Labeled label="Искатель">
        <span className="sans-label">{skill ? `${short} · ${skill}` : `${short} · умение не выбрано`}</span>
        {skill && <span className="sans-caption muted">{[value, ...mods.map(m => `${m.source} ${m.value > 0 ? '+' : '−'}${Math.abs(m.value)}`)].join(', ')} → цель {aTgt}</span>}
      </Labeled>
      <Labeled label="Против">
        <Segment label="Против" value={mode} onChange={setMode} options={[{ value: 'enemy', label: 'Противник' }, { value: 'number', label: 'Число' }]} />
        {mode === 'enemy'
          ? <div className="card-content">{opts.map((o, i) => <ListRow key={o.key} name={`${o.who} · ${o.name}`} details={`цель ${o.value}`} divider={i > 0} selected={o.key === pick} role="radio" ariaChecked={o.key === pick} onClick={() => setPick(o.key)} />)}</div>
          : <Stepper label="Цель противника" value={num} min={5} max={95} step={5} onChange={setNum} />}
      </Labeled>
      {manual && <div className="manual">
        <Labeled label={short}><Stepper label={`Бросок: ${short}`} value={rolls?.a ?? 50} min={1} max={100} onChange={a => setRolls({ a, d: rolls?.d ?? 50 })} /></Labeled>
        <Labeled label={dWho}><Stepper label={`Бросок: ${dWho}`} value={rolls?.d ?? 50} min={1} max={100} onChange={d => setRolls({ a: rolls?.a ?? 50, d })} /></Labeled>
      </div>}
      {r && rolls && <>
        <div className="card-content">
          <ListRow name={`${short} · ${pad(rolls.a)}`} divider={false} meta={<Tag tone={STEP_TAG[r.a].tone} label={STEP_TAG[r.a].label} />} />
          <ListRow name={`${dWho} · ${pad(rolls.d)}`} meta={<Tag tone={STEP_TAG[r.d].tone} label={STEP_TAG[r.d].label} />} />
        </div>
        <KeyValueRow k="Итог" value={r.text} />
      </>}
      <div className="actions">
        <button className="button sans-button" disabled={!skill} onClick={() => { setManual(m => !m); if (!rolls) setRolls({ a: 50, d: 50 }); }}>Ввести вручную</button>
        <button className="button primary sans-button" disabled={!skill} onClick={() => { setManual(false); setRolls({ a: d100(), d: d100() }); }}>Бросить обе</button>
      </div>
      <Hint text="Скрытый — результат противника видит только мастер." />
    </section>
  );
}

/** ConflictSheet: панель справа. Строка — поле и два значения (ListRow selected). «Всё здесь», «Всё с сервера», «Готово». */
export function ConflictSheet({ who, since, list, onClose, onDone }: {
  who: string; since: string; list: Conflict[]; onClose: () => void; onDone: (picks: Record<string, ConflictPick>) => void;
}) {
  const [picks, setPicks] = useState<Record<string, ConflictPick>>(() => Object.fromEntries(list.map(k => [k.id, 'here'])));
  const all = (p: ConflictPick) => setPicks(Object.fromEntries(list.map(k => [k.id, p])));
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const fields = list.length === 1 ? 'поле' : list.length < 5 ? 'поля' : 'полей';
  return (
    <div className="gm-overlay" onClick={onClose}>
      <aside className="side-sheet" role="dialog" aria-label="Конфликты" onClick={e => e.stopPropagation()}>
        <div className="side-top">
          <div className="header"><span className="title sans-title">Конфликты</span>
            <button className="icon-button" aria-label="Закрыть" onClick={onClose}><Icon name="ui/close" /></button></div>
          <span className="sans-caption muted">{`${who} · ${list.length} ${fields} · правки без сети с ${since}`}</span>
        </div>
        <div className="side-body">
          {list.map(k => (
            <div key={k.id} className="conflict" role="radiogroup" aria-label={k.field}>
              <span className="sans-label">{k.field}</span>
              <div className="card-content">
                <ListRow name={`Здесь · ${k.here.value}`} details={[k.here.by, k.here.at, k.here.offline && 'без сети'].filter(Boolean).join(' · ')} divider={false}
                  role="radio" ariaChecked={picks[k.id] === 'here'} selected={picks[k.id] === 'here'} onClick={() => setPicks(p => ({ ...p, [k.id]: 'here' }))} />
                <ListRow name={`На сервере · ${k.server.value}`} details={`${k.server.by} · ${k.server.at}`}
                  role="radio" ariaChecked={picks[k.id] === 'server'} selected={picks[k.id] === 'server'} onClick={() => setPicks(p => ({ ...p, [k.id]: 'server' }))} />
              </div>
            </div>
          ))}
          <Hint text="Пока конфликт не разобран, на сервере остаётся его значение. Правка ждёт." />
        </div>
        <SheetActions tight actions={[
          { label: 'Всё здесь', onClick: () => all('here') },
          { label: 'Всё с сервера', onClick: () => all('server') },
          { label: 'Готово', kind: 'primary', onClick: () => onDone(picks) },
        ]} />
      </aside>
    </div>
  );
}
