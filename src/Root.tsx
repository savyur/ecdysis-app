// Корень: лист текущего персонажа (App), список персонажей (Player / Characters) и создание (Create / *).
import { useCallback, useEffect, useState } from 'react';
import type { Character } from './data/types';
import type { Store } from './store/db';
import { App } from './App';
import { CharactersScreen, sortCharacters } from './components/CharactersScreen';
import { CreateScreen } from './components/CreateScreen';
import { buildCharacter, emptyState, newCharacterId, type CreateState } from './engine/create';
import { deleteCurrent, setCurrent, upgradeDemo } from './store/character';

type View = { kind: 'sheet' } | { kind: 'list'; back: boolean } | { kind: 'create'; id: string; state: CreateState };

export function Root({ initial, store }: { initial: Character | null; store: Store }) {
  const [current, setCur] = useState(initial);
  const [view, setView] = useState<View>(initial ? { kind: 'sheet' } : { kind: 'list', back: false });
  const [list, setList] = useState<Character[]>([]);
  useEffect(() => {
    if (view.kind !== 'list') return;
    let on = true;
    store.all().then(l => { if (on) setList(sortCharacters(l)); }).catch(() => {});
    return () => { on = false; };
  }, [view, store]);

  const open = (c: Character) => {
    if (c.draft) return setView({ kind: 'create', id: c.id, state: c.create ?? emptyState() });
    const next = upgradeDemo(c);
    setCurrent(store, next.id).catch(() => {});
    setCur(next); setView({ kind: 'sheet' });
  };
  const saveDraft = useCallback((id: string, s: CreateState) => { store.put(buildCharacter(id, s, true)).catch(() => {}); }, [store]);
  const create = (id: string, s: CreateState) => {
    const c = buildCharacter(id, s, false);
    store.put(c).then(() => setCurrent(store, c.id)).catch(() => {});
    setCur(c); setView({ kind: 'sheet' });
  };
  const exitCreate = () => setView({ kind: 'list', back: !!current });

  if (view.kind === 'create') return <CreateScreen key={view.id} id={view.id} initial={view.state}
    onChange={s => saveDraft(view.id, s)} onExit={exitCreate} onCreate={s => create(view.id, s)} />;
  if (view.kind === 'list' || !current) return <CharactersScreen list={list} onOpen={open}
    onNew={() => setView({ kind: 'create', id: newCharacterId(), state: emptyState() })}
    onBack={view.kind === 'list' && view.back && current ? () => setView({ kind: 'sheet' }) : undefined} />;
  return <App key={current.id} initial={current} store={store}
    onCharacters={c => { setCur(c); setView({ kind: 'list', back: true }); }}
    onDelete={id => { deleteCurrent(store, id).then(() => { setCur(null); setView({ kind: 'list', back: false }); }).catch(() => {}); }} />;
}
