-- Noir / Volt — discipline families and their sub-categories (reference data, not demo data).
--
-- A family is a tile of the search (keys, labels, order and icons: src/lib/disciplines.ts);
-- its sub-categories are the sports whose `group_key` is the family key. The ten sports
-- shipped with the first schema keep their slug: coaches, seeds and tests point to them.

-- ---------------------------------------------------------------- the ten existing sports

update public.sports set group_key = 'musculation' where slug in ('musculation', 'preparation-physique');
update public.sports set group_key = 'forme' where slug in ('fitness', 'remise-en-forme');
update public.sports set group_key = 'cross' where slug = 'cross-training';
update public.sports set group_key = 'yoga' where slug in ('yoga', 'pilates');
update public.sports set group_key = 'eau' where slug = 'natation';
update public.sports set group_key = 'running' where slug = 'running';
-- next to "Boxe thaï" and "Kickboxing", plain "Boxe" has to say which one it is
update public.sports set group_key = 'combat', name_fr = 'Boxe anglaise' where slug = 'boxe';

-- ---------------------------------------------------------------- the sub-categories of the prototype

insert into public.sports (slug, name_fr, name_en, icon, sort_order, group_key) values
  -- musculation
  ('force-athletique', 'Force athlétique', 'Powerlifting', 'biceps', 22, 'musculation'),
  -- CrossFit and cross-training
  ('crossfit', 'CrossFit', 'CrossFit', 'timer', 68, 'cross'),
  ('halterophilie', 'Haltérophilie', 'Weightlifting', 'weight', 72, 'cross'),
  -- natation
  ('aquagym', 'Aquagym', 'Aqua aerobics', 'droplets', 82, 'eau'),
  -- running
  ('trail', 'Trail', 'Trail running', 'mountain', 42, 'running'),
  -- danse
  ('danse-fitness', 'Danse fitness', 'Dance fitness', 'music', 120, 'danse'),
  ('zumba', 'Zumba', 'Zumba', 'sparkles', 122, 'danse'),
  ('hip-hop', 'Hip-hop', 'Hip-hop', 'headphones', 124, 'danse'),
  -- sports de contact ("Boxe thaï" and "Muay Thai" are one discipline: a single entry carries both names)
  ('boxe-thai', 'Boxe thaï (Muay Thai)', 'Muay Thai', 'boxing', 130, 'combat'),
  ('kickboxing', 'Kickboxing', 'Kickboxing', 'boxing', 132, 'combat'),
  ('mma', 'MMA', 'MMA', 'fist', 134, 'combat'),
  ('jiu-jitsu-bresilien', 'Jiu-jitsu brésilien', 'Brazilian jiu-jitsu', 'gi', 136, 'combat'),
  ('judo', 'Judo', 'Judo', 'gi', 138, 'combat'),
  ('karate', 'Karaté', 'Karate', 'gi', 140, 'combat'),
  ('taekwondo', 'Taekwondo', 'Taekwondo', 'gi', 142, 'combat'),
  ('krav-maga', 'Krav Maga', 'Krav Maga', 'shield', 144, 'combat'),
  ('lutte', 'Lutte', 'Wrestling', 'swords', 146, 'combat'),
  ('sambo', 'Sambo', 'Sambo', 'swords', 148, 'combat'),
  ('capoeira', 'Capoeira', 'Capoeira', 'person', 150, 'combat'),
  -- sports de balle
  ('tennis', 'Tennis', 'Tennis', 'tennis-ball', 160, 'balle'),
  ('padel', 'Padel', 'Padel', 'racket', 162, 'balle'),
  ('football', 'Football', 'Football', 'football', 164, 'balle'),
  ('basketball', 'Basketball', 'Basketball', 'basketball', 166, 'balle'),
  ('handball', 'Handball', 'Handball', 'hand', 168, 'balle'),
  ('volleyball', 'Volleyball', 'Volleyball', 'volleyball', 170, 'balle'),
  ('rugby', 'Rugby', 'Rugby', 'rugby', 172, 'balle'),
  ('badminton', 'Badminton', 'Badminton', 'feather', 174, 'balle'),
  ('squash', 'Squash', 'Squash', 'racket', 176, 'balle'),
  ('tennis-de-table', 'Tennis de table', 'Table tennis', 'paddle', 178, 'balle'),
  -- autres disciplines (coaches of the prototype whose discipline had no tile)
  ('escalade', 'Escalade', 'Climbing', 'mountain-snow', 180, 'autres'),
  ('cyclisme', 'Cyclisme', 'Cycling', 'bike', 182, 'autres'),
  ('triathlon', 'Triathlon', 'Triathlon', 'medal', 184, 'autres'),
  ('sport-sante', 'Sport-santé', 'Adapted physical activity', 'stethoscope', 186, 'autres'),
  ('preparation-mentale', 'Préparation mentale', 'Mental coaching', 'brain', 188, 'autres')
on conflict (slug) do update set group_key = excluded.group_key;

-- ---------------------------------------------------------------- the SAP badge, publicly
--
-- « Crédit d'impôt 50 % » is shown only when an administrator approved the coach's SAP
-- document. Documents are private (owner and admins), so this function answers the one
-- public question: which coaches hold an approved one. It says nothing else about the
-- document, and nothing about a profile the caller could not read anyway.

create or replace function public.sap_approved_coach_ids()
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select distinct d.coach_id
  from public.coach_documents d
  join public.coach_profiles c on c.id = d.coach_id
  where d.type_code = 'sap'
    and d.status = 'approved'
    and (d.expires_on is null or d.expires_on >= (now() at time zone 'Europe/Paris')::date)
    and (
      (c.is_published and c.verification_status = 'approved')
      or c.id = (select auth.uid())
      or public.is_admin()
    );
$$;

revoke execute on function public.sap_approved_coach_ids() from public;
grant execute on function public.sap_approved_coach_ids() to anon, authenticated, service_role;
