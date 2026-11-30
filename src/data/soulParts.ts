// Части Души: каталог data/catalog/soul-parts.json. Порядок — как в сетке 3 × 3.
import type { CatalogFile, SoulPart, SoulPartRef } from './types';
import file from './catalog/soul-parts.json';

export const SOUL_PARTS: SoulPartRef[] = (file as CatalogFile<SoulPartRef>).entries;
export const SOUL_PART_BY: Record<SoulPart, SoulPartRef> = Object.fromEntries(SOUL_PARTS.map(p => [p.part, p])) as Record<SoulPart, SoulPartRef>;
/** Иконка части: icon/soul/<slug>. */
export const soulIcon = (part: SoulPart) => `soul/${SOUL_PART_BY[part].id.replace('soul-', '')}`;
