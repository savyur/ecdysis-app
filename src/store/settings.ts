// Настройки (Player / Settings): правила и тема. Хранятся в meta; правки применяются сразу.
// Тема при первом запуске — как в системе, после выбора — выбор игрока. Правила — со следующего действия, записанное не пересчитывается.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { RulesVersion } from '../data/types';
import type { Store } from './db';

export type Theme = 'day' | 'night';
export interface Settings { rules: RulesVersion; theme?: Theme }
/** До выбора игрока — усложнённые (как было до экрана настроек). */
export const DEFAULT_RULES: RulesVersion = 'advanced';

export function useSettings(store: Store) {
  const [s, setS] = useState<Settings>({ rules: DEFAULT_RULES });
  useEffect(() => {
    let on = true;
    Promise.all([store.getMeta('rules'), store.getMeta('theme')]).then(([r, t]) => {
      if (!on) return;
      setS({ rules: r === 'basic' || r === 'advanced' ? r : DEFAULT_RULES, ...(t === 'day' || t === 'night' ? { theme: t } : {}) });
    }).catch(() => {});
    return () => { on = false; };
  }, [store]);
  const setRules = useCallback((rules: RulesVersion) => { setS(x => ({ ...x, rules })); store.setMeta('rules', rules).catch(() => {}); }, [store]);
  const setTheme = useCallback((theme: Theme) => { setS(x => ({ ...x, theme })); store.setMeta('theme', theme).catch(() => {}); }, [store]);
  return { settings: s, setRules, setTheme };
}

/** Тема документа: выбор игрока, иначе система. */
export function useThemeEffect(theme?: Theme) {
  useEffect(() => {
    const m = matchMedia('(prefers-color-scheme: dark)');
    const set = () => { document.documentElement.dataset.theme = theme ?? (m.matches ? 'night' : 'day'); };
    set(); m.addEventListener('change', set);
    return () => m.removeEventListener('change', set);
  }, [theme]);
}

export const RulesContext = createContext<RulesVersion>(DEFAULT_RULES);
export const useRules = () => useContext(RulesContext);
