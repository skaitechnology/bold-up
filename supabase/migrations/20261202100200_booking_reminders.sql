-- Session reminders: planned, sent and cancelled by the database, with a history.
--
-- A reminder row is one (booking, delay, channel, start time). Its unique key is what makes a
-- double send impossible. Rows follow the booking: accepted -> planned; cancelled -> cancelled;
-- moved -> the old ones cancelled and new ones planned. Times are instants (timestamptz), so
-- daylight saving changes cannot shift a reminder.
--
-- The "app" channel is delivered here, by dispatch_app_reminders(), every minute (pg_cron when
-- the extension exists). "email" is claimed by the app server (/api/cron/reminders) and is only
-- marked sent once a provider accepted it. "sms" and "push" have no provider: they cannot be
-- chosen until one is connected, so nothing is ever recorded as sent by them.

create table public.coach_reminder_settings (
  coach_id uuid primary key references public.coach_profiles (id) on delete cascade,
  enabled boolean not null default false,
  offsets_min int[] not null default '{1440,120}'
    check (cardinality(offsets_min) <= 6 and 5 <= all (offsets_min) and 10080 >= all (offsets_min)),
  channels text[] not null default '{app}' check (channels <@ array['app', 'email'] and cardinality(channels) >= 1),
  updated_at timestamptz not null default now()
);

create table public.booking_reminders (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  coach_id uuid not null references public.coach_profiles (id) on delete cascade,
  kind text not null check (kind in ('auto', 'manual')),
  channel text not null check (channel in ('app', 'email', 'sms', 'push')),
  offset_min int,
  -- the start time it was planned for: a moved session is a different reminder
  session_at timestamptz not null,
  due_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'failed', 'cancelled')),
  message text check (message is null or char_length(message) <= 500),
  error text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  check ((kind = 'auto') = (offset_min is not null))
);
create unique index booking_reminders_once on public.booking_reminders (booking_id, offset_min, channel, session_at) where kind = 'auto';
create index booking_reminders_due on public.booking_reminders (due_at) where status = 'pending';

alter table public.coach_reminder_settings enable row level security;
alter table public.booking_reminders enable row level security;
revoke all on public.coach_reminder_settings, public.booking_reminders from anon, authenticated;
grant select, insert, update on public.coach_reminder_settings to authenticated;
grant select on public.booking_reminders to authenticated;
grant all on public.coach_reminder_settings, public.booking_reminders to service_role;
create policy reminder_settings_own on public.coach_reminder_settings for all to authenticated
  using (coach_id = (select auth.uid())) with check (coach_id = (select auth.uid()));
create policy booking_reminders_own on public.booking_reminders for select to authenticated
  using (coach_id = (select auth.uid()) or public.is_admin());

-- Brings the planned reminders of one booking in line with its state and the coach's settings.
create or replace function public.sync_booking_reminders(p_booking_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  b public.bookings;
  s public.coach_reminder_settings;
  v_live boolean;
begin
  select * into b from public.bookings where id = p_booking_id;
  if not found then return; end if;
  select * into s from public.coach_reminder_settings where coach_id = b.coach_id;
  v_live := b.status = 'accepted' and b.starts_at > now();

  update public.booking_reminders r
  set status = 'cancelled'
  where r.booking_id = b.id and r.kind = 'auto' and r.status = 'pending'
    and not (v_live and coalesce(s.enabled, false) and r.session_at = b.starts_at
      and r.offset_min = any (s.offsets_min) and r.channel = any (s.channels));

  if v_live and coalesce(s.enabled, false) then
    insert into public.booking_reminders (booking_id, coach_id, kind, channel, offset_min, session_at, due_at)
    select b.id, b.coach_id, 'auto', ch, o, b.starts_at, b.starts_at - make_interval(mins => o)
    from unnest(s.offsets_min) o cross join unnest(s.channels) ch
    where b.starts_at - make_interval(mins => o) > now()
    on conflict (booking_id, offset_min, channel, session_at) where kind = 'auto'
    do update set status = 'pending' where public.booking_reminders.status = 'cancelled';
  end if;
end;
$$;

create or replace function public.bookings_sync_reminders()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform public.sync_booking_reminders(new.id);
  return null;
end;
$$;
create trigger bookings_reminders after insert or update of status, starts_at on public.bookings
  for each row execute function public.bookings_sync_reminders();

create or replace function public.settings_sync_reminders()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform public.sync_booking_reminders(b.id) from public.bookings b
  where b.coach_id = new.coach_id and b.status = 'accepted' and b.starts_at > now();
  return null;
end;
$$;
create trigger reminder_settings_sync after insert or update on public.coach_reminder_settings
  for each row execute function public.settings_sync_reminders();

-- In-app delivery. `skip locked` + the status change in one transaction: two runs never send twice.
create or replace function public.dispatch_app_reminders()
returns int
language plpgsql security definer set search_path = ''
as $$
declare
  r record;
  v_count int := 0;
begin
  for r in
    select m.id, m.booking_id, b.customer_id, b.service_name, b.starts_at, b.status, c.display_name
    from public.booking_reminders m
    join public.bookings b on b.id = m.booking_id
    join public.coach_profiles c on c.id = m.coach_id
    where m.status = 'pending' and m.channel = 'app' and m.due_at <= now()
    for update of m skip locked
    limit 500
  loop
    if r.status <> 'accepted' or r.starts_at <= now() then
      update public.booking_reminders set status = 'cancelled' where id = r.id;
    else
      perform public.notify(r.customer_id, 'booking_reminder',
        jsonb_build_object('booking_id', r.booking_id, 'by', r.display_name, 'service', r.service_name, 'starts_at', r.starts_at), '/reservations');
      update public.booking_reminders set status = 'sent', sent_at = now() where id = r.id;
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end;
$$;

-- E-mail delivery, for the app server: claims what is due, then reports what the provider said.
-- A row stuck in "sending" (server died mid-way) is never retried: better one missing than two.
create or replace function public.claim_email_reminders(p_limit int default 50)
returns table (reminder_id uuid, email text, customer_name text, coach_name text, service_name text, starts_at timestamptz, message text, locale text)
language plpgsql security definer set search_path = ''
as $$
begin
  update public.booking_reminders m set status = 'cancelled'
  from public.bookings b
  where b.id = m.booking_id and m.status = 'pending' and m.channel = 'email' and m.due_at <= now()
    and (b.status <> 'accepted' or b.starts_at <= now());
  return query
  with due as (
    select m.id from public.booking_reminders m
    where m.status = 'pending' and m.channel = 'email' and m.due_at <= now()
    order by m.due_at limit p_limit for update skip locked
  ), claimed as (
    update public.booking_reminders m set status = 'sending' from due where m.id = due.id returning m.*
  )
  select k.id, p.email, p.full_name, c.display_name, b.service_name, b.starts_at, k.message, p.locale
  from claimed k
  join public.bookings b on b.id = k.booking_id
  join public.profiles p on p.id = b.customer_id
  join public.coach_profiles c on c.id = k.coach_id;
end;
$$;

create or replace function public.finish_reminder(p_reminder_id uuid, p_ok boolean, p_error text default null)
returns void language sql security definer set search_path = ''
as $$
  update public.booking_reminders
  set status = case when p_ok then 'sent' else 'failed' end, sent_at = case when p_ok then now() end, error = left(p_error, 200)
  where id = p_reminder_id and status = 'sending';
$$;

-- A reminder the coach sends by hand, now. Delivered in the app; one per session every ten minutes.
create or replace function public.send_manual_reminder(p_booking_id uuid, p_message text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  b public.bookings;
  v_name text;
  v_id uuid;
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if not found or b.coach_id is distinct from v_uid then raise exception 'not_found'; end if;
  if b.status <> 'accepted' or b.starts_at <= now() then raise exception 'invalid_transition'; end if;
  if char_length(btrim(coalesce(p_message, ''))) not between 1 and 500 then raise exception 'invalid_input'; end if;
  if exists (select 1 from public.booking_reminders where booking_id = b.id and kind = 'manual' and created_at > now() - interval '10 minutes') then
    raise exception 'rate_limited';
  end if;
  select display_name into v_name from public.coach_profiles where id = v_uid;
  perform public.notify(b.customer_id, 'booking_reminder',
    jsonb_build_object('booking_id', b.id, 'by', v_name, 'service', b.service_name, 'starts_at', b.starts_at, 'message', btrim(p_message)), '/reservations');
  insert into public.booking_reminders (booking_id, coach_id, kind, channel, session_at, due_at, status, message, sent_at)
  values (b.id, v_uid, 'manual', 'app', b.starts_at, now(), 'sent', btrim(p_message), now())
  returning id into v_id;
  return v_id;
end;
$$;

-- The coach moves an accepted session to one of their own open slots.
create or replace function public.reschedule_booking(p_booking_id uuid, p_starts_at timestamptz)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  b public.bookings;
  v_day date;
  v_name text;
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if not found or b.coach_id is distinct from v_uid then raise exception 'not_found'; end if;
  if b.status <> 'accepted' or b.starts_at <= now() then raise exception 'invalid_transition'; end if;
  if p_starts_at = b.starts_at then return; end if;
  v_day := (p_starts_at at time zone 'Europe/Paris')::date;
  if not exists (select 1 from public.open_slots(v_uid, b.duration_min, v_day, v_day) o where o.starts_at = p_starts_at) then
    raise exception 'slot_unavailable';
  end if;
  begin
    update public.bookings set starts_at = p_starts_at, ends_at = p_starts_at + make_interval(mins => b.duration_min) where id = b.id;
  exception when exclusion_violation then
    raise exception 'slot_unavailable';
  end;
  select display_name into v_name from public.coach_profiles where id = v_uid;
  perform public.notify(b.customer_id, 'booking_moved',
    jsonb_build_object('booking_id', b.id, 'by', v_name, 'service', b.service_name, 'starts_at', p_starts_at, 'from', b.starts_at), '/reservations');
end;
$$;

revoke execute on function public.sync_booking_reminders(uuid), public.bookings_sync_reminders(), public.settings_sync_reminders(),
  public.dispatch_app_reminders(), public.claim_email_reminders(int), public.finish_reminder(uuid, boolean, text),
  public.send_manual_reminder(uuid, text), public.reschedule_booking(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.send_manual_reminder(uuid, text), public.reschedule_booking(uuid, timestamptz) to authenticated;
grant execute on function public.sync_booking_reminders(uuid), public.dispatch_app_reminders(), public.claim_email_reminders(int),
  public.finish_reminder(uuid, boolean, text) to service_role;

-- every minute, inside the database: no server has to be awake
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('boldup-app-reminders', '* * * * *', 'select public.dispatch_app_reminders()');
  end if;
exception when others then
  -- not allowed here (plain PostgreSQL in tests): /api/cron/reminders does the same work
  raise notice 'pg_cron not scheduled: %', sqlerrm;
end $$;
