// Auth / *: вход по почте и паролю (Signin, Signup, Reset). Без StatusBar, TabBar и PageHeader.
// Сервера пока нет: почта хранится на телефоне, пароль не проверяется и не хранится.
import { useState } from 'react';
import { Logo } from './Logo';
import { LicenceLogo } from './LicenceLogo';
import { Message } from './kit';

export type AuthMode = 'signin' | 'signup' | 'reset';
export const LICENCE_URL = 'https://weatherfactory.biz/sixth-history-community-licence';
export const LEGAL = 'Неофициальный некоммерческий проект по Cultist Simulator и Book of Hours от Weather Factory Ltd. Не связан с Weather Factory. Sixth History Community Licence. Версия 0.1.0';
/** Почта: что-то@что-то.что-то. */
export const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

/** Все поля формы заполнены. */
export const authFilled = (mode: AuthMode, email: string, password: string, repeat: string) =>
  !!email.trim() && (mode === 'reset' || !!password) && (mode !== 'signup' || !!repeat);

/** Warning формы: только когда поля заполнены (пустые — кнопка disabled без текста). */
export function authWarning(mode: AuthMode, email: string, password: string, repeat: string): string | undefined {
  if (!authFilled(mode, email, password, repeat)) return;
  if (!emailOk(email)) return mode === 'signin' ? 'Неверная почта или пароль' : 'Неверная почта';
  if (mode === 'signup' && password !== repeat) return 'Пароли не совпадают';
}

function Field({ label, type, value, onChange, auto }: { label: string; type: string; value: string; onChange: (v: string) => void; auto: string }) {
  return <label className="input-field"><input type={type} autoComplete={auto} value={value} aria-label={label} onChange={e => onChange(e.target.value)} /><span className="helper sans-caption">{label}</span></label>;
}

export function AuthScreen({ onSignIn, initial = 'signin' }: { onSignIn: (email: string) => void; initial?: AuthMode }) {
  const [mode, setMode] = useState<AuthMode>(initial);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [sent, setSent] = useState(false);
  const go = (m: AuthMode) => { setMode(m); setPassword(''); setRepeat(''); setSent(false); };
  const warning = authWarning(mode, email, password, repeat);
  const ready = authFilled(mode, email, password, repeat) && !warning;
  const submit = () => { if (!ready) return; if (mode === 'reset') setSent(true); else onSignIn(email.trim()); };
  return (
    <div className="screen auth-screen">
      <main className="auth-content">
        <div className="auth-main">
          <div className="brand">
            <Logo size={64} />
            <div className="wordmark">
              <span className="plate sans-section">Кабинет искателя</span>
              <span className="sans-display">ЭКДИЗИС</span>
            </div>
          </div>
          <form className="auth-form" onSubmit={e => { e.preventDefault(); submit(); }} noValidate>
            <Field label="Почта" type="email" auto="email" value={email} onChange={setEmail} />
            {mode !== 'reset' && <Field label="Пароль" type="password" auto={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={setPassword} />}
            {mode === 'signup' && <Field label="Повторите пароль" type="password" auto="new-password" value={repeat} onChange={setRepeat} />}
            {mode === 'reset' && sent && <div className="card-content"><Message title="Ссылка отправлена" text="Проверьте почту" /></div>}
            <span className="warning sans-caption" aria-live="polite">{warning ?? ''}</span>
            <button type="submit" className="button primary sans-button" disabled={!ready}>
              {mode === 'signin' ? 'Войти' : mode === 'signup' ? 'Создать аккаунт' : 'Отправить ссылку'}
            </button>
            {mode === 'signin' && <>
              <button type="button" className="button sans-button" onClick={() => go('signup')}>Создать аккаунт</button>
              <button type="button" className="button sans-button" onClick={() => go('reset')}>Забыли пароль?</button>
            </>}
            {mode === 'signup' && <button type="button" className="button sans-button" onClick={() => go('signin')}>У меня есть аккаунт</button>}
            {mode === 'reset' && <button type="button" className="button sans-button" onClick={() => go('signin')}>Ко входу</button>}
          </form>
        </div>
        {mode === 'signin' && <a className="legal" href={LICENCE_URL} target="_blank" rel="noreferrer">
          <LicenceLogo size={48} />
          <span className="sans-badge">{LEGAL}</span>
        </a>}
      </main>
    </div>
  );
}
