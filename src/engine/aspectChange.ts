// Ручная правка Аспекта (AspectSheet). Источник: Компоненты → «Шторка Аспекта»; Ядро правил → «Аспекты», «Качели», «Стук».
import type { AspectId } from '../data/types';
import { CONTRARY, OVER_SATURATION, aspectMod, knockSoulMod, raise, spend, type Aspects } from './aspects';

/** Предел счётчика сверху: ряд меток — 15. */
export const ASPECT_CAP = 15;

/** «+» — подъём с качелями; «−» — без качелей, не ниже 0. */
export function changeAspect(a: Aspects, id: AspectId, delta: number): Aspects {
  if (delta > 0) return raise(a, { [id]: delta });
  if (delta < 0) return spend(a, { [id]: -delta });
  return a;
}

/** «К базе»: текущее = база, без качелей. */
export function toBase(a: Aspects, id: AspectId): Aspects {
  return { ...a, [id]: { ...a[id], cur: a[id].base } };
}

export interface Change { id: AspectId; from: number; to: number; mod: number }
export interface AspectPreview { self: Change & { tag: 'overflow' | 'alien' | null }; contrary: Change | null; soul: number | null }

/**
 * Предпросмотр: Self всегда; Contrary — только при «+» и если он изменился; Soul — только у Стука при «+», штраф проверкам Души.
 * Метка Self: «Избыток» — итог 12 и выше; «Чуждый» — повышается Аспект с базой 0.
 */
export function aspectPreview(a: Aspects, id: AspectId, delta: number): AspectPreview {
  const next = changeAspect(a, id, delta);
  const tag = next[id].cur >= OVER_SATURATION ? 'overflow' : delta > 0 && a[id].base === 0 ? 'alien' : null;
  const self = { id, from: a[id].cur, to: next[id].cur, mod: aspectMod(next, id), tag } as const;
  const c = CONTRARY[id];
  const contrary = delta > 0 && c && (next[c].cur !== a[c].cur || aspectMod(next, c) !== aspectMod(a, c)) ? { id: c, from: a[c].cur, to: next[c].cur, mod: aspectMod(next, c) } : null;
  const soul = delta > 0 && id === 'knock' && knockSoulMod(next) ? knockSoulMod(next) : null;
  return { self, contrary, soul };
}
