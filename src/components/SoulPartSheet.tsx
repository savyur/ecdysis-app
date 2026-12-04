// Шторка части Души (усложнённые правила): трещины, Порчи, отвод трещины (Воля, Связь), сброс, последствие, проявление.
// Имена — как в Figma (SoulPartSheet; прототип: Overlay / SoulPartSheet, / Armed, / Cast, / Crack, / Bond).
import { useEffect, useState } from 'react';
import type { AspectId, Character, SoulPart } from '../data/types';
import { AILMENT_BY_ID, DISORDER_BY_ID, TAINT_BY_ID, ailmentsOf, disordersOf, manifestationOf, taintsOf } from '../data/soulCatalog';
import { CRACK_CELLS, CRACK_COVER_SOUL, ailmentCure, canCure, cureAilment, cureNeed, cureTaint, setAilmentCure, castPart, deflectToBond, isLost, partCause, partCracks, restorePart, setPartCracks, setPartTaints, type Cause } from '../engine/soul';
import { rollDice } from '../engine/dice';
import { ChangeRow, CheckRow, Hint, ListRow, SheetActions, SheetTop, Segment, Stepper, ValueText, type Action } from './kit';
import { SectionHead, aspectName } from './sheet';
import { SoulBadge } from './SoulScreen';
import { RollSheet } from './RollSheet';
import { ailmentInfo, disorderInfo, taintInfo, useInfo } from './InfoSheet';

const RESOLVE: SoulPart = 'Решимость';

/** Текст с кнопкой «Ещё» / «Свернуть»: короткий текст всегда, полный — по нажатию. */
export function Note({ short, full, quote, expanded }: { short: string; full?: string; quote?: boolean; expanded?: boolean }) {
  const [open, setOpen] = useState(!!expanded);
  return (
    <div className="soul-note">
      {short.split('\n').filter(Boolean).map((t, i) => <p key={i} className={quote ? 'serif-body-italic' : 'serif-body'}>{t}</p>)}
      {full && open && full.split('\n').filter(Boolean).map((t, i) => <p key={i} className="serif-body">{t}</p>)}
      {full && <button className="text-link sans-caption" onClick={() => setOpen(!open)}>{open ? 'Свернуть' : 'Ещё'}</button>}
    </div>
  );
}

function taintNote(id: string, part: SoulPart) {
  const t = TAINT_BY_ID[id];
  const ail = t.ailments.map(a => AILMENT_BY_ID[a]).find(a => a?.part === part);
  return `${t.name}, ${t.aspects.map(aspectName).join(', ')}.\nЗанимает клетку трещины, Волей и Медитацией не снимается.\nЛечение: ${aspectName(t.cure.aspect)} ${t.cure.value ?? t.cure.min}.`
    + (ail ? `\nНе вылечена к концу вылазки — проверка Души, провал сбрасывает ${part} с Недугом ${ail.name}.` : '');
}

function causeNote(cause: Cause): { short: string; full?: string } | null {
  if (!cause.id) return null;
  if (cause.kind === 'ailment') {
    const a = AILMENT_BY_ID[cause.id];
    const cure = a.cure.min !== undefined ? `${aspectName(a.cure.aspect)} ${a.cure.min}, за каждую вылазку порог растёт на 1, до ${a.cure.max}` : `${aspectName(a.cure.aspect)} ${a.cure.value}`;
    return { short: `${a.effect}\nЛечение: ${cure}.\nИсцеление возвращает часть.`, full: [`Маска: ${a.mask}`, a.description].join('\n') };
  }
  const d = DISORDER_BY_ID[cause.id];
  return { short: d.flare ? `Обострение: ${d.flare}` : d.description, full: d.flare ? d.description : undefined };
}

/** Лечение порогом Аспекта: «Стук 5 / 7», недобор, «Взять трещину», кнопка. */
function CureBlock({ c, aspect, value, label, onCure }: { c: Character; aspect: AspectId; value: number; label: string; onCure: (crack: boolean) => void }) {
  const [crack, setCrack] = useState(false);
  const n = cureNeed(c, aspect, value);
  return (
    <div className="cure">
      <div className="cure-row">
        <span className="sans-label">Лечение: {aspectName(aspect)} {value}</span>
        <span className="sans-value tnum">{n.have} / {value}</span>
      </div>
      {n.short > 0 && <span className="warning sans-caption">{n.short <= CRACK_COVER_SOUL ? `Не хватает ${n.short}` : `Не хватает ${n.short}: трещина покрывает до ${CRACK_COVER_SOUL}`}</span>}
      {n.short > 0 && n.short <= CRACK_COVER_SOUL && <CheckRow label="Взять трещину" checked={crack} signal onChange={setCrack} />}
      <button className="button sans-button" disabled={!canCure(n, crack)} onClick={() => onCure(crack)}>{label}</button>
    </div>
  );
}

const causeName = (cause?: Cause) => (cause?.id ? (cause.kind === 'ailment' ? AILMENT_BY_ID[cause.id]?.name : DISORDER_BY_ID[cause.id]?.name) : undefined);

export function SoulPartSheet({ c, part, onClose, onApply, onWill }: {
  c: Character; part: SoulPart; onClose: () => void;
  onApply: (fn: (x: Character) => Character) => void; onWill: (n: number) => void;
}) {
  const show = useInfo();
  const lost = isLost(c, part);
  const baseTaints = c.taints.filter(t => t.part === part).map(t => t.id);
  const baseCracks = partCracks(c, part);
  const [sel, setSel] = useState<string[]>(baseTaints);
  const [cracks, setCracks] = useState(baseCracks);
  const [bond, setBond] = useState<string | null>(null);      // «На Связь»: Связь, что примет трещину
  const [bondPick, setBondPick] = useState(false);
  const [will, setWill] = useState(false);                     // «Сжечь Волю»: шторка броска
  const [armed, setArmed] = useState<0 | 1 | 2>(0);            // 1 — первое нажатие «Отбросить душу», 2 — выбор последствия
  const [cause, setCause] = useState<Cause>(() => partCause(c, part) ?? { kind: part === RESOLVE ? 'disorder' : 'ailment' });
  const saved = partCause(c, part);
  const savedAilment = lost && saved?.kind === 'ailment' && saved.id ? AILMENT_BY_ID[saved.id] : undefined;
  const [cureAt, setCureAt] = useState(() => (savedAilment ? ailmentCure(c, part, savedAilment.cure.min ?? savedAilment.cure.value ?? 0) : 0));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !will) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, will]);

  const left = cracks - (bond ? 1 : 0);                        // трещин после отвода
  const cells = sel.length + left;
  const cast = lost || armed === 2 || cells >= CRACK_CELLS;
  const fresh = left - baseCracks;                             // новые трещины, ещё не отведённые
  const changed = bond !== null || cracks !== baseCracks || sel.length !== baseTaints.length || sel.some(id => !baseTaints.includes(id));

  if (will) {
    return <RollSheet c={c} subject={{ kind: 'will', id: 'will', name: 'Сжечь Волю', value: 0 }}
      onBack={() => setWill(false)} onClose={() => setWill(false)} onWill={onWill}
      onResult={ok => { if (ok) setCracks(n => Math.max(baseCracks, n - 1)); }} />;
  }

  const toggleTaint = (id: string, on: boolean) => setSel(s => (on ? [...s, id] : s.filter(x => x !== id)));
  const setCells = (v: number) => setCracks(Math.max(0, v - sel.length) + (bond ? 1 : 0));
  const bondLoss = (x: Character) => (bond ? deflectToBond(x, bond, rollDice(1, 4, 0).total) : x);

  const causeOptions = cause.kind === 'ailment' ? ailmentsOf(part) : disordersOf(part);
  const needCause = causeOptions.length > 0 && !cause.id;
  const apply = () => {
    if (armed === 1) { setArmed(2); return; }
    if (lost) onApply(x => { const y = castPart(x, part, cause); return savedAilment && cause.id === savedAilment.id ? setAilmentCure(y, part, cureAt) : y; });
    else if (cast) onApply(x => castPart(bondLoss(x), part, cause));
    else onApply(x => setPartCracks(setPartTaints(bondLoss(x), part, sel), part, left));
    onClose();
  };
  const back = () => { setArmed(0); if (cells >= CRACK_CELLS) setCracks(n => Math.max(0, n - (cells - CRACK_CELLS + 1))); };

  const status = lost ? `Сброшена${causeName(partCause(c, part)) ? ` · ${causeName(partCause(c, part))}` : ''}` : `Цела${sel.length ? ' · Порча' : ''}`;
  const warn = armed === 1 || (cast && !lost); // отбрасывание — красная линия и ромб
  const handle = warn ? 'crestSignal' : !lost && !cast && sel.length ? 'crest' : 'grip';
  const manifest = manifestationOf(part);
  const note = causeNote(cause);

  const actions: Action[] = lost
    ? [{ label: 'Вернуть часть', onClick: () => { onApply(x => restorePart(x, part)); onClose(); } },
      { label: 'Применить', kind: 'primary', disabled: needCause || (cause.id === saved?.id && (!savedAilment || cureAt === ailmentCure(c, part, savedAilment.cure.min ?? 0))), onClick: apply }]
    : cast
      ? [{ label: 'Назад', onClick: back }, { label: 'Применить', kind: 'primary', disabled: needCause, onClick: apply }]
      : [{ label: 'Сбросить часть', kind: armed === 1 ? 'signal' : undefined, onClick: () => setArmed(armed === 1 ? 2 : 1) },
        { label: 'Применить', kind: 'primary', disabled: !changed && armed === 0, onClick: apply }];

  return (
    <div className="overlay" onClick={onClose}>
      <div className={`sheet soul-part-sheet${warn ? ' signal-line' : ''}`} role="dialog" aria-modal="true" aria-label={part} onClick={e => e.stopPropagation()}>
        <SheetTop title={part} subtitle={status} lead={<SoulBadge part={part} cast={lost} />} onClose={onClose} handle={handle} />
        <div className="body">
          {!cast && <>
            <div className="control-row">
              <span className="name">
                <span className="sans-label muted">Трещин</span><span className="sans-value tnum">{cells}</span>
                <span className="sans-label muted">· было</span><span className="sans-value tnum">{baseTaints.length + baseCracks}</span>
              </span>
              <Stepper label="Трещин" value={cells} min={sel.length} max={CRACK_CELLS} onChange={setCells} />
            </div>
            {taintsOf(part).length > 0 && <section className="group">
              <SectionHead title="Порча" />
              <div className="checks">
                {taintsOf(part).map(t => <CheckRow key={t.id} label={t.name} checked={sel.includes(t.id)} signal onChange={on => toggleTaint(t.id, on)} onLongPress={() => show(taintInfo(t.id))} />)}
              </div>
              {sel.map(id => <div key={id} className="group">
                <Note short={taintNote(id, part)} full={TAINT_BY_ID[id].description} />
                {baseTaints.includes(id) && <CureBlock c={c} aspect={TAINT_BY_ID[id].cure.aspect} value={TAINT_BY_ID[id].cure.value ?? 0} label="Вылечить Порчу"
                  onCure={crack => { onApply(x => cureTaint(x, part, id, cureNeed(x, TAINT_BY_ID[id].cure.aspect, TAINT_BY_ID[id].cure.value ?? 0), crack)); onClose(); }} />}
              </div>)}
            </section>}
            {(fresh > 0 || bond) && <div className="deflect">
              <ChangeRow label="Трещин" from={baseTaints.length + baseCracks} to={cells} />
              {bondPick ? <div className="bond-pick">
                <span className="sans-label label">Какая Связь примет удар</span>
                <div role="radiogroup" aria-label="Связь">
                  {c.bonds.map(b => <ListRow key={b.id} role="radio" ariaChecked={bond === b.id} selected={bond === b.id} name={b.name}
                    meta={<ValueText value={`Связь ${b.value}`} muted />} onClick={() => { if (bond === b.id) { setBond(null); setBondPick(false); } else setBond(b.id); }} />)}
                </div>
                {bond && <ChangeRow label="Связь −1d4" />}
                <Hint text="Выбранная Связь примет трещину и потеряет 1d4." />
              </div> : <SheetActions actions={[
                { label: 'Сжечь Волю', disabled: c.wp.cur <= 1 || bond !== null, onClick: () => setWill(true) },
                { label: 'На Связь', disabled: !c.bonds.length, onClick: () => setBondPick(true) },
              ]} />}
              {/* DeflectHint (3 декабря, Пётр): имена кнопок не меняются, пояснение — постоянно; недоступность — после него. */}
              {!bondPick && <Hint text="Новую трещину можно отвести. Сжечь Волю: потратьте ОВ и бросьте d100, цель — ОВ × 5. Успех снимает трещину, ОВ тратятся всегда. На Связь: трещина не ставится, одна Связь теряет 1d4." />}
              {!bondPick && <Hint text={[c.wp.cur <= 1 && 'Сжечь Волю: нужно 2 ОВ и больше.', !c.bonds.length && 'Связей нет. Связь добавляется в «Прокачке».'].filter(Boolean).join(' ') || undefined} />}
            </div>}
            {armed === 1 && <ChangeRow label="Душа" from={c.soul.whole} to={Math.max(0, c.soul.whole - 1)} />}
          </>}
          {cast && <>
            <section className="group">
              <SectionHead title="Последствие" />
              <Segment label="Последствие" value={cause.kind} onChange={k => setCause({ kind: k })} options={[
                { value: 'ailment' as const, label: 'Недуг', disabled: part === RESOLVE || !ailmentsOf(part).length },
                { value: 'disorder' as const, label: 'Расстройство', disabled: !disordersOf(part).length },
              ]} />
              <Hint text={part === RESOLVE || !ailmentsOf(part).length ? `У части ${part} нет Недугов.` : !disordersOf(part).length ? `У части ${part} нет Расстройств.` : undefined} />
              <div className="checks">
                {causeOptions.map(o => <CheckRow key={o.id} label={o.name} checked={cause.id === o.id} signal
                  onLongPress={() => show(cause.kind === 'ailment' ? ailmentInfo(o.id) : disorderInfo(o.id))}
                  onChange={on => setCause({ kind: cause.kind, id: on ? o.id : undefined })} />)}
              </div>
              {note && <Note key={cause.id} short={note.short} full={note.full} />}
              {savedAilment && cause.id === savedAilment.id && <>
                <div className="control-row">
                  <span className="name"><span className="sans-label muted">Порог лечения</span></span>
                  <Stepper label="Порог лечения" value={cureAt} min={savedAilment.cure.min ?? cureAt} max={savedAilment.cure.max ?? cureAt} onChange={setCureAt} />
                </div>
                <span className="sans-caption muted">Свежий Недуг — {savedAilment.cure.min}. За каждую вылазку без лечения +1, до {savedAilment.cure.max}.</span>
                <CureBlock c={c} aspect={savedAilment.cure.aspect} value={cureAt} label="Исцелить Недуг"
                  onCure={crack => { onApply(x => cureAilment(x, part, cureNeed(x, savedAilment.cure.aspect, cureAt), crack)); onClose(); }} />
              </>}
            </section>
            {manifest && <section className="group">
              <SectionHead title="Проявление" />
              <Note short={`${manifest.name}. ${manifest.description}`} />
            </section>}
          </>}
        </div>
        <SheetActions tight warning={armed === 1 ? 'Часть Души будет сброшена.' : undefined} actions={actions} />
      </div>
    </div>
  );
}
