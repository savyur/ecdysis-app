-- Ecdysis: схема сервера. Вставить целиком в SQL Editor и нажать Run.

-- 1. Таблицы
create table public.campaigns (
  id          uuid primary key default gen_random_uuid(),
  master_id   uuid not null default auth.uid() references auth.users on delete cascade,
  name        text not null,
  invite_code text not null unique,
  settings    jsonb not null default '{}',
  created_at  timestamptz not null default now()
);

create table public.characters (
  id          text primary key,
  owner_id    uuid not null default auth.uid() references auth.users on delete cascade,
  campaign_id uuid references public.campaigns on delete set null,
  data        jsonb not null,
  version     bigint not null default 1,
  updated_at  timestamptz not null default now()
);

create table public.campaign_members (
  campaign_id  uuid not null references public.campaigns on delete cascade,
  user_id      uuid not null references auth.users on delete cascade,
  character_id text references public.characters on delete set null,
  joined_at    timestamptz not null default now(),
  primary key (campaign_id, user_id)
);

create table public.roll_log (
  id           text primary key,
  character_id text references public.characters on delete cascade,
  campaign_id  uuid references public.campaigns on delete cascade,
  author_id    uuid not null default auth.uid() references auth.users on delete cascade,
  hidden       boolean not null default false,
  entry        jsonb not null,
  at           timestamptz not null default now()
);

create table public.edit_ops (
  id           text primary key,
  campaign_id  uuid references public.campaigns on delete cascade,
  character_id text not null references public.characters on delete cascade,
  path         text not null,
  from_value   jsonb,
  to_value     jsonb,
  author_id    uuid not null default auth.uid() references auth.users on delete cascade,
  role         text not null check (role in ('player','master')),
  base_version bigint not null,
  offline      boolean not null default false,
  status       text not null default 'applied' check (status in ('applied','rejected','conflict')),
  at           timestamptz not null default now()
);

create table public.gm_secrets (
  id          uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns on delete cascade,
  kind        text not null,
  data        jsonb not null,
  updated_at  timestamptz not null default now()
);

-- 2. Помощники для правил доступа
create function public.is_master(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.campaigns where id = c and master_id = auth.uid());
$$;

create function public.is_member(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.campaign_members where campaign_id = c and user_id = auth.uid());
$$;

-- Вход по коду: игрок не видит чужие кампании, поэтому вход идёт через функцию.
create function public.join_campaign(code text, char_id text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare c uuid;
begin
  select id into c from public.campaigns where invite_code = upper(code);
  if c is null then raise exception 'invalid_code'; end if;
  if not exists (select 1 from public.characters where id = char_id and owner_id = auth.uid())
    then raise exception 'not_your_character'; end if;
  insert into public.campaign_members (campaign_id, user_id, character_id)
    values (c, auth.uid(), char_id)
    on conflict (campaign_id, user_id) do update set character_id = excluded.character_id;
  update public.characters set campaign_id = c where id = char_id;
  return c;
end $$;

revoke execute on function public.join_campaign(text, text) from public, anon;
grant execute on function public.join_campaign(text, text) to authenticated;

-- 3. Права (Data API): только вошедшие пользователи
grant select, insert, update, delete on
  public.campaigns, public.characters, public.campaign_members,
  public.roll_log, public.edit_ops, public.gm_secrets
  to authenticated;

-- 4. Включить RLS
alter table public.campaigns        enable row level security;
alter table public.characters       enable row level security;
alter table public.campaign_members enable row level security;
alter table public.roll_log         enable row level security;
alter table public.edit_ops         enable row level security;
alter table public.gm_secrets       enable row level security;

-- 5. Правила доступа (RLS)
-- Кампании: мастер — всё; участник — только чтение.
create policy "master all" on public.campaigns for all to authenticated
  using (master_id = (select auth.uid())) with check (master_id = (select auth.uid()));
create policy "member read" on public.campaigns for select to authenticated
  using (public.is_member(id));

-- Персонажи: владелец — всё; мастер кампании — чтение и правка.
create policy "owner all" on public.characters for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "master read" on public.characters for select to authenticated
  using (campaign_id is not null and public.is_master(campaign_id));
create policy "master update" on public.characters for update to authenticated
  using (campaign_id is not null and public.is_master(campaign_id));

-- Участники: мастер — всё (убрать игрока); игрок видит участников своей кампании и может выйти.
create policy "master all" on public.campaign_members for all to authenticated
  using (public.is_master(campaign_id)) with check (public.is_master(campaign_id));
create policy "member read" on public.campaign_members for select to authenticated
  using (public.is_member(campaign_id));
create policy "self leave" on public.campaign_members for delete to authenticated
  using (user_id = (select auth.uid()));

-- Журнал бросков: автор пишет свои; скрытые броски видит только мастер.
create policy "author insert" on public.roll_log for insert to authenticated
  with check (author_id = (select auth.uid()));
create policy "read" on public.roll_log for select to authenticated
  using (
    (campaign_id is not null and public.is_master(campaign_id))
    or (not hidden and (author_id = (select auth.uid())
        or (campaign_id is not null and public.is_member(campaign_id))))
  );

-- Операции правок: автор пишет свои; мастер и участники кампании читают.
create policy "author insert" on public.edit_ops for insert to authenticated
  with check (author_id = (select auth.uid()));
create policy "read" on public.edit_ops for select to authenticated
  using (author_id = (select auth.uid())
    or (campaign_id is not null and (public.is_master(campaign_id) or public.is_member(campaign_id))));
create policy "master update" on public.edit_ops for update to authenticated
  using (campaign_id is not null and public.is_master(campaign_id));

-- Тайное мастера: только мастер.
create policy "master all" on public.gm_secrets for all to authenticated
  using (public.is_master(campaign_id)) with check (public.is_master(campaign_id));

-- 6. Живая связь (Realtime)
alter publication supabase_realtime add table
  public.characters, public.roll_log, public.edit_ops, public.campaign_members;
