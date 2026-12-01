// Шторка «Отдых» (RestSheet): «Сон» / «Конец вылазки», строки изменений, Медитация при трещинах. Компоненты → RestSheet.
import { useEffect, useState } from 'react';
import type { Character } from '../data/types';
import { meditationCracks, rest, restChanges, type RestMode } from '../engine/rest';
import { growthRolls } from '../engine/character';
import { ChangeRow, CheckRow, Message, Segment, SheetActions, SheetTop } from './kit';
import { AspectBadge, aspectName } from './sheet';

export const LESSONS_NOTE = 'Бросок роста навыков, отмеченных за провалы в ходе вылазки. Неусвоенные уроки сгорают.';

export function RestSheet({ c, initial = 'sleep', onClose, onApply, onMeditate }: {
  c: Character; initial?: RestMode; onClose: () => void; onApply: (next: Character, mode: RestMode) => void; onMeditate: () => void;
}) {
  const [mode, setMode] = useState<RestMode>(initial);
  // Броски роста — при открытии шторки, держатся до «Применить» или «Отмена».
  const [rolls] = useState(() => growthRolls(c));
  // «Усвоить горькие уроки»: рост по отметкам — только с галочкой; без неё отметки сгорают.
  const [learn, setLearn] = useState(false);
  const marked = Object.values(c.marks).some(v => Number(v) > 0);
  const used = mode === 'end' && learn ? rolls : {};
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const next = rest(c, mode, used);
  const changes = restChanges(c, next, used);
  const cracks = meditationCracks(c);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet rest-sheet" role="dialog" aria-modal="true" aria-label="Отдых" onClick={e => e.stopPropagation()}>
        <SheetTop title="Отдых" onClose={onClose} />
        <div className="body">
          <Segment label="Отдых" value={mode} onChange={setMode} options={[{ value: 'sleep', label: 'Сон' }, { value: 'end', label: 'Конец вылазки' }]} />
          {mode === 'end' && marked && <div className="lessons">
            <CheckRow label="Усвоить горькие уроки" checked={learn} onChange={setLearn} />
            <span className="sans-caption muted">{LESSONS_NOTE}</span>
          </div>}
          <div className="changes">
            {changes.length ? changes.map(r => <ChangeRow key={r.key} lead={r.aspect ? <AspectBadge id={r.aspect} /> : undefined}
              label={r.aspect ? aspectName(r.aspect) : r.label} from={r.from} to={r.to} />)
              : <Message title="Всё на месте" />}
          </div>
          {mode === 'end' && cracks > 0 && <div className="meditation-box">
            <Message title={`Трещины: ${cracks}`} text="Медитация требует покоя или безопасного места" action={{ label: 'Медитировать', kind: 'quiet', onClick: onMeditate }} />
          </div>}
        </div>
        <SheetActions actions={[
          { label: 'Отмена', onClick: onClose },
          { label: 'Применить', kind: 'primary', disabled: !changes.length, onClick: () => { onApply(next, mode); onClose(); } },
        ]} />
      </div>
    </div>
  );
}
