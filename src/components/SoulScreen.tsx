// Экран Души (Player / Soul): SoulTrack (усложнённые правила), «Связи», «Воздействия». Имена — как в Figma.
import { Drum } from '../ui/Drum';
import type { Character, Effect, SoulPart } from '../data/types';
import { SOUL_PARTS, soulIcon } from '../data/soulParts';
import { Icon } from '../ui/icons';
import { CRACK_CELLS, SOUL_MAX, TIER_MODS, isLost, partCracks, soulTier, type SoulTier } from '../engine/soul';
import { Badge, ListRow, Message, ValueText, useLongPress } from './kit';
import { soulPartInfo, useInfo } from './InfoSheet';
import { AspectBadge, Plate, SectionHead, Group } from './sheet';
import { EffectsBlock } from './StatusSheet';

const TIER_LABEL: Record<SoulTier, string> = { human: 'Человек', detached: 'Отстранённый', alien: 'Чужой' };

/** SoulBadge: квадрат 32, знак части 20; whole — инверсный, cast — контур. */
export const SoulBadge = ({ part, cast }: { part: SoulPart; cast?: boolean }) =>
  <span className={`soul-badge${cast ? ' cast' : ''}`}><Icon name={soulIcon(part)} size={20} /></span>;

/** SoulCrack: клетка трещины 16 — empty / cracked / taint. */
export const SoulCrack = ({ state }: { state: 'empty' | 'cracked' | 'taint' }) => <span className={`soul-crack ${state}`} />;

/** Клетки трещин части: сначала Порчи, потом трещины. */
export function crackCells(c: Character, part: SoulPart): ('empty' | 'cracked' | 'taint')[] {
  const taints = c.taints.filter(t => t.part === part).length;
  const n = partCracks(c, part);
  return Array.from({ length: CRACK_CELLS }, (_, i) => (i < taints ? 'taint' : i < n ? 'cracked' : 'empty'));
}

/** Последствие сброшенной части: «Недуг» или «Расстройство». */
export const partStatus = (c: Character, part: SoulPart) =>
  (c.ailments ?? []).some(a => a.part === part) ? 'Недуг' : c.disorders.some(d => d.part === part) ? 'Расстройство' : 'Сброшена';

function SoulPartCell({ c, part, onOpen }: { c: Character; part: SoulPart; onOpen: () => void }) {
  const ref = SOUL_PARTS.find(p => p.part === part)!;
  const cast = isLost(c, part);
  const show = useInfo();
  const hold = useLongPress(() => show(soulPartInfo(c, part)));
  return (
    <button className={`soul-part${cast ? ' cast' : ''}`} onClick={onOpen} {...hold} aria-label={`${part}${cast ? ', сброшена' : ''}`}>
      <span className="top"><SoulBadge part={part} cast={cast} /><span className="aspects">{ref.aspects.map(a => <AspectBadge key={a} id={a} small />)}</span></span>
      <span className="name sans-label">{part}</span>
      <span className="bottom">
        {cast ? <span className="status sans-caption">{partStatus(c, part)}</span>
          : <span className="cracks">{crackCells(c, part).map((s, i) => <SoulCrack key={i} state={s} />)}</span>}
      </span>
    </button>
  );
}

export function SoulTrack({ c, onPart, onCheck }: { c: Character; onPart: (p: SoulPart) => void; onCheck: () => void }) {
  const tier = soulTier(c.soul.whole);
  const mods = TIER_MODS[tier];
  return (
    <div className="soul-track">
      <div className="head">
        <span className="score sans-display tnum"><Drum value={c.soul.whole} /><span>/</span>{SOUL_MAX}</span>
        <Plate shape="hex">{TIER_LABEL[tier]}</Plate>
      </div>
      <div className="check"><button className="button sans-button" onClick={onCheck}>Проверка Души</button></div>
      {tier !== 'human' && (
        <div className="note">
          <span className="pair"><span className="sans-value">Связи и ХАР в быту</span><Badge value={mods.cost} /></span>
          <span className="pair"><span className="sans-value">Искусства</span><Badge value={mods.gift} /></span>
        </div>
      )}
      <div className="parts">{SOUL_PARTS.map(p => <SoulPartCell key={p.part} c={c} part={p.part} onOpen={() => onPart(p.part)} />)}</div>
    </div>
  );
}

function BondsBlock({ c }: { c: Character }) {
  return (
    <Group id="soul:Связи" title="Связи">
      <div className="card-content">
        {c.bonds.length ? c.bonds.map(b => <ListRow key={b.id} name={b.name} meta={<ValueText value={String(b.value)} />} divider={false} />)
          : <Message title="Связей нет" text="Связи появятся при создании персонажа или от мастера." />}
      </div>
    </Group>
  );
}

export function SoulScreen({ c, onPart, onCheck, onEffect }: { c: Character; onPart: (p: SoulPart) => void; onCheck: () => void; onEffect?: (e?: Effect) => void }) {
  return <>
    <section className="soul"><SectionHead title="Душа" /><SoulTrack c={c} onPart={onPart} onCheck={onCheck} /></section>
    <BondsBlock c={c} />
    <EffectsBlock c={c} onEffect={onEffect} fold />
  </>;
}
