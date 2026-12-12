// Шторка каста (OccultSheet): ступень с масштабом, плата, порог с источниками, недобор, «Применить −N», «Встречная».
// Шаги main / source. Логика — Данные → «Оккультное и прокачка: логика»; правило — Ядро → «Каст».
import { useEffect, useState } from 'react';
import type { AspectId, ArtId, Character, OccultSkill, Tier } from '../data/types';
import { OCCULT_BY_ID, SCALE_ROWS, TIERS, TIER_ROMAN, TIER_SCALE, artName } from '../data/occult';
import { useRules } from '../store/settings';
import { castSkill, consonant, openAspects, skillTiers, tierState, type CastResult } from '../engine/occult';
import { castCost, castThreshold } from '../engine/threshold';
import { SourceStep, ThresholdBlock, shortfallOf, thresholdOk } from './Threshold';
import { ChangeRow, Lore, Segment, SheetActions, SheetTop, Tech } from './kit';
import { AspectBadge, SectionHead, aspectName } from './sheet';

export function OccultSheet({ c, sk, onClose, onCast, onOppose, onArt }: {
  c: Character; sk: OccultSkill; onClose: () => void;
  onCast: (r: CastResult, info: { title: string; aspect: AspectId; sources: string[] }) => void;
  onOppose: (art: string, consonant: boolean) => void; onArt: (art: string) => void;
}) {
  const rules = useRules();
  const ref = OCCULT_BY_ID[sk.skillId];
  const t = skillTiers(c, sk);
  const pays = openAspects(sk, ref);
  const [tier, setTier] = useState<Tier>(1);
  const [pay, setPay] = useState<AspectId>(pays[0]);
  const [sources, setSources] = useState<string[]>([]);
  const [step, setStep] = useState<'main' | 'source'>('main');
  const [crack, setCrack] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const need = castThreshold(tier);
  const short = shortfallOf(c, pay, need, sources);
  const tierOpen = tierState(t, tier) === 'open';
  const ok = tierOpen && thresholdOk(short, crack);
  const preview = ok ? castSkill(c, pay, tier, sources, rules) : null;
  const cost = castCost(tier, rules);
  const scale = TIER_SCALE[tier];
  const use = ref.arts.find(a => a.art === sk.art) ?? ref.arts[0];

  if (step === 'source') return <SourceStep c={c} aspect={pay} need={need} sources={sources} className="occult-sheet" onClose={onClose}
    onBack={() => setStep('main')} onAdd={ids => { setSources(s => [...s, ...ids]); setStep('main'); }} />;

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
          <ThresholdBlock c={c} aspect={pay} need={need} sources={sources} crack={crack} onSources={setSources} onCrack={setCrack} onAdd={() => setStep('source')} />
          {preview && <section className="block">
            <ChangeRow lead={<AspectBadge id={pay} />} label={aspectName(pay)} from={c.aspects[pay].cur} to={preview.c.aspects[pay].cur} />
          </section>}
          <section className="block">
            <SectionHead title="Искусство" />
            <Segment label="Искусство" value={sk.art as ArtId} onChange={a => onArt(a)}
              options={ref.arts.map(a => ({ value: a.art, label: `${artName(a.art)} ${c.arts[a.art] ?? 0}%`, disabled: !(c.arts[a.art] > 0) }))} />
            <Tech text={ref.use} />
            {use && <><Lore key={use.art} isQuote text={use.quote} /><Tech key={`r${use.art}`} text={use.rule} /></>}
          </section>
        </div>
        <SheetActions actions={[
          { label: 'Встречная проверка', onClick: () => onOppose(sk.art, consonant(c, ref)) },
          { label: `Применить −${cost}`, kind: 'primary', disabled: !ok || !preview,
            onClick: () => { if (preview) onCast(preview, { title: `${ref.name} · ${TIER_ROMAN[tier - 1]}`, aspect: pay, sources }); } },
        ]} />
      </div>
    </div>
  );
}
