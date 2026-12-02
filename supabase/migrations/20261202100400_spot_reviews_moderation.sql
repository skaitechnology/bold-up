-- Two holes in the moderation of spot reviews. Additive: only functions are replaced.
--   1. deleting a hidden review and writing it again used to undo the moderation. A hidden review
--      now loses its text and photos, but its (hidden) row stays.
--   2. once an administrator had closed a report, the same person could not report the review
--      again after its author changed it.

create or replace function public.delete_spot_review(p_review_id uuid)
returns text[]
language plpgsql security definer set search_path = ''
as $$
declare
  v_photos text[];
  v_status text;
begin
  select photos, status into v_photos, v_status from public.spot_reviews
  where id = p_review_id and author_id = (select auth.uid()) for update;
  if not found then raise exception 'not_found'; end if;
  if v_status = 'hidden' then
    update public.spot_reviews set body = '', photos = '{}', updated_at = now() where id = p_review_id;
  else
    delete from public.spot_reviews where id = p_review_id;
  end if;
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
  insert into public.spot_review_reports as r (review_id, reporter_id, reason, note)
  values (p_review_id, v_uid, p_reason, nullif(btrim(coalesce(p_note, '')), ''))
  on conflict (review_id, reporter_id) do update
    set reason = excluded.reason, note = excluded.note, resolved_at = null, created_at = now()
    where r.resolved_at is not null;
  if found then
    perform public.notify_admins('review_reported', jsonb_build_object('review_id', p_review_id, 'reason', p_reason), '/admin/avis');
  end if;
end;
$$;
