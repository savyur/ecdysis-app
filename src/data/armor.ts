// Броня: каталог data/catalog/armor.json (значения — «Ядро правил → Бой → Броня», 28 ноября).
import type { ArmorRef, CatalogFile } from './types';
import file from './catalog/armor.json';

export const ARMOR: ArmorRef[] = (file as CatalogFile<ArmorRef>).entries;
export const ARMOR_BY_ID: Record<string, ArmorRef> = Object.fromEntries(ARMOR.map(x => [x.id, x]));
