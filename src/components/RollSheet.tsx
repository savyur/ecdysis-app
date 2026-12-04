// Шторка броска: подготовка → (ввод вручную) → результат → (урон у атаки). Имена — как в Figma (RollSheet).
import { Drum } from '../ui/Drum';
import { useEffect, useState } from 'react';
import { useLogWrite } from '../store/log';
import { diceText, hits, effectiveArmor, ATTACK_KIND, type AttackKind } from '../engine/damage';
import { shotModes, ammoRange, defaultFire, volley, rollVolley, BURST_DICE, type ShotMode } from '../engine/combat';
import { ATTACK_SKILLS, UNARMED, REF_BY_ID, attackWith, type Weapon } from '../data/weapons';
import { weaponRef } from '../engine/items';
import { Hint, Labeled, SheetTop, SheetActions, Segment, Tag, ListRow, ValueText, Badge, Stepper, Chip, FieldRow, signed, type TagTone, type Action } from './kit';
import type { AspectId, Character, SoulPart } from '../data/types';
import { d100, step, isSuccess, target, modSum, type Mod, type Step } from '../engine/roll';
import { MARKS_MAX, markOf, skillMods, statMods } from '../engine/character';
import { burnoutMod, canReroll, rerollCost, BURNOUT, BURNOUT_AT } from '../engine/will';
import { knockSoulMod } from '../engine/aspects';
import { aspectName } from './sheet';
import { SKILL_BY_ID } from '../data/skills';

export type RollSubject = { kind: 'skill' | 'stat'; id: string; name: string; value: number; extra?: Mod[] } // extra — ярус книги при чтении и т. п.
  | { kind: 'soul'; id: 'soul'; name: string; value: number; meditation?: boolean; overflow?: AspectId; part?: SoulPart; root?: boolean }   // Проверка Души: Душа × 10, Стук, выгорание; без отметки. Медитация — «Связь рядом +10» (part — за часть); overflow — перенасыщение Аспекта; root — укоренение Порчи части
  | { kind: 'will'; id: 'will'; name: string; value: number }
  | { kind: 'art'; id: string; name: string; value: number; consonant?: boolean }; // Искусство: без Аспектов и отметки; встречная — с созвучием +20  // Сжечь Волю: value не нужен, цель = N ОВ × 5

const SITUATION = [-20, -10, 0, 10, 20];
// Перенос из kind: critSuccess → inverse, success → strong, fail → default, critFail → signal.
export const STEP_TAG: Record<Step, { tone: TagTone; label: string }> = {
  'crit-success': { tone: 'inverse', label: 'Критический успех' }, success: { tone: 'strong', label: 'Успех' },
  fail: { tone: 'default', label: 'Провал' }, 'crit-fail': { tone: 'signal', label: 'Критический провал' },
};
const pad = (n: number) => (n === 100 ? '100' : String(n).padStart(2, '0'));

export const StepTag = ({ s }: { s: Step }) => <Tag {...STEP_TAG[s]} />;

function Formula({ base, mods, label, situation, kind }: { base: number; mods: Mod[]; label: string; situation: number; kind?: Mod }) {
  return (
    <div className="formula sans-label">
      <span className="group">{label} <span className="tnum">{base}</span></span>
      {kind && <span className="group">· {kind.source} <span className="tnum">{signed(kind.value)}</span></span>}
      {mods.map(m => (
        <span className="group" key={m.source}>· {m.source} <Badge value={m.value} /></span>
      ))}
      <span className="group">· Ситуация <span className="tnum">{signed(situation)}</span></span>
    </div>
  );
}

const sourceName = (s: string) => (s === 'aspect' ? '' : s);
const ARMOR_MAX = 20;

const lastWeaponKey = (skill: string) => `ecdysis.lastWeapon.${skill}`;
function readLast(skill: string) { try { return localStorage.getItem(lastWeaponKey(skill)); } catch { return null; } }
function saveLast(skill: string, id: string) { try { localStorage.setItem(lastWeaponKey(skill), id); } catch { /* нет хранилища */ } }

/** Оружие из Инвентаря под это умение; для Ближнего боя ещё «Без оружия». */
export function weaponsFor(c: Character, skill: string): Weapon[] {
  const own = c.items.map(i => { const r = weaponRef(i); return r ? attackWith(r, skill) : null; }).filter((w): w is Weapon => !!w);
  const uniq = [...new Map(own.map(w => [w.id, w])).values()];
  return skill === 'melee' ? [...uniq, UNARMED] : uniq;
}

function Illustration() {
  return <svg className="illustration" viewBox="0 0 120 160" aria-hidden="true"><rect x="0.5" y="0.5" width="119" height="159" fill="none" stroke="currentColor" /><path d="M0 0L120 160M120 0L0 160" stroke="currentColor" /></svg>;
}

/** Предмет Инвентаря под оружие: сначала с патронами. */
const itemOf = (c: Character, w: Weapon) => c.items.find(i => (i.refId ?? i.id) === w.id && i.ammo) ?? c.items.find(i => (i.refId ?? i.id) === w.id);
/** Патроны считаются только у огнестрельной атаки (штык и приклад их не тратят). */
const ammoOf = (c: Character, w: Weapon) => (w.magazine !== undefined ? itemOf(c, w)?.ammo : undefined);

/**
 * onResult — итог проверки, один раз при закрытии (после переброса — итог переброса).
 * onAmmo — списать патроны из предмета; onWill — потратить ОВ (переброс).
 */
export function RollSheet({ c, subject, onClose, onResult, onAmmo, onWill, onBack }: {
  c: Character; subject: RollSubject; onClose: () => void; onResult: (success: boolean) => void;
  onAmmo?: (itemId: string, n: number) => void; onWill?: (n: number) => void; onBack?: () => void;
}) {
  const log = useLogWrite();
  const will = subject.kind === 'will';
  // Сжечь Волю: N от 1 до ОВ − 1; ОВ после траты ≤ 2 — выгорание −10.
  const [burn, setBurn] = useState(() => Math.max(1, Math.min(3, c.wp.cur - 1)));
  const [mode, setMode] = useState<'setup' | 'manual' | 'result' | 'damage'>('setup');
  const [situation, setSituation] = useState(0);
  const attack = subject.kind === 'skill' && ATTACK_SKILLS.includes(subject.id);
  const [kind, setKind] = useState<AttackKind>('normal');
  const weapons = attack ? weaponsFor(c, subject.id) : [];
  const [weaponId, setWeaponId] = useState<string | null>(() => {
    const last = attack ? readLast(subject.id) : null;
    return last && weapons.some(w => w.id === last) ? last : null;
  });
  const weapon = weapons.find(w => w.id === weaponId) ?? null;
  const item = weapon ? itemOf(c, weapon) : undefined;
  const ammo = weapon ? ammoOf(c, weapon) : undefined;
  const [fire, setFire] = useState<{ mode: ShotMode; n: number }>(() => (weapon ? defaultFire(weapon, ammo?.cur ?? Infinity) : { mode: 'single', n: 1 }));
  const pickWeapon = (w: Weapon) => { setWeaponId(w.id); setFire(defaultFire(w, ammoOf(c, w)?.cur ?? Infinity)); };
  const setMode2 = (m: ShotMode) => weapon && setFire({ mode: m, n: ammoRange(weapon, m, ammo?.cur ?? Infinity)[0] });
  const [ammoSpent, setAmmoSpent] = useState(false);
  const [dmgRolls, setDmgRolls] = useState<number[][]>([]);
  const [rolledTgt, setRolledTgt] = useState<number | null>(null);
  const [willSpent, setWillSpent] = useState<number | null>(null);
  const [armor, setArmor] = useState(0);
  const [text, setText] = useState('');
  const [roll, setRoll] = useState<number | null>(null);
  const meditation = subject.kind === 'soul' && !!subject.meditation;
  const [bond, setBond] = useState(false);


  const ref = subject.kind === 'skill' ? SKILL_BY_ID[subject.id] : undefined;
  const k = ATTACK_KIND[kind];
  const kindMod: Mod | undefined = attack && k.source ? { source: k.source, value: k.value } : undefined;
  const situational: Mod[] = [...(kindMod ? [kindMod] : []), ...(situation ? [{ source: 'Ситуация', value: situation }] : [])];
  const knock = subject.kind === 'soul' ? knockSoulMod(c.aspects) : 0;
  const baseMods = subject.kind === 'skill' ? skillMods(c, subject.id, subject.extra)
    : subject.kind === 'stat' ? [...statMods(c, subject.id), ...(subject.extra ?? [])]
    : will ? (c.wp.cur - burn <= BURNOUT_AT ? [BURNOUT] : [])
    : subject.kind === 'art' ? [...(subject.consonant ? [{ source: 'Созвучие', value: 20 }] : []), burnoutMod(c)].filter((m): m is Mod => !!m)
    : [...(knock ? [{ source: 'Стук', value: knock }] : []), ...(bond ? [{ source: 'Связь', value: 10 }] : []), burnoutMod(c)].filter((m): m is Mod => !!m);
  const value = will ? burn * 5 : subject.value;
  const sourceMods: Mod[] = baseMods.map(m => ({ source: m.source === 'aspect' && ref ? aspectName(ref.aspect) : sourceName(m.source), value: m.value }));
  const shown: Mod[] = [...sourceMods, ...situational];
  const unlocked = !!ref && c.aspects[ref.aspect].cur > c.aspects[ref.aspect].base;
  const tgt = target(value, [...baseMods, ...situational], unlocked);
  // Сумма умения и модификаторов 0 или ниже — бросок невозможен (Ядро → «Цель»).
  const blocks = (sit: number, kd: AttackKind = kind) => {
    const km = attack && ATTACK_KIND[kd].source ? [{ source: ATTACK_KIND[kd].source!, value: ATTACK_KIND[kd].value }] : [];
    const all = [...baseMods, ...km, ...(sit ? [{ source: 'Ситуация', value: sit }] : [])];
    return value + modSum(all) <= 0;
  };
  const floorHit = value > 0 && blocks(situation);
  // Почему варианты неактивны (аудит текстов, Т2).
  const blockedHint = (() => {
    const kinds = attack ? (Object.keys(ATTACK_KIND) as AttackKind[]).filter(id => blocks(situation, id)).map(id => ATTACK_KIND[id].label) : [];
    const sits = SITUATION.filter(v => blocks(v)).map(signed);
    const all = [...kinds, ...sits];
    if (!all.length || tgt === null) return undefined;
    const list = all.length > 1 ? `${all.slice(0, -1).join(', ')} и ${all[all.length - 1]}` : all[0];
    return `${list} ${all.length > 1 ? 'недоступны' : 'недоступно'}: цель станет 0 или ниже.`;
  })();
  const label = attack ? subject.name : subject.kind === 'skill' ? 'Умение' : subject.kind === 'soul' ? 'Душа' : subject.kind === 'art' ? 'Искусство' : will ? 'ОВ × 5' : subject.id;

  // Сжечь Волю: ОВ тратятся при броске, при любом исходе.
  const finish = (r: number) => { if (will) onWill?.(burn); setRoll(r); setRolledTgt(tgt); setMode('result'); };

  const parsed = text === '' ? null : Number(text) === 0 ? 100 : Number(text);
  const manualOk = parsed !== null && parsed >= 1 && parsed <= 100 && text.length <= 3;
  const s = roll !== null && rolledTgt !== null ? step(roll, rolledTgt) : null;
  const hit = attack && s !== null && hits(s);
  // Патроны списываются при любом исходе атаки: при «Урон» или при закрытии после результата.
  const spendAmmo = () => {
    if (!ammoSpent && item && ammo && fire.n > 0) { onAmmo?.(item.id, fire.n); setAmmoSpent(true); }
  };
  const close = () => {
    if (mode === 'result' || mode === 'damage') {
      if (mode === 'result' && weapon) spendAmmo();
      if (s && subject.kind !== 'stat') onResult(isSuccess(s));
      if (s && roll !== null && rolledTgt !== null) log({ kind: 'roll', what: weapon ? `${subject.name} · ${weapon.name}` : subject.name, target: rolledTgt, modifiers: shown, result: roll, step: s });
    }
    onClose();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const toDamage = () => {
    if (!weapon) return;
    saveLast(subject.id, weapon.id);
    spendAmmo();
    setDmgRolls(rollVolley(weapon, fire.mode, ammo ? fire.n : 1)); setArmor(0); setMode('damage');
  };
  // Переброс за ОВ: провал (не критический), один раз, ОВ > 0; цена 1d4 списывается сразу.
  const showReroll = !will && s !== null && canReroll(s, willSpent !== null, c);
  const reroll = () => { const n = rerollCost(); onWill?.(n); setWillSpent(n); setRoll(d100()); };
  // Список оружия — только при попадании (заметки тестирования 1 декабря); при промахе патроны списываются с выбранного оружия.
  const pickShown = attack && hit;
  const noAmmo = !!ammo && fire.n === 0;
  const hasFire = !!weapon && shotModes(weapon).length > 1;
  const [ammoLo, ammoHi] = weapon && ammo ? ammoRange(weapon, fire.mode, ammo.cur) : [0, 0];
  // Точное попадание при успехе: броня цели не действует (26. Бой).
  const ignoreArmor = kind === 'precise';
  const dmg = weapon && s && mode === 'damage' ? volley(weapon, fire.mode, dmgRolls, effectiveArmor(kind, armor), s) : null;
  const dmgDice = weapon && fire.mode === 'burst' ? { ...weapon.damage, count: weapon.damage.count * BURST_DICE } : weapon?.damage;
  const marks = Math.min(MARKS_MAX, markOf(c, subject.id) + 1);
  const markLine = markOf(c, subject.id) >= MARKS_MAX ? 'Отметок уже три: в конце вылазки бросок роста' : marks >= MARKS_MAX ? 'Отметка 3 из 3: в конце вылазки бросок роста' : `Отметка ${marks} из 3`;
  const markText = s === 'crit-fail' && attack ? `Осечка или оружие выпало — решает мастер. ${markLine}` : markLine;
  const spentText = willSpent !== null ? `Потрачено ${willSpent} ОВ` : '';
  const overflow = subject.kind === 'soul' ? subject.overflow : undefined;
  const soulPart = subject.kind === 'soul' ? subject.part : undefined;
  const root = subject.kind === 'soul' && !!subject.root;
  const markNote = meditation && s ? (isSuccess(s) ? 'Трещины стёрты' : soulPart ? `Часть сброшена: ${soulPart}` : 'Трещины стёрты. Одна часть Души сброшена')
    : root && s ? (isSuccess(s) ? 'Порча не укоренилась' : `Порча укоренилась. Часть сброшена: ${soulPart}`)
    : overflow && s ? (isSuccess(s) ? 'Перенасыщение выдержано' : 'Трещина от перенасыщения')
    : will && s ? `Потрачено ${burn} ОВ. ${isSuccess(s) ? 'Трещина отведена' : 'Трещина стоит'}`
    : s && subject.kind === 'skill' && !isSuccess(s) ? (spentText ? `${spentText}. ${markText}` : markText) : spentText;
  const resultActions: Action[] = hit
    ? [{ label: 'Готово', onClick: close }, { label: 'Урон', kind: 'primary', disabled: !weapon || noAmmo, onClick: toDamage }]
    : [...(showReroll ? [{ label: 'Переброс · 1d4 ОВ', onClick: reroll }] : []), { label: 'Готово', kind: 'primary' as const, onClick: close }];

  return (
    <div className="overlay" onClick={close}>
      <div className={`sheet roll-sheet${attack ? ' attack' : ''}`} role="dialog" aria-modal="true" aria-label={subject.name} onClick={e => e.stopPropagation()}>
        <SheetTop title={subject.name} onClose={close} onBack={mode === 'setup' ? onBack : undefined} />

        {mode === 'setup' && <>
          <div className="calc">
            <div className="card-row">
              <Illustration />
              <div className="target">
                <div className="target-number tnum">
                  {tgt === null ? <span className="sans-title">Нельзя</span> : <><span className="sans-display">{tgt}</span><span className="sans-title">%</span></>}
                </div>
                {will ? <div className="formula sans-label"><span className="group tnum">{burn} ОВ × 5 = {burn * 5}</span>
                  {sourceMods.map(m => <span className="group" key={m.source}>· {m.source} <Badge value={m.value} /></span>)}</div>
                  : <Formula base={value} mods={sourceMods} label={label} situation={situation} kind={kindMod} />}
                {tgt === null && (floorHit
                  ? <span className="warning sans-caption">Цель 0 или ниже — бросок невозможен</span>
                  : <span className="sans-label against">Нужно преимущество +20 или Аспект выше базы</span>)}
              </div>
            </div>
            {attack && <Labeled label="Атака"><Segment label="Вид атаки" value={kind} onChange={setKind}
              options={(Object.keys(ATTACK_KIND) as AttackKind[]).map(id => ({ value: id, label: `${ATTACK_KIND[id].label}${ATTACK_KIND[id].value ? ` ${signed(ATTACK_KIND[id].value)}` : ''}`, disabled: blocks(situation, id) }))} /></Labeled>}
            {will ? <><FieldRow label="ОВ" stepper={<Stepper label="ОВ" value={burn} min={1} max={Math.max(1, c.wp.cur - 1)} onChange={setBurn} />} />
              <Hint text="ОВ тратятся при любом исходе. Успех снимает новую трещину." /></>
              : meditation ? <Segment label="Связь" value={bond ? 'near' : 'none'} onChange={v => setBond(v === 'near')} options={[{ value: 'none', label: 'Без Связи' }, { value: 'near', label: 'Связь рядом +10' }]} />
              : <Labeled label="Ситуация"><Segment label="Ситуация" value={situation} onChange={setSituation} options={SITUATION.map(v => ({ value: v, label: signed(v), disabled: blocks(v) }))} /></Labeled>}
            {!will && !meditation && <Hint text={blockedHint} />}
          </div>
          <SheetActions actions={[
            { label: 'Ввести вручную', icon: 'ui/edit', disabled: tgt === null, onClick: () => { setText(''); setMode('manual'); } },
            { label: 'Бросить', icon: 'ui/die', kind: 'primary', disabled: tgt === null, onClick: () => finish(d100()) },
          ]} />
        </>}

        {mode === 'manual' && <>
          <div className="calc">
            <label className={`input-field${text && !manualOk ? ' error' : ''}`}>
              <span className="sans-section">Результат броска</span>
              <input className="sans-stat tnum" inputMode="numeric" autoFocus value={text}
                onChange={e => setText(e.target.value.replace(/\D/g, '').slice(0, 3))}
                onKeyDown={e => { if (e.key === 'Enter' && manualOk) finish(parsed!); }} />
              <span className="helper sans-caption">Результат от 01 до 100 (00 = 100)</span>
            </label>
          </div>
          <SheetActions actions={[
            { label: 'Назад', icon: 'ui/arrow-back', onClick: () => setMode('setup') },
            { label: 'Принять', icon: 'ui/check', kind: 'primary', disabled: !manualOk, onClick: () => finish(parsed!) },
          ]} />
        </>}

        {mode === 'result' && roll !== null && s && rolledTgt !== null && <>
          <div className={`calc${pickShown ? ' picks' : ''}`}>
            <div className={`card-row${pickShown ? '' : ' fill'}`}>
              <Illustration />
              <div className="result">
                <div className="result-line"><span className="sans-display tnum"><Drum mode="roll" spin value={pad(roll)} /></span><StepTag s={s} /></div>
                <span className="against sans-label tnum">Против цели {rolledTgt} · {will ? `${burn} ОВ × 5` : `${label} ${value}`}{shown.length ? ` · ${shown.map(m => `${m.source} ${signed(m.value)}`).join(' · ')}` : ''}{modSum([...baseMods, ...situational]) !== shown.reduce((a, m) => a + m.value, 0) ? ' (предел ±40)' : ''}</span>
                {markNote && <span className="mark-note sans-caption">{markNote}</span>}
              </div>
            </div>
            {pickShown && (
              <div className="weapon-pick">
                <span className="sans-label label">Оружие</span>
                {weapons.length ? (
                  <div className="weapons" role="radiogroup" aria-label="Оружие">
                    {weapons.map(w => (
                      <ListRow key={w.id} role="radio" ariaChecked={w.id === weaponId} selected={w.id === weaponId} name={w.name}
                        meta={<ValueText value={diceText(w.damage)} muted />} onClick={() => pickWeapon(w)} />
                    ))}
                  </div>
                ) : <span className="sans-label empty">Нет оружия для этого умения в Инвентаре</span>}
              </div>
            )}
            {pickShown && weapon && hasFire && <Segment label="Режим огня" value={fire.mode} onChange={setMode2}
              options={[{ value: 'single' as ShotMode, label: 'Выстрел' }, { value: 'burst' as ShotMode, label: 'Очередь', disabled: !!ammo && ammo.cur < 3 }]} />}
            {pickShown && ammo && (
              <div className="ammo">
                <FieldRow label="Патронов" stepper={<Stepper label="Патронов" value={fire.n} min={ammoLo} max={ammoHi} onChange={n => setFire({ ...fire, n })} />} />
                <span className={`ammo-note sans-caption${noAmmo ? ' signal' : ''}`}>{noAmmo ? 'Нет патронов' : `Останется ${ammo.cur - fire.n} из ${ammo.max}`}</span>
              </div>
            )}
          </div>
          <SheetActions actions={resultActions} />
        </>}

        {mode === 'damage' && dmg && weapon && dmgDice && <>
          <div className="calc damage">
            <div className="damage-result">
              <span className="sans-display tnum total"><Drum value={dmg.total} /></span>
              <span className="sans-label against tnum">{dmg.hits.length > 1 ? `${dmg.hits.length} × ` : ''}{diceText(dmgDice)} = {dmg.hits.map(h => h.raw).join(' + ')}{dmg.hits[0]?.max ? ' (максимум)' : ''}{armor && !ignoreArmor ? ` · броня −${armor}${dmg.hits.length > 1 ? ' за попадание' : ''}` : ''}{ignoreArmor ? ' · броня не действует' : ''}{dmg.hits.some(h => h.raw - h.armor < 1) ? ' · не меньше 1' : ''}</span>
              <div className="dice">{dmg.hits.flatMap(h => h.dice).map((d, i) => <Chip key={i} value={d} rollAt={i} />)}</div>
            </div>
            {!ignoreArmor && <div className="armor-row">
              <span className="sans-label">Броня цели</span>
              <Stepper label="Броня цели" value={armor} min={0} max={ARMOR_MAX} onChange={setArmor} />
            </div>}
          </div>
          <SheetActions actions={[{ label: 'Готово', kind: 'primary', onClick: close }]} />
        </>}
      </div>
    </div>
  );
}
