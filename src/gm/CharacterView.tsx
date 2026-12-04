// GM / Character / 1440: лист персонажа у мастера. Колонки 3 + 6 + 3: состояние, характеристики, Аспекты | вкладки | встречный бросок, правки сессии.
import { useCallback, useState } from 'react';
import type { AspectId, Character, Effect, SoulPart, Stat } from '../data/types';
import { SKILL_BY_ID } from '../data/skills';
import { ASPECT_IDS } from '../engine/aspects';
import { changeAspect, toBase } from '../engine/aspectChange';
import { effectModFor, addState, removeEffect, updateEffect } from '../engine/effects';
import { markOnFail } from '../engine/character';
import { applyHpArmor, applyStatus, type StatusKind } from '../engine/status';
import { spendWill } from '../engine/will';
import { upsertEdit, type SessionEdit } from '../engine/gm';
import { artName, LANG_BY_ID } from '../data/occult';
import { Badge, Hint, ListRow, Message, Segment, Stepper, ValueText } from '../components/kit';
import { AspectBadge, SectionHead, SheetHeader, StatGrid, StatusChip, aspectName, markText, sheetSkills } from '../components/sheet';
import { hpMax, wpMax } from '../engine/character';
import { RollSheet, type RollSubject } from '../components/RollSheet';
import { FreeRollSheet } from '../components/FreeRollSheet';
import { StatusSheet, EffectsBlock } from '../components/StatusSheet';
import { AspectSheet } from '../components/AspectSheet';
import { EffectPicker } from '../components/EffectPicker';
import { SoulScreen } from '../components/SoulScreen';
import { SoulPartSheet } from '../components/SoulPartSheet';
import { OccultScreen } from '../components/OccultScreen';
import { InventoryScreen } from '../components/InventoryScreen';
import { Icon } from '../ui/icons';
import { OpposedRoll, levelName } from './parts';
import type { Enemy, Seat } from './demo';

type Center = 'skills' | 'occult' | 'soul' | 'inventory' | 'effects' | 'notes';
const CENTER: { value: Center; label: string }[] = [
  { value: 'skills', label: 'Умения' }, { value: 'occult', label: 'Оккультное' }, { value: 'soul', label: 'Душа' },
  { value: 'inventory', label: 'Инвентарь' }, { value: 'effects', label: 'Воздействия' }, { value: 'notes', label: 'Заметки' },
];
export const hhmm = (d = new Date()) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

/** Модификаторы воздействий к умению: «Ослепление −20». */
export const skillMods = (c: Character, id: string) => {
  const aspect = SKILL_BY_ID[id]?.aspect;
  return c.effects.map(e => ({ source: e.source, value: effectModFor(e, id, aspect) })).filter(m => m.value !== 0);
};
/** Умения в списке мастера: выше 10 % или с отметкой; порядок — как на листе. */
const shownSkills = (c: Character) => sheetSkills().filter(s => (c.skills[s.id] ?? 0) > 10 || (c.marks[s.id] ?? 0) > 0);

export function CharacterView({ seat, edits, notes, enemies, onBack, onUpdate, onEdit, onNotes, onRequest }: {
  seat: Seat; edits: SessionEdit[]; notes: string; enemies: Enemy[];
  onBack: () => void; onUpdate: (f: (x: Character) => Character) => void; onEdit: (e: SessionEdit) => void; onNotes: (s: string) => void;
  onRequest: (skillId: string, target: number) => void;
}) {
  const c = seat.c;
  const [center, setCenter] = useState<Center>('skills');
  const [skill, setSkill] = useState<string | undefined>(() => shownSkills(c)[0]?.id);
  const [roll, setRoll] = useState<RollSubject | null>(null);
  const [free, setFree] = useState(false);
  const [status, setStatus] = useState<StatusKind | null>(null);
  const [aspect, setAspect] = useState<AspectId | null>(null);
  const [effect, setEffect] = useState<{ e?: Effect } | null>(null);
  const [part, setPart] = useState<SoulPart | null>(null);
  const update = onUpdate;
  const edit = (key: string, label: string, from: number, to: number) => onEdit({ key, charId: c.id, label, from, to, by: 'master', at: hhmm() });
  const closeRoll = useCallback(() => setRoll(null), []);
  const mine = edits.filter(e => e.charId === c.id);
  const startOf = (key: string, cur: number) => mine.find(e => e.key === key && e.by === 'master')?.from ?? cur;
  const sk = skill ? SKILL_BY_ID[skill] : undefined;
  const mods = skill ? skillMods(c, skill) : [];
  const aspects = ASPECT_IDS.filter(a => c.aspects[a].base > 0 || c.aspects[a].cur > 0);
  const setSkillValue = (id: string, v: number) => { edit(`skill:${id}`, SKILL_BY_ID[id].name, c.skills[id] ?? 0, v); update(x => ({ ...x, skills: { ...x.skills, [id]: v } })); };

  return (
    <div className="gm-character">
      <div className="gm-head">
        <button className="icon-button" aria-label="Назад" onClick={onBack}><Icon name="ui/arrow-back" /></button>
        <SheetHeader c={c} level={[levelName(c.level), seat.online ? 'в сети' : 'нет сети'].filter(Boolean).join(' · ')} />
        <button className="button sans-button" onClick={() => setFree(true)}>Скрытый бросок</button>
      </div>
      <div className="gm-cols three">
        <div className="screen-content gm-col">
          <section className="block">
            <SectionHead title="Состояние" />
            <div className="chips">
              <StatusChip label="ОЗ" value={`${c.hp.cur} / ${hpMax(c)}`} danger={c.hp.cur <= 2} onClick={() => setStatus('hp')} />
              <StatusChip label="ОВ" value={`${c.wp.cur} / ${wpMax(c)}`} onClick={() => setStatus('wp')} />
              <StatusChip label="Душа" value={`${c.soul.whole} / 9`} danger={c.soul.whole <= 3} onClick={() => setCenter('soul')} />
            </div>
            <Hint text="Нажатие на плашку открывает правку, как у игрока." />
          </section>
          <section className="block">
            <StatGrid c={c} onStat={(s: Stat) => setRoll({ kind: 'stat', id: s, name: s, value: c.stats[s] * 5 })} />
            <Hint text="Характеристики и базы Аспектов правит только мастер." />
          </section>
          <section className="block">
            <SectionHead title="Аспекты" />
            <div className="card-content">
              {aspects.length ? aspects.map((a, i) => <ListRow key={a} lead={<AspectBadge id={a} small />} name={aspectName(a)} details={`база ${c.aspects[a].base}`} divider={i > 0}
                meta={<ValueText value={String(c.aspects[a].cur)} />} onClick={() => setAspect(a)} />) : <Message title="Аспектов нет" />}
            </div>
          </section>
        </div>

        <div className="screen-content gm-col">
          <Segment label="Раздел" value={center} onChange={setCenter} options={CENTER} />
          {center === 'skills' && <>
            <div className="card-content">
              {shownSkills(c).map((s, i) => {
                const v = c.skills[s.id] ?? 0;
                const m = skillMods(c, s.id).reduce((a, x) => a + x.value, 0);
                const meta = <>{m !== 0 && <Badge value={m} />}<ValueText value={`${v}%`} /></>;
                return s.id === skill
                  ? <ListRow key={s.id} name={s.name} mark={markText(c, s.id)} divider={i > 0} control changed={startOf(`skill:${s.id}`, v) !== v}
                      meta={<>{m !== 0 && <Badge value={m} />}<Stepper label={s.name} value={v} min={0} max={95} step={5} onChange={x => setSkillValue(s.id, x)} /></>} />
                  : <ListRow key={s.id} name={s.name} mark={markText(c, s.id)} divider={i > 0} meta={meta} onClick={() => setSkill(s.id)} />;
              })}
            </div>
            <div className="row-actions">
              <button className="button sans-button" disabled={!sk} onClick={() => sk && setRoll({ kind: 'skill', id: sk.id, name: sk.name, value: c.skills[sk.id] ?? 0 })}>{sk ? `Бросок · ${sk.name}` : 'Бросок'}</button>
              <button className="button sans-button" disabled={!sk} onClick={() => sk && onRequest(sk.id, c.skills[sk.id] ?? 0)}>Попросить бросок</button>
            </div>
            <Hint text="Нажатие на строку выбирает умение для броска и открывает правку: шаг 5, полоса слева — изменено. Отметки провала ставит бросок. Правка уходит игроку сразу; без сети — в журнал правок." />
          </>}
          {center === 'occult' && <OccultScreen c={c} onArt={id => setRoll({ kind: 'art', id, name: artName(id), value: c.arts[id] ?? 0 })} onSkill={() => {}}
            onLanguage={id => setRoll({ kind: 'skill', id, name: LANG_BY_ID[id]?.name ?? id, value: c.languages.find(l => l.id === id)?.pct ?? 0 })} />}
          {center === 'soul' && <SoulScreen c={c} onPart={setPart} onCheck={() => setRoll({ kind: 'soul', id: 'soul', name: 'Проверка Души', value: c.soul.whole * 10 })} />}
          {center === 'inventory' && <InventoryScreen c={c} onItem={() => {}} onAdd={() => {}} onPurse={() => {}} onCoin={() => {}} />}
          {center === 'effects' && <EffectsBlock c={c} onEffect={e => setEffect({ e })} />}
          {center === 'notes' && <section className="block">
            <label className="input-field notes"><textarea className="sans-label" value={notes} aria-label="Заметки мастера" onChange={e => onNotes(e.target.value)} /><span className="helper sans-caption">Заметки мастера</span></label>
            <Hint text="Заметки мастера игрок не видит." />
          </section>}
        </div>

        <div className="screen-content gm-col">
          <OpposedRoll seeker={c.name} skill={sk?.name} value={sk ? c.skills[sk.id] ?? 0 : 0} mods={mods} enemies={enemies} />
          <section className="block">
            <SectionHead title="Правки сессии" />
            <div className="card-content">
              {mine.length ? mine.map((e, i) => <ListRow key={`${e.key}:${e.by}`} name={`${e.label} ${e.from} → ${e.to}`} details={`${e.by === 'master' ? 'мастер' : 'игрок'} · ${e.at}`} divider={i > 0} />)
                : <Message title="Правок нет" />}
            </div>
          </section>
        </div>
      </div>

      {roll && <RollSheet c={c} subject={roll} onClose={closeRoll} onResult={ok => { if (roll.kind === 'skill') update(x => markOnFail(x, roll.id, ok)); }}
        onWill={n => update(x => spendWill(x, n).c)} />}
      {free && <FreeRollSheet onClose={() => setFree(false)} />}
      {status && <StatusSheet c={c} kind={status} onClose={() => setStatus(null)} onEffect={e => { setEffect({ e }); setStatus(null); }}
        onApply={(d, armor) => {
          const next = armor ? applyHpArmor(c, d) : applyStatus(c, status, d).c;
          edit(status, status === 'hp' ? 'ОЗ' : 'ОВ', c[status].cur, next[status].cur);
          update(() => next);
        }} />}
      {aspect && <AspectSheet c={c} id={aspect} onClose={() => setAspect(null)} onSpend={() => setAspect(null)}
        onApply={d => { const next = changeAspect(c.aspects, aspect, d); edit(`aspect:${aspect}`, aspectName(aspect), c.aspects[aspect].cur, next[aspect].cur); update(x => ({ ...x, aspects: next })); }}
        onReset={() => { const next = toBase(c.aspects, aspect); edit(`aspect:${aspect}`, aspectName(aspect), c.aspects[aspect].cur, next[aspect].cur); update(x => ({ ...x, aspects: next })); }} />}
      {effect && <EffectPicker key={effect.e?.id ?? 'new'} effect={effect.e} onClose={() => setEffect(null)}
        onSave={e => update(x => (x.effects.some(y => y.id === e.id) ? updateEffect(x, e) : addState(x, e).c))}
        onRemove={id => update(x => removeEffect(x, id))} />}
      {part && <SoulPartSheet c={c} part={part} onClose={() => setPart(null)} onApply={update} onWill={n => update(x => spendWill(x, n).c)} />}
    </div>
  );
}

