// Создание персонажа (Create / *, 8 шагов): PageHeader с ролью «N / 8» и StepBar, Content шага, ActionBar «Назад» / «Далее» с Warning.
// Экраны → «Экраны Create / * / 375»; логика — engine/create.ts.
import { Drum } from '../ui/Drum';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { AspectId, Character, LevelId, Stat } from '../data/types';
import { ART_NAME, LANG_BY_ID, LANG_KIND, OCCULT_BY_ID, artName } from '../data/occult';
import { SKILL_BY_ID } from '../data/skills';
import { TEMPTATIONS } from '../data/temptations';
import { STATS, hpMax } from '../engine/character';
import { ASPECT_IDS } from '../engine/aspects';
import {
  ARCHETYPES, ART_SPREADS, EXTRA_LANG, LANG_VALUES, LEVELS, MANUAL_START, OTHER_LANG, SKILL_BASE, SKILL_POOL, STAT_SUM, STEPS, STEP_TITLES,
  aliensOf, artPool, aspectLayout, bumpTier, buildCharacter, firstLeft, langsOf, occultChoices, occultCount, plural, poolLeft, randomStats,
  resetFromLevel, restOf, secondAllowed, skillArt, statTotal, statsFrom, stepWarning, swap, type CreateState, type LangSlot, type StatMethod,
  switchStatMethod,
} from '../engine/create';
import { useScrollTopOn, Hint, Labeled, Lore, ActionBar, KeyValueRow, ListRow, Message, PageHeader, Segment, SheetActions, SheetTop, Stepper, ValueText } from './kit';
import { AspectBadge, SectionHead, aspectName, sheetSkills } from './sheet';
import { OccultRow } from './OccultScreen';
import { artInfo, langInfo, occultInfo, skillInfo, useInfo } from './InfoSheet';
import { FormSheet } from './ProgressScreen';
import { Icon } from '../ui/icons';

const STAT_NAME: Record<Stat, string> = { СИЛ: 'Сила', ТЕЛ: 'Телосложение', ЛОВ: 'Ловкость', ИНТ: 'Интеллект', ВОЛ: 'Воля', ХАР: 'Харизма' };
const METHODS: { value: StatMethod; label: string }[] = [{ value: 'manual', label: 'Вручную' }, { value: 'archetype', label: 'Типаж' }, { value: 'random', label: 'Случайно' }];
const MAX_BONDS = 4;
/** Values (Segment type=arts): значения не из раскладки — disabled. */
const ART_VALUES = [60, 40, 20];

export function CreateScreen({ id, initial, onChange, onExit, onCreate }: {
  id: string; initial: CreateState; onChange: (s: CreateState) => void; onExit: () => void; onCreate: (s: CreateState) => void;
}) {
  const [s, set] = useState(initial);
  // Черновик сохраняется после каждой правки (не при открытии).
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } onChange(s); }, [s]); // eslint-disable-line react-hooks/exhaustive-deps
  const step = s.step;
  const warning = step < STEPS ? stepWarning(s, step) : undefined;
  const go = (n: number) => set(x => ({ ...x, step: n }));
  // Ошибка не раньше ввода (аудит текстов, Т3): пустой шаг 1 без Warning, «Далее» неактивна.
  const pristine = step === 1 && !s.name && !s.profession && !s.temptation && !s.level;
  const draft = buildCharacter(id, s, true);
  const body = step === 1 ? <Basis s={s} set={set} />
    : step === 2 ? <Stats s={s} set={set} />
    : step === 3 ? <AspectsStep s={s} set={set} />
    : step === 4 ? <SkillsStep s={s} set={set} />
    : step === 5 ? <ArtsStep s={s} set={set} draft={draft} />
    : step === 6 ? <LangsStep s={s} set={set} />
    : step === 7 ? <BondsStep s={s} set={set} />
    : <Summary s={s} c={draft} />;
  return (
    <div className="screen create-screen">
      <PageHeader title={STEP_TITLES[step - 1]} role={`${step} / ${STEPS}`} steps={{ step, total: STEPS }} onBack={onExit} />
      {body}
      <ActionBar count={0} warning={pristine ? undefined : warning} onReset={() => go(step - 1)} onSave={() => (step === STEPS ? onCreate(s) : go(step + 1))}
        labels={{ reset: 'Назад', save: step === STEPS ? 'Создать' : 'Далее', resetDisabled: step === 1, saveDisabled: !!warning }} />
    </div>
  );
}

type StepProps = { s: CreateState; set: (f: (s: CreateState) => CreateState) => void };
const Content = ({ children }: { children: ReactNode }) => <main className="screen-content">{children}</main>;
const Caption = ({ text }: { text: string }) => <span className="sans-caption muted">{text}</span>;
function Block({ title, children, tight }: { title: string; children: ReactNode; tight?: boolean }) {
  return <section className={`stack${tight ? ' tight' : ''}`}><SectionHead title={title} />{children}</section>;
}
function Group({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return <section className="group"><SectionHead title={title} action={action} /><div className="card-content">{children}</div></section>;
}
const plusButton = (label: string, onClick: () => void, disabled?: boolean) =>
  <button className="icon-button head-action" aria-label={`Добавить: ${label}`} disabled={disabled} onClick={onClick}><Icon name="ui/plus" /></button>;
const pct = (v: number) => <ValueText value={`${v}%`} muted={v === 0} />;

// ——— Шаг 1. Основа.
function Basis({ s, set }: StepProps) {
  const [open, setOpen] = useState(false);
  const level = LEVELS.find(l => l.id === s.level);
  return <Content>
    <label className="input-field"><input value={s.name} aria-label="Имя" onChange={e => { const v = e.target.value; set(x => ({ ...x, name: v })); }} /><span className="helper sans-caption">Имя</span></label>
    <label className="input-field"><input value={s.profession} aria-label="Профессия" onChange={e => { const v = e.target.value; set(x => ({ ...x, profession: v })); }} /><span className="helper sans-caption">Профессия</span></label>
    <label className="input-field pick"><input className="readonly" readOnly value={s.temptation} aria-label="Соблазн" onClick={() => setOpen(true)} /><span className="helper sans-caption">Соблазн</span><span className="arrow" aria-hidden="true"><Icon name="ui/arrow-forward" /></span></label>
    <section className="stack">
      <Labeled label="Уровень"><Segment label="Уровень" value={(s.level ?? '') as LevelId} options={LEVELS.map(l => ({ value: l.id, label: l.name }))}
        onChange={v => set(x => (x.level === v ? x : resetFromLevel(x, v)))} /></Labeled>
      {level ? <><Hint text={`Сумма Аспектов ${level.sum}.`} /><Lore text={level.note} /></> : <Caption text={`Уровень задаёт сумму Аспектов: ${LEVELS.map(l => l.sum).join(', ')}.`} />}
    </section>
    {open && <TemptationSheet value={s.temptation} onClose={() => setOpen(false)} onPick={t => set(x => ({ ...x, temptation: t }))} />}
  </Content>;
}

/** TemptationSheet: 8 TemptationRow, описание выбранного, «Отмена» / «Выбрать». */
export function TemptationSheet({ value, onClose, onPick }: { value: string; onClose: () => void; onPick: (t: string) => void }) {
  const [sel, setSel] = useState(value);
  useEscape(onClose);
  const note = TEMPTATIONS.find(t => t.name === sel)?.note;
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet temptation-sheet" role="dialog" aria-modal="true" aria-label="Соблазн" onClick={e => e.stopPropagation()}>
        <SheetTop title="Соблазн" onClose={onClose} />
        <div className="list">
          <div className="items" role="radiogroup" aria-label="Соблазн">
            {TEMPTATIONS.map(t => <button key={t.name} role="radio" aria-checked={sel === t.name} className={`temptation-row${sel === t.name ? ' selected' : ''}`} onClick={() => setSel(t.name)}>
              <span className="label sans-label">{t.name}</span>
              <span className="signs">{t.aspects.map(a => <AspectBadge key={a} id={a} small />)}</span>
            </button>)}
          </div>
          {note && <div className="note"><Lore text={note} /></div>}
        </div>
        <SheetActions tight actions={[{ label: 'Отмена', onClick: onClose }, { label: 'Выбрать', kind: 'primary', disabled: !sel, onClick: () => { onPick(sel); onClose(); } }]} />
      </div>
    </div>
  );
}

// ——— Шаг 2. Характеристики.
function Stats({ s, set }: StepProps) {
  const [sel, setSel] = useState<Stat | null>(null);
  const stats = s.stats ?? (s.statMethod === 'manual' ? MANUAL_START : undefined);
  const method = (m: StatMethod) => { setSel(null); set(x => switchStatMethod(x, m)); };
  const tap = (k: Stat) => {
    if (!sel) return setSel(k);
    if (sel !== k) set(x => ({ ...x, stats: swap(x.stats!, sel, k) }));
    setSel(null);
  };
  const rows = (fixed: boolean) => <Group title="Характеристики">
    {STATS.map((k, i) => <ListRow key={k} control name={STAT_NAME[k]} divider={i > 0}
      meta={<Stepper label={STAT_NAME[k]} value={stats?.[k] ?? 0} min={fixed ? stats?.[k] ?? 0 : 3} max={fixed ? stats?.[k] ?? 0 : 18}
        onChange={v => set(x => ({ ...x, stats: { ...(x.stats ?? MANUAL_START), [k]: v } }))} />} />)}
  </Group>;
  return <Content>
    <Segment label="Способ" value={s.statMethod} options={METHODS} onChange={method} />
    {s.statMethod === 'manual' && <>
      <div className="left"><span className="label sans-label">Осталось очков</span><span className="sans-value tnum"><Drum value={STAT_SUM - statTotal(stats!)} /></span></div>
      {rows(false)}
    </>}
    {s.statMethod === 'archetype' && <>
      <div className="stack tight" role="radiogroup" aria-label="Типаж">
        {ARCHETYPES.map((a, i) => <button key={a.name} role="radio" aria-checked={s.archetype === i} className={`temptation-row${s.archetype === i ? ' selected' : ''}`}
          onClick={() => { setSel(null); set(x => ({ ...x, archetype: i, stats: statsFrom(a.values) })); }}>
          <span className="label sans-label">{a.name} · {a.values.join(' ')}</span>
        </button>)}
      </div>
      {stats && <section className="stack">
        <div className="cells">
          {STATS.map(k => <button key={k} className={`stat-cell${sel === k ? ' selected' : ''}`} aria-pressed={sel === k} onClick={() => tap(k)}>
            <span className="label sans-section">{k}</span>
            <span className="values sans-stat tnum"><Drum value={stats[k]} /><Drum className="pct" value={`${stats[k] * 5}%`} /></span>
          </button>)}
        </div>
        <Caption text="Нажмите две характеристики, чтобы поменять значения местами." />
      </section>}
    </>}
    {s.statMethod === 'random' && <>
      <section className="stack">
        <button className="button sans-button" onClick={() => set(x => ({ ...x, stats: randomStats() }))}><Icon name="ui/die" size={20} />Распределить случайно</button>
        <Caption text="Приложение раскладывает 72 очка случайно, от 3 до 18 на характеристику. Чтобы поправить, выберите «Вручную»." />
      </section>
      {stats && rows(true)}
    </>}
    {stats && <Derived stats={stats} />}
  </Content>;
}

function Derived({ stats }: { stats: Record<Stat, number> }) {
  return <Block title="Производные">
    <KeyValueRow k="ОЗ" value={`${hpMax({ stats })} · (СИЛ + ТЕЛ) / 2`} />
    <KeyValueRow k="ОВ" value={`${stats['ВОЛ']} · Воля`} />
    <KeyValueRow k="Душа" value="9 частей" />
  </Block>;
}

// ——— Шаг 3. Аспекты.
function AspectsStep({ s, set }: StepProps) {
  const [sel, setSel] = useState<AspectId | null>(null);
  const level = s.level ?? 'novice';
  const pick = (lead?: AspectId, second?: AspectId) => {
    setSel(null);
    set(x => ({ ...x, lead, second, aspects: lead && second ? aspectLayout(level, lead, second) : undefined }));
  };
  const onLead = (a: AspectId) => { const second = s.second && secondAllowed(a, s.second) ? s.second : undefined; pick(a, second); };
  const tap = (a: AspectId) => {
    if (!sel) return setSel(a);
    if (sel !== a) set(x => ({ ...x, aspects: swap(x.aspects!, sel, a) }));
    setSel(null);
  };
  const picks = (value: AspectId | undefined, onPick: (a: AspectId) => void, disabled: (a: AspectId) => boolean, label: string) =>
    <div className="picker" role="radiogroup" aria-label={label}>
      {ASPECT_IDS.map(a => <button key={a} role="radio" aria-checked={value === a} aria-label={aspectName(a)} disabled={disabled(a)}
        className={`aspect-pick${value === a ? ' selected' : ''}`} onClick={() => onPick(a)}><AspectBadge id={a} /></button>)}
    </div>;
  const aliens = s.lead && s.second ? aliensOf(s.lead, s.second) : [];
  return <Content>
    <Block title="Ведущий">{picks(s.lead, onLead, () => false, 'Ведущий')}</Block>
    <Block title="Вторичный">{picks(s.second, a => pick(s.lead, a), a => !s.lead || !secondAllowed(s.lead, a), 'Вторичный')}</Block>
    <Caption text={s.lead ? `Вторичный не может быть Ведущим или контрарным ему.` : 'Сначала выберите Ведущий.'} />
    {s.lead && s.second && s.aspects && <>
      <Caption text={`Ведущий — ${aspectName(s.lead)} ${s.aspects[s.lead]}, вторичный — ${aspectName(s.second)} ${s.aspects[s.second]}. ${aliens.length > 1 ? 'Чуждые' : 'Чуждый'} — ${aliens.map(aspectName).join(' и ')}, 0.`} />
      <Block title="Остальные">
        <div className="cells">
          {restOf(s.lead, s.second).map(a => <button key={a} className={`stat-cell${sel === a ? ' selected' : ''}`} aria-pressed={sel === a} onClick={() => tap(a)}>
            <span className="label sans-section">{aspectName(a)}</span><span className="values sans-stat tnum"><Drum value={s.aspects![a]} /></span>
          </button>)}
        </div>
        <Caption text="Нажмите два Аспекта, чтобы поменять значения." />
      </Block>
    </>}
  </Content>;
}

// ——— Шаг 4. Умения.
/** Выбранное значение запаса: своё, если ещё осталось; иначе наибольшее с остатком. */
function usePoolPick(left: Map<number, number>) {
  const [pick, setPick] = useState<number | undefined>(undefined);
  const value = pick !== undefined && (left.get(pick) ?? 0) > 0 ? pick : firstLeft(left);
  return [value, setPick] as const;
}
const leftText = (left: Map<number, number>, value: number | undefined, words: [string, string, string], done: string) => {
  const n = value === undefined ? 0 : left.get(value) ?? 0;
  return n > 0 ? `Осталось ${n} ${plural(n, words)} по ${value}%.` : done;
};

function SkillsStep({ s, set }: StepProps) {
  const show = useInfo();
  const pool = SKILL_POOL[s.level ?? 'novice'];
  const left = poolLeft(pool, s.skills);
  const [value, setPick] = usePoolPick(left);
  const [typing, setTyping] = useState<string | null>(null);
  const assign = (id: string, type?: string) => set(x => ({ ...x, skills: { ...x.skills, [id]: value! }, skillTypes: type ? { ...x.skillTypes, [id]: type } : x.skillTypes }));
  const tap = (id: string) => {
    if (s.skills[id] !== undefined) {
      return set(x => { const skills = { ...x.skills }; delete skills[id]; const skillTypes = { ...x.skillTypes }; delete skillTypes[id]; return { ...x, skills, skillTypes }; });
    }
    if (value === undefined) return;
    if (SKILL_BY_ID[id]?.typed) setTyping(id); else assign(id);
  };
  return <>
    <div className="pool">
      <Segment label="Запас" value={value ?? 0} onChange={setPick} options={pool.map(([v]) => ({ value: v, label: `${v}%`, disabled: (left.get(v) ?? 0) <= 0 }))} />
      <Caption text={leftText(left, value, ['умение', 'умения', 'умений'], 'Все значения распределены')} />
      <Caption text="Удерживайте умение, чтобы прочитать описание." />
    </div>
    <Content>
      <Group title="Умения">
        {sheetSkills().map((k, i) => {
          const v = s.skills[k.id] ?? SKILL_BASE[k.id] ?? 0;
          const type = s.skillTypes[k.id];
          return <ListRow key={k.id} name={k.name} spec={k.typed ? `(${type ?? 'тип'})` : undefined} divider={i > 0} muted={v === 0}
            changed={s.skills[k.id] !== undefined} meta={pct(v)} onClick={() => tap(k.id)} onLongPress={() => show(skillInfo(k, v))} />;
        })}
      </Group>
    </Content>
    {typing && <TextSheet title={SKILL_BY_ID[typing]?.name ?? ''} helper="Тип" onClose={() => setTyping(null)} onDone={t => assign(typing, t)} />}
  </>;
}

/** FormSheet с одним полем: тип умения, свой язык. «Отмена» — ничего не меняется. */
export function TextSheet({ title, helper, value = '', onClose, onDone }: { title: string; helper: string; value?: string; onClose: () => void; onDone: (v: string) => void }) {
  const [text, setText] = useState(value);
  useEscape(onClose);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet form-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
        <SheetTop title={title} onClose={onClose} />
        <div className="body">
          <label className="input-field"><input autoFocus value={text} aria-label={helper} onChange={e => setText(e.target.value)} /><span className="helper sans-caption">{helper}</span></label>
        </div>
        <SheetActions tight actions={[{ label: 'Отмена', onClick: onClose }, { label: 'Готово', kind: 'primary', disabled: !text.trim(), onClick: () => { onDone(text.trim()); onClose(); } }]} />
      </div>
    </div>
  );
}

// ——— Шаг 5. Искусства и Навыки.
function ArtsStep({ s, set, draft }: StepProps & { draft: Character }) {
  const show = useInfo();
  const level = s.level ?? 'novice';
  const spreads = ART_SPREADS[level];
  const left = poolLeft(artPool(s), s.arts);
  const [value, setPick] = usePoolPick(left);
  const [adding, setAdding] = useState(false);
  const need = occultCount(level, spreads[s.spread]?.values ?? []);
  const bump = bumpTier(level);
  const tapArt = (id: string) => {
    if (s.arts[id] !== undefined) return set(x => {
      const arts = { ...x.arts }; delete arts[id];
      return { ...x, arts, occult: x.occult.filter(o => skillArt(o.skillId, arts)) };
    });
    if (value !== undefined) set(x => ({ ...x, arts: { ...x.arts, [id]: value } }));
  };
  /** Ступень выше — у одного Навыка: II от 40% Искусства, III от 60%, не выше нормы уровня. */
  const tier = (skillId: string, n: number) => set(x => {
    const o = x.occult.find(y => y.skillId === skillId)!;
    const next = n === o.tier ? n - 1 : n;
    const artPct = x.arts[skillArt(skillId, x.arts) ?? ''] ?? 0;
    const ok = next <= 1 || (!!bump && next <= bump.tier && artPct >= next * 20 && !x.occult.some(y => y.skillId !== skillId && y.tier > 1));
    if (!ok || next < 1) return x;
    return { ...x, occult: x.occult.map(y => (y.skillId === skillId ? { ...y, tier: next } : y)) };
  });
  return <Content>
    <section className="stack">
      {spreads.length > 1 && <Segment label="Раскладка" value={s.spread} options={spreads.map((sp, i) => ({ value: i, label: sp.label }))}
        onChange={i => set(x => (x.spread === i ? x : { ...x, spread: i, arts: {}, occult: [] }))} />}
      <Segment label="Значения" value={value ?? 0} onChange={setPick} options={ART_VALUES.map(v => ({ value: v, label: `${v}%`, disabled: (left.get(v) ?? 0) <= 0 }))} />
      <Caption text={leftText(left, value, ['Искусство', 'Искусства', 'Искусств'], 'Все Искусства распределены')} />
      <Caption text="Удерживайте Искусство или Навык, чтобы прочитать описание." />
    </section>
    <Group title="Искусства">
      {Object.entries(ART_NAME).map(([id, name], i) => { const v = s.arts[id] ?? 0;
        return <ListRow key={id} name={name} divider={i > 0} muted={v === 0} changed={v > 0} meta={pct(v)} onClick={() => tapArt(id)} onLongPress={() => show(artInfo(id, v))} />; })}
    </Group>
    <section className="group">
      <SectionHead title="Навыки" action={plusButton('Навык', () => setAdding(true), s.occult.length >= need)} />
      <div className="card-content occult-list edit">
        {s.occult.length ? draft.occult.map(sk => <OccultRow key={sk.skillId} c={draft} sk={sk} changed allAspects
          onOpen={() => set(x => ({ ...x, occult: x.occult.filter(o => o.skillId !== sk.skillId) }))} onStep={n => tier(sk.skillId, n)} />)
          : <Message title="Навыков нет" text="Нажмите «+», чтобы выбрать Навыки" />}
      </div>
    </section>
    <Caption text={`Выбрано ${s.occult.length} из ${need} ${plural(need, ['Навыка', 'Навыков', 'Навыков'])}.${bump ? ' Одному Навыку можно открыть ступень выше.' : ''}`} />
    {adding && <OccultPickSheet c={draft} arts={s.arts} have={s.occult.map(o => o.skillId)} max={need - s.occult.length} onClose={() => setAdding(false)}
      onAdd={ids => set(x => ({ ...x, occult: [...x.occult, ...ids.map(skillId => ({ skillId, tier: 1 }))] }))} />}
  </Content>;
}

/** AddItemSheet step=search для Навыков: по названию, сверх нормы — disabled, «Добавить N».
 *  Справа — Аспекты Навыка и их базы у персонажа (Пётр, 8 декабря: не выбрать Навык по Аспекту 1). */
function OccultPickSheet({ c, arts, have, max, onClose, onAdd }: { c: Character; arts: Record<string, number>; have: string[]; max: number; onClose: () => void; onAdd: (ids: string[]) => void }) {
  const show = useInfo();
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  useEscape(onClose);
  const open = Object.values(arts).some(v => v > 0);
  const list = occultChoices(arts, have).filter(o => o.name.toLowerCase().includes(q.trim().toLowerCase()));
  const listRef = useScrollTopOn<HTMLDivElement>(q);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet add-sheet" role="dialog" aria-modal="true" aria-label="Навыки" onClick={e => e.stopPropagation()}>
        <SheetTop title="Навыки" onClose={onClose} />
        <div className="body search-step">
          <label className="input-field search"><input type="search" placeholder="Поиск" aria-label="Поиск" value={q} onChange={e => setQ(e.target.value)} /></label>
          <div className="results-list" ref={listRef}>
            {!open ? <Message title="Искусства не выбраны" text="Сначала распределите значения Искусств" />
              : list.length ? list.map((o, n) => { const on = picked.includes(o.id);
                return <ListRow key={o.id} name={o.name} details={OCCULT_BY_ID[o.id].arts.map(a => artName(a.art)).join(' · ')} divider={n > 0} selected={on}
                  meta={<span className="aspects">{OCCULT_BY_ID[o.id].aspects.map(a => <span key={a} className="aspect-num"><AspectBadge id={a} small /><span className="sans-value tnum">{c.aspects[a].base}</span></span>)}</span>}
                  disabled={!on && picked.length >= max} role="checkbox" ariaChecked={on} onClick={() => setPicked(p => (on ? p.filter(x => x !== o.id) : [...p, o.id]))} onLongPress={() => show(occultInfo(o.id))} />; })
              : <Message title="Ничего не нашлось" text="В справочнике такого нет." />}
          </div>
        </div>
        <SheetActions tight actions={[{ label: 'Отмена', onClick: onClose }, { label: picked.length ? `Добавить ${picked.length}` : 'Добавить', kind: 'primary', disabled: !picked.length, onClick: () => { onAdd(picked); onClose(); } }]} />
      </div>
    </div>
  );
}

// ——— Шаг 6. Языки.
const LANG_GROUPS: { kind: LangSlot; title: string }[] = [{ kind: 'open', title: 'Явные' }, { kind: 'ancient', title: 'Древние' }, { kind: 'unseen', title: 'Незримые' }];

function LangsStep({ s, set }: StepProps) {
  const show = useInfo();
  const level = s.level ?? 'novice';
  const values = LANG_VALUES[level];
  const veteran = level === 'veteran';
  const [other, setOther] = useState(false);
  const tap = (kind: LangSlot, id: string) => set(x => {
    const main = x.langs[kind];
    if (main === id) return { ...x, langs: { ...x.langs, [kind]: undefined } };
    if (x.extraLang === id) return { ...x, extraLang: undefined };
    if (veteran && kind !== 'open' && main) return x.extraLang ? x : { ...x, extraLang: id };
    return { ...x, langs: { ...x.langs, [kind]: id } };
  });
  return <Content>
    <Caption text="Нажмите язык, чтобы выбрать, ещё раз — чтобы снять. Обязателен только Незримый язык. Родной язык не записывается." />
    {LANG_GROUPS.map(g => {
      const rows = langsOf(g.kind);
      return <Group key={g.kind} title={g.title}>
        {rows.map((l, i) => {
          const v = s.langs[g.kind] === l.id ? values[g.kind] : s.extraLang === l.id ? EXTRA_LANG : 0;
          const off = veteran && g.kind !== 'open' && !!s.extraLang && !!s.langs[g.kind] && v === 0;
          return <ListRow key={l.id} name={l.name} divider={i > 0} muted={v === 0} changed={v > 0} disabled={off} meta={pct(v)} onClick={() => tap(g.kind, l.id)} onLongPress={() => show(langInfo(l.id, v))} />;
        })}
        {g.kind === 'open' && (() => { const v = s.langs.open === OTHER_LANG ? values.open : 0;
          return <ListRow name={s.otherLang || 'Другой'} muted={v === 0} changed={v > 0} meta={pct(v)}
            onClick={() => setOther(true)} />; })()}
      </Group>;
    })}
    {other && <TextSheet title="Другой язык" helper="Название" value={s.otherLang} onClose={() => setOther(false)}
      onDone={name => set(x => ({ ...x, otherLang: name, langs: { ...x.langs, open: OTHER_LANG } }))} />}
  </Content>;
}

// ——— Шаг 7. Связи.
function BondsStep({ s, set }: StepProps) {
  const [form, setForm] = useState<{ b?: { id: string; name: string } } | null>(null);
  const cha = (s.stats ?? MANUAL_START)['ХАР'];
  return <Content>
    <Caption text="Обычно 3 Связи. Одиночке — 2, семейному и укоренённому — 4. Решите с мастером. Каждая Связь равна ХАР." />
    <Group title="Связи" action={plusButton('Связь', () => setForm({}), s.bonds.length >= MAX_BONDS)}>
      {s.bonds.length ? s.bonds.map((b, i) => <ListRow key={b.id} name={b.name} divider={i > 0} meta={<ValueText value={String(cha)} />} onClick={() => setForm({ b })} />)
        : <Message title="Связей нет" text="Нажмите «+», чтобы добавить Связь" />}
    </Group>
    {s.bonds.length >= MAX_BONDS && <Caption text={`Выбрано ${MAX_BONDS} из ${MAX_BONDS} Связей.`} />}
    {form && <FormSheet bond={form.b && { ...form.b, value: cha }} min={cha} max={cha} onClose={() => setForm(null)}
      onSave={b => set(x => ({ ...x, bonds: x.bonds.some(y => y.id === b.id) ? x.bonds.map(y => (y.id === b.id ? { id: b.id, name: b.name } : y)) : [...x.bonds, { id: b.id, name: b.name }] }))}
      onRemove={id => set(x => ({ ...x, bonds: x.bonds.filter(y => y.id !== id) }))} />}
  </Content>;
}

// ——— Шаг 8. Итог: только чтение.
function Summary({ s, c }: { s: CreateState; c: Character }) {
  const level = LEVELS.find(l => l.id === c.level)!;
  return <Content>
    <Block title="Основа">
      <KeyValueRow k="Имя" value={c.name} />
      <KeyValueRow k="Профессия" value={c.profession} />
      <KeyValueRow k="Соблазн" value={c.temptation} />
      <KeyValueRow k="Уровень" value={`${level.name} · ${level.sum}`} />
    </Block>
    <Block title="Характеристики">
      <div className="cells">{STATS.map(k => <div key={k} className="stat-cell"><span className="label sans-section">{k}</span>
        <span className="values sans-stat tnum"><span>{c.stats[k]}</span><span className="pct">{c.stats[k] * 5}%</span></span></div>)}</div>
    </Block>
    <Derived stats={c.stats} />
    <Block title="Аспекты">
      <div className="cells">{ASPECT_IDS.map(a => <div key={a} className="stat-cell"><span className="label sans-section">{aspectName(a)}</span>
        <span className="values sans-stat tnum"><span>{c.aspects[a].base}</span></span></div>)}</div>
    </Block>
    <Group title="Умения">
      {sheetSkills().map((k, i) => { const v = c.skills[k.id] ?? 0;
        return <ListRow key={k.id} name={k.name} spec={c.skillTypes?.[k.id] ? `(${c.skillTypes[k.id]})` : undefined} divider={i > 0} muted={v === 0} meta={pct(v)} />; })}
    </Group>
    <Group title="Искусства">
      {Object.entries(c.arts).map(([id, v], i) => <ListRow key={id} name={artName(id)} divider={i > 0} meta={pct(v)} />)}
    </Group>
    <section className="group"><SectionHead title="Навыки" />
      <div className="card-content occult-list">{c.occult.map(sk => <OccultRow key={sk.skillId} c={c} sk={sk} />)}</div>
    </section>
    <Group title="Языки">
      {c.languages.map((l, i) => { const ref = LANG_BY_ID[l.id];
        return <ListRow key={l.id} name={l.name ?? ref?.name ?? l.id} spec={ref ? LANG_KIND[ref.kind] : LANG_KIND.open} divider={i > 0} meta={pct(l.pct)} />; })}
    </Group>
    <Group title="Связи">
      {s.bonds.map((b, i) => <ListRow key={b.id} name={b.name} divider={i > 0} meta={<ValueText value={String(c.stats['ХАР'])} />} />)}
    </Group>
  </Content>;
}

function useEscape(onClose: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
}
