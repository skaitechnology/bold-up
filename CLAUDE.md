# BoldUP — notes for coding agents

Read `AGENTS.md` first: this project uses Next.js 16, whose conventions differ from older versions (`src/proxy.ts` replaces middleware, request APIs are async). The bundled docs live in `node_modules/next/dist/docs/`.

## What this is

Two-sided marketplace for sports coaching in France (coach, customer, admin). Product scope and the reasons behind it: `docs/PRODUCT_SPEC.md`. Code map and security model: `docs/ARCHITECTURE.md`.

## Rules that must not be broken

- **The database is the authority.** Verification, bookings and roles change only through the `SECURITY DEFINER` functions in `supabase/migrations/*_functions.sql`. Do not add direct table writes for those from the app, and never use the service-role client to get around a policy.
- **"Verified" means a human approved it.** The pre-check in `src/lib/verification/checks.ts` is a simulated, technical file check. It must never be presented as authentication of a document, and it must never produce the public badge.
- **Hidden coach fields are enforced by the database.** Public code reads coaches through the views `coach_profiles_public` / `coach_services_public` (hidden values blanked, an age instead of a birth date); a coach's own screens and the admin read `coach_profiles_private` / `coach_services_private`. The tables themselves expose only columns that are public by nature. A column added to `coach_profiles` or `coach_services` is private until it is added to the grant or the public view (`supabase/migrations/20261130100300_noir_volt_privacy.sql`; `tests/db/test.sql` pins the list).
- **Service role stays on the server.** `src/lib/supabase/admin.ts` imports `server-only`. It is used for account creation, the pre-check and rate limiting, nothing else.
- **No invented facts.** No fake statistics, ratings, revenue, partnerships or discounts. Dashboards show counts read from the database. Seeded content (coaches, clubs, street workout spots, events) is flagged `is_demo` and labelled "Démo"; demo events say on their page that their dates are fictional.
- **Both languages, always.** Every string goes in `src/lib/i18n/dict/*.ts` with French and English side by side; `dict()` makes a missing translation a type error. French is the default. No hardcoded copy in components.
- **Paris time.** Scheduling is computed in `Europe/Paris` (SQL `open_slots`, `src/lib/format.ts`), never in the browser's zone.
- **Privacy.** Coach locations are a town centroid plus jitter, never an address. Messages are readable by the two participants only, admins included.

## Conventions

- Server Components fetch through `src/lib/data/*` (user-scoped Supabase client, RLS applies). Mutations are Server Actions in `src/lib/actions/*`, validated with Zod, returning an error *code* from `src/lib/errors.ts` that the UI translates.
- UI kit in `src/components/ui`. Colors and type come from tokens in `src/app/globals.css`; do not hardcode a palette. **Identity (Noir / Volt, since the 2026-11-30 redesign): black, volt green `#C2F53F`, white, greys when needed, nothing else.** Two themes since 2026-12-02 (`data-theme` on `<html>`, tokens in `globals.css`): use tokens only, and put `data-theme="dark"` on blocks set over a photograph. Words in volt use `text-volt`, which darkens on white. Volt is for the action and the active state and stays rare; red exists for errors only; no gradients except `bg-night`; depth comes from a lighter surface and a hairline, not from shadows. Token names kept their role: `paper` is the surface (black), `ink` is what is written on it (white). The full rules, the motion kit and the acceptance list are in `docs/noir-volt/SPEC.md`.
- The brand is written **BoldUP** (coaches' side: **BoldUP Pro**). The logo is `Logo` / `LogoMark` / `Wordmark` in `src/components/brand/logo.tsx`, redrawn from the official mark: never redraw or recolour it.
- `data-tone` still exists but only separates what is a partner or active (`partner`, volt) from what is merely listed (`listed`, grey). There is no colour per discipline any more.
- Motion: `src/components/ui/motion.tsx` (`CountUp`, `Meter`, `ActivityRing`, `BarChart`, `SuccessMark`, `Reveal`) and the `animate-*` utilities. Transform and opacity only; reduced motion is handled globally. Pages that load data ship a `loading.tsx` skeleton.
- **Demonstration data** (steps, calories, weather, payouts, card imprints, billing, partner offers) lives in `src/lib/demo/` and is labelled « Démo » on screen. Figures a person sees about themselves come from the database or carry that label.
- **Explorer** (`/carte`, component `src/components/explore/explore-map.tsx`) has four levels: Île-de-France, département, town, category. Département and commune outlines are static open data built by `scripts/geo-idf.ts` (do not edit the JSON by hand). Clickable outlines are `MapView`'s `areas` prop.
- **Maps** go through `MapView` (`src/components/map/map-view.tsx`): build pins with `src/components/map/markers.ts`. Map paint colours live in `map-theme.ts` (WebGL cannot read CSS variables). Never show a coach at a precise address, and never fake live presence.
- Constants shared by a Server Component and a Client Component live in `src/lib/*`, not in a `"use client"` file (the server only gets a reference to those exports).
- Screens can be reviewed headlessly with `node scripts/dev/shot.cjs <url> .shots/<name>.png 390 844 '[{"loginAs":"coach"}]'` (see the file header), then by opening the PNG.
- A lucide icon cannot be passed as a prop from a Server Component into a Client Component (pass it as a child element instead).
- After changing the schema: add a migration, `npm run db:reset`, `npm run db:types`, and keep the TypeScript transition tables in `src/lib/domain.ts` equal to the SQL ones (a unit test compares them).

## Before saying something works

```bash
npm run lint && npm run typecheck && npm test && npm run test:db && npm run test:e2e
```

The e2e suite needs local Supabase (`npm run db:start`) and reseeds the demo scenario itself. It refuses to run against a hosted project.
