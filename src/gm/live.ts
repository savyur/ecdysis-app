// Стол мастера на живых данных (С2): кампания, партия из characters, лента из roll_log, присутствие игроков.
// Правка мастера пишется в characters.data (правило RLS «master update»). Конфликты и операции правок — С3.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Character, RollLogEntry } from '../data/types';
import { localId } from '../store/cloud';

export interface LiveCampaign { id: string; name: string; code: string; rules: 'basic' | 'advanced' }
/** Член партии: id в состоянии стола — id строки на сервере (`<uid>:<id>`). */
export interface LiveMember { c: Character; owner: string }
export interface LiveFeedRow { id: string; characterId: string; hidden: boolean; e: RollLogEntry }

export interface LiveSource {
  campaign: LiveCampaign;
  party(): Promise<LiveMember[]>;
  feed(): Promise<LiveFeedRow[]>;
  save(m: LiveMember): Promise<void>;
  /** Изменения партии и ленты; online — id персонажей в сети. */
  subscribe(on: { party: () => void; feed: () => void; online: (ids: string[]) => void }): () => void;
}

/** Код приглашения: 6 знаков без похожих (0/O, 1/I). */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newInviteCode = (rnd: () => number = Math.random) => Array.from({ length: 6 }, () => ALPHABET[Math.floor(rnd() * ALPHABET.length)]).join('');

type Row = { id: string; name: string; invite_code: string; settings: { rules?: 'basic' | 'advanced' } };
const toCampaign = (r: Row): LiveCampaign => ({ id: r.id, name: r.name, code: r.invite_code, rules: r.settings?.rules ?? 'basic' });

export async function myCampaigns(sb: SupabaseClient, uid: string): Promise<LiveCampaign[]> {
  const r = await sb.from('campaigns').select('id, name, invite_code, settings').eq('master_id', uid).order('created_at');
  if (r.error) throw new Error(r.error.message);
  return (r.data as Row[]).map(toCampaign);
}

export async function createCampaign(sb: SupabaseClient, name: string): Promise<LiveCampaign> {
  for (let i = 0; i < 5; i++) {
    const r = await sb.from('campaigns').insert({ name, invite_code: newInviteCode(), settings: { rules: 'basic' } }).select('id, name, invite_code, settings').single();
    if (!r.error) return toCampaign(r.data as Row);
    if (!r.error.message.includes('duplicate')) throw new Error(r.error.message);
  }
  throw new Error('invite code');
}

export function liveSource(sb: SupabaseClient, campaign: LiveCampaign): LiveSource {
  return {
    campaign,
    party: async () => {
      const r = await sb.from('characters').select('id, owner_id, data').eq('campaign_id', campaign.id);
      if (r.error) throw new Error(r.error.message);
      return (r.data as { id: string; owner_id: string; data: Character }[]).map(x => ({ c: { ...x.data, id: x.id }, owner: x.owner_id }));
    },
    feed: async () => {
      const r = await sb.from('roll_log').select('id, character_id, hidden, entry').eq('campaign_id', campaign.id).order('at', { ascending: false }).limit(30);
      if (r.error) throw new Error(r.error.message);
      return (r.data as { id: string; character_id: string; hidden: boolean; entry: RollLogEntry }[]).map(x => ({ id: x.id, characterId: x.character_id, hidden: x.hidden, e: x.entry }));
    },
    save: async m => {
      const data = { ...m.c, id: localId(m.owner, m.c.id) };
      const r = await sb.from('characters').update({ data, updated_at: m.c.updatedAt }).eq('id', m.c.id);
      if (r.error) throw new Error(r.error.message);
    },
    subscribe: on => {
      const ch = sb.channel(`gm:${campaign.id}:${Date.now()}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'characters', filter: `campaign_id=eq.${campaign.id}` }, () => on.party())
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'roll_log', filter: `campaign_id=eq.${campaign.id}` }, () => on.feed())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'campaign_members', filter: `campaign_id=eq.${campaign.id}` }, () => on.party())
        .subscribe();
      const room = sb.channel(`campaign:${campaign.id}`);
      room.on('presence', { event: 'sync' }, () => on.online(Object.keys(room.presenceState()))).subscribe();
      return () => { void sb.removeChannel(ch); void sb.removeChannel(room); };
    },
  };
}
