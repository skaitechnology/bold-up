-- Noir / Volt — BoldUP Pro, follow-up: an hour blocked by the coach is no longer bookable,
-- and the coach's notification preferences are stored.
-- Additive only: one column with a default, one index, one trigger, `create or replace`.

-- Which notifications the coach wants (keys: requests, messages, reminders, news).
-- A missing key means "the default" (see NOTIFICATION_PREFS in src/components/pro/settings.ts).
alter table public.coach_profiles
  add column if not exists notification_prefs jsonb not null default '{}';

-- ---------------------------------------------------------------- hour blocks

-- One block per start time: tapping the same hour twice is a toggle, never a pile of rows.
create unique index if not exists availability_blocks_coach_start_key
  on public.availability_blocks (coach_id, starts_at);

-- A coach cannot close an hour that already holds a session or a request: they answer or
-- cancel it first, so the athlete is always told. Blocks stay short (a day at most).
create or replace function public.guard_availability_blocks()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.ends_at - new.starts_at > interval '24 hours' then
    raise exception 'invalid_input';
  end if;
  if exists (
    select 1 from public.bookings b
    where b.coach_id = new.coach_id
      and b.status in ('requested', 'accepted')
      and tstzrange(b.starts_at, b.ends_at, '[)') && tstzrange(new.starts_at, new.ends_at, '[)')
  ) then
    raise exception 'slot_unavailable';
  end if;
  return new;
end;
$$;

drop trigger if exists availability_blocks_guard on public.availability_blocks;
create trigger availability_blocks_guard before insert on public.availability_blocks
  for each row execute function public.guard_availability_blocks();

-- ---------------------------------------------------------------- free slots

-- Same function as in 20261120100100_functions.sql, with one more condition: a candidate
-- that overlaps a block is not offered. `request_booking` re-checks every request with
-- this function, so a blocked hour is refused there too (`slot_unavailable`), whatever the
-- client sends. Signature and grants are unchanged.
create or replace function public.open_slots(p_coach_id uuid, p_duration_min int, p_from date, p_to date)
returns table (starts_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  with c as (
    select cp.id, cp.slot_step_min, cp.min_notice_hours
    from public.coach_profiles cp
    where cp.id = p_coach_id
      and cp.is_published and cp.verification_status = 'approved' and cp.accepting_bookings
      and p_duration_min between 15 and 240
  ),
  days as (
    select d::date as day
    from generate_series(
      greatest(p_from, (now() at time zone 'Europe/Paris')::date)::timestamp,
      least(p_to, p_from + 62)::timestamp,
      interval '1 day'
    ) as d
  ),
  candidates as (
    select ((days.day + r.start_time) + make_interval(mins => n * c.slot_step_min)) at time zone 'Europe/Paris' as slot_start
    from c
    cross join days
    join public.availability_rules r
      on r.coach_id = c.id and r.weekday = extract(isodow from days.day)::int
    cross join lateral generate_series(
      0,
      floor((extract(epoch from (r.end_time - r.start_time)) / 60 - p_duration_min) / c.slot_step_min)::int
    ) as n
    where not exists (
      select 1 from public.availability_exceptions e
      where e.coach_id = c.id and days.day between e.starts_on and e.ends_on
    )
  )
  select distinct cand.slot_start
  from candidates cand
  cross join c
  where cand.slot_start >= now() + make_interval(hours => c.min_notice_hours)
    and not exists (
      select 1 from public.bookings b
      where b.coach_id = c.id
        and b.status in ('requested', 'accepted')
        and tstzrange(b.starts_at, b.ends_at, '[)') && tstzrange(cand.slot_start, cand.slot_start + make_interval(mins => p_duration_min), '[)')
    )
    and not exists (
      select 1 from public.availability_blocks k
      where k.coach_id = c.id
        and tstzrange(k.starts_at, k.ends_at, '[)') && tstzrange(cand.slot_start, cand.slot_start + make_interval(mins => p_duration_min), '[)')
    )
  order by 1;
$$;

revoke execute on function public.guard_availability_blocks() from public, anon, authenticated;
