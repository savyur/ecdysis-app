// Шторка «Меню» (П2): SheetTop и List из MenuItem с рельсом. Строка закрывает шторку и открывает цель.
import { useEffect } from 'react';
import { SheetTop, MenuItem } from './kit';

export type MenuTarget = 'rest' | 'log' | 'characters' | 'settings';
const ITEMS: { id: MenuTarget; name: string }[] = [
  { id: 'rest', name: 'Отдых' }, { id: 'log', name: 'Журнал' }, { id: 'characters', name: 'Персонажи' }, { id: 'settings', name: 'Настройки' },
];

/** ready — цели, которые уже есть в коде; остальные строки неактивны. */
export function MenuSheet({ onClose, onPick, ready }: { onClose: () => void; onPick: (t: MenuTarget) => void; ready: MenuTarget[] }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet menu-sheet" role="dialog" aria-modal="true" aria-label="Меню" onClick={e => e.stopPropagation()}>
        <SheetTop title="Меню" onClose={onClose} />
        <nav className="menu-list">
          <span className="rail" aria-hidden="true" />
          {ITEMS.map(i => <MenuItem key={i.id} name={i.name} disabled={!ready.includes(i.id)} onClick={() => onPick(i.id)} />)}
        </nav>
      </div>
    </div>
  );
}
