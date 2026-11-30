import { describe, it, expect } from 'vitest';
import { kvStore, memoryKV } from '../src/store/db';
import { loadCurrent, LEGACY_KEY } from '../src/store/character';
import { demoCharacter } from '../src/store/demo';

describe('Хранение персонажа', () => {
  it('Первый запуск: демо, запись в хранилище', async () => {
    const store = kvStore(memoryKV());
    const c = await loadCurrent(store, memoryKV());
    expect(c.id).toBe('demo');
    expect((await store.all()).length).toBe(1);
    expect(await store.getMeta('current')).toBe('demo');
  });
  it('Перенос из localStorage прежней версии; ключ удаляется', async () => {
    const legacy = memoryKV();
    const old = { ...demoCharacter(), name: 'Перенос', items: [] };
    legacy.setItem(LEGACY_KEY, JSON.stringify(old));
    const store = kvStore(memoryKV());
    const c = await loadCurrent(store, legacy);
    expect(c.name).toBe('Перенос');
    expect(c.items.some(i => i.id === 'i-smg')).toBe(true);
    expect(legacy.getItem(LEGACY_KEY)).toBeNull();
    expect((await store.get('demo'))?.name).toBe('Перенос');
  });
  it('Повторный запуск: из хранилища, localStorage не читается', async () => {
    const store = kvStore(memoryKV());
    await store.put({ ...demoCharacter(), name: 'Сохранён' }); await store.setMeta('current', 'demo');
    const legacy = memoryKV(); legacy.setItem(LEGACY_KEY, JSON.stringify({ ...demoCharacter(), name: 'Старый' }));
    expect((await loadCurrent(store, legacy)).name).toBe('Сохранён');
  });
  it('Битая запись прежней версии — демо', async () => {
    const legacy = memoryKV(); legacy.setItem(LEGACY_KEY, '{');
    expect((await loadCurrent(kvStore(memoryKV()), legacy)).name).toBe(demoCharacter().name);
  });
});
