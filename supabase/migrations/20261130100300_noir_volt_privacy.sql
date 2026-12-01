-- Noir / Volt — what a coach hides is hidden by the database, not only by the screens.
--
-- A coach can hide personal fields from the public profile (`hidden_fields`, the keys of
-- COACH_FIELD_KEYS in src/lib/domain.ts, plus `prices_hidden` and `socials_hidden`). Row
-- level security works per row: anyone holding the public API key could still read every
-- column of an approved, published coach, hidden values and date of birth included.
--
-- From here on:
--   1. `anon` and `authenticated` no longer read the tables' personal columns directly.
--      They keep a column-level SELECT on what is public by nature (name, town, status…).
--      The same goes for `coach_services.price_cents` (« Prix sur demande »).
--   2. The public reads the rest through `coach_profiles_public` / `coach_services_public`:
--      same rows as the row level security policies allow, hidden values blanked for
--      EVERYONE (the coach's own preview and an administrator's included). The date of
--      birth never leaves the database: at most an age, and only when it is not hidden.
--   3. The coach (own row) and administrators read the real values through
--      `coach_profiles_private` / `coach_services_private`.
--   4. `request_booking` no longer tells where a coach works when that is hidden.
--
-- Writes are untouched: the coach still updates their own row in `coach_profiles` (row
-- level security + the guard trigger), and every SECURITY DEFINER function keeps reading
-- the tables as before. The service role keeps full access.
--
-- Nothing is dropped and no data moves. To undo: `grant select on public.coach_profiles,
-- public.coach_services to anon, authenticated`, drop the four views, and restore
-- `request_booking` from 20261120100100_functions.sql.
--
-- !! A column added to `coach_profiles` or `coach_services` later is PRIVATE by default
-- !! (owner, administrators, service role). To publish it: add it to the grant below when
-- !! it can never be hidden, otherwise to `coach_profiles_public` with its mask; and
-- !! re-create `coach_profiles_private` (`select c.*` is expanded when the view is created).

-- ---------------------------------------------------------------- 1. direct reads

revoke select on public.coach_profiles from anon, authenticated;
grant select (
  id, slug, display_name, headline, experience, years_experience,
  city, postal_code, lat, lng, levels, formats,
  slot_step_min, min_notice_hours, accepting_bookings,
  verification_status, is_published, submitted_at, verified_at, is_demo,
  cancel_free_hours, cancel_fee_pct, created_at, updated_at
) on public.coach_profiles to anon, authenticated;
-- Not in the list, so unreadable from the table for the API roles:
--   what a coach can hide: photo_path, birth_date, bio, palmares, interventions, specialties,
--     languages, at_gym, at_home, outdoor, online, at_company, travel_modes, departments,
--     service_radius_km, training_school, monthly_price_cents, monthly_sessions, socials,
--     instagram, website;
--   the switches themselves: hidden_fields, not_provided, prices_hidden, socials_hidden;
--   what was never meant to be public: review_note, verified_by, sap_declared, plan,
--     notification_prefs.

revoke select on public.coach_services from anon, authenticated;
grant select (id, coach_id, name, description, duration_min, format, is_active, sort_order, created_at)
  on public.coach_services to anon, authenticated;
-- Not in the list: price_cents.

-- ---------------------------------------------------------------- 2. the public face

-- The views below run with their owner's rights (`security_invoker = false`), which is the
-- only way to hand out a column the caller cannot read. They therefore carry their own row
-- filter, a copy of the three SELECT policies of `coach_profiles` (public, own, related):
-- keep the two in step. `security_barrier` keeps a caller's filter from running before it.
--
-- `shown` is the rule of `showsField` in src/lib/domain.ts: a field is public unless the
-- coach hid it (the eye) or, for the optional ones, answered « non renseigné ». A unit test
-- (tests/unit/privacy.test.ts) compares the keys below with the TypeScript lists.
-- Every mask is written so that an unknown (null) switch means hidden.
create or replace view public.coach_profiles_public
with (security_invoker = false, security_barrier = true) as
select
  c.id,
  c.slug,
  c.display_name,
  c.headline,
  c.experience,
  c.years_experience,
  c.city,
  c.postal_code,
  c.lat,
  c.lng,
  c.levels,
  c.formats,
  c.slot_step_min,
  c.min_notice_hours,
  c.accepting_bookings,
  c.verification_status,
  c.is_published,
  c.verified_at,
  c.is_demo,
  c.cancel_free_hours,
  c.cancel_fee_pct,
  case when shown.photo then c.photo_path end as photo_path,
  -- whole years in Paris, never the date; null when hidden, not given or absurd (as `ageOn`)
  case when shown.birth_date and born.years between 16 and 100 then born.years end as age,
  case when shown.bio then btrim(c.bio) else '' end as bio,
  case when shown.palmares then btrim(c.palmares) else '' end as palmares,
  case when shown.interventions then btrim(c.interventions) else '' end as interventions,
  case when shown.specialties then c.specialties else '{}'::text[] end as specialties,
  case when shown.languages then c.languages else '{}'::text[] end as languages,
  (shown.formats and c.at_gym) as at_gym,
  (shown.formats and c.at_home) as at_home,
  (shown.formats and c.outdoor) as outdoor,
  (shown.formats and c.online) as online,
  (shown.formats and c.at_company) as at_company,
  case when shown.travel_modes then c.travel_modes else '{}'::text[] end as travel_modes,
  case when shown.departments then c.departments else '{}'::text[] end as departments,
  case when shown.radius then c.service_radius_km end as service_radius_km,
  case when shown.school then nullif(btrim(c.training_school), '') end as training_school,
  -- true: « Prix sur demande », and no amount anywhere below
  (not shown.prices) as prices_hidden,
  case when shown.prices then (
    select min(s.price_cents) from public.coach_services s where s.coach_id = c.id and s.is_active
  ) end as min_price_cents,
  case when shown.prices then c.monthly_price_cents end as monthly_price_cents,
  case when shown.prices then c.monthly_sessions end as monthly_sessions,
  case when c.socials_hidden is false then c.socials else '{}'::jsonb end as socials,
  case when c.socials_hidden is false then c.instagram end as instagram,
  case when c.socials_hidden is false then c.website end as website
from public.coach_profiles c
cross join lateral (
  select
    not ('photo' = any (c.hidden_fields)) as photo,
    not ('birth_date' = any (c.hidden_fields) or 'birth_date' = any (c.not_provided)) as birth_date,
    not ('bio' = any (c.hidden_fields)) as bio,
    not ('palmares' = any (c.hidden_fields) or 'palmares' = any (c.not_provided)) as palmares,
    not ('interventions' = any (c.hidden_fields) or 'interventions' = any (c.not_provided)) as interventions,
    not ('specialties' = any (c.hidden_fields) or 'specialties' = any (c.not_provided)) as specialties,
    not ('languages' = any (c.hidden_fields) or 'languages' = any (c.not_provided)) as languages,
    not ('formats' = any (c.hidden_fields)) as formats,
    not ('travel_modes' = any (c.hidden_fields) or 'travel_modes' = any (c.not_provided)) as travel_modes,
    not ('departments' = any (c.hidden_fields)) as departments,
    not ('radius' = any (c.hidden_fields)) as radius,
    not ('school' = any (c.hidden_fields) or 'school' = any (c.not_provided)) as school,
    not ('prices' = any (c.hidden_fields) or c.prices_hidden) as prices
) shown
cross join lateral (
  select extract(year from age((now() at time zone 'Europe/Paris')::date::timestamp, c.birth_date::timestamp))::int as years
) born
where
  -- coach_profiles_public_read
  (c.is_published and c.verification_status = 'approved')
  -- coach_profiles_own_read
  or c.id = (select auth.uid())
  or (select public.is_admin())
  -- coach_profiles_related_read
  or exists (select 1 from public.bookings b where b.coach_id = c.id and b.customer_id = (select auth.uid()))
  or exists (select 1 from public.conversations v where v.coach_id = c.id and v.customer_id = (select auth.uid()));

-- The services of the coaches above. The amount is withheld, not only its display, when
-- the coach shows « Prix sur demande ».
create or replace view public.coach_services_public
with (security_invoker = false, security_barrier = true) as
select
  s.id,
  s.coach_id,
  s.name,
  s.description,
  s.duration_min,
  case when p.prices_hidden is false then s.price_cents end as price_cents,
  s.format,
  s.is_active,
  s.sort_order,
  s.created_at
from public.coach_services s
join public.coach_profiles_public p on p.id = s.coach_id;

-- ---------------------------------------------------------------- 3. the real values

-- The whole row, for the coach it belongs to and for administrators. Read only: writes go
-- to the table, where row level security and the guard trigger apply.
create or replace view public.coach_profiles_private
with (security_invoker = false, security_barrier = true) as
select c.*
from public.coach_profiles c
where c.id = (select auth.uid()) or (select public.is_admin());

create or replace view public.coach_services_private
with (security_invoker = false, security_barrier = true) as
select s.*
from public.coach_services s
where s.coach_id = (select auth.uid()) or (select public.is_admin());

-- Supabase grants everything on a new relation to the API roles by default, and two of
-- these views are simple enough for Postgres to accept writes through them: start from
-- zero, then SELECT only.
revoke all on public.coach_profiles_public, public.coach_services_public,
  public.coach_profiles_private, public.coach_services_private
  from public, anon, authenticated;
grant select on public.coach_profiles_public, public.coach_services_public to anon, authenticated, service_role;
grant select on public.coach_profiles_private, public.coach_services_private to authenticated, service_role;

-- ---------------------------------------------------------------- 4. booking

-- Same function as in 20261120100100_functions.sql, with one more condition: when a coach
-- hides where they work (`formats`), a request can only leave the place « à convenir ».
-- Otherwise the answer (`invalid_location` or not) would tell, place by place, what the
-- profile no longer shows. Signature and grants are unchanged.
create or replace function public.request_booking(
  p_service_id uuid,
  p_starts_at timestamptz,
  p_location_kind text default 'to_agree',
  p_location_note text default null,
  p_message text default null
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  s public.coach_services;
  c public.coach_profiles;
  v_customer public.profiles;
  v_local_date date;
  v_id uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into v_customer from public.profiles where id = v_uid;
  if not found or v_customer.is_suspended then raise exception 'forbidden' using errcode = '42501'; end if;

  select * into s from public.coach_services where id = p_service_id and is_active;
  if not found then raise exception 'service_unavailable'; end if;

  select * into c from public.coach_profiles where id = s.coach_id;
  if not (c.is_published and c.verification_status = 'approved' and c.accepting_bookings) then
    raise exception 'coach_unavailable';
  end if;
  if c.id = v_uid then raise exception 'cannot_book_self'; end if;

  if p_location_kind not in ('to_agree', 'gym', 'home', 'outdoor', 'online')
    or (p_location_kind <> 'to_agree' and 'formats' = any (c.hidden_fields))
    or (p_location_kind = 'gym' and not c.at_gym)
    or (p_location_kind = 'home' and not c.at_home)
    or (p_location_kind = 'outdoor' and not c.outdoor)
    or (p_location_kind = 'online' and not c.online) then
    raise exception 'invalid_location';
  end if;

  if (select count(*) from public.bookings b where b.customer_id = v_uid and b.status = 'requested') >= 10 then
    raise exception 'too_many_requests';
  end if;

  v_local_date := (p_starts_at at time zone 'Europe/Paris')::date;
  if not exists (
    select 1 from public.open_slots(c.id, s.duration_min, v_local_date, v_local_date) o
    where o.starts_at = p_starts_at
  ) then
    raise exception 'slot_unavailable';
  end if;

  begin
    insert into public.bookings (
      coach_id, customer_id, service_id, service_name, duration_min, price_cents,
      starts_at, ends_at, location_kind, location_note, message
    ) values (
      c.id, v_uid, s.id, s.name, s.duration_min, s.price_cents,
      p_starts_at, p_starts_at + make_interval(mins => s.duration_min),
      p_location_kind, nullif(btrim(coalesce(p_location_note, '')), ''), nullif(btrim(coalesce(p_message, '')), '')
    )
    returning id into v_id;
  exception when exclusion_violation then
    raise exception 'slot_unavailable';
  end;

  insert into public.conversations (coach_id, customer_id) values (c.id, v_uid)
  on conflict (coach_id, customer_id) do nothing;

  perform public.notify(
    c.id, 'booking_requested',
    jsonb_build_object('booking_id', v_id, 'customer', v_customer.full_name, 'service', s.name, 'starts_at', p_starts_at),
    '/pro/demandes'
  );
  return v_id;
end;
$$;
