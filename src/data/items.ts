// Вещества, растения, свечи, инструменты, Воспоминания: каталоги substances.json, tools.json, memories.json.
import type { CatalogFile, MemoryRef, SubstanceRef, ToolRef } from './types';
import substancesFile from './catalog/substances.json';
import toolsFile from './catalog/tools.json';
import memoriesFile from './catalog/memories.json';

export const SUBSTANCES = (substancesFile as CatalogFile<SubstanceRef>).entries;
export const TOOLS = (toolsFile as CatalogFile<ToolRef>).entries;
export const MEMORIES = (memoriesFile as CatalogFile<MemoryRef>).entries;
export const SUBSTANCE_BY_ID: Record<string, SubstanceRef> = Object.fromEntries(SUBSTANCES.map(x => [x.id, x]));
export const TOOL_BY_ID: Record<string, ToolRef> = Object.fromEntries(TOOLS.map(x => [x.id, x]));
export const MEMORY_BY_ID: Record<string, MemoryRef> = Object.fromEntries(MEMORIES.map(x => [x.id, x]));
/** Подпись вида расходника. */
export const SUBSTANCE_TYPE: Record<SubstanceRef['type'], string> = { substance: 'Вещество', ingredient: 'Ингредиент', plant: 'Растение', candle: 'Свеча' };
/** Применения инструмента по силе (сумма Аспектов): 1–3 → 5, 4–7 → 3, 8–11 → 2, 12+ → 1. Шкала принята 1 декабря. */
export const toolUsesFor = (strength: number) => (strength <= 3 ? 5 : strength <= 7 ? 3 : strength <= 11 ? 2 : 1);
