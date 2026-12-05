// Auth / *: вход по почте и паролю (Signin, Signup, Reset). Без StatusBar, TabBar и PageHeader.
// С сервером (api) — вход Supabase; без него — почта на телефоне, пароль не проверяется и не хранится.
// newpass — новый пароль после ссылки из письма сброса.
import { useState } from 'react';
import { Logo } from './Logo';
import { LicenceLogo } from './LicenceLogo';
import { Message } from './kit';

export type AuthMode = 'signin' | 'signup' | 'reset' | 'newpass';
export const LICENCE_URL = 'https://weatherfactory.biz/sixth-history-community-licence';
export const LEGAL = 'Неофициальный некоммерческий проект по Cultist Simulator и Book of Hours от Weather Factory Ltd. Не связан с Weather Factory. Sixth History Community Licence. Версия 0.1.0';
/** Почта: что-то@что-то.что-то. */
export const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

/** Все поля формы заполнены. */
export const authFilled = (mode: AuthMode, email: string, password: string, repeat: string) =>
  mode === 'newpass' ? !!password && !!repeat
    : !!email.trim() && (mode === 'reset' || !!password) && (mode !== 'signup' || !!repeat);

/** Warning формы: только когда поля заполнены (пустые — кнопка disabled без текста). */
export function authWarning(mode: AuthMode, email: string, password: string, repeat: string): string | undefined {
  if (!authFilled(mode, email, password, repeat)) return;
  if (mode !== 'newpass' && !emailOk(email)) return 'Почта записана неверно';
  if ((mode === 'signup' || mode === 'newpass') && password !== repeat) return 'Пароли не совпадают';
}

function Field({ label, type, value, onChange, auto }: { label: string; type: string; value: string; onChange: (v: string) => void; auto: string }) {
  return <label className="input-field"><input type={type} autoComplete={auto} value={value} aria-label={label} onChange={e => onChange(e.target.value)} /><span className="helper sans-caption">{label}</span></label>;
}

/** Вход на сервере. Ответ — текст Warning или undefined (успех). signUp: confirm — нужно подтвердить почту. */
export interface AuthApi {
  signIn(email: string, password: string): Promise<string | undefined>;
  signUp(email: string, password: string): Promise<{ error?: string; confirm?: boolean }>;
  reset(email: string): Promise<string | undefined>;
  newPassword(password: string): Promise<string | undefined>;
}

export function AuthScreen({ onSignIn, initial = 'signin', api }: { onSignIn: (email: string) => void; initial?: AuthMode; api?: AuthApi }) {
  const [mode, setMode] = useState<AuthMode>(initial);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [sent, setSent] = useState<'reset' | 'confirm' | 'saved' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const go = (m: AuthMode) => { setMode(m); setPassword(''); setRepeat(''); setSent(null); setError(undefined); };
  const warning = authWarning(mode, email, password, repeat) ?? error;
  const ready = authFilled(mode, email, password, repeat) && !authWarning(mode, email, password, repeat) && !busy;
  const submit = async () => {
    if (!ready) return;
    const e = email.trim();
    if (!api) { if (mode === 'reset') setSent('reset'); else onSignIn(e); return; }
    setBusy(true); setError(undefined);
    try {
      if (mode === 'signin') { const err = await api.signIn(e, password); if (err) setError(err); else onSignIn(e); }
      else if (mode === 'signup') { const r = await api.signUp(e, password); if (r.error) setError(r.error); else if (r.confirm) setSent('confirm'); else onSignIn(e); }
      else if (mode === 'reset') { const err = await api.reset(e); if (err) setError(err); else setSent('reset'); }
      else { const err = await api.newPassword(password); if (err) setError(err); else { setSent('saved'); onSignIn(''); } }
    } finally { setBusy(false); }
  };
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
          <form className="auth-form" onSubmit={e => { e.preventDefault(); void submit(); }} noValidate>
            {mode !== 'newpass' && <Field label="Почта" type="email" auto="email" value={email} onChange={v => { setEmail(v); setError(undefined); }} />}
            {mode !== 'reset' && <Field label={mode === 'newpass' ? 'Новый пароль' : 'Пароль'} type="password" auto={mode === 'signup' || mode === 'newpass' ? 'new-password' : 'current-password'} value={password} onChange={v => { setPassword(v); setError(undefined); }} />}
            {(mode === 'signup' || mode === 'newpass') && <Field label="Повторите пароль" type="password" auto="new-password" value={repeat} onChange={setRepeat} />}
            {sent === 'reset' && <div className="card-content"><Message title="Ссылка отправлена" text="Проверьте почту" /></div>}
            {sent === 'confirm' && <div className="card-content"><Message title="Подтвердите почту" text="Откройте ссылку из письма, затем войдите" /></div>}
            <span className="warning sans-caption" aria-live="polite">{warning ?? ''}</span>
            <button type="submit" className="button primary sans-button" disabled={!ready}>
              {mode === 'signin' ? 'Войти' : mode === 'signup' ? 'Создать аккаунт' : mode === 'newpass' ? 'Сохранить пароль' : 'Отправить ссылку'}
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
