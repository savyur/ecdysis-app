// Шторка книги (BookSheet): closed / study / source / read. Изучение: добор Аспекта до порога, бросок языка (ярус книги) или переводчик.
// Компоненты → BookSheet; Ядро → «Ступени и книги». Первый абзац карточки виден всегда, остальные — после успеха.
import { useEffect, useRef, useState } from 'react';
import type { Character, ItemInstance } from '../data/types';
import { BOOK_BY_ID, LANG_BY_ID, OCCULT_BY_ID, TIER_ROMAN } from '../data/occult';
import { bookTier, type CastResult } from '../engine/occult';
import { isRead, payStudy, studyCost, tierLangMod } from '../engine/inventory';
import { ChangeRow, KeyValueRow, Segment, SheetActions, SheetTop, signed, type Action } from './kit';
import { Note } from './SoulPartSheet';
import { AspectBadge, SectionHead, aspectName } from './sheet';
import { SourceStep, ThresholdBlock, shortfallOf, thresholdOk } from './Threshold';
import { RollSheet } from './RollSheet';
import { useRules } from '../store/settings';

export const STUDY_FAILED = 'Смысл содержимого ускользает. Стоит попробовать позже.';

/** Абзацы карточки: первый — внешний вид книги, остальные — содержимое. */
const paragraphs = (d: string) => d.split('\n\n').map(p => p.trim()).filter(Boolean);

export function BookSheet({ c, item, onClose, onPay, onFinish }: {
  c: Character; item: ItemInstance; onClose: () => void;
  /** Оплата изучения (Аспект и источники). */
  onPay: (r: CastResult, sources: string[]) => void;
  /** Итог изучения: успех / провал, язык для отметки. */
  onFinish: (ok: boolean, langId?: string) => void;
}) {
  const rules = useRules();
  const b = BOOK_BY_ID[item.refId!];
  const read = isRead(c, item);
  const [step, setStep] = useState<'closed' | 'study' | 'source' | 'roll' | 'read'>(read ? 'read' : 'closed');
  const [sources, setSources] = useState<string[]>([]);
  const [crack, setCrack] = useState(false);
  const [mode, setMode] = useState<'lang' | 'translator'>('lang');
  // Оплата ждёт итога броска: закрыть бросок до результата — без траты.
  const pending = useRef<{ r: CastResult; sources: string[] } | null>(null);
  const result = useRef<boolean | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const tier = bookTier(b.threshold);
  const cost = studyCost(b.threshold, rules);
  const lang = b.language ? LANG_BY_ID[b.language] : undefined;
  const pct = b.language ? c.languages.find(l => l.id === b.language)?.pct ?? 0 : 0;
  const mod = tierLangMod(tier);
  const langName = lang?.name ?? b.language ?? '';
  const short = shortfallOf(c, b.aspect, b.threshold, sources);
  const ok = thresholdOk(short, crack);
  const preview = ok && step === 'study' ? payStudy(c, item.id, sources, rules) : null;
  const skill = b.skillId ? OCCULT_BY_ID[b.skillId] : undefined;
  const text = paragraphs(b.description);
  const have = c.aspects[b.aspect].cur;

  if (step === 'source') return <SourceStep c={c} aspect={b.aspect} need={b.threshold} sources={sources} className="book-sheet" onClose={onClose}
    onBack={() => setStep('study')} onAdd={ids => { setSources(s => [...s, ...ids]); setStep('study'); }} />;

  if (step === 'roll') return <RollSheet c={c} subject={{ kind: 'skill', id: b.language!, name: langName, value: pct, extra: [{ source: `Ярус ${TIER_ROMAN[tier - 1]}`, value: mod }] }}
    onBack={() => setStep('study')}
    onClose={() => { const r = result.current; result.current = null; setStep(r === null ? 'study' : r ? 'read' : 'closed'); }}
    onResult={r => { if (pending.current) onPay(pending.current.r, pending.current.sources); pending.current = null; result.current = r; onFinish(r, b.language); setSources([]); setCrack(false); }} />;

  const study = () => {
    if (!preview) return;
    if (lang && mode === 'lang') { pending.current = { r: preview, sources }; setStep('roll'); return; }
    onPay(preview, sources); onFinish(true);
    setSources([]); setCrack(false); setStep('read');
  };

  // Subtitle: автор и Навык книги; автора нет — только Навык.
  const subtitle = [b.author, skill?.name].filter(Boolean).join(' · ') || undefined;
  const actions: Action[] = step === 'read' ? []
    : step === 'closed' ? [{ label: 'Изучить', kind: 'primary' as const, disabled: !!item.studyFailed, onClick: () => setStep('study') }]
    : [{ label: 'Назад', onClick: () => { setStep('closed'); setSources([]); setCrack(false); } },
      { label: `Читать −${cost}`, kind: 'primary' as const, disabled: !preview, onClick: study }];

  return (
    <div className="overlay" onClick={onClose}>
      <div className={`sheet book-sheet${step === 'read' ? ' full' : ''}`} role="dialog" aria-modal="true" aria-label={b.name} onClick={e => e.stopPropagation()}>
        <SheetTop title={b.name} subtitle={subtitle} onClose={onClose} />
        <div className="body">
          {step === 'read' ? <>
            {text[0] && <Note short={text[0]} />}
            {text.length > 1 && <Note expanded short={text[1]} full={text.length > 2 ? text.slice(2).join('\n') : undefined} />}
          </> : step === 'closed' ? <>
            {text[0] && <Note short={text[0]} />}
            <section className="block">
              <SectionHead title="Требуется" />
              <KeyValueRow k={aspectName(b.aspect)} value={`${have} из ${b.threshold}${have < b.threshold ? ` · не хватает ${b.threshold - have}` : ''}`} />
              <KeyValueRow k={lang ? langName : 'Язык'} value={lang ? `${pct}% · цель ${pct + mod}` : 'Не нужен'} />
            </section>
          </> : <>
            <ThresholdBlock c={c} aspect={b.aspect} need={b.threshold} sources={sources} crack={crack} onSources={setSources} onCrack={setCrack} onAdd={() => setStep('source')} />
            {preview && <section className="block">
              <ChangeRow lead={<AspectBadge id={b.aspect} />} label={aspectName(b.aspect)} from={have} to={preview.c.aspects[b.aspect].cur} />
            </section>}
            {lang && <section className="block">
              <SectionHead title="Язык" />
              <Segment label="Язык" value={mode} onChange={setMode}
                options={[{ value: 'lang', label: `${langName} · ${pct}%` }, { value: 'translator', label: 'Переводчик' }]} />
              <span className="sans-caption muted">{mode === 'lang' ? `Бросок ${langName}: ярус ${TIER_ROMAN[tier - 1]} ${signed(mod)}, цель ${pct + mod}` : 'Без броска'}</span>
            </section>}
          </>}
        </div>
        {actions.length > 0 && <SheetActions tight warning={step === 'closed' && item.studyFailed ? STUDY_FAILED : undefined} actions={actions} />}
      </div>
    </div>
  );
}
