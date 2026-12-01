-- Noir / Volt — disciplines are grouped into families, each with sub-categories.
-- The family a sport belongs to (keys are defined in src/lib/disciplines.ts).

alter table public.sports add column group_key text check (group_key is null or group_key ~ '^[a-z0-9-]+$');
create index sports_group_idx on public.sports (group_key);
