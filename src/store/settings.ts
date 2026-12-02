// Настройки (Player / Settings): правила, тема, «Быстрые броски». Хранятся в meta; правки применяются сразу.
// Тема при первом запуске — как в системе, после выбора — выбор игрока. Правила — со следующего действия, записанное не пересчитывается.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { RulesVersion } from '../data/types';
import type { Store } from './db';

export type Theme = 'day' | 'night';
export interface Settings { rules: RulesVersion; theme?: Theme; /** «Быстрые броски»: все анимации мгновенные. */ fastRolls?: boolean }
/** До выбора игрока — усложнённые (как было до экрана настроек). */
export const DEFAULT_RULES: RulesVersion = 'advanced';

export function useSettings(store: Store) {
  const [s, setS] = useState<Settings>({ rules: DEFAULT_RULES });
  useEffect(() => {
    let on = true;
    Promise.all([store.getMeta('rules'), store.getMeta('theme'), store.getMeta('motion')]).then(([r, t, m]) => {
      if (!on) return;
      setS({ rules: r === 'basic' || r === 'advanced' ? r : DEFAULT_RULES, ...(t === 'day' || t === 'night' ? { theme: t } : {}), fastRolls: m === 'fast' });
    }).catch(() => {});
    return () => { on = false; };
  }, [store]);
  const setRules = useCallback((rules: RulesVersion) => { setS(x => ({ ...x, rules })); store.setMeta('rules', rules).catch(() => {}); }, [store]);
  const setTheme = useCallback((theme: Theme) => { setS(x => ({ ...x, theme })); store.setMeta('theme', theme).catch(() => {}); }, [store]);
  const setFastRolls = useCallback((fastRolls: boolean) => { setS(x => ({ ...x, fastRolls })); store.setMeta('motion', fastRolls ? 'fast' : 'full').catch(() => {}); }, [store]);
  return { settings: s, setRules, setTheme, setFastRolls };
}

/** «Быстрые броски»: data-motion="off" на документе делает все анимации мгновенными (как prefers-reduced-motion). */
export function useMotionEffect(fast?: boolean) {
  useEffect(() => { if (fast) document.documentElement.dataset.motion = 'off'; else delete document.documentElement.dataset.motion; }, [fast]);
}
/** Анимации выключены: системой или настройкой. */
export const motionOff = () => document.documentElement.dataset.motion === 'off'
  || (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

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
