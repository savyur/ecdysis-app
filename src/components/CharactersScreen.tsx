// Player / Characters: список персонажей, «Новый персонаж», «Выйти из аккаунта». «←» — только при входе из MenuSheet.
import type { Character } from '../data/types';
import { LEVELS } from '../engine/create';
import { ListRow, Message, PageHeader, Tag } from './kit';
import { Icon } from '../ui/icons';

const levelOf = (c: Character) => { const l = LEVELS.find(x => x.id === c.level); return l ? `${l.name} ${l.sum}` : ''; };

export function CharactersScreen({ list, onOpen, onNew, onBack, onSignOut, onJoin }: { list: Character[]; onOpen: (c: Character) => void; onNew: () => void; onBack?: () => void; onSignOut?: () => void; onJoin?: () => void }) {
  return (
    <div className="screen">
      <PageHeader title="Персонажи" onBack={onBack} />
      <main className="screen-content">
        {list.length ? <>
          <div className="card-content">
            {list.map((c, i) => <ListRow key={c.id} name={c.name || 'Без имени'} details={[c.profession, c.draft ? '' : levelOf(c)].filter(Boolean).join(' · ') || undefined}
              divider={i > 0} meta={c.draft ? <Tag tone="default" label="Черновик" /> : undefined} onClick={() => onOpen(c)} />)}
          </div>
          <button className="button slot sans-button" onClick={onNew}><Icon name="ui/plus" size={20} />Новый персонаж</button>
        </> : <div className="card-content"><Message title="Персонажей пока нет" action={{ label: 'Новый персонаж', icon: 'ui/plus', onClick: onNew }} /></div>}
        {onJoin && <button className="button sans-button" onClick={onJoin}>Войти в кампанию</button>}
        <button className="button sans-button" disabled={!onSignOut} onClick={onSignOut}>Выйти из аккаунта</button>
      </main>
    </div>
  );
}

/** Порядок списка: персонажи, затем черновики; внутри — по последней правке, новые сверху. */
export const sortCharacters = (list: Character[]) =>
  [...list].sort((a, b) => Number(a.draft) - Number(b.draft) || (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
