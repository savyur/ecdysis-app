import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/base.css';
import './ui/components.css';
import { App } from './App';
import { EngineCheck } from './screens/EngineCheck';
import { openStore, loadCurrent } from './store/character';

const root = createRoot(document.getElementById('root')!);
// Временный экран «Расчёт» — по адресу #calc.
if (location.hash === '#calc') root.render(<StrictMode><EngineCheck /></StrictMode>);
else openStore().then(async store => {
  let legacy: Storage | undefined;
  try { legacy = localStorage; } catch { /* нет localStorage */ }
  const initial = await loadCurrent(store, legacy);
  root.render(<StrictMode><App initial={initial} store={store} /></StrictMode>);
});
