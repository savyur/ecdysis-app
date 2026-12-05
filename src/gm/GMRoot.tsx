// Вход мастера (адрес `#gm`). С сервером: вход → кампании мастера → стол; кампаний нет — «Новая кампания».
// Без сервера — демо-кампания.
import { useEffect, useMemo, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { AuthScreen } from '../components/AuthScreen';
import { Message } from '../components/kit';
import { SectionHead } from '../components/sheet';
import { supabaseAuth } from '../store/supabase';
import { GMApp } from './GMApp';
import { createCampaign, liveSource, myCampaigns, type LiveCampaign } from './live';

type State = { kind: 'loading' } | { kind: 'auth' } | { kind: 'error' } | { kind: 'new'; uid: string } | { kind: 'table'; campaign: LiveCampaign };

export function GMRoot({ sb }: { sb: SupabaseClient | null }) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const auth = useMemo(() => (sb ? supabaseAuth(sb) : undefined), [sb]);
  const load = async () => {
    if (!sb) return;
    const uid = (await sb.auth.getSession()).data.session?.user.id;
    if (!uid) return setState({ kind: 'auth' });
    try {
      const list = await myCampaigns(sb, uid);
      setState(list[0] ? { kind: 'table', campaign: list[0] } : { kind: 'new', uid });
    } catch { setState({ kind: 'error' }); }
  };
  useEffect(() => { void load(); }, [sb]); // eslint-disable-line react-hooks/exhaustive-deps
  const live = useMemo(() => (sb && state.kind === 'table' ? liveSource(sb, state.campaign) : undefined), [sb, state]);

  if (!sb) return <GMApp />;
  if (state.kind === 'auth') return <AuthScreen api={auth} onSignIn={() => { void load(); }} />;
  if (state.kind === 'table' && live) return <GMApp live={live} />;
  return <div className="gm"><main className="gm-body"><div className="gm-cols table"><div className="screen-content gm-col">
    {state.kind === 'new' ? <NewCampaign onCreate={async name => { const c = await createCampaign(sb, name); setState({ kind: 'table', campaign: c }); }} />
      : <div className="card-content">{state.kind === 'error'
        ? <Message title="Сервер не ответил" text="Проверьте сеть и повторите." action={{ label: 'Повторить', onClick: () => { void load(); } }} />
        : <Message title="Загрузка кампаний" />}</div>}
  </div></div></main></div>;
}

/** GM / Campaigns, первая кампания: название и «Создать кампанию». Код приглашения выдаёт сервер. */
function NewCampaign({ onCreate }: { onCreate: (name: string) => Promise<void> }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  return <section className="block">
    <SectionHead title="Новая кампания" />
    <label className="input-field"><input value={name} aria-label="Название кампании" onChange={e => setName(e.target.value)} /><span className="helper sans-caption">Название кампании</span></label>
    {error && <span className="sans-caption warning">{error}</span>}
    <button className="button primary sans-button" disabled={!name.trim() || busy}
      onClick={() => { setBusy(true); setError(undefined); onCreate(name.trim()).catch(() => setError('Сервер не ответил. Повторите позже')).finally(() => setBusy(false)); }}>Создать кампанию</button>
    <span className="sans-caption muted">Код приглашения появится на столе. Игрок вводит его на экране «Персонажи».</span>
  </section>;
}
