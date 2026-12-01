-- Noir / Volt — BoldUP Pro: a richer coach profile where every personal field can be
-- left out or hidden, the coach's own policies, and hour-level availability blocks.

alter table public.coach_profiles
  add column birth_date date,
  add column palmares text not null default '' check (char_length(palmares) <= 1200),
  add column interventions text not null default '' check (char_length(interventions) <= 1200),
  -- free vocabulary (see COACH_SPECIALTIES / COACH_LANGUAGES in src/lib/domain.ts, plus "other" entries typed by the coach)
  add column specialties text[] not null default '{}',
  add column languages text[] not null default '{}',
  add column travel_modes text[] not null default '{}' check (travel_modes <@ array['car', 'transit']),
  -- French département codes the coach works in, e.g. {'94','75'}
  add column departments text[] not null default '{}',
  add column at_company boolean not null default false,
  -- optional monthly package next to the per-session services
  add column monthly_price_cents int check (monthly_price_cents is null or monthly_price_cents between 0 and 1000000),
  add column monthly_sessions int check (monthly_sessions is null or monthly_sessions between 1 and 60),
  -- prices hidden: athletes see "Prix sur demande"
  add column prices_hidden boolean not null default false,
  add column socials jsonb not null default '{}',
  add column socials_hidden boolean not null default false,
  -- keys of the fields the coach hides from the public profile (the data stays stored)
  add column hidden_fields text[] not null default '{}',
  -- keys of the optional fields the coach chose not to provide
  add column not_provided text[] not null default '{}',
  -- the coach's cancellation policy
  add column cancel_free_hours int not null default 24 check (cancel_free_hours in (12, 24, 48)),
  add column cancel_fee_pct int not null default 100 check (cancel_fee_pct in (50, 100)),
  -- what the coach declares. The public "Crédit d'impôt 50 %" badge needs an APPROVED 'sap' document.
  add column sap_declared boolean not null default false,
  -- BoldUP Pro subscription chosen by the coach (billing is not connected yet)
  add column plan text not null default 'pro' check (plan in ('starter', 'pro', 'premium'));

-- Two more document types. Not required by default: what is required is platform policy,
-- set by an administrator, and existing approved coaches must not lose their approval.
insert into public.document_types (code, name_fr, name_en, hint_fr, hint_en, is_required, has_expiry, sort_order) values
  (
    'identity',
    'Pièce d''identité',
    'Identity document',
    'Carte d''identité ou passeport, en cours de validité.',
    'ID card or passport, currently valid.',
    false, true, 5
  ),
  (
    'sap',
    'Agrément Services à la Personne',
    'Home services approval (SAP)',
    'Facultatif. S''il est validé, vos clients à domicile bénéficient d''un crédit d''impôt de 50 % et votre profil porte le badge correspondant.',
    'Optional. Once approved, your at-home clients get a 50% tax credit and your profile shows the matching badge.',
    false, false, 45
  )
on conflict (code) do nothing;

-- Hours a coach closes by hand (a break, travel, something personal).
create table public.availability_blocks (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.coach_profiles (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text check (reason is null or char_length(reason) <= 120),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index availability_blocks_coach_idx on public.availability_blocks (coach_id, starts_at);

grant select, insert, delete on public.availability_blocks to authenticated;
grant all on public.availability_blocks to service_role;
alter table public.availability_blocks enable row level security;

create policy availability_blocks_owner_read on public.availability_blocks for select to authenticated
  using (coach_id = (select auth.uid()) or public.is_admin());
create policy availability_blocks_owner_insert on public.availability_blocks for insert to authenticated
  with check (coach_id = (select auth.uid()));
create policy availability_blocks_owner_delete on public.availability_blocks for delete to authenticated
  using (coach_id = (select auth.uid()));
