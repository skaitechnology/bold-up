-- Community reviews, on street workout spots only.
-- Every write goes through a SECURITY DEFINER function; the public reads a view that gives a
-- first name, never an account.

create table public.spot_reviews (
  id uuid primary key default gen_random_uuid(),
  venue_id uuid not null references public.venues (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  body text not null default '' check (char_length(body) <= 1000),
  photos text[] not null default '{}' check (cardinality(photos) <= 4),
  status text not null default 'published' check (status in ('published', 'hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (venue_id, author_id)
);
create index spot_reviews_venue_idx on public.spot_reviews (venue_id, created_at desc);

create table public.spot_review_reports (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.spot_reviews (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (reason in ('offensive', 'spam', 'wrong', 'privacy', 'other')),
  note text check (note is null or char_length(note) <= 300),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (review_id, reporter_id)
);

alter table public.spot_reviews enable row level security;
alter table public.spot_review_reports enable row level security;
revoke all on public.spot_reviews, public.spot_review_reports from anon, authenticated;
grant select on public.spot_reviews, public.spot_review_reports to authenticated;
grant all on public.spot_reviews, public.spot_review_reports to service_role;
-- the author sees their own review whatever its status; administrators see everything
create policy spot_reviews_own on public.spot_reviews for select to authenticated
  using (author_id = (select auth.uid()) or public.is_admin());
create policy spot_review_reports_admin on public.spot_review_reports for select to authenticated
  using (public.is_admin());

create view public.spot_reviews_public
with (security_invoker = false, security_barrier = true) as
select
  r.id, r.venue_id, r.rating, r.body, r.photos, r.created_at,
  (r.updated_at > r.created_at + interval '1 minute') as edited,
  r.updated_at,
  coalesce(nullif(split_part(btrim(p.full_name), ' ', 1), ''), '—') as author_name,
  coalesce(r.author_id = (select auth.uid()), false) as is_mine
from public.spot_reviews r
join public.profiles p on p.id = r.author_id
join public.venues v on v.id = r.venue_id
where r.status = 'published' and v.is_published and not p.is_suspended;
revoke all on public.spot_reviews_public from public, anon, authenticated;
grant select on public.spot_reviews_public to anon, authenticated, service_role;

create view public.spot_ratings
with (security_invoker = false, security_barrier = true) as
select venue_id, round(avg(rating)::numeric, 1)::float8 as average, count(*)::int as total
from public.spot_reviews_public group by venue_id;
revoke all on public.spot_ratings from public, anon, authenticated;
grant select on public.spot_ratings to anon, authenticated, service_role;

-- creates the caller's review of a spot, or replaces it (one per person and spot)
create or replace function public.save_spot_review(p_venue_id uuid, p_rating int, p_body text, p_photos text[] default '{}')
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and not is_suspended) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not exists (select 1 from public.venues where id = p_venue_id and is_published and category = 'street_workout') then
    raise exception 'not_found';
  end if;
  if exists (select 1 from unnest(coalesce(p_photos, '{}')) path where path not like v_uid::text || '/%' or path like '%..%') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not exists (select 1 from public.spot_reviews where venue_id = p_venue_id and author_id = v_uid)
    and (select count(*) from public.spot_reviews where author_id = v_uid and created_at > now() - interval '1 day') >= 10 then
    raise exception 'rate_limited';
  end if;
  insert into public.spot_reviews (venue_id, author_id, rating, body, photos)
  values (p_venue_id, v_uid, p_rating, btrim(coalesce(p_body, '')), coalesce(p_photos, '{}'))
  on conflict (venue_id, author_id) do update
    set rating = excluded.rating, body = excluded.body, photos = excluded.photos, updated_at = now()
  returning id into v_id; -- a hidden review stays hidden when edited
  return v_id;
end;
$$;

create or replace function public.delete_spot_review(p_review_id uuid)
returns text[]
language plpgsql security definer set search_path = ''
as $$
declare v_photos text[];
begin
  delete from public.spot_reviews where id = p_review_id and author_id = (select auth.uid()) returning photos into v_photos;
  if not found then raise exception 'not_found'; end if;
  return v_photos;
end;
$$;

create or replace function public.report_spot_review(p_review_id uuid, p_reason text, p_note text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_author uuid;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and not is_suspended) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select author_id into v_author from public.spot_reviews where id = p_review_id and status = 'published';
  if not found then raise exception 'not_found'; end if;
  if v_author = v_uid then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.spot_review_reports (review_id, reporter_id, reason, note)
  values (p_review_id, v_uid, p_reason, nullif(btrim(coalesce(p_note, '')), ''))
  on conflict (review_id, reporter_id) do nothing;
  if found then
    perform public.notify_admins('review_reported', jsonb_build_object('review_id', p_review_id, 'reason', p_reason), '/admin/avis');
  end if;
end;
$$;

-- hide, publish again, or close the reports without hiding
create or replace function public.admin_moderate_review(p_review_id uuid, p_action text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_action not in ('hide', 'publish', 'dismiss') then raise exception 'invalid_decision'; end if;
  if p_action <> 'dismiss' then
    update public.spot_reviews set status = case p_action when 'hide' then 'hidden' else 'published' end where id = p_review_id;
    if not found then raise exception 'not_found'; end if;
  end if;
  update public.spot_review_reports set resolved_at = now() where review_id = p_review_id and resolved_at is null;
  perform public.log_audit('review_' || p_action, 'spot_review', p_review_id::text, '{}'::jsonb);
end;
$$;

revoke execute on function public.save_spot_review(uuid, int, text, text[]), public.delete_spot_review(uuid),
  public.report_spot_review(uuid, text, text), public.admin_moderate_review(uuid, text) from public, anon;
grant execute on function public.save_spot_review(uuid, int, text, text[]), public.delete_spot_review(uuid),
  public.report_spot_review(uuid, text, text), public.admin_moderate_review(uuid, text) to authenticated, service_role;

-- photos: public to look at, each person writes in their own folder
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('review-media', 'review-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy "review media: owner reads" on storage.objects for select to authenticated
  using (bucket_id = 'review-media' and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin()));
create policy "review media: owner uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'review-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "review media: owner or admin deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'review-media' and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin()));
