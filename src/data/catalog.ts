// Каталоги справочников (Данные → «Каталоги справочников», 28 ноября): один JSON на категорию в data/catalog/.
// Здесь — проверка файлов. Сами записи читают модули категорий (armor.ts и др.).
import type { CatalogBase, CatalogFile, CatalogKind } from './types';

export const CATALOG_SCHEMA = 2; // 2 — 4 декабря: поле rule (техника) отдельно от description (лор)
export const CATALOG_KINDS: CatalogKind[] = ['aspects', 'soul-parts', 'skills', 'occult', 'languages', 'books', 'substances', 'tools', 'weapons', 'armor', 'memories', 'taints', 'ailments', 'disorders', 'manifestations', 'effects', 'arts', 'spintriae'];
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Ссылки между записями: поле записи категории → категория, где лежит id. Дополняется по мере сбора данных. */
export const REFS: Partial<Record<CatalogKind, Record<string, CatalogKind>>> = {
  books: { skillId: 'occult', language: 'languages' },
  effects: { next: 'effects' },
};

/**
 * Проверка набора файлов: версия схемы, kind совпадает с именем файла, у записи есть id, name, description или rule,
 * id — kebab-case и уникален во всех каталогах, ссылки по REFS ведут на существующие записи.
 * Возвращает список ошибок; пустой — всё верно.
 */
export function checkCatalogs(files: Record<string, CatalogFile<CatalogBase>>): string[] {
  const errors: string[] = [];
  const seen = new Map<string, string>();
  const byKind = new Map<CatalogKind, Set<string>>();
  for (const [name, f] of Object.entries(files)) {
    if (f.schemaVersion !== CATALOG_SCHEMA) errors.push(`${name}: schemaVersion ${f.schemaVersion}, нужно ${CATALOG_SCHEMA}`);
    if (!CATALOG_KINDS.includes(f.kind)) errors.push(`${name}: неизвестный kind «${f.kind}»`);
    else if (name !== `${f.kind}.json`) errors.push(`${name}: kind «${f.kind}» не совпадает с именем файла`);
    if (!Array.isArray(f.entries)) { errors.push(`${name}: нет entries`); continue; }
    const ids = new Set<string>();
    byKind.set(f.kind, ids);
    f.entries.forEach((e, i) => {
      const at = `${name} [${i}]`;
      if (typeof e.id !== 'string' || !KEBAB.test(e.id)) errors.push(`${at}: id «${e.id}» не kebab-case`);
      if (typeof e.name !== 'string' || !e.name) errors.push(`${at}: нет name`);
      if (typeof e.description !== 'string' && typeof e.rule !== 'string') errors.push(`${at}: нет description или rule`);
      if (/\[\[/.test(`${e.description ?? ''}${e.rule ?? ''}`)) errors.push(`${at}: ссылка Obsidian [[…]] в description или rule`);
      const prev = seen.get(e.id);
      if (prev) errors.push(`${at}: id «${e.id}» уже есть в ${prev}`); else seen.set(e.id, name);
      ids.add(e.id);
    });
  }
  for (const [name, f] of Object.entries(files)) {
    const refs = REFS[f.kind]; if (!refs || !Array.isArray(f.entries)) continue;
    f.entries.forEach((e, i) => {
      for (const [field, kind] of Object.entries(refs)) {
        const v = (e as unknown as Record<string, unknown>)[field];
        if (v === undefined) continue;
        const target = byKind.get(kind);
        if (target && !target.has(String(v))) errors.push(`${name} [${i}]: ${field} «${v}» нет в ${kind}.json`);
      }
    });
  }
  return errors;
}
