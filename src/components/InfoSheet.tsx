// SkillSheet по долгому нажатию (Компоненты → SkillSheet, type skill / occult / info): описание умения, Искусства, языка, Навыка, Аспекта.
// Только чтение. Открывается поверх: закрытие возвращает прежнюю шторку с прежними значениями.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AspectId, Character, OccultSkill } from '../data/types';
import { SKILLS, type SkillRef } from '../data/skills';
import { ART_REF, LANG_BY_ID, LANG_KIND, OCCULT_BY_ID, artName } from '../data/occult';
import seed from '../data/seed.json';
import aspectsFile from '../data/catalog/aspects.json';
import skillsFile from '../data/catalog/skills.json';
import { AILMENT_BY_ID, DISORDER_BY_ID, TAINT_BY_ID } from '../data/soulCatalog';
import { SOUL_PARTS } from '../data/soulParts';
import { isLost } from '../engine/soul';
import type { SoulPart } from '../data/types';
import { KeyValueRow, Lore, Segment, SheetTop, Tech } from './kit';
export { useLongPress } from './kit';

export interface Info { title: string; subtitle?: string; quote?: string; text?: string; /** Техника: справка (sans/caption) — rule каталога. */ rule?: string; /** Техника Навыка (use): после text, перед цитатой Искусства. */ use?: string; details?: [string, string][]; arts?: { id: string; label: string; quote?: string }[]; art?: string; /** Открыта из другой шторки: есть «←». */ fromSheet?: boolean }

const ASPECT_NAME = Object.fromEntries(seed.aspects.map(a => [a.id, a.name])) as Record<AspectId, string>;
const ASPECT_REF = Object.fromEntries((aspectsFile.entries as { aspectId: AspectId; quote: string; description: string; contrary?: AspectId }[]).map(a => [a.aspectId, a]));
type SkillEntry = { id: string; base: number; rule: string; examples?: string; notConfuse?: string; against?: string };
const SKILL_DATA = Object.fromEntries((skillsFile.entries as SkillEntry[]).map(e => [e.id, e]));

export function skillInfo(s: SkillRef, value?: number): Info {
  const d = SKILL_DATA[s.id];
  return { title: s.name, subtitle: [ASPECT_NAME[s.aspect], d && `база ${d.base}%`, value !== undefined && `сейчас ${value}%`].filter(Boolean).join(' · '), rule: d?.rule,
    details: [['Примеры', d?.examples], ['Не путать', d?.notConfuse], ['Против', d?.against]].filter((x): x is [string, string] => !!x[1]) };
}

export function artInfo(id: string, pct?: number): Info {
  const a = ART_REF[id as keyof typeof ART_REF];
  return { title: artName(id), subtitle: ['Искусство', pct !== undefined && `${pct}%`].filter(Boolean).join(' · '), text: a?.description,
    details: a?.aspects.length ? [['Аспекты', a.aspects.map(x => ASPECT_NAME[x]).join(', ')]] : undefined };
}

export function langInfo(id: string, pct?: number, name?: string): Info {
  const l = LANG_BY_ID[id];
  return { title: l?.name ?? name ?? id, subtitle: ['Язык', l && LANG_KIND[l.kind], pct !== undefined && `${pct}%`].filter(Boolean).join(' · '), quote: l?.quote, text: l?.description, rule: l?.description ? undefined : 'Описания нет.' };
}

export function occultInfo(skillId: string, sk?: OccultSkill): Info {
  const r = OCCULT_BY_ID[skillId];
  return { title: r?.name ?? skillId, subtitle: ['Навык', r?.aspects.map(a => ASPECT_NAME[a]).join(', ')].filter(Boolean).join(' · '), text: r?.description, use: r?.use,
    arts: r?.arts.map(a => ({ id: a.art, label: artName(a.art), quote: a.quote })), art: sk?.art ?? r?.arts[0]?.art };
}

export function aspectInfo(c: Character, id: AspectId): Info {
  const a = ASPECT_REF[id];
  const skills = SKILLS.filter(s => s.aspect === id).map(s => s.name).join(', ');
  return { title: ASPECT_NAME[id], subtitle: `Аспект · текущее ${c.aspects[id].cur}, база ${c.aspects[id].base}`, quote: a?.quote, text: a?.description,
    details: [['Умения', skills], ['Контрарный', a?.contrary ? ASPECT_NAME[a.contrary] : '']].filter((d): d is [string, string] => !!d[1]) };
}

const rows = (d: [string, string | undefined][]) => d.filter((x): x is [string, string] => !!x[1]);
type Cure = { aspect: AspectId; value?: number; min?: number; max?: number };
const cureText = (k: Cure) => `${ASPECT_NAME[k.aspect]} ${k.value ?? (k.max !== undefined && k.max !== k.min ? `${k.min}–${k.max}` : k.min)}`;

export function soulPartInfo(c: Character, part: SoulPart): Info {
  const r = SOUL_PARTS.find(p => p.part === part);
  return { title: part, subtitle: `Часть Души · ${isLost(c, part) ? 'сброшена' : 'цела'}`, quote: r?.quote, text: r?.description,
    details: rows([['Аспекты', r?.aspects.map(a => ASPECT_NAME[a]).join(', ')]]) };
}
export function ailmentInfo(id: string): Info {
  const a = AILMENT_BY_ID[id];
  return { title: a?.name ?? id, subtitle: `Недуг · ${a?.part ?? ''}`, text: a?.description,
    details: rows([['Маска', a?.mask], ['Эффект', a?.effect], ['Лечение', a && cureText(a.cure)]]) };
}
export function taintInfo(id: string): Info {
  const t = TAINT_BY_ID[id];
  return { title: t?.name ?? id, subtitle: `Порча · ${t?.parts.join(', ') ?? ''}`, text: t?.description,
    details: rows([['Аспекты', t?.aspects.map(a => ASPECT_NAME[a]).join(', ')], ['Части Души', t?.parts.join(', ')], ['Лечение', t && cureText(t.cure)]]) };
}
export function disorderInfo(id: string): Info {
  const d = DISORDER_BY_ID[id];
  return { title: d?.name ?? id, subtitle: `Расстройство · ${d?.part ?? ''}`, rule: d?.rule, details: rows([['Обострение', d?.flare]]) };
}

export function InfoSheet({ info, onClose }: { info: Info; onClose: () => void }) {
  const [art, setArt] = useState(info.art);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); onClose(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  const artQuote = info.arts?.find(a => a.id === art)?.quote;
  return (
    <div className="overlay info-overlay" onClick={e => { e.stopPropagation(); onClose(); }}>
      <div className="sheet item-sheet info-sheet" role="dialog" aria-modal="true" aria-label={info.title} onClick={e => e.stopPropagation()}>
        {/* hasBack: открыта из шторки — «←» возвращает прежнюю шторку с прежними значениями; с экрана — только «×». */}
        <SheetTop title={info.title} subtitle={info.subtitle} onBack={info.fromSheet ? onClose : undefined} onClose={onClose} />
        {info.arts && info.arts.length > 1 && <Segment label="Искусство" value={art ?? ''} onChange={setArt} options={info.arts.map(a => ({ value: a.id, label: a.label }))} />}
        <div className="body">
          {/* Л1: лор (цитата, описание) — в Lore; техника (rule) — sans/caption. */}
          <Lore isQuote text={info.quote} />
          <Lore text={info.text} />
          <Tech text={info.use} />
          <Lore isQuote text={artQuote} />
          <Tech text={info.rule} />
          {info.details?.length ? <div className="details">{info.details.map(([k, v]) => <KeyValueRow key={k} k={k} value={v} />)}</div> : null}
        </div>
      </div>
    </div>
  );
}

const InfoContext = createContext<(i: Info) => void>(() => {});
/** Поставщик шторки описаний: useInfo() открывает её из любой строки. */
export function InfoHost({ children }: { children: ReactNode }) {
  const [info, setInfo] = useState<Info | null>(null);
  const close = useCallback(() => setInfo(null), []);
  const show = useCallback((i: Info) => setInfo({ ...i, fromSheet: !!document.querySelector('.overlay:not(.info-overlay)') }), []);
  return <InfoContext.Provider value={show}>{children}{info && <InfoSheet info={info} onClose={close} />}</InfoContext.Provider>;
}
export const useInfo = () => useContext(InfoContext);
