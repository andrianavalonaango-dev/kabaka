-- Kabaka — Schéma PostgreSQL + RLS + RPC pour Supabase
-- À exécuter dans Supabase Dashboard > SQL Editor

create extension if not exists pgcrypto;

-- 1. Enums
do $$
begin
  if not exists (select 1 from pg_type where typname = 'circle_role') then
    create type public.circle_role as enum ('owner', 'editor', 'viewer');
  end if;
  if not exists (select 1 from pg_type where typname = 'meal_slot') then
    create type public.meal_slot as enum ('lunch', 'dinner');
  end if;
  if not exists (select 1 from pg_type where typname = 'invitation_status') then
    create type public.invitation_status as enum ('pending', 'accepted', 'declined', 'revoked', 'expired');
  end if;
end $$;

-- 2. Tables
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  display_name text not null check (char_length(trim(display_name)) >= 1),
  avatar_url text,
  default_circle_name text,
  active_circle_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles add column if not exists avatar_url text;

create table if not exists public.circles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) >= 1),
  invite_code text unique not null,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.circle_members (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.circle_role not null default 'editor',
  display_name text not null,
  email text not null,
  joined_at timestamptz not null default now(),
  unique (circle_id, user_id)
);

create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  title text not null check (char_length(trim(title)) >= 1),
  description text not null default '',
  image_url text,
  category text not null check (category in ('Entrées', 'Plats', 'Desserts', 'Rapide')),
  tags text[] not null default '{}',
  prep_time integer not null default 20 check (prep_time > 0),
  cook_time integer check (cook_time is null or cook_time >= 0),
  servings integer not null default 4 check (servings > 0),
  difficulty text not null default 'Moyen' check (difficulty in ('Facile', 'Moyen', 'Élaboré')),
  ingredients jsonb not null default '[]'::jsonb,
  steps jsonb not null default '[]'::jsonb,
  author_name text not null,
  source text,
  source_url text,
  is_favorite boolean not null default false,
  is_shared boolean not null default true,
  is_recipe_of_day boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.meal_ideas (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  name text not null check (char_length(trim(name)) >= 1),
  description text,
  emoji text not null default '🍽️',
  created_at timestamptz not null default now()
);

create table if not exists public.meal_plans (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete cascade,
  meal_date date not null,
  day_key text not null check (day_key in ('lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim')),
  slot public.meal_slot not null,
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  planned_by text not null,
  planned_by_user_id uuid references public.profiles(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  constraint meal_plans_circle_date_slot_unique unique (circle_id, meal_date, slot)
);

create table if not exists public.circle_invitations (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete cascade,
  token text unique not null default encode(gen_random_bytes(16), 'hex'),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  sender_name text not null,
  recipient_name text not null,
  recipient_email text not null,
  role public.circle_role not null default 'editor' check (role in ('editor', 'viewer')),
  status public.invitation_status not null default 'pending',
  expires_at timestamptz not null default (now() + interval '14 days'),
  created_at timestamptz not null default now(),
  responded_at timestamptz
);

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  member_name text not null,
  action text not null check (action in ('added', 'planned', 'cooked', 'joined', 'imported')),
  message text not null,
  recipe_id uuid references public.recipes(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Index utiles
create index if not exists idx_circle_members_user on public.circle_members(user_id);
create index if not exists idx_circle_members_circle on public.circle_members(circle_id);
create index if not exists idx_recipes_circle_created on public.recipes(circle_id, created_at desc);
create index if not exists idx_meal_ideas_circle_created on public.meal_ideas(circle_id, created_at);
create index if not exists idx_meal_plans_circle on public.meal_plans(circle_id);
create index if not exists idx_invitations_email_status on public.circle_invitations(lower(recipient_email), status);
create index if not exists idx_activities_circle_created on public.activities(circle_id, created_at desc);

-- 3. Fonctions helper SECURITY DEFINER (anti-récursion RLS)
create or replace function public.is_circle_member(p_circle_id uuid, p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.circle_members cm
    where cm.circle_id = p_circle_id
      and cm.user_id = coalesce(p_user_id, auth.uid())
  );
$$;

create or replace function public.has_circle_role(
  p_circle_id uuid,
  p_roles public.circle_role[],
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.circle_members cm
    where cm.circle_id = p_circle_id
      and cm.user_id = coalesce(p_user_id, auth.uid())
      and cm.role = any(p_roles)
  );
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_circles_updated_at on public.circles;
create trigger trg_circles_updated_at
  before update on public.circles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_recipes_updated_at on public.recipes;
create trigger trg_recipes_updated_at
  before update on public.recipes
  for each row execute function public.set_updated_at();

-- Création automatique du profil lors de l'inscription Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_circle_name text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'display_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Chef Kabaka'
  );
  v_circle_name := nullif(trim(new.raw_user_meta_data->>'circle_name'), '');

  insert into public.profiles (id, email, display_name, default_circle_name)
  values (new.id, lower(coalesce(new.email, '')), v_name, v_circle_name)
  on conflict (id) do update
    set email = excluded.email,
        display_name = coalesce(nullif(public.profiles.display_name, ''), excluded.display_name);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4. Activation de Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.circles enable row level security;
alter table public.circle_members enable row level security;
alter table public.recipes enable row level security;
alter table public.meal_ideas enable row level security;
alter table public.meal_plans enable row level security;
alter table public.circle_invitations enable row level security;
alter table public.activities enable row level security;

-- Politiques : profiles
drop policy if exists "profiles_select_self_or_circle" on public.profiles;
create policy "profiles_select_self_or_circle"
  on public.profiles for select
  to authenticated
  using (
    id = auth.uid()
    or exists (
      select 1
      from public.circle_members cm_me
      join public.circle_members cm_other on cm_other.circle_id = cm_me.circle_id
      where cm_me.user_id = auth.uid()
        and cm_other.user_id = public.profiles.id
    )
  );

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Politiques : circles
drop policy if exists "circles_select_member" on public.circles;
create policy "circles_select_member"
  on public.circles for select
  to authenticated
  using (
    owner_id = auth.uid()
    or public.is_circle_member(id)
  );

drop policy if exists "circles_insert_owner" on public.circles;
create policy "circles_insert_owner"
  on public.circles for insert
  to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "circles_update_owner" on public.circles;
create policy "circles_update_owner"
  on public.circles for update
  to authenticated
  using (public.has_circle_role(id, array['owner']::public.circle_role[]))
  with check (public.has_circle_role(id, array['owner']::public.circle_role[]));

drop policy if exists "circles_delete_owner" on public.circles;
create policy "circles_delete_owner"
  on public.circles for delete
  to authenticated
  using (public.has_circle_role(id, array['owner']::public.circle_role[]));

-- Politiques : circle_members
drop policy if exists "circle_members_select_member" on public.circle_members;
create policy "circle_members_select_member"
  on public.circle_members for select
  to authenticated
  using (public.is_circle_member(circle_id));

drop policy if exists "circle_members_insert_owner" on public.circle_members;
create policy "circle_members_insert_owner"
  on public.circle_members for insert
  to authenticated
  with check (
    public.has_circle_role(circle_id, array['owner']::public.circle_role[])
    or (
      user_id = auth.uid()
      and role = 'owner'
      and exists (
        select 1 from public.circles c
        where c.id = circle_id and c.owner_id = auth.uid()
      )
    )
  );

drop policy if exists "circle_members_update_owner" on public.circle_members;
create policy "circle_members_update_owner"
  on public.circle_members for update
  to authenticated
  using (public.has_circle_role(circle_id, array['owner']::public.circle_role[]))
  with check (public.has_circle_role(circle_id, array['owner']::public.circle_role[]));

drop policy if exists "circle_members_delete_owner_or_self" on public.circle_members;
create policy "circle_members_delete_owner_or_self"
  on public.circle_members for delete
  to authenticated
  using (
    user_id = auth.uid()
    or public.has_circle_role(circle_id, array['owner']::public.circle_role[])
  );

-- Politiques : recipes
drop policy if exists "recipes_select_member" on public.recipes;
create policy "recipes_select_member"
  on public.recipes for select
  to authenticated
  using (public.is_circle_member(circle_id));

drop policy if exists "recipes_insert_editor" on public.recipes;
create policy "recipes_insert_editor"
  on public.recipes for insert
  to authenticated
  with check (public.has_circle_role(circle_id, array['owner', 'editor']::public.circle_role[]));

drop policy if exists "recipes_update_editor" on public.recipes;
create policy "recipes_update_editor"
  on public.recipes for update
  to authenticated
  using (public.has_circle_role(circle_id, array['owner', 'editor']::public.circle_role[]))
  with check (public.has_circle_role(circle_id, array['owner', 'editor']::public.circle_role[]));

drop policy if exists "recipes_delete_editor" on public.recipes;
create policy "recipes_delete_editor"
  on public.recipes for delete
  to authenticated
  using (public.has_circle_role(circle_id, array['owner', 'editor']::public.circle_role[]));

-- Politiques : meal_ideas (tous les membres authentifiés du cercle)
drop policy if exists "meal_ideas_select_member" on public.meal_ideas;
create policy "meal_ideas_select_member"
  on public.meal_ideas for select
  to authenticated
  using (public.is_circle_member(circle_id));

drop policy if exists "meal_ideas_insert_member" on public.meal_ideas;
create policy "meal_ideas_insert_member"
  on public.meal_ideas for insert
  to authenticated
  with check (
    public.is_circle_member(circle_id)
    and (created_by is null or created_by = auth.uid())
  );

drop policy if exists "meal_ideas_update_member" on public.meal_ideas;
create policy "meal_ideas_update_member"
  on public.meal_ideas for update
  to authenticated
  using (public.is_circle_member(circle_id))
  with check (public.is_circle_member(circle_id));

drop policy if exists "meal_ideas_delete_member" on public.meal_ideas;
create policy "meal_ideas_delete_member"
  on public.meal_ideas for delete
  to authenticated
  using (public.is_circle_member(circle_id));

grant select, insert, update, delete on public.meal_ideas to authenticated;

-- Remplacement atomique de la liste d’un cercle, protégé par les politiques RLS.
create or replace function public.reset_meal_ideas(p_circle_id uuid, p_ideas jsonb)
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  delete from public.meal_ideas
  where circle_id = p_circle_id;

  insert into public.meal_ideas (circle_id, created_by, name, description, emoji)
  select
    p_circle_id,
    auth.uid(),
    idea.name,
    coalesce(idea.description, ''),
    coalesce(nullif(idea.emoji, ''), '🍽️')
  from jsonb_to_recordset(coalesce(p_ideas, '[]'::jsonb))
    as idea(name text, description text, emoji text);
end;
$$;

revoke all on function public.reset_meal_ideas(uuid, jsonb) from public;
grant execute on function public.reset_meal_ideas(uuid, jsonb) to authenticated;

-- Rend les modifications de la liste disponibles aux abonnés Realtime Supabase.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'meal_ideas'
    )
  then
    alter publication supabase_realtime add table public.meal_ideas;
  end if;
end;
$$;

-- Politiques : meal_plans
drop policy if exists "meal_plans_select_member" on public.meal_plans;
create policy "meal_plans_select_member"
  on public.meal_plans for select
  to authenticated
  using (public.is_circle_member(circle_id));

drop policy if exists "meal_plans_insert_editor" on public.meal_plans;
create policy "meal_plans_insert_editor"
  on public.meal_plans for insert
  to authenticated
  with check (public.has_circle_role(circle_id, array['owner', 'editor']::public.circle_role[]));

drop policy if exists "meal_plans_update_editor" on public.meal_plans;
create policy "meal_plans_update_editor"
  on public.meal_plans for update
  to authenticated
  using (public.has_circle_role(circle_id, array['owner', 'editor']::public.circle_role[]))
  with check (public.has_circle_role(circle_id, array['owner', 'editor']::public.circle_role[]));

drop policy if exists "meal_plans_delete_editor" on public.meal_plans;
create policy "meal_plans_delete_editor"
  on public.meal_plans for delete
  to authenticated
  using (public.has_circle_role(circle_id, array['owner', 'editor']::public.circle_role[]));

-- Politiques : circle_invitations (aucune lecture publique)
drop policy if exists "invitations_select_scoped" on public.circle_invitations;
create policy "invitations_select_scoped"
  on public.circle_invitations for select
  to authenticated
  using (
    sender_id = auth.uid()
    or public.has_circle_role(circle_id, array['owner', 'editor']::public.circle_role[])
    or lower(recipient_email) = lower(coalesce(auth.jwt()->>'email', ''))
  );

drop policy if exists "invitations_insert_editor" on public.circle_invitations;
create policy "invitations_insert_editor"
  on public.circle_invitations for insert
  to authenticated
  with check (
    sender_id = auth.uid()
    and public.has_circle_role(circle_id, array['owner', 'editor']::public.circle_role[])
  );

drop policy if exists "invitations_update_scoped" on public.circle_invitations;
create policy "invitations_update_scoped"
  on public.circle_invitations for update
  to authenticated
  using (
    sender_id = auth.uid()
    or public.has_circle_role(circle_id, array['owner']::public.circle_role[])
    or lower(recipient_email) = lower(coalesce(auth.jwt()->>'email', ''))
  )
  with check (
    status in ('revoked', 'declined', 'expired')
  );

-- Politiques : activities
drop policy if exists "activities_select_member" on public.activities;
create policy "activities_select_member"
  on public.activities for select
  to authenticated
  using (public.is_circle_member(circle_id));

drop policy if exists "activities_insert_editor" on public.activities;
create policy "activities_insert_editor"
  on public.activities for insert
  to authenticated
  with check (public.has_circle_role(circle_id, array['owner', 'editor']::public.circle_role[]));

-- 5. RPC sécurisée pour accepter une invitation par token
create or replace function public.accept_circle_invitation(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_user_email text;
  v_user_name text;
  v_inv public.circle_invitations%rowtype;
  v_circle public.circles%rowtype;
begin
  if v_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'not_authenticated');
  end if;

  select email, display_name
    into v_user_email, v_user_name
  from public.profiles
  where id = v_user_id;

  if v_user_email is null then
    v_user_email := lower(coalesce(auth.jwt()->>'email', ''));
    v_user_name := coalesce(nullif(split_part(v_user_email, '@', 1), ''), 'Membre');
  end if;

  select *
    into v_inv
  from public.circle_invitations
  where token = trim(p_token)
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'invitation_not_found');
  end if;

  if v_inv.sender_id = v_user_id then
    return jsonb_build_object('ok', false, 'error', 'sender_cannot_accept');
  end if;

  if nullif(trim(v_inv.recipient_email), '') is null then
    return jsonb_build_object('ok', false, 'error', 'recipient_email_missing');
  end if;

  if lower(trim(v_inv.recipient_email)) <> lower(trim(v_user_email)) then
    return jsonb_build_object('ok', false, 'error', 'email_mismatch');
  end if;

  if v_inv.status = 'accepted' then
    select * into v_circle from public.circles where id = v_inv.circle_id;
    if not found then
      return jsonb_build_object('ok', false, 'error', 'circle_not_found');
    end if;
    if exists (
      select 1 from public.circle_members
      where circle_id = v_inv.circle_id and user_id = v_user_id
    ) then
      return jsonb_build_object(
        'ok', true,
        'joined', false,
        'circle_id', v_circle.id,
        'circle_name', v_circle.name,
        'role', v_inv.role
      );
    end if;
    return jsonb_build_object('ok', false, 'error', 'invitation_not_found');
  end if;

  if v_inv.status <> 'pending' then
    return jsonb_build_object('ok', false, 'error', 'invitation_not_found');
  end if;

  if v_inv.expires_at < now() then
    update public.circle_invitations
       set status = 'expired', responded_at = now()
     where id = v_inv.id;
    return jsonb_build_object('ok', false, 'error', 'invitation_expired');
  end if;

  select * into v_circle from public.circles where id = v_inv.circle_id;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'circle_not_found');
  end if;

  insert into public.circle_members (circle_id, user_id, role, display_name, email)
  values (v_inv.circle_id, v_user_id, v_inv.role, v_user_name, lower(v_user_email))
  on conflict (circle_id, user_id) do update
    set role = excluded.role,
        display_name = excluded.display_name,
        email = excluded.email;

  update public.circle_invitations
     set status = 'accepted', responded_at = now()
   where id = v_inv.id;

  update public.profiles
     set active_circle_id = v_inv.circle_id
   where id = v_user_id;

  insert into public.activities (circle_id, actor_id, member_name, action, message)
  values (
    v_inv.circle_id,
    v_user_id,
    v_user_name,
    'joined',
    format('a rejoint le cercle %s', v_circle.name)
  );

  return jsonb_build_object(
    'ok', true,
    'joined', true,
    'circle_id', v_circle.id,
    'circle_name', v_circle.name,
    'role', v_inv.role
  );
end;
$$;

grant usage on schema public to anon, authenticated;
grant select, insert, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.circles to authenticated;
grant select, insert, update, delete on table public.circle_members to authenticated;
grant select, insert, update, delete on table public.recipes to authenticated;
grant select, insert, update, delete on table public.meal_plans to authenticated;
grant select, insert, update on table public.circle_invitations to authenticated;
grant select, insert on table public.activities to authenticated;
grant execute on function public.is_circle_member(uuid, uuid) to authenticated;
grant execute on function public.has_circle_role(uuid, public.circle_role[], uuid) to authenticated;
grant execute on function public.accept_circle_invitation(text) to authenticated;

-- Avatars publics en lecture, écriture limitée au dossier de l’utilisateur connecté.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "avatars_public_read" on storage.objects;
create policy "avatars_public_read" on storage.objects for select
  using (bucket_id = 'avatars');
drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatars_update_own" on storage.objects;
create policy "avatars_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
