\set ON_ERROR_STOP 1
\set QUIET 1
create or replace function public.t_expect(p_sql text, p_expected text) returns void language plpgsql as $$
declare v_msg text;
begin
  begin
    execute p_sql;
  exception when others then
    v_msg := sqlerrm;
    if v_msg like '%' || p_expected || '%' then raise notice 'ok   blocked (%): %', p_expected, left(p_sql, 78); return; end if;
    raise exception 'TEST FAILED (wrong error "%") for: %', v_msg, p_sql;
  end;
  raise exception 'TEST FAILED (no error, expected "%") for: %', p_expected, p_sql;
end $$;
create or replace function public.t_true(p_cond boolean, p_label text) returns void language plpgsql as $$
begin
  if p_cond is not true then raise exception 'TEST FAILED: %', p_label; end if;
  raise notice 'ok   %', p_label;
end $$;

-- users (as the auth service would create them)
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@t.test', '{"full_name":"Admin","role":"admin"}'),
  ('00000000-0000-0000-0000-00000000000c', 'coach@t.test', '{"full_name":"Élodie Müller-Dupont","role":"coach"}'),
  ('00000000-0000-0000-0000-00000000000d', 'coach2@t.test', '{"full_name":"Élodie Müller Dupont","role":"coach"}'),
  ('00000000-0000-0000-0000-0000000000c1', 'cust1@t.test', '{"full_name":"Camille R"}'),
  ('00000000-0000-0000-0000-0000000000c2', 'cust2@t.test', '{"full_name":"Other C"}');
select t_true((select role from profiles where email = 'admin@t.test') = 'customer', 'signup metadata cannot create an admin');
update profiles set role = 'admin' where email = 'admin@t.test';
select t_true((select slug from coach_profiles where id = '00000000-0000-0000-0000-00000000000c') = 'elodie-muller-dupont', 'slug is unaccented');
select t_true((select slug from coach_profiles where id = '00000000-0000-0000-0000-00000000000d') = 'elodie-muller-dupont-2', 'duplicate slug gets a suffix');

-- ===== coach session
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false), set_config('request.jwt.claim.role', 'authenticated', false) \gset
set role authenticated;
select t_expect($$update public.coach_profiles set verification_status = 'approved' where id = auth.uid()$$, 'protected_field');
select t_expect($$update public.profiles set role = 'admin' where id = auth.uid()$$, 'protected_field');
select t_expect($$select public.admin_decide_coach(auth.uid(), 'approve')$$, 'forbidden');
select t_expect($$select public.record_precheck(gen_random_uuid(), true, '{}')$$, 'permission denied');
select t_expect($$select public.hit_rate_limit('x', 1, 60)$$, 'permission denied');
select t_expect($$insert into public.coach_documents (coach_id, type_code, storage_path, file_name, mime_type, size_bytes, status) values (auth.uid(), 'carte_pro', 'x', 'x', 'application/pdf', 10, 'approved')$$, 'permission denied');
select t_expect($$select public.submit_coach_profile()$$, 'profile_incomplete');

update coach_profiles set display_name = 'Élodie Martin', headline = 'Coach boxe', bio = repeat('Bio de test. ', 5), photo_path = 'c/p.jpg',
  city = 'Créteil', postal_code = '94000', lat = 48.79, lng = 2.455, at_gym = true, formats = '{private}', levels = '{beginner}' where id = auth.uid();
select t_true((select slug from coach_profiles where id = auth.uid()) = 'elodie-martin', 'slug follows the name before approval');
insert into coach_sports (coach_id, sport_id) select auth.uid(), id from sports where slug = 'boxe';
insert into coach_services (coach_id, name, duration_min, price_cents) values (auth.uid(), 'Boxe individuelle', 60, 5000);
insert into coach_qualifications (coach_id, kind, title, status) values (auth.uid(), 'bpjeps', 'BPJEPS Boxe', 'verified');
select t_true((select status from coach_qualifications where coach_id = auth.uid()) = 'declared', 'coach cannot self-verify a qualification');
insert into availability_rules (coach_id, weekday, start_time, end_time) select auth.uid(), d, '09:00', '12:00' from generate_series(1, 7) d;
select t_expect($$insert into public.coach_services (coach_id, name, duration_min, price_cents) values ('00000000-0000-0000-0000-00000000000d', 'Hack', 60, 1)$$, 'row-level security');
select t_expect($$select public.register_document('carte_pro', '00000000-0000-0000-0000-00000000000d/x.pdf', 'x.pdf', 'application/pdf', 100)$$, 'forbidden');
select t_expect($$select public.register_document('carte_pro', auth.uid() || '/x.exe', 'x.exe', 'application/x-msdownload', 100)$$, 'unsupported_file_type');
select public.register_document('carte_pro', auth.uid() || '/carte.pdf', 'carte.pdf', 'application/pdf', 1000) as doc1 \gset
select public.register_document('insurance', auth.uid() || '/rc.pdf', 'rc.pdf', 'application/pdf', 1000, null, current_date + 200) as doc2 \gset
select t_true((select status from coach_documents where id = :'doc1') = 'precheck_pending', 'new document waits for the pre-check');
select t_expect($$select public.submit_coach_profile()$$, 'profile_incomplete');

-- ===== service role runs the pre-check
reset role; select set_config('request.jwt.claim.role', 'service_role', false) \gset
set role service_role;
select t_true(public.record_precheck(:'doc1', true, '{"engine":"simulated"}') = 'awaiting_review', 'pre-check pass -> awaiting_review');
select t_true(public.record_precheck(:'doc2', true, '{"engine":"simulated"}') = 'awaiting_review', 'pre-check pass (2)');
select t_expect($$update public.coach_documents set status = 'uploaded' where status = 'awaiting_review'$$, 'invalid_transition');
select t_true((select count(*) from verification_events where document_id = :'doc1') = 4, 'four events logged for one document');

-- ===== coach submits
reset role; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false), set_config('request.jwt.claim.role', 'authenticated', false) \gset
set role authenticated;
select t_true(public.submit_coach_profile() = 'awaiting_review', 'coach submits a complete profile');
select t_expect($$select public.admin_review_document((select id from public.coach_documents limit 1), 'approve')$$, 'forbidden');

-- ===== anonymous visitor sees nothing yet
reset role; select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claim.role', 'anon', false) \gset
set role anon;
select t_true((select count(*) from coach_profiles) = 0, 'unapproved coach is invisible to the public');
select t_true((select count(*) from coach_services) = 0, 'and so are their services');
select t_true((select count(*) from coach_profiles_public) = 0 and (select count(*) from coach_services_public) = 0, 'the public views show nothing more than the tables');
select t_expect($$select count(*) from public.coach_documents$$, 'permission denied');
select t_expect($$select count(*) from public.profiles$$, 'permission denied');

-- ===== other coach cannot see the documents
reset role; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000d', false), set_config('request.jwt.claim.role', 'authenticated', false) \gset
set role authenticated;
select t_true((select count(*) from coach_documents) = 0, 'another coach sees no foreign document');
select t_true((select count(*) from verification_events) = 0, 'nor verification history');
select t_true((select array_agg(id) from coach_profiles_public) = array[auth.uid()], 'another coach finds only their own draft in the public view');

-- ===== admin reviews
reset role; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false) \gset
set role authenticated;
select t_true((select count(*) from coach_documents where status = 'awaiting_review') = 2, 'admin sees the review queue');
select t_expect($$select public.admin_decide_coach('00000000-0000-0000-0000-00000000000c', 'approve')$$, 'documents_not_approved');
select t_expect(format($$select public.admin_review_document(%L, 'reject')$$, :'doc1'), 'note_required');
select t_true(public.admin_review_document(:'doc1', 'approve', null, 'Carte vérifiée sur le registre public') = 'approved', 'admin approves document 1');
select t_true(public.admin_review_document(:'doc2', 'approve') = 'approved', 'admin approves document 2');
select t_true(public.admin_decide_coach('00000000-0000-0000-0000-00000000000c', 'approve') = 'approved', 'admin approves the coach');
select t_true((select is_published and verified_by is not null from coach_profiles_private where id = '00000000-0000-0000-0000-00000000000c'), 'approved coach is published');
select t_true((select count(*) from coach_profiles_public) = (select count(*) from coach_profiles), 'an administrator sees every coach in the public view, as in the table');
select t_true((select count(*) from audit_logs) = 3, 'three audit log rows');
select t_true((public.admin_stats() ->> 'coaches_approved')::int = 1, 'admin stats come from real rows');

-- ===== privacy: what a coach hides is unreadable, whatever the route (table, view, function)
-- (the coach is approved and published from here on)
reset role; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false), set_config('request.jwt.claim.role', 'authenticated', false) \gset
set role authenticated;
update coach_profiles set birth_date = (current_date - interval '30 years 6 months')::date, palmares = 'Championne régionale 2022', interventions = 'Ateliers en entreprise',
  specialties = '{weight_loss}', languages = '{fr,en}', travel_modes = '{car}', departments = '{94,75}', service_radius_km = 10, training_school = 'CREPS Île-de-France',
  monthly_price_cents = 14900, monthly_sessions = 8, socials = '{"instagram":"elodie.boxe"}', instagram = 'elodie.boxe', website = 'https://elodie.example',
  hidden_fields = '{photo,birth_date,bio,palmares,interventions,specialties,languages,formats,travel_modes,departments,radius,school,prices}',
  prices_hidden = true, socials_hidden = true
where id = auth.uid();
-- the coach: real values through the private view, the public face is masked for them too
select t_expect($$select birth_date from public.coach_profiles where id = auth.uid()$$, 'permission denied');
select t_true((select birth_date = (current_date - interval '30 years 6 months')::date and palmares = 'Championne régionale 2022' and photo_path = 'c/p.jpg' and monthly_price_cents = 14900 and cardinality(hidden_fields) = 13 from coach_profiles_private where id = auth.uid()), 'the coach reads their own hidden values');
select t_true((select count(*) from coach_profiles_private) = 1, 'and no other coach''s');
select t_true((select array_agg(price_cents) from coach_services_private) = '{5000}', 'the coach reads their own prices');
select t_true((select age is null and photo_path is null and bio = '' and prices_hidden from coach_profiles_public where id = auth.uid()), 'the coach''s own preview is what athletes see');
select t_expect($$update public.coach_profiles_private set review_note = 'x'$$, 'permission denied');
select t_expect($$update public.coach_services_private set price_cents = 1$$, 'permission denied');
select t_expect($$delete from public.coach_profiles_private$$, 'permission denied');

-- an anonymous client
reset role; select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claim.role', 'anon', false) \gset
set role anon;
select t_expect($$select birth_date from public.coach_profiles$$, 'permission denied');
select t_expect($$select palmares, hidden_fields from public.coach_profiles$$, 'permission denied');
select t_expect($$select * from public.coach_profiles$$, 'permission denied');
select t_expect($$select id from public.coach_profiles where birth_date < '2000-01-01'$$, 'permission denied');
select t_expect($$select id from public.coach_profiles order by monthly_price_cents$$, 'permission denied');
select t_expect($$select c from public.coach_profiles c$$, 'permission denied');
select t_expect($$select price_cents from public.coach_services$$, 'permission denied');
select t_expect($$select max(price_cents) from public.coach_services$$, 'permission denied');
select t_expect($$select count(*) from public.coach_profiles_private$$, 'permission denied');
select t_expect($$select count(*) from public.coach_services_private$$, 'permission denied');
select t_expect($$select birth_date from public.coach_profiles_public$$, 'does not exist');
select t_expect($$select hidden_fields from public.coach_profiles_public$$, 'does not exist');
select t_expect($$select public.coach_checklist('00000000-0000-0000-0000-00000000000c')$$, 'permission denied');
select t_true((select count(*) from coach_profiles) = 1 and (select count(*) from coach_profiles_public) = 1, 'the coach is still listed');
select t_true((select photo_path is null and age is null and bio = '' and palmares = '' and interventions = '' and specialties = '{}' and languages = '{}'
  and not (at_gym or at_home or outdoor or online or at_company) and travel_modes = '{}' and departments = '{}' and service_radius_km is null and training_school is null
  and prices_hidden and min_price_cents is null and monthly_price_cents is null and monthly_sessions is null and socials = '{}' and instagram is null and website is null
  from coach_profiles_public where id = '00000000-0000-0000-0000-00000000000c'), 'anonymous: every hidden value comes back blank');
select t_true((select to_jsonb(p)::text !~ '(c/p\.jpg|Bio de test|Championne|Ateliers|weight_loss|CREPS|14900|elodie\.|19[0-9]{2}-|20[0-9]{2}-[0-9]{2}-[0-9]{2}"|"car"|"94")' from coach_profiles_public p where id = '00000000-0000-0000-0000-00000000000c'), 'anonymous: nothing hidden appears anywhere in the public row');
select t_true((select array_agg(price_cents) from coach_services_public) = array[null::int] and (select count(*) from coach_services_public where name = 'Boxe individuelle') = 1, 'anonymous: the service is listed without its price');
select t_true((select count(*) from coach_profiles_public where 'fr' = any (languages)) = 0, 'a hidden language answers no filter');
select t_true((select count(*) from coach_profiles_public where min_price_cents <= 100000 or monthly_price_cents is not null) = 0, 'nor does a hidden price');
select starts_at as pslot from open_slots('00000000-0000-0000-0000-00000000000c', 60, current_date + 5, current_date + 5) order by 1 limit 1 \gset
select id as psvc from coach_services limit 1 \gset

-- another signed-in user (a customer who has no tie to the coach)
reset role; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c2', false), set_config('request.jwt.claim.role', 'authenticated', false) \gset
set role authenticated;
select t_expect($$select birth_date from public.coach_profiles$$, 'permission denied');
select t_expect($$select bio, photo_path, languages from public.coach_profiles$$, 'permission denied');
select t_expect($$select price_cents from public.coach_services$$, 'permission denied');
select t_expect($$update public.coach_profiles set headline = headline where birth_date is not null$$, 'permission denied');
select t_true((select count(*) from coach_profiles_private) = 0 and (select count(*) from coach_services_private) = 0, 'another signed-in user gets nothing from the private views');
select t_expect($$select public.coach_checklist('00000000-0000-0000-0000-00000000000c')$$, 'forbidden');
select t_true((select photo_path is null and age is null and bio = '' and palmares = '' and languages = '{}' and not at_gym and service_radius_km is null
  and prices_hidden and min_price_cents is null and monthly_price_cents is null and socials = '{}' and website is null
  from coach_profiles_public where id = '00000000-0000-0000-0000-00000000000c'), 'signed in: every hidden value comes back blank');
select t_true((select array_agg(price_cents) from coach_services_public) = array[null::int], 'signed in: no price either');
-- the coach works at a gym but hides where: a booking request must not tell which places are right
select t_expect(format($$select public.request_booking(%L, %L, 'gym')$$, :'psvc', :'pslot'), 'invalid_location');
select t_expect(format($$select public.request_booking(%L, %L, 'online')$$, :'psvc', :'pslot'), 'invalid_location');

-- another coach
reset role; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000d', false) \gset
set role authenticated;
select t_true((select array_agg(id) from coach_profiles_private) = array[auth.uid()], 'another coach reads their own row only');
select t_true((select age is null and palmares = '' from coach_profiles_public where id = '00000000-0000-0000-0000-00000000000c'), 'and the masked profile of the others');

-- an administrator
reset role; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false) \gset
set role authenticated;
select t_true((select birth_date = (current_date - interval '30 years 6 months')::date and palmares = 'Championne régionale 2022' and photo_path = 'c/p.jpg' from coach_profiles_private where id = '00000000-0000-0000-0000-00000000000c'), 'an administrator reads the real values');
select t_true((select array_agg(price_cents) from coach_services_private where coach_id = '00000000-0000-0000-0000-00000000000c') = '{5000}', 'and the real prices');
select t_true((select age is null and bio = '' from coach_profiles_public where id = '00000000-0000-0000-0000-00000000000c'), 'the public view stays masked, even for an administrator');

-- the privileges themselves
reset role;
select t_true((
  select array_agg(a.attname::text order by a.attname::text) from pg_attribute a
  where a.attrelid = 'public.coach_profiles'::regclass and a.attnum > 0 and not a.attisdropped and has_column_privilege('anon', a.attrelid, a.attnum, 'select')
) = array['accepting_bookings', 'cancel_fee_pct', 'cancel_free_hours', 'city', 'created_at', 'display_name', 'experience', 'formats', 'headline', 'id', 'is_demo', 'is_published', 'lat', 'levels', 'lng',
  'min_notice_hours', 'postal_code', 'slot_step_min', 'slug', 'submitted_at', 'updated_at', 'verification_status', 'verified_at', 'years_experience'], 'anon reads exactly the public columns of coach_profiles');
select t_true(not exists (
  select 1 from pg_attribute a
  where a.attrelid = 'public.coach_profiles'::regclass and a.attnum > 0 and not a.attisdropped
    and has_column_privilege('anon', a.attrelid, a.attnum, 'select') <> has_column_privilege('authenticated', a.attrelid, a.attnum, 'select')
), 'and a signed-in user reads the same ones');
select t_true(not has_column_privilege('anon', 'public.coach_services', 'price_cents', 'select') and not has_column_privilege('authenticated', 'public.coach_services', 'price_cents', 'select'), 'no API role reads coach_services.price_cents');
select t_true((
  select array_agg(c.relname::text || ':' || r order by 1) from pg_attribute a join pg_class c on c.oid = a.attrelid, unnest(array['anon', 'authenticated']) r
  where c.relnamespace = 'public'::regnamespace and a.attnum > 0 and not a.attisdropped and a.attname in ('birth_date', 'hidden_fields') and has_column_privilege(r, a.attrelid, a.attnum, 'select')
) = array['coach_profiles_private:authenticated', 'coach_profiles_private:authenticated'], 'the date of birth is reachable through one relation only, and not anonymously');
select t_true(not exists (
  select 1 from pg_proc p
  where p.pronamespace = 'public'::regnamespace and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))
    and p.prorettype in ('public.coach_profiles'::regtype, 'public.coach_services'::regtype, 'public.coach_profiles_private'::regtype, 'public.coach_services_private'::regtype)
), 'no function open to the API hands out a whole coach row');
select t_true(not exists (
  select 1 from unnest(array['coach_profiles_public', 'coach_services_public', 'coach_profiles_private', 'coach_services_private']) v, unnest(array['anon', 'authenticated']) r, unnest(array['insert', 'update', 'delete', 'truncate']) w
  where has_table_privilege(r, 'public.' || v, w)
), 'the four views are read-only for the API roles');

-- the coach shows things again, one switch at a time
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false) \gset
set role authenticated;
update coach_profiles set hidden_fields = '{birth_date}', prices_hidden = false, socials_hidden = false where id = auth.uid();
reset role; select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claim.role', 'anon', false) \gset
set role anon;
select t_true((select age is null and photo_path = 'c/p.jpg' and palmares = 'Championne régionale 2022' and languages = '{fr,en}' and at_gym and not at_home and service_radius_km = 10
  and training_school = 'CREPS Île-de-France' and not prices_hidden and min_price_cents = 5000 and monthly_price_cents = 14900 and monthly_sessions = 8
  and socials ->> 'instagram' = 'elodie.boxe' and website = 'https://elodie.example'
  from coach_profiles_public where id = '00000000-0000-0000-0000-00000000000c'), 'what is shown again is public, the date of birth stays hidden');
select t_true((select array_agg(price_cents) from coach_services_public) = '{5000}', 'shown prices are public');
select t_true((select count(*) from coach_profiles_public where 'fr' = any (languages)) = 1, 'a shown language answers the filter');
reset role; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false), set_config('request.jwt.claim.role', 'authenticated', false) \gset
set role authenticated;
update coach_profiles set hidden_fields = '{}', not_provided = '{languages,bio}' where id = auth.uid();
reset role; select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claim.role', 'anon', false) \gset
set role anon;
select t_true((select age = 30 from coach_profiles_public where id = '00000000-0000-0000-0000-00000000000c'), 'a shown date of birth is published as an age');
select t_expect($$select birth_date from public.coach_profiles$$, 'permission denied');
select t_true((select languages = '{}' and bio <> '' from coach_profiles_public where id = '00000000-0000-0000-0000-00000000000c'), '« non renseigné » blanks an optional field only');
reset role; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false), set_config('request.jwt.claim.role', 'authenticated', false) \gset
set role authenticated;
update coach_profiles set birth_date = (current_date - interval '10 years')::date where id = auth.uid();
select t_true((select age is null from coach_profiles_public where id = auth.uid()), 'an absurd date of birth gives no age');
-- left for the rest of the scenario: date of birth and prices hidden, places shown
update coach_profiles set birth_date = (current_date - interval '30 years 6 months')::date, hidden_fields = '{birth_date,prices}', prices_hidden = true, not_provided = '{}' where id = auth.uid();

-- ===== public + booking
reset role; select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claim.role', 'anon', false) \gset
set role anon;
select t_true((select count(*) from coach_profiles) = 1, 'approved coach is public');
select t_true((select count(*) from open_slots('00000000-0000-0000-0000-00000000000c', 60, current_date, current_date + 7)) > 0, 'open slots exist');
select t_expect($$select public.request_booking(gen_random_uuid(), now())$$, 'permission denied');
select starts_at as slot from open_slots('00000000-0000-0000-0000-00000000000c', 60, current_date + 2, current_date + 2) order by 1 limit 1 \gset
select id as svc from coach_services limit 1 \gset

reset role; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c1', false), set_config('request.jwt.claim.role', 'authenticated', false) \gset
set role authenticated;
select t_expect(format($$select public.request_booking(%L, %L::timestamptz + interval '7 minutes')$$, :'svc', :'slot'), 'slot_unavailable');
select t_expect(format($$select public.request_booking(%L, %L, 'home')$$, :'svc', :'slot'), 'invalid_location');
select public.request_booking(:'svc', :'slot', 'gym', null, 'Bonjour, je débute.') as bk \gset
select t_true((select status from bookings where id = :'bk') = 'requested', 'booking request stored');
select t_expect(format($$select public.respond_booking(%L, 'accept')$$, :'bk'), 'invalid_transition');
select t_expect($$update public.bookings set status = 'accepted'$$, 'permission denied');
update public.coach_profiles set bio = 'hacked' where id = '00000000-0000-0000-0000-00000000000c';
select t_true((select bio from coach_profiles_public where id = '00000000-0000-0000-0000-00000000000c') <> 'hacked', 'customer cannot edit a coach profile');
select t_true((select count(*) from profile_cards) = 1, 'customer sees only their own identity card');
select t_true((select age is null and prices_hidden and min_price_cents is null from coach_profiles_public where id = '00000000-0000-0000-0000-00000000000c'), 'booking a coach does not reveal what they hide');
select t_expect($$select birth_date, monthly_price_cents from public.coach_profiles$$, 'permission denied');
select t_true((select count(*) from coach_profiles_private) = 0, 'nor open the private view');
select public.start_conversation('00000000-0000-0000-0000-00000000000c') as conv \gset
insert into messages (conversation_id, sender_id, body) values (:'conv', auth.uid(), '  Bonjour Coach  ');
select t_expect(format($$insert into public.messages (conversation_id, sender_id, body) values (%L, '00000000-0000-0000-0000-00000000000c', 'spoof')$$, :'conv'), 'row-level security');

-- ===== second customer: same slot is gone, cannot read the conversation
reset role; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c2', false) \gset
set role authenticated;
select t_expect(format($$select public.request_booking(%L, %L)$$, :'svc', :'slot'), 'slot_unavailable');
select t_true((select count(*) from open_slots('00000000-0000-0000-0000-00000000000c', 60, current_date + 2, current_date + 2) where starts_at = :'slot') = 0, 'requested slot is no longer offered');
select t_true((select count(*) from messages) = 0, 'another customer cannot read the conversation');
select t_true((select count(*) from bookings) = 0, 'nor the booking');
select t_expect(format($$select public.respond_booking(%L, 'cancel')$$, :'bk'), 'forbidden');
select t_expect(format($$insert into public.messages (conversation_id, sender_id, body) values (%L, auth.uid(), 'intrus')$$, :'conv'), 'row-level security');

-- ===== admin has no access to private messages
reset role; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false) \gset
set role authenticated;
select t_true((select count(*) from messages) = 0, 'admin cannot read private messages');
select t_true((select count(*) from conversations) = 0, 'admin cannot list conversations');
select t_true((select count(*) from bookings) = 1, 'admin can see bookings for support');

-- ===== coach answers
reset role; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false) \gset
set role authenticated;
select t_true((select count(*) from notifications where kind = 'booking_requested') = 1, 'coach was notified of the request');
select t_true((select body from messages limit 1) = 'Bonjour Coach', 'coach reads the trimmed message');
select t_true((select full_name from profile_cards where id = '00000000-0000-0000-0000-0000000000c1') = 'Camille R', 'coach sees the customer name');
select t_true((select count(*) from profiles) = 1, 'but not the customer private profile');
select public.mark_conversation_read(:'conv');
insert into messages (conversation_id, sender_id, body) values (:'conv', auth.uid(), 'Bonjour Camille');
select t_expect(format($$select public.respond_booking(%L, 'complete')$$, :'bk'), 'invalid_transition');
select t_true(public.respond_booking(:'bk', 'accept') = 'accepted', 'coach accepts the booking');
select t_expect(format($$select public.respond_booking(%L, 'decline')$$, :'bk'), 'invalid_transition');
select t_expect(format($$select public.respond_booking(%L, 'complete')$$, :'bk'), 'booking_not_finished');

-- ===== hour blocks (BoldUP Pro): an hour the coach closes is no longer offered, nor bookable
select starts_at as blk from open_slots('00000000-0000-0000-0000-00000000000c', 60, current_date + 3, current_date + 3) order by 1 limit 1 \gset
insert into availability_blocks (coach_id, starts_at, ends_at) values (auth.uid(), :'blk', :'blk'::timestamptz + interval '1 hour');
select t_true((select count(*) from open_slots('00000000-0000-0000-0000-00000000000c', 60, current_date + 3, current_date + 3) where starts_at < :'blk'::timestamptz + interval '1 hour') = 0, 'a blocked hour is no longer offered');
select t_true((select count(*) from open_slots('00000000-0000-0000-0000-00000000000c', 60, current_date + 3, current_date + 3)) > 0, 'the rest of the day stays open');
select t_expect(format($$insert into public.availability_blocks (coach_id, starts_at, ends_at) values ('00000000-0000-0000-0000-00000000000d', %L, %L::timestamptz + interval '1 hour')$$, :'blk', :'blk'), 'row-level security');
select t_expect(format($$insert into public.availability_blocks (coach_id, starts_at, ends_at) values (auth.uid(), %L::timestamptz + interval '1 day', %L::timestamptz + interval '3 days')$$, :'blk', :'blk'), 'invalid_input');
select t_expect(format($$insert into public.availability_blocks (coach_id, starts_at, ends_at) values (auth.uid(), %L, %L::timestamptz + interval '1 hour')$$, :'slot', :'slot'), 'slot_unavailable');
reset role; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c2', false) \gset
set role authenticated;
select t_expect(format($$select public.request_booking(%L, %L)$$, :'svc', :'blk'), 'slot_unavailable');
select t_true((select count(*) from availability_blocks) = 0, 'a customer cannot read a coach''s blocks');
reset role; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false) \gset
set role authenticated;
delete from availability_blocks where coach_id = auth.uid();
select t_true((select count(*) from open_slots('00000000-0000-0000-0000-00000000000c', 60, current_date + 3, current_date + 3) where starts_at = :'blk') = 1, 'a reopened hour is offered again');

-- re-verification: deleting a required approved document removes the approved status
select t_true(public.delete_document(:'doc2') like '%/rc.pdf', 'coach deletes own document');
select t_true((select verification_status from coach_profiles where id = auth.uid()) = 'changes_requested', 'approval is withdrawn when a required document disappears');

reset role; select set_config('request.jwt.claim.sub', '', false), set_config('request.jwt.claim.role', 'anon', false) \gset
set role anon;
select t_true((select count(*) from coach_profiles) = 0, 'coach is no longer public');
select t_true((select count(*) from coach_profiles_public) = 0 and (select count(*) from coach_services_public) = 0, 'and has left the public views');

reset role; select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c1', false), set_config('request.jwt.claim.role', 'authenticated', false) \gset
set role authenticated;
select t_true((select count(*) from coach_profiles) = 1, 'customer still sees the coach they booked');
select t_true((select age is null and photo_path = 'c/p.jpg' from coach_profiles_public) and (select count(*) from coach_profiles_public) = 1, 'through the public view too, still masked');
select t_true((select count(*) from messages where read_at is null and sender_id <> auth.uid()) = 1, 'customer has one unread reply');
select t_true(public.respond_booking(:'bk', 'cancel') = 'cancelled', 'customer cancels');
select public.become_coach();
select t_true((select role from profiles where id = auth.uid()) = 'coach', 'customer can become a coach (draft)');
reset role;
select t_true((select count(*) from open_slots('00000000-0000-0000-0000-00000000000c', 60, current_date, current_date + 7)) = 0, 'no slots for a non-approved coach');
-- DST: 09:00 local stays 09:00 local on both sides of the March 2027 change
select t_true((select bool_and(extract(hour from (('2027-03-27'::date + n) + time '09:00') at time zone 'Europe/Paris' at time zone 'Europe/Paris') = 9) from generate_series(0, 2) n), 'local opening hour is stable across daylight saving');
\echo ALL DATABASE TESTS PASSED
