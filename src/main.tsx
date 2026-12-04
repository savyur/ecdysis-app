import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/base.css';
import './ui/components.css';
import { Root } from './Root';
import { GMApp } from './gm/GMApp';
import { InfoHost } from './components/InfoSheet';
import { installEnterKey } from './ui/enterKey';
import { openStore, loadCurrent, loadAccount } from './store/character';

installEnterKey();
const root = createRoot(document.getElementById('root')!);
// Дашборд мастера (шаг 1, демо без сервера): адрес с «#gm».
window.addEventListener('hashchange', () => location.reload());
if (location.hash === '#gm') root.render(<StrictMode><InfoHost><GMApp /></InfoHost></StrictMode>);
else openStore().then(async store => {
  let legacy: Storage | undefined;
  try { legacy = localStorage; } catch { /* нет localStorage */ }
  const initial = await loadCurrent(store, legacy);
  const account = await loadAccount(store).catch(() => undefined);
  root.render(<StrictMode><InfoHost><Root initial={initial} store={store} account={account} /></InfoHost></StrictMode>);
});
