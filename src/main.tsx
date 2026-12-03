import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/base.css';
import './ui/components.css';
import { Root } from './Root';
import { InfoHost } from './components/InfoSheet';
import { installEnterKey } from './ui/enterKey';
import { openStore, loadCurrent, loadAccount } from './store/character';

installEnterKey();
const root = createRoot(document.getElementById('root')!);
openStore().then(async store => {
  let legacy: Storage | undefined;
  try { legacy = localStorage; } catch { /* нет localStorage */ }
  const initial = await loadCurrent(store, legacy);
  const account = await loadAccount(store).catch(() => undefined);
  root.render(<StrictMode><InfoHost><Root initial={initial} store={store} account={account} /></InfoHost></StrictMode>);
});
