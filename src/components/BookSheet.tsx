// Шторка книги (BookSheet): closed / study / source / read. Изучение: добор Аспекта до порога, бросок языка (ярус книги) или переводчик.
// Компоненты → BookSheet; Ядро → «Ступени и книги». Первый абзац карточки виден всегда, остальные — после успеха.
import { useEffect, useRef, useState } from 'react';
import type { Character, ItemInstance } from '../data/types';
import { artName, BOOK_BY_ID, LANG_BY_ID, OCCULT_BY_ID, TIER_ROMAN } from '../data/occult';
import { bookTier, type CastResult } from '../engine/occult';
import { ALIEN_ART_PCT, ALIEN_COST, ALIEN_EXTRA, alienBlock, isRead, payStudy, studyTerms, tierLangMod } from '../engine/inventory';
import { ChangeRow, Hint, KeyValueRow, Segment, SheetActions, SheetTop, signed, type Action } from './kit';
import { Note } from './SoulPartSheet';
import { AspectBadge, SectionHead, aspectName } from './sheet';
import { SourceStep, ThresholdBlock, shortfallOf, thresholdOk } from './Threshold';
import { RollSheet } from './RollSheet';
import { useRules } from '../store/settings';

export const STUDY_FAILED = 'Смысл содержимого ускользает. Стоит попробовать позже.';
/** Чтение вне Искусства (4 декабря): пояснение чуждой книги до прочтения, условия и запреты. */
// Лор без чисел (serif/body-italic), числа — только в технике (Hint). Тред «Лорные и технические тексты», разд. 3.3.
export const ALIEN_NOTE = 'Знание в этой книге чуждо персонажу. Чтение даётся трудно и не без риска. Наградой может стать крупица нового Искусства.';
export const ALIEN_TERMS = `Чтение вне Искусства: порог +${ALIEN_EXTRA}, трата ${ALIEN_COST} Аспекта. Провал — трещина. Успех открывает Искусство на ${ALIEN_ART_PCT} %.`;
export const ALIEN_BLOCK = { tier: 'Чуждую книгу глубже яруса I не прочесть.', sortie: 'Новое Искусство уже открыто в этой вылазке.' } as const;

/** Абзацы карточки: первый — внешний вид книги, остальные — содержимое. */
const paragraphs = (d: string) => d.split('\n\n').map(p => p.trim()).filter(Boolean);

export function BookSheet({ c, item, onClose, onPay, onFinish }: {
  c: Character; item: ItemInstance; onClose: () => void;
  /** Оплата изучения (Аспект и источники). */
  onPay: (r: CastResult, sources: string[]) => void;
  /** Итог изучения: успех / провал, язык для отметки. */
  onFinish: (ok: boolean, langId?: string, art?: string) => void;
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
  const terms = studyTerms(c, b.id, rules);
  const { alien, cost } = terms;
  const need = terms.threshold;
  const block = alienBlock(c, b.id);
  const lang = b.language ? LANG_BY_ID[b.language] : undefined;
  const pct = b.language ? c.languages.find(l => l.id === b.language)?.pct ?? 0 : 0;
  const mod = tierLangMod(tier);
  const langName = lang?.name ?? b.language ?? '';
  const short = shortfallOf(c, b.aspect, need, sources);
  const ok = thresholdOk(short, crack);
  const preview = ok && step === 'study' ? payStudy(c, item.id, sources, rules) : null;
  const skill = b.skillId ? OCCULT_BY_ID[b.skillId] : undefined;
  const skillArts = skill?.arts.map(a => a.art as string) ?? [];
  const [art, setArt] = useState<string | undefined>(skillArts[0]);
  const text = paragraphs(b.description);
  const have = c.aspects[b.aspect].cur;

  if (step === 'source') return <SourceStep c={c} aspect={b.aspect} need={need} sources={sources} className="book-sheet" onClose={onClose}
    onBack={() => setStep('study')} onAdd={ids => { setSources(s => [...s, ...ids]); setStep('study'); }} />;

  if (step === 'roll') return <RollSheet c={c} subject={{ kind: 'skill', id: b.language!, name: langName, value: pct, extra: [{ source: `Ярус ${TIER_ROMAN[tier - 1]}`, value: mod }] }}
    onBack={() => setStep('study')}
    onClose={() => { const r = result.current; result.current = null; setStep(r === null ? 'study' : r ? 'read' : 'closed'); }}
    onResult={r => { if (pending.current) onPay(pending.current.r, pending.current.sources); pending.current = null; result.current = r; onFinish(r, b.language, alien ? art : undefined); setSources([]); setCrack(false); }} />;

  const study = () => {
    if (!preview) return;
    if (lang && mode === 'lang') { pending.current = { r: preview, sources }; setStep('roll'); return; }
    onPay(preview, sources); onFinish(true, undefined, alien ? art : undefined);
    setSources([]); setCrack(false); setStep('read');
  };

  // Subtitle: автор и Навык книги; автора нет — только Навык.
  const subtitle = [b.author, skill?.name].filter(Boolean).join(' · ') || undefined;
  const actions: Action[] = step === 'read' ? []
    : step === 'closed' ? [{ label: 'Изучить', kind: 'primary' as const, disabled: !!item.studyFailed || !!block, onClick: () => setStep('study') }]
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
            {alien && <Note quote short={ALIEN_NOTE} />}
            {alien && <Hint text={ALIEN_TERMS} />}
            <section className="block">
              <SectionHead title="Требуется" />
              <KeyValueRow k={aspectName(b.aspect)} value={`${have} из ${need}${have < need ? ` · не хватает ${need - have}` : ''}`} />
              <KeyValueRow k={lang ? langName : 'Язык'} value={lang ? `${pct}% · цель ${pct + mod}` : 'Не нужен'} />
            </section>
          </> : <>
            {alien && skillArts.length > 1 && <section className="block">
              <SectionHead title="Искусство" />
              <Segment label="Искусство" value={art ?? skillArts[0]} onChange={setArt}
                options={skillArts.map(a => ({ value: a, label: artName(a) }))} />
            </section>}
            <ThresholdBlock c={c} aspect={b.aspect} need={need} sources={sources} crack={crack} onSources={setSources} onCrack={setCrack} onAdd={() => setStep('source')} />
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
        {actions.length > 0 && <SheetActions tight warning={step !== 'closed' ? undefined : item.studyFailed ? STUDY_FAILED : block ? ALIEN_BLOCK[block] : undefined} actions={actions} />}
      </div>
    </div>
  );
}
