// Облако (С1): очередь отправки, сверка после входа.
import { describe, expect, it } from 'vitest';
import { kvStore, memoryKV } from '../src/store/db';
import { cloudStore, cloudId, localId, syncText, type Remote } from '../src/store/cloud';
import { demoCharacter } from '../src/store/demo';
import type { Character, RollLogEntry } from '../src/data/types';

function memRemote(uid = 'u1') {
  const chars = new Map<string, Character>(); const log = new Map<string, RollLogEntry>();
  let offline = false;
  const net = () => { if (offline) throw new Error('Failed to fetch'); };
  const r: Remote & { chars: typeof chars; log: typeof log; setOffline: (v: boolean) => void } = {
    uid, chars, log, setOffline: v => { offline = v; },
    pushCharacters: async l => { net(); l.forEach(c => chars.set(c.id, c)); },
    deleteCharacter: async id => { net(); chars.delete(id); },
    pushLog: async l => { net(); l.forEach(e => { if (!log.has(e.id)) log.set(e.id, e); }); },
    pullCharacters: async () => { net(); return [...chars.values()]; },
    pullLog: async () => { net(); return [...log.values()]; },
  };
  return r;
}
const entry = (id: string, characterId: string): RollLogEntry => ({ id, characterId, at: '2026-12-05T10:00:00Z', hidden: false, what: 'Бросок' });

describe('облако', () => {
  it('id на сервере — с аккаунтом', () => {
    expect(cloudId('u1', 'demo')).toBe('u1:demo');
    expect(localId('u1', 'u1:demo')).toBe('demo');
  });
  it('правка уходит на сервер, владелец — аккаунт', async () => {
    const r = memRemote(); const s = cloudStore(kvStore(memoryKV()), r);
    await s.put(demoCharacter()); await s.flush();
    expect(r.chars.get('demo')?.ownerId).toBe('u1');
    expect((await s.syncState()).pending).toBe(0);
  });
  it('без сети очередь ждёт, при сети уходит', async () => {
    const r = memRemote(); r.setOffline(true); const s = cloudStore(kvStore(memoryKV()), r);
    await s.put(demoCharacter()); await s.addLog(entry('l1', 'demo'));
    expect(await s.flush()).toBe(false);
    expect((await s.syncState()).pending).toBe(2);
    r.setOffline(false); expect(await s.flush()).toBe(true);
    expect(r.chars.has('demo')).toBe(true); expect(r.log.has('l1')).toBe(true);
    expect((await s.syncState()).pending).toBe(0);
  });
  it('удаление уходит на сервер', async () => {
    const r = memRemote(); const s = cloudStore(kvStore(memoryKV()), r);
    await s.put(demoCharacter()); await s.flush(); await s.remove('demo'); await s.flush();
    expect(r.chars.has('demo')).toBe(false);
  });
  it('вход на новом телефоне: персонажи и журнал с сервера', async () => {
    const r = memRemote();
    r.chars.set('c-1', { ...demoCharacter(), id: 'c-1', name: 'С сервера', ownerId: 'u1', updatedAt: '2026-12-05T09:00:00Z' });
    r.log.set('l9', entry('l9', 'c-1'));
    const local = kvStore(memoryKV()); const s = cloudStore(local, r);
    await s.pull();
    expect((await local.get('c-1'))?.name).toBe('С сервера');
    expect((await local.logFor('c-1')).map(e => e.id)).toEqual(['l9']);
  });
  it('сверка: новее побеждает; чужие персонажи телефона не уходят', async () => {
    const r = memRemote();
    r.chars.set('c-1', { ...demoCharacter(), id: 'c-1', name: 'Старый', ownerId: 'u1', updatedAt: '2026-12-01T00:00:00Z' });
    const local = kvStore(memoryKV());
    await local.put({ ...demoCharacter(), id: 'c-1', name: 'Новый', ownerId: 'u1', updatedAt: '2026-12-05T00:00:00Z' });
    await local.put({ ...demoCharacter(), id: 'c-2', ownerId: 'u2' });
    await cloudStore(local, r).pull();
    expect(r.chars.get('c-1')?.name).toBe('Новый');
    expect(r.chars.has('c-2')).toBe(false);
  });
  it('строка синхронизации', () => {
    expect(syncText({ pending: 0 })).toBe('Ещё не отправлено');
    expect(syncText({ pending: 2 })).toBe('Ждёт отправки: 2');
  });
});
