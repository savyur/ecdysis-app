// Спинтрии (data/catalog/spintriae.json, 4 декабря): пять номиналов, у каждого свой Аспект.
import type { CatalogFile, SpintriaId, SpintriaRef } from './types';
import file from './catalog/spintriae.json';

export const SPINTRIAE = (file as CatalogFile<SpintriaRef>).entries;
export const COIN_BY_ID = Object.fromEntries(SPINTRIAE.map(e => [e.coin, e])) as Record<SpintriaId, SpintriaRef>;
export const COIN_IDS = SPINTRIAE.map(e => e.coin);
