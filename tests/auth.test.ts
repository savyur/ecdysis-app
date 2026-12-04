// Вход: проверки формы, аккаунт на телефоне.
import { describe, it, expect } from 'vitest';
import { authFilled, authWarning, emailOk } from '../src/components/AuthScreen';
import { kvStore, memoryKV } from '../src/store/db';
import { loadAccount, saveAccount } from '../src/store/character';

describe('Вход', () => {
  it('Почта', () => {
    expect(emailOk('a@b.ru')).toBe(true);
    expect(emailOk('a@b')).toBe(false);
    expect(emailOk(' a b@c.ru')).toBe(false);
  });
  it('Пустые поля: кнопка disabled, Warning нет', () => {
    expect(authFilled('signin', 'a@b.ru', '', '')).toBe(false);
    expect(authWarning('signin', 'a@b.ru', '', '')).toBeUndefined();
    expect(authFilled('reset', 'a@b.ru', '', '')).toBe(true);
  });
  it('Warning: почта и пароли', () => {
    expect(authWarning('signin', 'ab', 'x', '')).toBe('Почта записана неверно');
    expect(authWarning('signin', 'a@b.ru', 'x', '')).toBeUndefined();
    expect(authWarning('signup', 'a@b.ru', 'x', 'y')).toBe('Пароли не совпадают');
    expect(authWarning('signup', 'a@b.ru', 'x', 'x')).toBeUndefined();
    expect(authWarning('reset', 'ab', '', '')).toBe('Почта записана неверно');
  });
  it('Аккаунт: вход сохраняет почту, выход стирает', async () => {
    const s = kvStore(memoryKV());
    expect(await loadAccount(s)).toBeUndefined();
    await saveAccount(s, 'a@b.ru'); expect(await loadAccount(s)).toBe('a@b.ru');
    await saveAccount(s, ''); expect(await loadAccount(s)).toBeUndefined();
  });
});
