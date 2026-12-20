-- À exécuter dans Supabase SQL Editor après le schéma principal de Kabaka.
create table if not exists public.meal_ideas (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  name text not null check (char_length(trim(name)) >= 1),
  description text,
  emoji text not null default '🍽️',
  created_at timestamptz not null default now()
);

create index if not exists idx_meal_ideas_circle_created
  on public.meal_ideas(circle_id, created_at);

alter table public.meal_ideas enable row level security;

drop policy if exists "meal_ideas_select_member" on public.meal_ideas;
create policy "meal_ideas_select_member"
  on public.meal_ideas for select to authenticated
  using (public.is_circle_member(circle_id));

drop policy if exists "meal_ideas_insert_member" on public.meal_ideas;
create policy "meal_ideas_insert_member"
  on public.meal_ideas for insert to authenticated
  with check (
    public.is_circle_member(circle_id)
    and (created_by is null or created_by = auth.uid())
  );

drop policy if exists "meal_ideas_update_member" on public.meal_ideas;
create policy "meal_ideas_update_member"
  on public.meal_ideas for update to authenticated
  using (public.is_circle_member(circle_id))
  with check (public.is_circle_member(circle_id));

drop policy if exists "meal_ideas_delete_member" on public.meal_ideas;
create policy "meal_ideas_delete_member"
  on public.meal_ideas for delete to authenticated
  using (public.is_circle_member(circle_id));

grant select, insert, update, delete on public.meal_ideas to authenticated;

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

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'meal_ideas'
    )
  then
    alter publication supabase_realtime add table public.meal_ideas;
  end if;
end;
$$;
