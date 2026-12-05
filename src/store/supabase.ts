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
    pushLog: async (list, campaignOf = {}) => {
      ok(await sb.from('roll_log').upsert(list.map(e => ({ id: cloudId(uid, e.id), character_id: cloudId(uid, e.characterId), campaign_id: campaignOf[e.characterId] ?? null, hidden: e.hidden, entry: e, at: e.at })), { ignoreDuplicates: true }));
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
  connect(local: Store): Promise<{ store: CloudStore; email?: string; uid: string } | null>;
  join: JoinApi;
  signOut(): Promise<void>;
  recovery: boolean;
}

export function supabaseServer(sb: SupabaseClient): Server {
  let onOnline: (() => void) | null = null;
  return {
    auth: supabaseAuth(sb),
    join: supabaseJoin(sb),
    recovery: recoveryLink,
    connect: async local => {
      const { data } = await sb.auth.getSession();
      const user = data.session?.user;
      if (!user) return null;
      const store = cloudStore(local, supabaseRemote(sb, user.id));
      if (onOnline) removeEventListener('online', onOnline);
      onOnline = () => { void store.flush(); };
      addEventListener('online', onOnline);
      return { store: Object.assign(store, { watch: watchCharacter(sb, user.id) }), email: user.email, uid: user.id };
    },
    signOut: async () => { if (onOnline) removeEventListener('online', onOnline); onOnline = null; await sb.auth.signOut().catch(() => {}); },
  };
}

/** Карточка кампании до входа и вход по коду (Player / Join). */
export interface CampaignPreview { name: string; rules: string; level?: string; players: number }
export interface JoinApi {
  /** null — кампании с таким кодом нет; undefined — карточку взять нельзя (нет сети или функции). */
  preview(code: string): Promise<CampaignPreview | null | undefined>;
  /** Персонаж уже на сервере. Ответ — id кампании или текст ошибки. */
  join(code: string, characterId: string): Promise<{ campaignId?: string; error?: string }>;
}
const RULES: Record<string, string> = { basic: 'Основные', advanced: 'Усложнённые' };
export function supabaseJoin(sb: SupabaseClient): JoinApi {
  const uid = async () => (await sb.auth.getSession()).data.session?.user.id;
  return {
    preview: async code => {
      try {
        const r = await sb.rpc('campaign_preview', { code });
        if (r.error) return undefined;
        const row = (r.data as { name: string; settings: { rules?: string; level?: string }; players: number }[])[0];
        return row ? { name: row.name, rules: RULES[row.settings?.rules ?? 'basic'] ?? 'Основные', level: row.settings?.level, players: Number(row.players) } : null;
      } catch { return undefined; }
    },
    join: async (code, characterId) => {
      try {
        const id = await uid(); if (!id) return { error: 'Войдите в аккаунт' };
        const r = await sb.rpc('join_campaign', { code, char_id: cloudId(id, characterId) });
        if (r.error) return { error: r.error.message.includes('invalid_code') ? 'Кампании с таким кодом нет' : r.error.message.includes('not_your_character') ? 'Персонаж ещё не на сервере. Повторите через минуту' : authError(r.error.message) };
        return { campaignId: r.data as string };
      } catch (e) { return { error: authError(String((e as Error)?.message ?? e)) }; }
    },
  };
}

/** Живая связь игрока: правка мастера в листе приходит сразу; «в сети» — присутствие в канале кампании. */
export type Watch = (c: Character, onChange: (next: Character) => void) => () => void;
function watchCharacter(sb: SupabaseClient, uid: string): Watch {
  return (c, onChange) => {
    const ch = sb.channel(`char:${c.id}:${Date.now()}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'characters', filter: `id=eq.${cloudId(uid, c.id)}` },
        p => { const d = (p.new as { data?: Character }).data; if (d) onChange({ ...d, id: c.id }); })
      .subscribe();
    const room = c.campaignId ? sb.channel(`campaign:${c.campaignId}`, { config: { presence: { key: cloudId(uid, c.id) } } }) : null;
    room?.subscribe(st => { if (st === 'SUBSCRIBED') void room.track({ at: new Date().toISOString() }); });
    return () => { void sb.removeChannel(ch); if (room) void sb.removeChannel(room); };
  };
}
