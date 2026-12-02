-- Feedback of 2 December 2026 — shared foundation. Additive only: no row is deleted.
--   1. the person's own address (private), to find what is near them
--   2. five main discipline categories (coach <-> discipline links are untouched)
--   3. the SAP wording no longer promises a tax credit

-- ---------------------------------------------------------------- 1. address
-- `profiles` is readable by its owner and administrators only, and stays so.
alter table public.profiles
  add column address text check (address is null or char_length(address) <= 200),
  add column lat double precision check (lat is null or lat between -90 and 90),
  add column lng double precision check (lng is null or lng between -180 and 180);

-- ---------------------------------------------------------------- 2. categories
update public.sports set group_key = 'force' where group_key in ('musculation', 'forme', 'cross');
update public.sports set group_key = 'mouvement' where group_key in ('yoga', 'danse');
update public.sports set group_key = 'autres' where group_key in ('eau', 'running');
-- 'combat', 'balle' and 'autres' keep their key

insert into public.sports (slug, name_fr, name_en, icon, sort_order, group_key) values
  ('renforcement-musculaire', 'Renforcement musculaire', 'Strength and conditioning', 'dumbbell', 24, 'force'),
  ('street-workout', 'Street workout', 'Street workout', 'biceps', 26, 'force'),
  ('hyrox', 'Hyrox', 'Hyrox', 'timer', 74, 'force'),
  ('danse', 'Danse', 'Dance', 'music', 118, 'mouvement'),
  ('mobilite', 'Mobilité', 'Mobility', 'person', 126, 'mouvement'),
  ('stretching', 'Stretching', 'Stretching', 'flower', 128, 'mouvement')
on conflict (slug) do update set group_key = excluded.group_key;

-- ---------------------------------------------------------------- 3. SAP
update public.document_types
set name_fr = 'Justificatif Services à la Personne (SAP)',
    name_en = 'Home services document (SAP)',
    hint_fr = 'Facultatif. Une fois le justificatif validé par notre équipe, votre profil porte le badge SAP. Les avantages éventuels pour vos clients dépendent de votre éligibilité, de la prestation et de leur situation.',
    hint_en = 'Optional. Once our team approves the document, your profile carries the SAP badge. Any benefit for your clients depends on your eligibility, on the service and on their own situation.'
where code = 'sap';
