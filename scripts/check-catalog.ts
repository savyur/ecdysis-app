// Проверка каталогов: npm run catalog. Ошибки — в консоль, код выхода 1.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkCatalogs } from '../src/data/catalog';

const dir = join(import.meta.dirname, '../src/data/catalog');
const files = Object.fromEntries(readdirSync(dir).filter(f => f.endsWith('.json')).map(f => [f, JSON.parse(readFileSync(join(dir, f), 'utf8'))]));
const errors = checkCatalogs(files);
for (const e of errors) console.error(e);
console.log(`Каталогов: ${Object.keys(files).length}, ошибок: ${errors.length}`);
process.exit(errors.length ? 1 : 0);
