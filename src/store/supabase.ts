// Сервер Supabase (В1). Ключи — из сборки (секреты GitHub Actions) или .env.local на ПК.
// Нет ключей — приложение работает как раньше, без сервера: аккаунт и персонажи только на телефоне.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Character, RollLogEntry } from '../data/types';
import { cloudId, cloudStore, localId, type CloudStore, type Remote } from './cloud';
import type { Store } from './db';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

/** Ссылка из письма сброса пароля: открыть «Новый пароль». Читается до разбора адреса клиентом. */
export const recoveryLink = typeof location !== 'undefined' && /type=recovery/.test(location.hash);

export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;

/** Адрес возврата из письма (сброс пароля, подтверждение почты): сам сайт. */
export const siteUrl = () => `${location.origin}${location.pathname}`;

/** Ошибки входа — тексты Warning формы. */
export function authError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login')) return 'Почта или пароль неверны';
  if (m.includes('not confirmed')) return 'Почта не подтверждена. Откройте ссылку из письма';
  if (m.includes('already registered') || m.includes('already been registered')) return 'Аккаунт с этой почтой уже есть';
  if (m.includes('password') && (m.includes('least') || m.includes('weak') || m.includes('short'))) return 'Пароль слишком простой: не короче 6 знаков';
  if (m.includes('rate limit') || m.includes('too many')) return 'Слишком много попыток. Повторите позже';
  if (m.includes('fetch') || m.includes('network')) return 'Нет сети. Вход возможен только с сетью';
  return 'Сервер не ответил. Повторите позже';
}

/** Облако персонажей и журнала поверх таблиц characters и roll_log. */
export function supabaseRemote(sb: SupabaseClient, uid: string): Remote {
  const ok = <T>(r: { data: T; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data; };
  return {
    uid,
    pushCharacters: async list => {
      ok(await sb.from('characters').upsert(list.map(c => ({ id: cloudId(uid, c.id), data: c, updated_at: c.updatedAt }))));
    },
    deleteCharacter: async id => { ok(await sb.from('characters').delete().eq('id', cloudId(uid, id))); },
    pushLog: async list => {
      ok(await sb.from('roll_log').upsert(list.map(e => ({ id: cloudId(uid, e.id), character_id: cloudId(uid, e.characterId), hidden: e.hidden, entry: e, at: e.at })), { ignoreDuplicates: true }));
    },
    pullCharacters: async () => {
      const rows = ok(await sb.from('characters').select('id, data').eq('owner_id', uid)) as { id: string; data: Character }[];
      return rows.map(r => ({ ...r.data, id: localId(uid, r.id) }));
    },
    pullLog: async () => {
      const rows = ok(await sb.from('roll_log').select('entry').eq('author_id', uid)) as { entry: RollLogEntry }[];
      return rows.map(r => r.entry);
    },
  };
}

/** Вход на сервере для AuthScreen. */
export function supabaseAuth(sb: SupabaseClient) {
  const err = (e: { message: string } | null) => (e ? authError(e.message) : undefined);
  const safe = async <T>(f: () => Promise<T>, fail: (m: string) => T) => { try { return await f(); } catch (e) { return fail(authError(String((e as Error)?.message ?? e))); } };
  return {
    signIn: (email: string, password: string) => safe(async () => err((await sb.auth.signInWithPassword({ email, password })).error), m => m),
    signUp: (email: string, password: string) => safe(async () => {
      const r = await sb.auth.signUp({ email, password, options: { emailRedirectTo: siteUrl() } });
      return r.error ? { error: err(r.error) } : { confirm: !r.data.session };
    }, m => ({ error: m })),
    reset: (email: string) => safe(async () => err((await sb.auth.resetPasswordForEmail(email, { redirectTo: siteUrl() })).error), m => m),
    newPassword: (password: string) => safe(async () => err((await sb.auth.updateUser({ password })).error), m => m),
  };
}

/** Сервер для Root: вход, облако текущего аккаунта, выход. */
export interface Server {
  auth: ReturnType<typeof supabaseAuth>;
  /** Облако вошедшего аккаунта поверх телефона; нет входа — null. */
  connect(local: Store): Promise<{ store: CloudStore; email?: string } | null>;
  signOut(): Promise<void>;
  recovery: boolean;
}

export function supabaseServer(sb: SupabaseClient): Server {
  let onOnline: (() => void) | null = null;
  return {
    auth: supabaseAuth(sb),
    recovery: recoveryLink,
    connect: async local => {
      const { data } = await sb.auth.getSession();
      const user = data.session?.user;
      if (!user) return null;
      const store = cloudStore(local, supabaseRemote(sb, user.id));
      if (onOnline) removeEventListener('online', onOnline);
      onOnline = () => { void store.flush(); };
      addEventListener('online', onOnline);
      return { store, email: user.email };
    },
    signOut: async () => { if (onOnline) removeEventListener('online', onOnline); onOnline = null; await sb.auth.signOut().catch(() => {}); },
  };
}
