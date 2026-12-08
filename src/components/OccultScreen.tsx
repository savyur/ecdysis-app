// Экран «Оккультное» (Player / Occult): «ИСКУССТВА», «ОККУЛЬТНЫЕ НАВЫКИ», «ЯЗЫКИ». Имена — как в Figma (OccultRow, OccultStep).
import type { Character, OccultSkill } from '../data/types';
import { LANG_BY_ID, LANG_KIND, OCCULT_BY_ID, TIERS, TIER_ROMAN, artName } from '../data/occult';
import { artCeiling, openAspects, skillTiers, tierState } from '../engine/occult';
import { castThreshold } from '../engine/threshold';
import { Hint, ListRow, Message, ValueText, useLongPress } from './kit';
import { artInfo, langInfo, occultInfo, useInfo } from './InfoSheet';
import { AspectBadge, SectionHead, markText, Group } from './sheet';

const ceilingText = (pct: number) => { const t = artCeiling(pct); return t ? `до ступени ${TIER_ROMAN[t - 1]}` : 'закрыто'; };

/** OccultStep: ступень Навыка «I 4»; open — заливка, pending — книга прочитана, Искусство ниже потолка; closed — рамка. */
export function OccultStep({ n, state, onClick }: { n: number; state: 'open' | 'pending' | 'closed'; onClick?: () => void }) {
  const body = <><span className="sans-label">{TIER_ROMAN[n - 1]}</span><span className="sans-label tnum">{castThreshold(n as 1)}</span></>;
  // size=edit (прокачка): кнопка 44 — открыть следующую ступень или закрыть последнюю.
  if (onClick) return <button className={`occult-step edit ${state}`} aria-label={`Ступень ${TIER_ROMAN[n - 1]}`} aria-pressed={state !== 'closed'} onClick={onClick}>{body}</button>;
  return <span className={`occult-step ${state}`}>{body}</span>;
}

/** OccultRow: mode view — кнопка, открывает OccultSheet; mode edit — прокачка, ступени нажимаются (onStep); с onOpen нажимается и Info (создание: снять Навык). */
/** allAspects — все Аспекты Навыка (создание: выбор по значениям Аспектов персонажа), не только открытые. */
export function OccultRow({ c, sk, onOpen, onStep, changed, allAspects }: { c: Character; sk: OccultSkill; onOpen?: () => void; onStep?: (n: number) => void; changed?: boolean; allAspects?: boolean }) {
  const ref = OCCULT_BY_ID[sk.skillId];
  const show = useInfo();
  const hold = useLongPress(() => show(occultInfo(sk.skillId, sk)));
  if (!ref) return null;
  const t = skillTiers(c, sk);
  const info = <>
    <span className="top">
      <span className="name sans-label">{ref.name}</span>
      <span className="aspects">{(allAspects ? ref.aspects : openAspects(sk, ref)).map(a => <span key={a} className="aspect-num"><AspectBadge id={a} small /><span className="sans-value tnum">{c.aspects[a].cur}</span></span>)}</span>
    </span>
    <span className="art sans-label">{artName(sk.art)} {c.arts[sk.art] ?? 0}%</span>
  </>;
  const body = <>
    {onStep && onOpen ? <button className="info" aria-label={`Снять: ${ref.name}`} onClick={onOpen} {...hold}>{info}</button> : info}
    <span className="steps">{TIERS.map(n => <OccultStep key={n} n={n} state={tierState(t, n)} onClick={onStep ? () => onStep(n) : undefined} />)}</span>
  </>;
  if (onStep) return <div className={`occult-row edit${changed ? ' changed' : ''}`}>{body}</div>;
  return <button className="occult-row" onClick={onOpen} {...hold}>{body}</button>;
}

/** OccultRow mode=view для выбора (создание, шторка «Навыки»): имя и Аспекты с базами персонажа, ниже Искусства. Без шкалы ступеней. */
export function OccultPickRow({ c, id, selected, disabled, onClick }: { c: Character; id: string; selected: boolean; disabled: boolean; onClick: () => void }) {
  const ref = OCCULT_BY_ID[id];
  const show = useInfo();
  const hold = useLongPress(() => show(occultInfo(id)));
  if (!ref) return null;
  return (
    <button className={`occult-row${selected ? ' selected' : ''}`} role="checkbox" aria-checked={selected} disabled={disabled} onClick={onClick} {...hold}>
      <span className="top">
        <span className="name sans-label">{ref.name}</span>
        <span className="aspects">{ref.aspects.map(a => <span key={a} className="aspect-num"><AspectBadge id={a} small /><span className="sans-value tnum">{c.aspects[a].base}</span></span>)}</span>
      </span>
      <span className="art sans-label">{ref.arts.map(a => artName(a.art)).join(' · ')}</span>
    </button>
  );
}

export function OccultScreen({ c, onArt, onSkill, onLanguage }: {
  c: Character; onArt: (id: string) => void; onSkill: (sk: OccultSkill) => void; onLanguage: (id: string) => void;
}) {
  const arts = Object.entries(c.arts).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const show = useInfo();
  return <>
    <Group id="occult:Искусства" title="Искусства">
      <div className="card-content">
        {arts.length ? arts.map(([id, v], i) => <ListRow key={id} name={artName(id)} spec={ceilingText(v)} meta={<ValueText value={`${v}%`} />} divider={i > 0} onClick={() => onArt(id)} onLongPress={() => show(artInfo(id, v))} />)
          : <Message title="Искусств нет" text="Искусства открывает мастер. Значение — в «Прокачке»." />}
      </div>
    </Group>
    <Group id="occult:Оккультные Навыки" title="Оккультные Навыки">
      <div className="card-content occult-list">
        {c.occult.length ? c.occult.map(sk => <OccultRow key={sk.skillId} c={c} sk={sk} onOpen={() => onSkill(sk)} />)
          : <Message title="Навыков нет" text="Их дают книги." />}
      </div>
      {c.occult.length > 0 && <Hint text="Ступень: римская цифра — номер, число — порог." />}
    </Group>
    <Group id="occult:Языки" title="Языки">
      <div className="card-content">
        {c.languages.length ? c.languages.map((l, i) => {
          const ref = LANG_BY_ID[l.id];
          return <ListRow key={l.id} name={l.name ?? ref?.name ?? l.id} spec={ref ? LANG_KIND[ref.kind] : l.name ? LANG_KIND.open : undefined} mark={markText(c, l.id)}
            meta={<ValueText value={`${l.pct}%`} />} divider={i > 0} onClick={() => onLanguage(l.id)} onLongPress={() => show(langInfo(l.id, l.pct, l.name))} />;
        }) : <Message title="Языков нет" text="Язык добавляется в «Прокачке» (карандаш в шапке листа)." />}
      </div>
    </Group>
  </>;
}
