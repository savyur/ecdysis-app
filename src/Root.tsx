// Корень: лист текущего персонажа (App), список персонажей (Player / Characters) и создание (Create / *).
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Character } from './data/types';
import type { Store } from './store/db';
import type { Server } from './store/supabase';
import type { CloudStore } from './store/cloud';
import { App } from './App';
import { CharactersScreen, sortCharacters } from './components/CharactersScreen';
import { CreateScreen } from './components/CreateScreen';
import { buildCharacter, emptyState, newCharacterId, type CreateState } from './engine/create';
import { deleteCurrent, saveAccount, setCurrent, upgradeDemo } from './store/character';
import { AuthScreen } from './components/AuthScreen';
import { JoinScreen } from './components/JoinScreen';

type View = { kind: 'auth' } | { kind: 'join'; back: boolean } | { kind: 'sheet' } | { kind: 'list'; back: boolean } | { kind: 'create'; id: string; state: CreateState };

/** Без аккаунта — вход; после входа — «Персонажи» без «←»; при запуске с аккаунтом — лист текущего персонажа. */
/** server — Supabase (вход и облако); нет — всё на телефоне. local — хранилище телефона, store — с облаком после входа. */
export function Root({ initial, store: store0, local: local0, account, server }: { initial: Character | null; store: Store; local?: Store; account?: string; server?: Server }) {
  const local = useRef(local0 ?? store0);
  const [store, setStore] = useState(store0);
  const [current, setCur] = useState(initial);
  const [email, setEmail] = useState(account);
  const [view, setView] = useState<View>(server?.recovery || !account ? { kind: 'auth' } : initial ? { kind: 'sheet' } : { kind: 'list', back: false });
  const [list, setList] = useState<Character[]>([]);
  useEffect(() => {
    if (view.kind !== 'list' && view.kind !== 'join') return;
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
  const signIn = async (e: string) => {
    let s = store, mail = e;
    const linked = server ? await server.connect(local.current).catch(() => null) : null;
    if (linked) { s = linked.store; mail = linked.email ?? e; setStore(s); await linked.store.pull().catch(() => {}); }
    saveAccount(s, mail).catch(() => {}); setEmail(mail); setView({ kind: 'list', back: false });
  };
  /** «Выйти»: к входу; персонажи остаются на телефоне. */
  const signOut = () => { saveAccount(store, '').catch(() => {}); void server?.signOut(); setStore(local.current); setEmail(undefined); setView({ kind: 'auth' }); };

  if (view.kind === 'auth') return <AuthScreen onSignIn={e => { void signIn(e); }} api={server?.auth} initial={server?.recovery ? 'newpass' : 'signin'} />;

  if (view.kind === 'join') return <JoinScreen list={list} onBack={() => setView({ kind: 'list', back: view.back })}
    onNew={() => setView({ kind: 'create', id: newCharacterId(), state: emptyState() })}
    api={server && store !== local.current ? server.join : undefined}
    beforeJoin={async c => { await store.put(c); if ('flush' in store) await (store as CloudStore).flush(); }}
    onJoin={c => { store.put(c).catch(() => {}); if (current?.id === c.id) setCur(c); setView({ kind: 'list', back: view.back }); }} />;

  if (view.kind === 'create') return <CreateScreen key={view.id} id={view.id} initial={view.state}
    onChange={s => saveDraft(view.id, s)} onExit={exitCreate} onCreate={s => create(view.id, s)} />;
  if (view.kind === 'list' || !current) return <CharactersScreen list={list} onOpen={open}
    onNew={() => setView({ kind: 'create', id: newCharacterId(), state: emptyState() })}
    onBack={view.kind === 'list' && view.back && current ? () => setView({ kind: 'sheet' }) : undefined} onSignOut={signOut}
    onJoin={() => setView({ kind: 'join', back: view.kind === 'list' && view.back })} />;
  return <App key={current.id} initial={current} store={store} email={email} onSignOut={signOut}
    onCharacters={c => { setCur(c); setView({ kind: 'list', back: true }); }}
    onDelete={id => { deleteCurrent(store, id).then(() => { setCur(null); setView({ kind: 'list', back: false }); }).catch(() => {}); }} />;
}
