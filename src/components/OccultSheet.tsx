// Шторка каста (OccultSheet): ступень с масштабом, плата, порог с источниками, недобор, «Применить −N», «Встречная».
// Шаги main / source. Логика — Данные → «Оккультное и прокачка: логика»; правило — Ядро → «Каст».
import { useEffect, useState } from 'react';
import type { AspectId, ArtId, Character, OccultSkill, Tier } from '../data/types';
import { OCCULT_BY_ID, SCALE_ROWS, TIERS, TIER_ROMAN, TIER_SCALE, artName } from '../data/occult';
import { RULES, castSkill, consonant, itemName, itemSource, openAspects, skillTiers, tierState, type CastResult } from '../engine/occult';
import { castCost, castThreshold, checkThreshold, sums, CRACK_COVER, type Source } from '../engine/threshold';
import { ChangeRow, CheckRow, ListRow, Message, Segment, SheetActions, SheetTop, ValueText } from './kit';
import { AspectBadge, SectionHead, aspectName } from './sheet';
import { Note } from './SoulPartSheet';

export function OccultSheet({ c, sk, onClose, onCast, onOppose, onArt }: {
  c: Character; sk: OccultSkill; onClose: () => void;
  onCast: (r: CastResult, info: { title: string; aspect: AspectId; sources: string[] }) => void;
  onOppose: (art: string, consonant: boolean) => void; onArt: (art: string) => void;
}) {
  const ref = OCCULT_BY_ID[sk.skillId];
  const t = skillTiers(c, sk);
  const pays = openAspects(sk, ref);
  const [tier, setTier] = useState<Tier>(1);
  const [pay, setPay] = useState<AspectId>(pays[0]);
  const [sources, setSources] = useState<string[]>([]);
  const [step, setStep] = useState<'main' | 'source'>('main');
  const [picked, setPicked] = useState<string[]>([]);
  const [crack, setCrack] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const need = castThreshold(tier);
  const srcs = c.items.filter(i => sources.includes(i.id)).map(itemSource).filter((s): s is Source => !!s);
  const total = sums(c.aspects, srcs)[pay];
  const chk = checkThreshold([[{ aspect: pay, value: need }]], sums(c.aspects, srcs), false);
  const short = chk.met ? 0 : chk.shortfall;
  const tierOpen = tierState(t, tier) === 'open';
  const ok = tierOpen && (short === 0 || (crack && short <= CRACK_COVER));
  const preview = ok ? castSkill(c, pay, tier, sources) : null;
  const cost = castCost(tier, RULES);
  const scale = TIER_SCALE[tier];
  const use = ref.arts.find(a => a.art === sk.art) ?? ref.arts[0];
  const shortText = (n: number) => (n > 0 ? `${aspectName(pay)} · не хватает ${n}` : `${aspectName(pay)} · ${need} из ${need}`);

  if (step === 'source') {
    const pickTotal = sums(c.aspects, c.items.filter(i => [...sources, ...picked].includes(i.id)).map(itemSource).filter((s): s is Source => !!s))[pay];
    const list = c.items.filter(i => !sources.includes(i.id) && (itemSource(i)?.aspects[pay] ?? 0) > 0)
      .sort((a, b) => (itemSource(b)!.aspects[pay] ?? 0) - (itemSource(a)!.aspects[pay] ?? 0));
    return (
      <div className="overlay" onClick={onClose}>
        <div className="sheet occult-sheet" role="dialog" aria-modal="true" aria-label="Источники" onClick={e => e.stopPropagation()}>
          <SheetTop title="Источники" subtitle={shortText(Math.max(0, need - pickTotal))} onClose={onClose} />
          <div className="body results">
            {list.length ? list.map(i => {
              const on = picked.includes(i.id);
              return <ListRow key={i.id} name={itemName(i)} role="checkbox" ariaChecked={on} selected={on}
                meta={<span className="aspect-num"><AspectBadge id={pay} small /><span className="sans-value tnum">{itemSource(i)!.aspects[pay]}</span></span>}
                onClick={() => setPicked(p => (on ? p.filter(x => x !== i.id) : [...p, i.id]))} />;
            }) : <Message title={`Нет предметов с Аспектом ${aspectName(pay)}`} />}
          </div>
          <SheetActions actions={[
            { label: 'Назад', onClick: () => { setPicked([]); setStep('main'); } },
            { label: `Добавить ${picked.length}`, kind: 'primary', disabled: !picked.length, onClick: () => { setSources(s => [...s, ...picked]); setPicked([]); setStep('main'); } },
          ]} />
        </div>
      </div>
    );
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet occult-sheet" role="dialog" aria-modal="true" aria-label={ref.name} onClick={e => e.stopPropagation()}>
        <SheetTop title={ref.name} subtitle={`${artName(sk.art)} ${c.arts[sk.art] ?? 0}% · ${aspectName(pay)} ${c.aspects[pay].cur}`} onClose={onClose} />
        <div className="body">
          <section className="block">
            <SectionHead title="Ступень" />
            <Segment label="Ступень" value={tier} onChange={setTier}
              options={TIERS.map(n => ({ value: n, label: TIER_ROMAN[n - 1], disabled: tierState(t, n) !== 'open' }))} />
            <div className="scale">
              <span className="sans-label">{scale.name} · порог {need} · трата {cost}</span>
              {SCALE_ROWS.map(([k, label]) => <div key={k} className="scale-row"><span className="key sans-caption">{label}</span><span className="val sans-caption">{scale[k]}</span></div>)}
            </div>
          </section>
          <section className="block">
            <SectionHead title="Плата" />
            <Segment label="Плата" value={pay} onChange={a => { setPay(a); setSources([]); setCrack(false); }}
              options={[...pays.map(a => ({ value: a, label: `${aspectName(a)} · ${need}` })), ...(pays.length < 2 ? [{ value: '—' as AspectId, label: '—', disabled: true }] : [])]} />
          </section>
          <section className="block">
            <SectionHead title="Порог" />
            <div className="sum">
              <span className="parts sans-label">{[`${aspectName(pay)} ${c.aspects[pay].cur}`, ...srcs.map(s => `${itemName(c.items.find(i => i.id === s.id)!)} ${s.aspects[pay] ?? 0}`)].join(' + ')}</span>
              <span className="total sans-value tnum">{total} / {need}</span>
            </div>
            {sources.map(id => <ListRow key={id} name={itemName(c.items.find(i => i.id === id)!)} meta={<ValueText value="✕" muted />} onClick={() => { setSources(s => s.filter(x => x !== id)); setCrack(false); }} />)}
            <button className="button slot sans-button" onClick={() => setStep('source')}>+ Источник</button>
            {short > 0 && <span className="warning sans-caption">{short <= CRACK_COVER ? `Не хватает ${short}` : `Не хватает ${short}: трещина покрывает до ${CRACK_COVER}`}</span>}
            {short > 0 && short <= CRACK_COVER && <CheckRow label="Взять трещину" checked={crack} signal onChange={setCrack} />}
            {preview && <ChangeRow lead={<AspectBadge id={pay} />} label={aspectName(pay)} from={c.aspects[pay].cur} to={preview.c.aspects[pay].cur} />}
          </section>
          <section className="block">
            <SectionHead title="Искусство" />
            <Segment label="Искусство" value={sk.art as ArtId} onChange={a => onArt(a)}
              options={ref.arts.map(a => ({ value: a.art, label: `${artName(a.art)} ${c.arts[a.art] ?? 0}%`, disabled: !(c.arts[a.art] > 0) }))} />
            {use && <Note key={use.art} quote short={use.quote} full={use.description} />}
          </section>
        </div>
        <SheetActions actions={[
          { label: 'Встречная', onClick: () => onOppose(sk.art, consonant(c, ref)) },
          { label: `Применить −${cost}`, kind: 'primary', disabled: !ok || !preview,
            onClick: () => { if (preview) onCast(preview, { title: `${ref.name} · ${TIER_ROMAN[tier - 1]}`, aspect: pay, sources }); } },
        ]} />
      </div>
    </div>
  );
}
