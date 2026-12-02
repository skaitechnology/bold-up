-- BoldUP Pro, feedback of 2 December 2026. Additive only.
--   1. a coach's first application needs their private contact details too
--   2. a coach can open a conversation with a client of theirs
--   3. a moved session stays in the coach's notification history

-- ---------------------------------------------------------------- 1. first application
-- What the onboarding asks for on top of the public checklist. A coach who was verified once
-- is not asked again when a document is renewed.
create or replace function public.coach_identity_complete(p_coach_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.coach_profiles c join public.profiles p on p.id = c.id
    where c.id = p_coach_id
      and (c.id = (select auth.uid()) or public.is_admin() or public.is_service())
      and c.birth_date is not null
      and c.years_experience is not null
      and cardinality(c.departments) > 0
      and (c.at_gym or c.at_home or c.outdoor or c.online or c.at_company)
      and coalesce(btrim(p.phone), '') <> ''
      and coalesce(btrim(p.address), '') <> ''
      and coalesce(btrim(p.city), '') <> ''
      and coalesce(btrim(p.postal_code), '') <> ''
  );
$$;

create or replace function public.submit_coach_profile()
returns public.verification_status
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  c public.coach_profiles;
begin
  select * into c from public.coach_profiles where id = v_uid for update;
  if not found then raise exception 'not_a_coach' using errcode = '42501'; end if;
  if c.verification_status not in ('draft', 'changes_requested', 'rejected') then
    raise exception 'invalid_transition';
  end if;
  if not public.coach_checklist_complete(public.coach_checklist(v_uid)) then
    raise exception 'profile_incomplete';
  end if;
  if c.verified_at is null and not public.coach_identity_complete(v_uid) then
    raise exception 'profile_incomplete';
  end if;

  update public.coach_profiles
  set verification_status = 'awaiting_review', submitted_at = now(), review_note = null
  where id = v_uid;

  insert into public.verification_events (coach_id, scope, from_status, to_status, actor_id, actor_role)
  values (v_uid, 'profile', c.verification_status::text, 'awaiting_review', v_uid, 'coach');

  perform public.notify_admins(
    'coach_submitted',
    jsonb_build_object('coach_id', v_uid, 'name', c.display_name),
    '/admin/coachs/' || v_uid
  );
  return 'awaiting_review';
end;
$$;

-- ---------------------------------------------------------------- 2. writing to a client
-- Only a person who booked this coach: nobody can be written to out of the blue.
create or replace function public.coach_open_conversation(p_customer_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if exists (select 1 from public.profiles where id = v_uid and is_suspended) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select id into v_id from public.conversations where coach_id = v_uid and customer_id = p_customer_id;
  if v_id is not null then return v_id; end if;
  if not exists (select 1 from public.coach_profiles where id = v_uid and verified_at is not null and verification_status <> 'suspended')
    or not exists (select 1 from public.bookings where coach_id = v_uid and customer_id = p_customer_id and status in ('requested', 'accepted', 'completed')) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.conversations (coach_id, customer_id) values (v_uid, p_customer_id)
  on conflict (coach_id, customer_id) do update set coach_id = excluded.coach_id
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------- 3. moved sessions
-- The coach moved it themselves: the line is kept as history, already read.
create or replace function public.bookings_log_move()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.notifications (user_id, kind, data, link, read_at)
  select new.coach_id, 'session_moved',
    jsonb_build_object('booking_id', new.id, 'customer', coalesce(p.full_name, ''), 'service', new.service_name, 'starts_at', new.starts_at, 'from', old.starts_at),
    '/pro/agenda?cal=jour&date=' || to_char(new.starts_at at time zone 'Europe/Paris', 'YYYY-MM-DD'), now()
  from public.profiles p where p.id = new.customer_id;
  return null;
end;
$$;
create trigger bookings_moved after update of starts_at on public.bookings
  for each row when (old.starts_at is distinct from new.starts_at and new.status = 'accepted')
  execute function public.bookings_log_move();

revoke execute on function public.coach_identity_complete(uuid), public.coach_open_conversation(uuid), public.bookings_log_move() from public, anon, authenticated;
grant execute on function public.coach_identity_complete(uuid), public.coach_open_conversation(uuid) to authenticated, service_role;
