// Шторка ОЗ и ОВ: ручная правка. Имена — как в Figma (StatusSheet). До «Применить» ничего не сохраняется.
import { useEffect, useState } from 'react';
import type { Character } from '../data/types';
import { STATUS_MAX, statusWarning, armorHit, hpResult, type StatusKind } from '../engine/status';
import { wornArmor } from '../engine/armor';
import { modifiersText } from '../engine/effects';
import { SKILL_BY_ID } from '../data/skills';
import { aspectName, Group, SectionHead } from './sheet';
import { Icon } from '../ui/icons';
import { SheetTop, SheetActions, Stepper, ListRow, Badge, Message, ChangeRow, CheckRow } from './kit';
import type { AspectId, Duration, Effect } from '../data/types';

const TEXT: Record<StatusKind, { title: string; short: string }> = {
  hp: { title: 'Очки здоровья', short: 'ОЗ' },
  wp: { title: 'Очки воли', short: 'ОВ' },
};

const DURATION: Record<Duration, string> = {
  'next-roll': 'следующий бросок', turn: 'ход', scene: 'сцена', sortie: 'вылазка', 'until-sleep': 'до сна', 'until-removed': 'до снятия',
};
const ASPECT_IDS_SET = new Set(['edge', 'heart', 'forge', 'scale', 'lantern', 'nectar', 'moth', 'rose', 'grail', 'winter', 'sky', 'moon', 'knock']);
const STAT_NAME: Record<string, string> = { СИЛ: 'Сила', ТЕЛ: 'Телосложение', ЛОВ: 'Ловкость', ИНТ: 'Интеллект', ВОЛ: 'Воля', ХАР: 'Харизма' };
const targetName = (t?: string) => (!t ? '' : SKILL_BY_ID[t]?.name ?? STAT_NAME[t] ?? (ASPECT_IDS_SET.has(t) ? aspectName(t as AspectId) : t));
const turnsText = (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'ход' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'хода' : 'ходов'}`;
const shiftText = (e: Effect) => Object.entries(e.aspects ?? {}).map(([a, v]) => `${aspectName(a as AspectId)} ${v! > 0 ? '+' : '−'}${Math.abs(v!)}`).join(', ');
const effectDetails = (e: Effect) => [e.nature === 'unseen' && 'Незримое', e.modifiers?.length ? modifiersText(e.modifiers, targetName) : targetName(e.target), shiftText(e), e.dot && `урон ${e.dot} за ход в бою`, e.duration === 'turn' && e.turns ? turnsText(e.turns) : DURATION[e.duration]].filter(Boolean).join(' · ');

/** ArmorBlock: надетая броня, только чтение. Строка: название, штраф, значение, прочность. */
function ArmorBlock({ c }: { c: Character }) {
  const worn = wornArmor(c);
  return (
    <section className="group">
      <SectionHead title="Броня" />
      <div className="card-content">
        {worn.length ? worn.map(w => {
          const p = w.ref.penalty;
          return (
            <div key={w.item.id} className={`item-row${w.usesLeft === 0 ? ' disabled' : ''}`}>
              <span className="info">
                <span className="name sans-label">{w.ref.name}</span>
                <span className="note sans-caption">{[`прочность ${w.usesLeft} из ${w.ref.uses}`, p && `${p.skills.map(s => SKILL_BY_ID[s]?.name ?? s).join(', ')} ${p.value < 0 ? '−' : '+'}${Math.abs(p.value)}`].filter(Boolean).join(' · ')}</span>
              </span>
              <span className="meta sans-value tnum">Броня {w.ref.value}</span>
            </div>
          );
        }) : <Message title="Броня не надета" />}
      </div>
    </section>
  );
}

/** EffectsBlock: «ВОЗДЕЙСТВИЯ». «+» и строки открывают EffectPicker.
 *  fold — сворачиваемая Group (экран «Лист», все воздействия); в шторке ОЗ — без сворачивания, только урон за ход (dot). С2, 3 декабря. */
export function EffectsBlock({ c, onEffect, fold, dotOnly }: { c: Character; onEffect?: (e?: Effect) => void; fold?: boolean; dotOnly?: boolean }) {
  const list = dotOnly ? c.effects.filter(e => e.dot) : c.effects;
  const action = <button className="icon-button head-action" aria-label="Добавить воздействие" disabled={!onEffect} onClick={() => onEffect?.()}><Icon name="ui/plus" /></button>;
  const content = (
      <div className="card-content">
        {list.length ? list.map((e, i) => (
          <ListRow key={e.id ?? i} name={e.source} details={effectDetails(e)} divider={i > 0} onClick={onEffect ? () => onEffect(e) : undefined}
            meta={e.value && e.kind === 'modifier' && !e.modifiers?.length ? <Badge value={e.value} /> : undefined} />
        )) : <Message title={dotOnly ? 'Урона за ход нет' : 'Воздействий нет'} text={dotOnly ? 'Все воздействия — на экране «Лист».' : undefined} />}
      </div>
  );
  if (fold) return <Group id="sheet:Воздействия" title="Воздействия" action={action}>{content}</Group>;
  return <section className="group"><SectionHead title="Воздействия" action={action} />{content}</section>;
}

export function StatusSheet({ c, kind, onClose, onApply, onEffect }: {
  c: Character; kind: StatusKind; onClose: () => void; onApply: (delta: number, onArmor: boolean) => void; onEffect?: (e?: Effect) => void;
}) {
  const [delta, setDelta] = useState(0);
  const [onArmor, setOnArmor] = useState(true);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const cur = c[kind].cur;
  const max = STATUS_MAX[kind](c);
  const hit = kind === 'hp' ? armorHit(c, delta) : null;
  const next = kind === 'hp' ? hpResult(c, delta, onArmor) : cur + delta;
  const t = TEXT[kind];
  const warning = delta !== 0 ? statusWarning(kind, next) : null;

  return (
    <div className="overlay" onClick={onClose}>
      <div className={`sheet status-sheet ${kind}`} role="dialog" aria-modal="true" aria-label={t.title} onClick={e => e.stopPropagation()}>
        <SheetTop title={t.title} onClose={onClose} />
        <div className="body">
          <div className="control-row">
            <span className="name">
              <span className="sans-label muted">Текущее</span><span className="sans-value tnum">{cur}</span>
              <span className="sans-label muted">·</span>
              <span className="sans-label muted">макс.</span><span className="sans-value tnum">{max}</span>
            </span>
            <Stepper label="Изменение" value={delta} min={-cur} max={max - cur} onChange={setDelta} sign />
          </div>
          {delta !== 0 && <ChangeRow label={t.short} from={cur} to={next} />}
          {hit && (
            <div className="armor-toggle">
              <CheckRow label="Урон приходится на броню" checked={onArmor} onChange={setOnArmor} />
              <span className="armor-note sans-caption">{hit.worn.ref.name} {hit.armor} · прочность {hit.worn.usesLeft} → {hit.usesAfter}</span>
            </div>
          )}
          {warning && <span className="warning sans-caption">{warning}</span>}
        </div>
        {kind === 'hp' && <div className="blocks"><ArmorBlock c={c} /><EffectsBlock c={c} onEffect={onEffect} dotOnly /></div>}
        <SheetActions actions={[
          { label: 'К максимуму', disabled: next === max, onClick: () => setDelta(max - cur) },
          { label: 'Применить', kind: 'primary', disabled: delta === 0, onClick: () => { onApply(delta, !!hit && onArmor); onClose(); } },
        ]} />
      </div>
    </div>
  );
}
