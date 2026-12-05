import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/base.css';
import './ui/components.css';
import { Root } from './Root';
import { GMRoot } from './gm/GMRoot';
import { InfoHost } from './components/InfoSheet';
import { installEnterKey } from './ui/enterKey';
import { openStore, loadCurrent, loadAccount } from './store/character';
import { supabase, supabaseServer } from './store/supabase';

installEnterKey();
const root = createRoot(document.getElementById('root')!);
// Дашборд мастера: адрес с «#gm». С сервером — вход мастера и кампания; без сервера — демо.
window.addEventListener('hashchange', () => location.reload());
if (location.hash === '#gm') root.render(<StrictMode><InfoHost><GMRoot sb={supabase} /></InfoHost></StrictMode>);
else openStore().then(async store => {
  let legacy: Storage | undefined;
  try { legacy = localStorage; } catch { /* нет localStorage */ }
  const server = supabase ? supabaseServer(supabase) : undefined;
  // С сервером: вошедший аккаунт — облако поверх телефона, сверка в фоне; без входа — экран входа.
  const linked = server ? await server.connect(store).catch(() => null) : null;
  const active = linked?.store ?? store;
  const initial = await loadCurrent(active, legacy);
  const account = server ? linked?.email : await loadAccount(store).catch(() => undefined);
  if (linked) void linked.store.pull().catch(() => {});
  root.render(<StrictMode><InfoHost><Root initial={initial} store={active} local={store} account={account} server={server} /></InfoHost></StrictMode>);
});
