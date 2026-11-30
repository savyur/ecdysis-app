import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkCatalogs } from '../src/data/catalog';
import type { CatalogBase, CatalogFile } from '../src/data/types';

const dir = join(__dirname, '../src/data/catalog');
const real = Object.fromEntries(readdirSync(dir).filter(f => f.endsWith('.json')).map(f => [f, JSON.parse(readFileSync(join(dir, f), 'utf8'))]));
const f = (kind: string, entries: object[]): CatalogFile<CatalogBase> => ({ schemaVersion: 1, kind, entries } as unknown as CatalogFile<CatalogBase>);

describe('Каталоги', () => {
  it('Файлы в data/catalog проходят проверку', () => expect(checkCatalogs(real)).toEqual([]));
  it('id: kebab-case и уникален во всех каталогах', () => {
    const e = checkCatalogs({ 'armor.json': f('armor', [{ id: 'Bad_Id', name: 'a', description: '' }, { id: 'x', name: 'b', description: '' }]), 'tools.json': f('tools', [{ id: 'x', name: 'c', description: '' }]) });
    expect(e.some(s => s.includes('Bad_Id'))).toBe(true);
    expect(e.some(s => s.includes('«x» уже есть в armor.json'))).toBe(true);
  });
  it('kind совпадает с именем файла; версия схемы', () => {
    const e = checkCatalogs({ 'tools.json': { ...f('armor', []), schemaVersion: 2 } });
    expect(e).toHaveLength(2);
  });
  it('Нет name, ссылка Obsidian в описании', () => {
    const e = checkCatalogs({ 'tools.json': f('tools', [{ id: 'a', name: '', description: 'см. [[Меридиан]]' }]) });
    expect(e).toHaveLength(2);
  });
  it('Ссылка книги на Навык', () => {
    const e = checkCatalogs({ 'occult.json': f('occult', [{ id: 'occult-a', name: 'a', description: '' }]), 'books.json': f('books', [{ id: 'book-a', name: 'b', description: '', skillId: 'occult-b' }]) });
    expect(e).toEqual(['books.json [0]: skillId «occult-b» нет в occult.json']);
  });
});
