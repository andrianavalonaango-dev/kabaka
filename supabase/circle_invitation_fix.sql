-- Migration idempotente pour les projets Kabaka déjà initialisés.
-- Remplace uniquement le corps de la RPC; RLS et GRANT existants sont conservés.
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