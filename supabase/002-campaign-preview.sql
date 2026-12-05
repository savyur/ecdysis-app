-- Ecdysis: карточка кампании по коду до входа (Player / Join). 5 декабря 2026.
-- Применить один раз: Supabase → SQL Editor → вставить файл → Run. Ожидаемо: «Success. No rows returned».
-- Игрок не видит чужие кампании (RLS), поэтому карточка — через функцию: только название, правила, уровень, число игроков.
create or replace function public.campaign_preview(code text)
returns table (name text, settings jsonb, players bigint)
language sql stable security definer set search_path = '' as $$
  select c.name, c.settings, (select count(*) from public.campaign_members m where m.campaign_id = c.id)
  from public.campaigns c where c.invite_code = upper(code);
$$;
revoke execute on function public.campaign_preview(text) from public, anon;
grant execute on function public.campaign_preview(text) to authenticated;
