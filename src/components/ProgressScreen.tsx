// Экран прокачки (Player / Progress): PageHeader «Прокачка» с ролью, группы «ПО ОТМЕТКАМ», «ХАРАКТЕРИСТИКИ», «УМЕНИЯ», «ИСКУССТВА»,
// «ОККУЛЬТНЫЕ НАВЫКИ», «ЯЗЫКИ», «СВЯЗИ»; ActionBar «Сбросить» / «Сохранить N». Экраны → Player / Progress; Данные → «Прокачка».
import { useEffect, useState } from 'react';
import type { Character, Stat } from '../data/types';
import { SKILLS } from '../data/skills';
import { ART_NAME, LANGUAGES, LANG_BY_ID, LANG_KIND, OCCULT_BY_ID, TIER_ROMAN, artName } from '../data/occult';
import { STATS, growthRolls } from '../engine/character';
import { growthChanges, growthNames, type RestChange } from '../engine/rest';
import { artCeiling } from '../engine/occult';
import { NEW_PCT, SKILL_MAX, STAT_MAX, STAT_MIN, STEP, addSkill, addableSkills, changeCount, changed, growByMarks, markCount, readyCount, setStat, toggleTier } from '../engine/progress';
import { markText, Group } from './sheet';
import { ActionBar, ChangeRow, FieldRow, KeyValueRow, ListRow, Message, PageHeader, SheetActions, SheetTop, Stepper, type Action, useScrollTopOn } from './kit';
import { OccultRow } from './OccultScreen';
import { Icon } from '../ui/icons';
import { SectionHead } from './sheet';

/** Полные названия характеристик (решение Петра 22 ноября). */
const STAT_NAME: Record<Stat, string> = { СИЛ: 'Сила', ТЕЛ: 'Телосложение', ЛОВ: 'Ловкость', ИНТ: 'Интеллект', ВОЛ: 'Воля', ХАР: 'Харизма' };
const ceilingText = (pct: number) => { const t = artCeiling(pct); return t ? `до ступени ${TIER_ROMAN[t - 1]}` : 'закрыто'; };
export const UNSAVED = 'Правки не сохранены. Нажмите «←» ещё раз';

type Pick = 'art' | 'occult' | 'language';
const PICK_TITLE: Record<Pick, string> = { art: 'Искусства', occult: 'Оккультные Навыки', language: 'Языки' };
type Bond = Character['bonds'][number];
let seq = 0;
const newBondId = () => `b-${Date.now().toString(36)}-${(seq++).toString(36)}`;

const plus = (label: string, onClick: () => void) =>
  <button className="icon-button head-action" aria-label={`Добавить: ${label}`} onClick={onClick}><Icon name="ui/plus" /></button>;

export function ProgressScreen({ c, onBack, onSave }: { c: Character; onBack: () => void; onSave: (next: Character) => void }) {
  const [d, setD] = useState(c);
  const [armed, setArmed] = useState(false);
  const [pick, setPick] = useState<Pick | null>(null);
  const [bond, setBond] = useState<{ b?: Bond } | null>(null);
  // Итог броска роста: какие умения бросали, что выпало, как выросли. Держится до «Сбросить» или ухода с экрана.
  const [grown, setGrown] = useState<RestChange[] | null>(null);
  const count = changeCount(c, d);
  useEffect(() => { if (!count) setArmed(false); }, [count]);
  const back = () => { if (count && !armed) setArmed(true); else onBack(); };
  const edit = (f: (x: Character) => Character) => { setArmed(false); setD(f); };

  const marks = markCount(d);
  const ready = readyCount(d);
  const readyNames = growthNames(growthRolls(d, () => 0));
  const grow = () => { const rolls = growthRolls(d); const next = growByMarks(d, rolls); setGrown(growthChanges(d, next, rolls)); edit(() => next); };
  const skills = [...SKILLS].sort((a, b) => Number(d.marks[b.id] ?? 0) - Number(d.marks[a.id] ?? 0));
  const arts = Object.keys(d.arts);
  const setPct = (id: string, v: number) => edit(x => ({ ...x, languages: x.languages.map(l => (l.id === id ? { ...l, pct: v } : l)) }));

  return (
    <div className="screen progress-screen">
      <PageHeader title="Прокачка" role="Игрок" onBack={back} />
      <main className="screen-content">
        {(marks > 0 || grown) && <Group id="progress:По отметкам" title="По отметкам">
          <div className="card-content">
            {marks > 0 && <Message title={`С тремя отметками: ${ready}`}
              text={`${readyNames.length ? `Бросок роста: ${readyNames.join(', ')}. ` : ''}Бросок роста d100: выше умения — +5%. Потом стираются все отметки, и меньше трёх тоже.`}
              action={{ label: ready ? 'Бросок роста' : 'Стереть отметки', onClick: grow }} />}
            {grown && <div className="changes">
              {grown.length ? grown.map(r => <ChangeRow key={r.key} label={r.label} from={r.from} to={r.to} />) : <Message title="Отметки стёрты" text="Умений с тремя отметками не было." />}
            </div>}
          </div>
        </Group>}

        <Group id="progress:Характеристики" title="Характеристики">
          <div className="card-content">
            {STATS.map((s, i) => <ListRow key={s} control name={STAT_NAME[s]} divider={i > 0} changed={changed.stat(c, d, s)}
              meta={<Stepper label={STAT_NAME[s]} value={d.stats[s]} min={STAT_MIN} max={STAT_MAX} step={STEP.stat} onChange={v => edit(x => setStat(x, s, v, c))} />} />)}
          </div>
        </Group>

        <Group id="progress:Умения" title="Умения">
          <div className="card-content">
            {skills.map((s, i) => <ListRow key={s.id} control name={s.name} mark={markText(d, s.id)} divider={i > 0} changed={changed.skill(c, d, s.id)}
              meta={<Stepper label={s.name} value={d.skills[s.id] ?? 0} min={0} max={SKILL_MAX} step={STEP.skill} onChange={v => edit(x => ({ ...x, skills: { ...x.skills, [s.id]: v } }))} />} />)}
          </div>
        </Group>

        <Group id="progress:Искусства" title="Искусства" action={plus('Искусство', () => setPick('art'))}>
          <div className="card-content">
            {arts.length ? arts.map((id, i) => <ListRow key={id} control name={artName(id)} spec={ceilingText(d.arts[id] ?? 0)} divider={i > 0} changed={changed.art(c, d, id)}
              meta={<Stepper label={artName(id)} value={d.arts[id] ?? 0} min={0} max={SKILL_MAX} step={STEP.skill} onChange={v => edit(x => ({ ...x, arts: { ...x.arts, [id]: v } }))} />} />)
              : <Message title="Искусств нет" text="Искусство добавляется кнопкой «+»." />}
          </div>
        </Group>

        <Group id="progress:Оккультные Навыки" title="Оккультные Навыки" action={plus('Навык', () => setPick('occult'))}>
          <div className="card-content occult-list edit">
            {d.occult.length ? d.occult.map(sk => <OccultRow key={sk.skillId} c={d} sk={sk} changed={changed.skillTiers(c, d, sk.skillId)}
              onStep={n => edit(x => toggleTier(x, sk.skillId, n))} />)
              : <Message title="Навыков нет" text="Их дают книги. Навык из открытого Искусства добавляется кнопкой «+»." />}
          </div>
        </Group>

        <Group id="progress:Языки" title="Языки" action={plus('Язык', () => setPick('language'))}>
          <div className="card-content">
            {d.languages.length ? d.languages.map((l, i) => {
              const ref = LANG_BY_ID[l.id];
              return <ListRow key={l.id} control name={l.name ?? ref?.name ?? l.id} spec={ref ? LANG_KIND[ref.kind] : l.name ? LANG_KIND.open : undefined} mark={markText(d, l.id)}
                divider={i > 0} changed={changed.lang(c, d, l.id)}
                meta={<Stepper label={l.name ?? ref?.name ?? l.id} value={l.pct} min={0} max={SKILL_MAX} step={STEP.skill} onChange={v => setPct(l.id, v)} />} />;
            }) : <Message title="Языков нет" text="Язык добавляется кнопкой «+»." />}
          </div>
        </Group>

        <Group id="progress:Связи" title="Связи" action={plus('Связь', () => setBond({}))}>
          <div className="card-content">
            {d.bonds.length ? d.bonds.map((b, i) => <ListRow key={b.id} control name={b.name} divider={i > 0} changed={changed.bond(c, d, b.id)} onClick={() => setBond({ b })}
              meta={<Stepper label={b.name} value={b.value} min={0} max={d.stats['ХАР']} step={STEP.bond}
                onChange={v => edit(x => ({ ...x, bonds: x.bonds.map(y => (y.id === b.id ? { ...y, value: v } : y)) }))} />} />)
              : <Message title="Связей нет" text="Связь добавляется кнопкой «+»." />}
          </div>
        </Group>
      </main>
      <ActionBar count={count} warning={armed ? UNSAVED : undefined} onReset={() => { setArmed(false); setGrown(null); setD(c); }} onSave={() => { setArmed(false); onSave(d); }} />

      {pick && <PickSheet c={d} kind={pick} onClose={() => setPick(null)} onAdd={ids => edit(x => addPicked(x, pick, ids))} />}
      {bond && <FormSheet bond={bond.b} max={d.stats['ХАР']} onClose={() => setBond(null)}
        onSave={b => edit(x => ({ ...x, bonds: x.bonds.some(y => y.id === b.id) ? x.bonds.map(y => (y.id === b.id ? b : y)) : [...x.bonds, b] }))}
        onRemove={id => edit(x => ({ ...x, bonds: x.bonds.filter(y => y.id !== id) }))} />}
    </div>
  );
}

/** Добавить выбранное: Искусство и язык — с NEW_PCT, Навык — из открытого Искусства. */
export function addPicked(c: Character, kind: Pick, ids: string[]): Character {
  if (kind === 'art') return { ...c, arts: { ...c.arts, ...Object.fromEntries(ids.map(id => [id, NEW_PCT])) } };
  if (kind === 'language') return { ...c, languages: [...c.languages, ...ids.filter(id => !c.languages.some(l => l.id === id)).map(id => ({ id, pct: NEW_PCT }))] };
  return ids.reduce(addSkill, c);
}

type Entry = { id: string; name: string; spec?: string; details?: string };
function entries(c: Character, kind: Pick): Entry[] {
  if (kind === 'art') return Object.entries(ART_NAME).filter(([id]) => !(c.arts[id] > 0)).map(([id, name]) => ({ id, name }));
  if (kind === 'language') return LANGUAGES.filter(l => !l.hidden && !c.languages.some(x => x.id === l.id)).map(l => ({ id: l.id, name: l.name, spec: LANG_KIND[l.kind] }));
  return addableSkills(c).map(o => ({ id: o.id, name: o.name, details: OCCULT_BY_ID[o.id].arts.map(a => artName(a.art)).join(' · ') }));
}

/** Шторка выбора (как AddItemSheet step=search): поиск, выбор нескольких, «Добавить N». */
export function PickSheet({ c, kind, onClose, onAdd }: { c: Character; kind: Pick; onClose: () => void; onAdd: (ids: string[]) => void }) {
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const list = entries(c, kind);
  const shown = list.filter(e => e.name.toLowerCase().includes(q.trim().toLowerCase()));
  const listRef = useScrollTopOn<HTMLDivElement>(q);
  const empty = kind === 'occult' && !list.length ? 'Навык берётся из открытого Искусства. Сначала откройте Искусство.' : 'В справочнике такого нет.';
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet add-sheet" role="dialog" aria-modal="true" aria-label={`Добавить: ${PICK_TITLE[kind]}`} onClick={e => e.stopPropagation()}>
        <SheetTop title={PICK_TITLE[kind]} onClose={onClose} />
        <div className="body search-step">
          <label className="input-field search">
            <input type="search" placeholder="Поиск" aria-label="Поиск" value={q} onChange={e => setQ(e.target.value)} />
          </label>
          <div className="results-list" ref={listRef}>
            {shown.length ? shown.map((e, n) => {
              const on = picked.includes(e.id);
              return <ListRow key={e.id} name={e.name} spec={e.spec} details={e.details} divider={n > 0} selected={on}
                role="checkbox" ariaChecked={on} onClick={() => setPicked(p => (on ? p.filter(x => x !== e.id) : [...p, e.id]))} />;
            }) : <Message title="Ничего не нашлось" text={empty} />}
          </div>
        </div>
        <SheetActions tight actions={[{ label: 'Отмена', onClick: onClose }, { label: picked.length ? `Добавить ${picked.length}` : 'Добавить', kind: 'primary', disabled: !picked.length, onClick: () => { onAdd(picked); onClose(); } }]} />
      </div>
    </div>
  );
}

/** FormSheet (Связь): add / edit / delete. Имя и «Значение» 0…ХАР; «Удалить» в два нажатия. */
export function FormSheet({ bond, min = 0, max, onClose, onSave, onRemove }: { bond?: Bond; min?: number; max: number; onClose: () => void; onSave: (b: Bond) => void; onRemove: (id: string) => void }) {
  const [name, setName] = useState(bond?.name ?? '');
  const [value, setValue] = useState(bond?.value ?? max);
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const mode = !bond ? 'add' : armed ? 'delete' : 'edit';
  const ok = !!name.trim();
  const save = () => { onSave({ id: bond?.id ?? newBondId(), name: name.trim(), value }); onClose(); };
  const actions: Action[] = [
    { label: 'Отмена', onClick: onClose },
    ...(bond ? [{ label: 'Удалить', kind: armed ? 'signal' : undefined, onClick: () => { if (armed) { onRemove(bond.id); onClose(); } else setArmed(true); } } as Action] : []),
    { label: bond ? 'Готово' : 'Добавить', kind: 'primary', disabled: !ok, onClick: save },
  ];
  return (
    <div className="overlay" onClick={onClose}>
      <div className={`sheet form-sheet${armed ? ' signal-line' : ''}`} role="dialog" aria-modal="true" aria-label={bond ? bond.name : 'Новая Связь'} onClick={e => e.stopPropagation()}>
        <SheetTop title={bond ? bond.name : 'Новая Связь'} onClose={onClose} handle={mode === 'delete' ? 'crestSignal' : mode === 'edit' ? 'crest' : 'grip'} />
        <div className="body">
          <label className="input-field">
            <input autoFocus value={name} onChange={e => setName(e.target.value)} aria-label="Имя" />
            <span className="helper sans-caption">Имя</span>
          </label>
          {/* Создание: Связь равна Харизме — статичное значение без Stepper (С5, 3 декабря). */}
          {min === max ? <KeyValueRow k="Значение" value={String(max)} />
            : <FieldRow label="Значение" stepper={<Stepper label="Значение" value={value} min={min} max={max} onChange={setValue} />} />}
          {/* Почему кнопки Stepper не нажимаются: Связь не выше Харизмы, при создании — равна ей. */}
          <span className="hint sans-caption">{min === max ? `Новая Связь равна Харизме: ${max}.` : `Связь не выше Харизмы: ${max}.`}</span>
        </div>
        <SheetActions tight warning={armed ? 'Связь удалится. Нажмите «Удалить» ещё раз' : undefined} actions={actions} />
      </div>
    </div>
  );
}
