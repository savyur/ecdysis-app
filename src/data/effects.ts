// Состояния из списка (EffectPicker «Из списка»): каталог data/catalog/effects.json. Ядро → «Состояния (2 декабря)».
import file from './catalog/effects.json';
import type { CatalogFile, EffectRef } from './types';

export const EFFECTS = (file as CatalogFile<EffectRef>).entries;
export const EFFECT_BY_ID = Object.fromEntries(EFFECTS.map(e => [e.id, e])) as Record<string, EffectRef>;
