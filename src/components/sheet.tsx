// Компоненты экрана Player / Sheet. Имена — как в Figma.
import { useState, type CSSProperties, type ReactNode } from 'react';
import { Drum } from '../ui/Drum';
import type { AspectId, Character, Stat } from '../data/types';
import seed from '../data/seed.json';
import { SKILLS, type SkillRef } from '../data/skills';
import { Icon, aspectIcon } from '../ui/icons';
import { hpMax, wpMax, STATS } from '../engine/character';
import { aspectMod } from '../engine/aspects';
import { ASPECT_IDS } from '../engine/aspects';
import { ListRow, ValueText, Badge, signed, useLongPress } from './kit';
import { aspectInfo, skillInfo, useInfo } from './InfoSheet';

const ASPECT_NAME = Object.fromEntries(seed.aspects.map(a => [a.id, a.name])) as Record<AspectId, string>;
const LEVEL = Object.fromEntries(seed.levels.map(l => [l.id, l])) as Record<string, { name: string; aspectSum: number }>;
const LIGHT_SYMBOL: AspectId[] = ['sky', 'knock'];
export const aspectName = (id: AspectId) => ASPECT_NAME[id];
/** Mark в ListRow: «X», «XX», «XXX» по числу отметок. */
export const markText = (c: Character, id: string) => { const n = Math.min(3, Number(c.marks[id] ?? 0)); return n > 0 ? 'X'.repeat(n) : undefined; };
/** «Новичок 20»: уровень и сумма Аспектов. */
export const levelText = (c: Character) => (LEVEL[c.level] ? `${LEVEL[c.level].name} ${LEVEL[c.level].aspectSum}` : '');
export { signed };

export function StatusChip({ label, value, danger, onClick }: { label: string; value: string; danger?: boolean; onClick?: () => void }) {
  const cls = `status-chip${danger ? ' danger' : ''}`;
  const inner = <><span className="label sans-section">{label}</span><span className="sans-stat tnum"><Drum value={value} /></span></>;
  return onClick ? <button className={cls} onClick={onClick} aria-label={`${label} ${value}`}>{inner}</button> : <div className={cls}>{inner}</div>;
}

export function StatusBar({ c, onFreeRoll, onStatus, onSoul }: { c: Character; onFreeRoll?: () => void; onStatus?: (k: 'hp' | 'wp') => void; onSoul?: () => void }) {
  const soul = c.soul.whole;
  return (
    <div className="status-bar">
      <div className="chips">
        <StatusChip label="ОЗ" value={`${c.hp.cur} / ${hpMax(c)}`} danger={c.hp.cur <= 2} onClick={onStatus && (() => onStatus('hp'))} />
        <StatusChip label="ОВ" value={`${c.wp.cur} / ${wpMax(c)}`} onClick={onStatus && (() => onStatus('wp'))} />
        <StatusChip label="Душа" value={`${soul} / 9`} danger={soul <= 3} onClick={onSoul} />
        <button className="free-roll" aria-label="Свободный бросок" onClick={onFreeRoll} disabled={!onFreeRoll}><Icon name="ui/die" /></button>
      </div>
    </div>
  );
}

/** Plate: tone × shape. rect — прямоугольник, arrow — острие справа, hex — острия с двух сторон (острие 12 × 24). */
/** icon — Icon 20 справа от текста (hasIcon). fold — острие SectionHead в Group: arrow ↔ rect с высотой группы. */
export function Plate({ children, signal, shape = 'rect', icon, fold }: { children: ReactNode; signal?: boolean; shape?: 'rect' | 'arrow' | 'hex'; icon?: string; fold?: boolean }) {
  return <span className={`plate sans-section ${fold ? `fold${shape === 'rect' ? ' flat' : ''}` : shape}${signal ? ' signal' : ''}`}>{children}{icon && <Icon name={icon} size={20} />}</span>;
}

export type Toggle = 'none' | 'expanded' | 'collapsed';
/** SectionHead: Plate на линейке 2 px и Action. toggle следует за Group: expanded — arrow и «свернуть», collapsed — rect и «развернуть». */
export function SectionHead({ title, action, toggle = 'none', onToggle }: { title: string; action?: ReactNode; toggle?: Toggle; onToggle?: () => void }) {
  if (toggle === 'none') return <div className="section-head"><Plate shape="arrow">{title}</Plate>{action}</div>;
  const open = toggle === 'expanded';
  return (
    <div className="section-head">
      <button className="head-toggle" aria-expanded={open} onClick={onToggle}>
        <Plate fold shape={open ? 'arrow' : 'rect'} icon={open ? 'ui/collapse' : 'ui/expand'}>{title}</Plate>
      </button>
      {action}
    </div>
  );
}

const foldKey = (id: string) => `group:${id}`;
const readFold = (id: string) => { try { return localStorage.getItem(foldKey(id)) === 'collapsed'; } catch { return false; } };
const writeFold = (id: string, collapsed: boolean) => { try { if (collapsed) localStorage.setItem(foldKey(id), 'collapsed'); else localStorage.removeItem(foldKey(id)); } catch { /* нет хранилища — не запоминаем */ } };

/** Group: SectionHead и карточка-слот. Нажатие на шапку (кроме «+») сворачивает; состояние запоминается на устройстве.
 *  Высота содержимого — motion/base. Свёрнутое содержимое скрыто (inert), не удалено. */
export function Group({ id, title, action, children }: { id: string; title: string; action?: ReactNode; children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(() => readFold(id));
  const toggle = () => setCollapsed(v => { writeFold(id, !v); return !v; });
  return (
    <section className={`group${collapsed ? ' collapsed' : ''}`}>
      <SectionHead title={title} action={action} toggle={collapsed ? 'collapsed' : 'expanded'} onToggle={toggle} />
      <div className="group-body" {...(collapsed ? { inert: '' } : {})}><div className="group-inner">{children}</div></div>
    </section>
  );
}

/** level — другая строка уровня (мастер: «Завсегдатай · в сети»). */
export function SheetHeader({ c, onMenu, onEdit, level: levelLine }: { c: Character; onMenu?: () => void; onEdit?: () => void; level?: string }) {
  const level = LEVEL[c.level];
  return (
    <div className="sheet-header">
      <div className="head">
        <Plate>Искатель</Plate>
        <span className="level sans-section tnum">{levelLine ?? (level ? `${level.name} · ${level.aspectSum}` : '')}</span>
        <div className="tools">
          <button className="icon-button" aria-label="Прокачка" disabled={!onEdit} onClick={onEdit}><Icon name="ui/edit" /></button>
          <button className="icon-button" aria-label="Меню" disabled={!onMenu} onClick={onMenu}><Icon name="ui/menu" /></button>
        </div>
      </div>
      <div className="name sans-display">{c.name}</div>
      <div className="profession sans-label trim">{c.profession}</div>
      {c.temptation && <div className="temptation"><span className="sans-section">Соблазн</span><Plate signal shape="hex">{c.temptation}</Plate></div>}
    </div>
  );
}

export function StatGrid({ c, onStat }: { c: Character; onStat: (s: Stat) => void }) {
  return (
    <section className="stat-grid">
      <SectionHead title="Характеристики" />
      <div className="cells">
        {STATS.map(s => (
          <button key={s} className="stat-cell" onClick={() => onStat(s)}>
            <span className="label sans-section">{s}</span>
            <span className="values sans-stat tnum"><Drum value={c.stats[s]} /><Drum className="pct" value={`${c.stats[s] * 5}%`} /></span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function PipRow({ base, current }: { base: number; current: number }) {
  // Точки гаснут или загораются по одной от края ряда: шаг = 200 / число точек, не меньше 40.
  const [s, setS] = useState({ prev: current, cur: current });
  if (s.cur !== current) setS({ prev: s.cur, cur: current });
  const lo = Math.min(s.prev, s.cur), hi = Math.max(s.prev, s.cur), n = hi - lo;
  const stepMs = n ? Math.max(40, Math.round(200 / n)) : 0;
  return (
    <div className="pip-row" aria-label={`${current} из ${base}`}>
      <div className="band" style={{ width: `calc(${Math.min(base, 15)} * 16px)` }} />
      {Array.from({ length: 15 }, (_, i) => {
        const p = i + 1;
        const cls = p <= current ? (p >= 12 ? 'over' : 'filled') : '';
        const order = p > lo && p <= hi ? (s.cur > s.prev ? p - lo - 1 : hi - p) : -1;
        const style = { ...(cls === 'filled' ? { background: 'var(--aspect-current)' } : {}), ...(order >= 0 ? { '--pip-step': `${stepMs}ms`, '--pip-delay': `${order * stepMs}ms` } : {}) } as CSSProperties;
        return <div className="pip" key={i}><div className={`dot ${cls}`} style={style} /></div>;
      })}
    </div>
  );
}

/** AspectBadge size=m: круг 32, заливка цветом Аспекта, символ 20. */
/** AspectBadge: s = 32 (знак 20) или 16 (знак 12). */
export function AspectBadge({ id, small }: { id: AspectId; small?: boolean }) {
  return <div className={`aspect-badge${LIGHT_SYMBOL.includes(id) ? ' light' : ''}${small ? ' s' : ''}`} style={{ background: `var(--aspect-${id})` }}><Icon name={aspectIcon(id)} size={small ? 12 : 20} /></div>;
}

export function AspectHeader({ c, id, onOpen, onHold }: { c: Character; id: AspectId; onOpen?: () => void; onHold?: () => void }) {
  const { base, cur } = c.aspects[id];
  const hold = useLongPress(onHold);
  const mod = aspectMod(c.aspects, id);
  return (
    <div className={`aspect-header${onOpen ? ' clickable' : ''}`} role={onOpen ? 'button' : undefined} tabIndex={onOpen ? 0 : undefined}
      onClick={onOpen} {...hold} onKeyDown={onOpen && (e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } })}>
      <AspectBadge id={id} />
      <div className="info">
        <div className="title-row">
          <span className="sans-section">{ASPECT_NAME[id]}</span>
          <span className="leader" />
          {mod !== 0 && <Badge value={mod} />}
          <span className={`value sans-value tnum trim${cur >= 12 ? ' over' : ''}`}><Drum value={`${cur} / ${base}`} /></span>
        </div>
        <PipRow base={base} current={cur} />
      </div>
    </div>
  );
}

/** SkillRow → ListRow lines=one; ноль — tone=muted. */
export function SkillRow({ skill, value, mark, type, onClick, onLongPress }: { skill: SkillRef; value: number; mark?: string; type?: string; onClick: () => void; onLongPress?: () => void }) {
  return <ListRow onLongPress={onLongPress} name={skill.name} spec={type ? `(${type})` : undefined} mark={mark} muted={value === 0} meta={<ValueText value={`${value}%`} muted={value === 0} />} onClick={onClick} />;
}

export function AspectBlock({ c, id, onSkill, onAspect }: { c: Character; id: AspectId; onSkill: (s: SkillRef) => void; onAspect?: (id: AspectId) => void }) {
  const skills = SKILLS.filter(s => s.aspect === id).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
  const info = useInfo();
  return (
    <div className="aspect-block" style={{ ['--aspect-current' as string]: `var(--aspect-${id})` }}>
      <AspectHeader c={c} id={id} onOpen={onAspect && (() => onAspect(id))} onHold={() => info(aspectInfo(c, id))} />
      <div>{skills.map(s => <SkillRow key={s.id} skill={s} value={c.skills[s.id] ?? 0} mark={markText(c, s.id)} type={c.skillTypes?.[s.id]} onClick={() => onSkill(s)}
        onLongPress={() => info(skillInfo(s, c.skills[s.id] ?? 0))} />)}</div>
    </div>
  );
}

/** Умения в порядке листа: по Аспектам от Грани к Стуку, внутри — по названию. */
export const sheetSkills = () => ASPECT_IDS.flatMap(id => SKILLS.filter(s => s.aspect === id).sort((a, b) => a.name.localeCompare(b.name, 'ru')));

export function Aspects({ c, onSkill, onAspect, onSpend }: { c: Character; onSkill: (s: SkillRef) => void; onAspect?: (id: AspectId) => void; onSpend?: () => void }) {
  return (
    <section className="aspects">
      <SectionHead title="Аспекты" action={onSpend && <button className="head-action head-button sans-button" onClick={onSpend}>Потратить</button>} />
      {ASPECT_IDS.map(id => <AspectBlock key={id} c={c} id={id} onSkill={onSkill} onAspect={onAspect} />)}
    </section>
  );
}

export type Tab = 'sheet' | 'occult' | 'soul' | 'inventory';
const TABS: { id: Tab; label: string }[] = [
  { id: 'sheet', label: 'Лист' }, { id: 'occult', label: 'Оккультное' }, { id: 'soul', label: 'Душа' }, { id: 'inventory', label: 'Инвентарь' },
];
export function TabBar({ active, onTab }: { active: Tab; onTab: (t: Tab) => void }) {
  return (
    <nav className="tab-bar" style={{ '--tab': TABS.findIndex(t => t.id === active) } as CSSProperties}>
      <span className="slider" aria-hidden="true" />
      {TABS.map(t => (
        <button key={t.id} className={`tab${active === t.id ? ' active' : ''}`} onClick={() => onTab(t.id)}>
          <span className="indicator"><Icon name={`ui/${t.id}`} /></span>
          <span className="sans-section">{t.label}</span>
        </button>
      ))}
    </nav>
  );
}
