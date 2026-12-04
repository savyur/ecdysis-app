// Универсальные компоненты. Имена и свойства — как в Figma «03 Компоненты» (раздел «Универсальные компоненты», 29 ноября).
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { Drum } from '../ui/Drum';
import { motionOff } from '../store/settings';
import { Icon } from '../ui/icons';

/** Hint (аудит текстов, Т2): почему элемент неактивен. sans/caption, text/secondary; пустой текст — ничего. */
export const Hint = ({ text }: { text?: string }) => text ? <span className="hint sans-caption">{text}</span> : null;

/** Labeled: подпись sans/label text/secondary над Segment, промежуток space/8. */
export const Labeled = ({ label, children }: { label: string; children: ReactNode }) => <div className="labeled"><span className="sans-label label">{label}</span>{children}</div>;

export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

const ROWS = '.list-row, .change-row, .check-row, .field-row, .item-row, .key-value-row, .control-row, .message';
/** Строки в шторке по одной (1 декабря): при открытии первые 6 видимых строк и блоков проявляются сверху вниз,
 *  шаг 20, каждая — прозрачность 0 → 1 за motion/fast 120; остальные сразу. Только прозрачность, только при открытии. */
function revealRows(sheet: Element) {
  if (motionOff()) return;
  const top = sheet.getBoundingClientRect().top;
  const items = Array.from(sheet.children).filter(el => !el.classList.contains('sheet-top'))
    .flatMap(el => { const rows = Array.from(el.querySelectorAll<HTMLElement>(ROWS)); return rows.length ? rows : [el as HTMLElement]; })
    .filter(el => { const r = el.getBoundingClientRect(); return r.height > 0 && r.top - top < window.innerHeight; })
    .slice(0, 6);
  items.forEach((el, i) => el.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay: i * 20, fill: 'backwards', easing: 'ease-out' }));
}

/** SheetTop: GripRow, Header (Back, Lead, Title, Close), Subtitle. */
export type Handle = 'grip' | 'crest' | 'crestSignal';
/** handle: grip — ручка; crest — гребень-ромб «!» на верхней линии; crestSignal — красный, после первого нажатия удаления. */
export function SheetTop({ title, subtitle, onBack, lead, onClose, handle = 'grip' }: {
  title: string; subtitle?: string; onBack?: () => void; lead?: ReactNode; onClose: () => void; handle?: Handle;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const sheet = ref.current?.closest('.sheet'); if (sheet) revealRows(sheet); }, []);
  return (
    <div ref={ref} className="sheet-top">
      <div className="grip-row">{handle === 'grip' ? <div className="grip" /> : <span className={`crest sans-badge${handle === 'crestSignal' ? ' signal' : ''}`} aria-hidden="true">!</span>}</div>
      <div className="header">
        {onBack && <button className="icon-button" aria-label="Назад" onClick={onBack}><Icon name="ui/arrow-back" /></button>}
        {lead}
        <span className="title sans-title">{title}</span>
        <button className="icon-button" aria-label="Закрыть" onClick={onClose}><Icon name="ui/close" /></button>
      </div>
      {subtitle && <span className="subtitle sans-caption">{subtitle}</span>}
    </div>
  );
}

export type Action = { label: string; icon?: string; kind?: 'primary' | 'quiet' | 'signal' | 'slot'; disabled?: boolean; onClick: () => void };

/** SheetActions: Warning и Actions (Tertiary, Secondary — quiet; Primary — primary). */
export function SheetActions({ warning, hint, actions, tight }: { warning?: string; hint?: string; actions: Action[]; tight?: boolean }) {
  return (
    <div className="sheet-actions">
      {/* hint — пояснение над кнопками (итог траты спинтрий, 4 декабря); warning важнее и заменяет его. */}
      {warning ? <span className="warning sans-caption">{warning}</span> : hint && <span className="hint sans-caption">{hint}</span>}
      <div className={`actions${tight ? ' tight' : ''}`}>
        {actions.map(a => (
          <button key={a.label} className={`button sans-button${a.kind && a.kind !== 'quiet' ? ` ${a.kind}` : ''}`} disabled={a.disabled} onClick={a.onClick}>
            {a.icon && <Icon name={a.icon} size={20} />}{a.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export type TagTone = 'inverse' | 'strong' | 'default' | 'signal' | 'muted';
/** Tag: tone × shape, label. */
export function Tag({ tone, label, shape = 'text' }: { tone: TagTone; label: string; shape?: 'text' | 'square' }) {
  return <span className={`tag sans-section ${tone}${shape === 'square' ? ' square' : ''}`}>{label}</span>;
}

export type Option<T> = { value: T; label: string; disabled?: boolean };
/** Segment: 2–6 Option. */
export function Segment<T extends string | number>({ label, options, value, onChange }: {
  label: string; options: Option<T>[]; value: T; onChange: (v: T) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>('.option.selected');
    const place = () => setFrame(el ? { x: el.offsetLeft, w: el.offsetWidth } : null);
    place();
    const ro = new ResizeObserver(place);
    if (ref.current) ro.observe(ref.current);
    return () => ro.disconnect();
  }, [value, options.length]);
  return (
    <div ref={ref} className={`segment${frame ? ' framed' : ''}`} role="radiogroup" aria-label={label}>
      {frame && <span className="frame" aria-hidden="true" style={{ width: frame.w, transform: `translateX(${frame.x}px)` }} />}
      {options.map(o => (
        <button key={String(o.value)} role="radio" aria-checked={o.value === value} disabled={o.value !== value && o.disabled}
          className={`option sans-value tnum${o.value === value ? ' selected' : ''}`} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}

/** ValueText: 48 × 24, sans/value, вправо. */
export const ValueText = ({ value, muted }: { value: string; muted?: boolean }) =>
  <span className={`value-text sans-value tnum${muted ? ' muted' : ''}`}><Drum value={value} /></span>;

/** Badge: метка модификатора 36 × 20, вид — по знаку. */
export const Badge = ({ value }: { value: number }) =>
  <span className={`badge sans-badge tnum${value < 0 ? ' minus' : ''}`}>{signed(value)}</span>;

/** ListRow: lines one / two; state; tone normal / muted; Meta — Badge, Tag, Stepper, Value. */
export function ListRow({ name, spec, details, mark, lead, meta, muted, selected, disabled, divider = true, onClick, onLongPress, role, ariaChecked, control, changed }: {
  name: string; spec?: string; details?: string; mark?: string; lead?: ReactNode; meta?: ReactNode;
  muted?: boolean; selected?: boolean; disabled?: boolean; divider?: boolean; onClick?: () => void; role?: string; ariaChecked?: boolean;
  /** lines=control: строка прокачки со Stepper (52, поля space/4); не кнопка — нажимается Stepper. */
  control?: boolean;
  /** ChangedBar: значение отличается от сохранённого. */
  changed?: boolean;
  /** Удержание: описание (SkillSheet). */
  onLongPress?: () => void;
}) {
  const hold = useLongPress(onLongPress);
  const cls = `list-row${details ? ' two' : ''}${control ? ' control' : ''}${muted ? ' muted' : ''}${selected ? ' selected' : ''}${divider ? '' : ' no-divider'}${changed ? ' changed' : ''}`;
  const info = <>
    <span className="line"><span className="name sans-label">{name}</span>{spec && <span className="spec sans-label">{spec}</span>}</span>
    {details && <span className="details sans-caption">{details}</span>}
  </>;
  const body = <>
    {lead}
    {control && onClick ? <button className="info" onClick={onClick} {...hold}>{info}</button> : <span className="info">{info}</span>}
    {mark && <span className="mark sans-value" aria-label="отметка">{mark}</span>}
    {meta && <span className="meta">{meta}</span>}
  </>;
  if (control) return <div className={cls}>{body}</div>;
  return <button className={cls} onClick={onClick} disabled={disabled} role={role} aria-checked={ariaChecked} {...(control ? {} : hold)}>{body}</button>;
}

/** KeyValueRow: Key 104 (sans/caption, text/secondary) и Value (Fill, перенос). Не нажимается. */
export const KeyValueRow = ({ k, value }: { k: string; value: string }) =>
  <div className="key-value-row"><span className="key sans-caption">{k}</span><span className="val sans-caption">{value}</span></div>;

/** Message (вместо EmptyState и Notice): title, text, action. */
export function Message({ title, text, action }: { title: string; text?: string; action?: Action }) {
  return (
    <div className="message">
      <div className="copy"><span className="title sans-label">{title}</span>{text && <span className="text sans-caption">{text}</span>}</div>
      {action && <button className="button sans-button" onClick={action.onClick}>{action.icon && <Icon name={action.icon} size={20} />}{action.label}</button>}
    </div>
  );
}

export function Stepper({ value, min, max, onChange, sign, label, step = 1 }: {
  value: number; min: number; max: number; onChange: (v: number) => void; sign?: boolean; label: string; step?: number;
}) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button className="icon-button" aria-label="Меньше" disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))}><Icon name="ui/minus" /></button>
      <span className="value sans-title tnum"><Drum mode="step" value={sign ? signed(value) : value} /></span>
      <button className="icon-button" aria-label="Больше" disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))}><Icon name="ui/plus" /></button>
    </div>
  );
}

/** Chip: куб броска. rollAt — номер куба: барабан roll, кубы по очереди слева направо. */
export const Chip = ({ value, rollAt }: { value: number | string; rollAt?: number }) =>
  <span className="chip sans-value tnum">{rollAt === undefined ? value : <Drum mode="roll" spin delay={rollAt * 150} value={value} />}</span>;

/** ChangeRow: Lead (знак), Label, Tag, Values (From → To), Effect (Badge). Без чисел — только Label и Effect. */
export function ChangeRow({ label, from, to, lead, tag, effect }: {
  label: string; from?: number; to?: number; lead?: ReactNode; tag?: ReactNode; effect?: number;
}) {
  return (
    <div className="change-row">
      {lead}
      <span className="label sans-label">{label}</span>
      {tag}
      {from !== undefined && to !== undefined && (
        <span className="values">
          <span className="from sans-value tnum">{from}</span>
          <Icon name="ui/arrow-forward" size={20} />
          <span className="to sans-value tnum">{to}</span>
        </span>
      )}
      {effect ? <Badge value={effect} /> : null}
    </div>
  );
}

/** CheckRow: строка-флажок 44, нажимается вся строка. */
/** signal — отмеченная строка с рамкой border/signal (Порча, последствие части Души). */
export function CheckRow({ label, checked, onChange, signal, onLongPress }: { label: string; checked: boolean; onChange: (v: boolean) => void; signal?: boolean; onLongPress?: () => void }) {
  const hold = useLongPress(onLongPress);
  return (
    <button className={`check-row${signal && checked ? ' signal' : ''}`} role="checkbox" aria-checked={checked} onClick={() => onChange(!checked)} {...hold}>
      <span className="label sans-label">{label}</span>
      <span className={`checkbox${checked ? ' checked' : ''}`}>{checked && <Icon name="ui/check" size={20} />}</span>
    </button>
  );
}


/** FieldRow: Lead, Label, Stepper, Avail («из N»); tone normal / zero / short. */
export function FieldRow({ lead, label, tone = 'normal', avail, stepper }: {
  lead?: ReactNode; label: string; tone?: 'normal' | 'zero' | 'short'; avail?: number; stepper: ReactNode;
}) {
  return (
    <div className={`field-row ${tone}`}>
      {lead}
      <span className="label sans-label">{label}</span>
      {stepper}
      {avail !== undefined && <span className="avail"><span className="sans-label of">из</span><span className="sans-value tnum max">{avail}</span></span>}
    </div>
  );
}

/** MenuItem: строка меню 44, обводка border/strong, ромб 12 на левой рамке (ар-деко, 30 ноября). */
export function MenuItem({ name, onClick, disabled }: { name: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button className="menu-item" onClick={onClick} disabled={disabled}>
      <span className="pip" aria-hidden="true" />
      <span className="label sans-label">{name}</span>
    </button>
  );
}

/** StepBar: 8 ромбов StepNode (done / current / todo) и линии между ними. */
export function StepBar({ step, total }: { step: number; total: number }) {
  const prev = useRef(step);
  const [grow, setGrow] = useState(0);
  useEffect(() => { if (step > prev.current) setGrow(step); else setGrow(0); prev.current = step; }, [step]);
  return (
    <div className="step-bar" aria-label={`Шаг ${step} из ${total}`}>
      {Array.from({ length: total }, (_, i) => <span key={i} className="step-wrap">
        {i > 0 && <span key={grow === i + 1 ? `g${grow}` : 'l'} className={`step-line${grow === i + 1 ? ' grow' : ''}`} />}
        <span className={`step-node ${i + 1 < step ? 'done' : i + 1 === step ? 'current' : 'todo'}`} />
      </span>)}
    </div>
  );
}

/** PageHeader: шапка экрана-режима. Bar 56: Back, Title, Role; Steps — StepBar (hasSteps). */
export function PageHeader({ title, onBack, role, steps }: { title: string; onBack?: () => void; role?: string; steps?: { step: number; total: number } }) {
  return (
    <header className="page-header">
      <div className="bar">
        {onBack && <button className="icon-button" aria-label="Назад" onClick={onBack}><Icon name="ui/arrow-back" /></button>}
        <span className="title sans-title">{title}</span>
        {role && <span className="plate quiet sans-section">{role}</span>}
      </div>
      {steps && <div className="steps"><StepBar {...steps} /></div>}
    </header>
  );
}

/** ActionBar: нижняя панель экрана-режима. Warning, «Сбросить» (quiet) и «Сохранить N» (primary); при 0 правок — «Сохранить», disabled.
 *  labels — другие кнопки (создание: «Назад» / «Далее»). */
export function ActionBar({ count, warning, onReset, onSave, labels }: {
  count: number; warning?: string; onReset: () => void; onSave: () => void;
  labels?: { reset: string; save: string; resetDisabled?: boolean; saveDisabled?: boolean };
}) {
  return (
    <footer className="action-bar">
      {warning && <span className="warning sans-caption">{warning}</span>}
      <div className="buttons">
        {/* reset '' — без левой кнопки (Player / Join). */}
        {labels?.reset !== '' && <button className="button sans-button" disabled={labels ? labels.resetDisabled : !count} onClick={onReset}>{labels?.reset ?? 'Сбросить'}</button>}
        <button className="button primary sans-button" disabled={labels ? labels.saveDisabled : !count} onClick={onSave}>{labels?.save ?? (count ? `Сохранить ${count}` : 'Сохранить')}</button>
      </div>
    </footer>
  );
}

/** Toast: после каста и поглощения. Price «5 → 4», Source, Crack; «Отменить». 5 секунд, над TabBar. */
export function Toast({ title, price, source, crack, onUndo }: { title: string; price: ReactNode; source?: string; crack?: string; onUndo: () => void }) {
  const [stopped, setStopped] = useState(false);
  return (
    <div className="toast" role="status">
      <span className={`timeline${stopped ? ' stopped' : ''}`} aria-hidden="true" />
      <div className="info">
        <span className="title sans-label">{title}</span>
        <span className="cost">{price}{source && <><span className="sep sans-label">·</span><span className="source sans-label">{source}</span></>}</span>
        {crack && <span className="crack"><span className="soul-crack cracked" /><span className="sans-label">{crack}</span></span>}
      </div>
      <button className="button primary sans-button" onClick={() => { setStopped(true); onUndo(); }}>Отменить</button>
    </div>
  );
}

const HOLD_MS = 500;
/** Долгое нажатие: 500 мс без сдвига. После срабатывания следующий click гасится. */
export function useLongPress(onLong?: () => void) {
  const timer = useRef<number | null>(null);
  const fired = useRef(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const clear = () => { if (timer.current !== null) window.clearTimeout(timer.current); timer.current = null; };
  useEffect(() => clear, []);
  if (!onLong) return {};
  return {
    onPointerDown: (e: PointerEvent) => {
      fired.current = false; start.current = { x: e.clientX, y: e.clientY }; clear();
      timer.current = window.setTimeout(() => { fired.current = true; timer.current = null; onLong(); }, HOLD_MS);
    },
    onPointerMove: (e: PointerEvent) => { const s = start.current; if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 10) clear(); },
    onPointerUp: clear, onPointerCancel: clear, onPointerLeave: clear,
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
    onClickCapture: (e: MouseEvent) => { if (fired.current) { fired.current = false; e.stopPropagation(); e.preventDefault(); } },
  };
}

/** Список поиска: новый запрос или фильтр — прокрутка с начала (тест 2 декабря). */
export function useScrollTopOn<T extends HTMLElement>(...deps: unknown[]) {
  const ref = useRef<T>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { ref.current?.scrollTo?.({ top: 0 }); }, deps);
  return ref;
}

// Два голоса текста (4 декабря, «Лорные и технические тексты»): лор — Literata в блоке Lore с линией слева; техника — Jost без линии.
const lines = (t?: string) => (t ?? '').split('\n').map(p => p.trim()).filter(Boolean);

/** Lore: голос мира. Линия слева 2 px border/default, поле space/12. isQuote — курсив. full — текст под «Ещё» (collapsed / expanded). */
export function Lore({ text, full, isQuote, expanded }: { text?: string; full?: string; isQuote?: boolean; expanded?: boolean }) {
  const [open, setOpen] = useState(!!expanded);
  if (!lines(text).length && !lines(full).length) return null;
  return (
    <div className="lore">
      {lines(text).map((t, i) => <p key={i} className={isQuote ? 'serif-body-italic' : 'serif-body'}>{t}</p>)}
      {full && open && lines(full).map((t, i) => <p key={`f${i}`} className="serif-body">{t}</p>)}
      {full && <button className="text-link sans-caption" onClick={() => setOpen(!open)}>{open ? 'Свернуть' : 'Ещё'}</button>}
    </div>
  );
}

/** Техника: абзац справки — sans/caption, text/primary, без линии. full — под «Ещё». */
export function Tech({ text, full }: { text?: string; full?: string }) {
  const [open, setOpen] = useState(false);
  if (!lines(text).length && !lines(full).length) return null;
  return (
    <div className="tech">
      {lines(text).map((t, i) => <p key={i} className="sans-caption">{t}</p>)}
      {full && open && lines(full).map((t, i) => <p key={`f${i}`} className="sans-caption">{t}</p>)}
      {full && <button className="text-link sans-caption" onClick={() => setOpen(!open)}>{open ? 'Свернуть' : 'Ещё'}</button>}
    </div>
  );
}
