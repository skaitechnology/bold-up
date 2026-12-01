# BoldUP — refonte « Noir / Volt » : cahier des charges de construction

Working document for everyone building this version (people and coding agents). Read it fully before touching anything, together with `CLAUDE.md` and `AGENTS.md` at the repository root.

## 0. What this is

The client asked for a complete redesign of BoldUP, athletes' side and coaches' side ("BoldUP Pro"), from three sources received on 2026-11-30: the official logo mark, and two HTML prototypes that are now the **functional reference**. Their inventories are in this folder:

- `prototype-athlete.md`: the athlete app (home, map, agenda, profile…).
- `prototype-pro.md`: the coach app (onboarding, documents, dashboard, agenda, revenue, settings…).

The brief, in short: black `#000000`, volt green `#C2F53F`, white, greys when needed. Athletic, energetic, premium, minimalist, for men and women alike. Inspiration: Nike, Strava, WHOOP, Apple Fitness (never copied). Strong typography, sports photography, consistent icons, generous spacing, clear hierarchy. No generic look, no excessive gradients, no needless borders, no walls of identical cards. The map is the top priority. A real motion system. Mobile first, fully responsive. Everything in French. **Keep every feature of both prototypes and of the existing application: improve, never simplify by removing.** No dead buttons, no unfinished screens. Realistic demonstration data, clearly separated from live data.

This version is built **separately**: branch `noir-volt`. Production (`main`, https://bold-up.vercel.app) is not touched.

## 1. Rules that override everything

1. **Do not commit, push, deploy, or touch any hosted service.** Local only.
2. **Stay inside your files** (section 5). Another agent owns the rest and is editing it right now. If you need a change elsewhere, say so in your final report instead of making it.
3. **Never run** `npm run db:seed`, `npm run db:reset`, `npm run test:e2e`, `npm run build`, or a second dev server. They reset shared data or fight over ports. A dev server is already running on **http://localhost:3001** (hot reload) against the local Supabase stack.
4. **Demonstration data is labelled.** Anything that is not read from the database for the signed-in person (steps, calories, weather, payouts, card imprints, subscription billing, partner offers…) lives in `src/lib/demo/` and the screen that shows it carries a visible « Démo » marker (`DemoBadge`, or a one-line note). Never invent ratings, review counts, rankings or "Top Coach" distinctions: there is no review system. Never present a real brand as a BoldUP partner: demo partners are fictional businesses.
5. **Verified means a human approved it.** The SAP badge (« Crédit d'impôt 50 % ») is shown publicly only when the coach's SAP document has been approved by an administrator, never on self-declaration alone.
6. **Keep the existing `data-testid` attributes** on anything you restyle (the end-to-end tests in `tests/e2e/` use them). Add new ones freely.
7. French is the default language; English stays alongside in the dictionaries (`dict(fr, en)` makes a missing key a type error).
8. The brand is written **BoldUP** (and **BoldUP Pro**), never "Bold Up".

## 2. Design system (already in place: use it, do not redefine it)

Everything is in `src/app/globals.css`. Components never name a colour outside these tokens.

| Role | Tokens / utilities |
|---|---|
| Page | pure black (`bg-base`, the body default) |
| Surfaces, lowest to highest | `bg-paper` `#0b0b0b` · `bg-sand` `#141414` · `bg-sand2` `#1d1d1d` |
| Hairlines | `border-line` · `border-line2` (hover, inputs) |
| Text, loudest to quietest | `text-ink` (white) · `text-ink2` · `text-muted` · `text-faint` |
| The action / the active state | `bg-volt text-black`, `text-volt`, `border-volt`, `bg-volt-soft`, `ring-volt-line` |
| White block (rare, for contrast) | `bg-white text-black` |
| Errors only | `text-danger`, `bg-danger-soft` |
| Partner vs listed | `data-tone="partner"` (volt) / `data-tone="listed"` (grey) + `tone-solid`, `tone-soft`, `tone-text`, `tone-border` |

- **Volt is rare on purpose**: one main action per screen, active states, key figures. If a screen looks green, it is wrong.
- **No colour other than black, volt, white and greys.** No gradients, except `bg-night` (a faint volt glow on black) for hero areas. No drop shadows for depth: use a lighter surface and a hairline.
- **Type**: titles `display` (Archivo, heavy, tight; go big: 34 to 56 px on phones for the screen's one headline, uppercase allowed for short words). Figures `stat` (tall tabular numerals). Small labels `eyebrow`. Body: Inter 14 to 16 px.
- **Shape**: radius 20 to 28 px for cards and sheets, full pills for chips and buttons. Touch targets 44 px minimum.
- **Layout**: fewer boxes. Prefer full-bleed sections, big type, lists separated by hairlines, one strong image, to a grid of identical bordered cards. Generous spacing (24 px gutters on phones, sections 48 to 72 px apart).
- **Buttons**: `Button` / `ButtonLink` (`src/components/ui/button.tsx`): `primary` and `accent` (volt), `secondary` (hairline), `ghost`, `inverse` (white), `danger`. Chips: `Chip` / `ChipLink` (`src/components/ui/chip.tsx`), selected = volt.
- **Logo**: `Logo`, `LogoMark`, `Wordmark` (`src/components/brand/logo.tsx`); `pro` prop for BoldUP Pro. Do not redraw it.
- **Icons**: lucide-react, 1.75 to 2 px strokes, `SportIcon`, `PlaceIcon`, `EventIcon` for domain icons. **No emoji as pictograms** (the prototypes use them; replace with icons).
- **Photography**: coach photos come from storage (`CoachPortrait`). Licensed demo images are in `public/demo/` and `scripts/data/media/` (credits in `docs/CREDITS.md`); copy from there into `public/demo/` if you need one. Do not download images. Photos are shown in black and white or darkened (`grayscale`, `brightness-75`) so volt stays the only colour.

### Motion (the kit is in `src/components/ui/motion.tsx`)

`CountUp` (figures), `Meter` (progress), `ActivityRing`, `BarChart`, `SuccessMark` (the tick that draws itself), `Reveal` (rise on scroll). CSS: `animate-fade-up`, `animate-pop`, `animate-sheet`, `animate-scale-in`, `stagger` (children enter one after another), `press` (tap feedback), `hover-lift`, `skeleton`, `animate-pulse-volt`. Page changes fade through `PageFade` (`src/components/ui/page-fade.tsx`), placed around `{children}` in each layout. The splash and logo reveal exist (`src/components/brand/splash.tsx`).

Rules: animate `transform` and `opacity` only; 150 to 450 ms; `ease-out-soft` or `ease-spring`; every animation must make sense (arrival, feedback, change of state). `prefers-reduced-motion` is handled globally. Every list or page that loads data gets a `loading.tsx` with `skeleton` blocks shaped like the content.

## 3. Product structure

Two environments, one design system.

**BoldUP (athletes)**: `src/app/(site)/…`. Phone tab bar: Accueil · Coachs · **Carte** (centre, raised) · Agenda · Profil. Desktop: header navigation.

**BoldUP Pro (coaches)**: `src/app/pro/…`, logo with the « PRO » pill. Phone tab bar as in the prototype: Aujourd'hui · Agenda · Profil (plus Demandes and Messages reachable from the dashboard and header). Desktop: side navigation.

The administrator area (`/admin`) keeps working and takes the new look.

## 4. What must exist at the end (acceptance list)

**Athletes**
1. Home: the day's activity (steps, calories, weather: demo, labelled), a prominent « Trouver mon coach » call to action that opens the search (disciplines with sub-categories, then filters), events nearby, local recommendations (partners first), coaches nearby.
2. Coach discovery with advanced filters (discipline and sub-category, distance, budget, availability, place of session, language, SAP tax credit, sort), list and map.
3. Coach profile: everything the coach chose to show (hidden fields are never rendered), badges (verified; SAP « Crédit d'impôt 50 % » when approved), prices or « Prix sur demande », availability, booking in a few taps, animated confirmation.
4. Map: section 6.
5. Events and local recommendations (clubs, street workout, gyms, shops).
6. Activity: daily steps, calories, weekly history, goals, with rings and bars (demo data, labelled, with a note that a health-app connection is planned).
7. Agenda: Jour / Semaine / Mois / Activité.
8. Messages, notifications, profile (loyalty status computed from the person's real completed sessions, favourites, personal information, payment methods explained honestly: sessions are paid to the coach, online payment is announced), « Devenir coach ».

**BoldUP Pro**
9. Onboarding in two steps: profile creation (every field of the prototype; each optional field can be marked « non renseigné »; each personal field can be hidden from the public profile with the eye button; the legend that explains the icons), then documents (identity, diploma, professional card, insurance, optional SAP), then « Vérification en cours ». Real uploads and the real admin review stay.
10. Dashboard « Activité d'aujourd'hui »: availability switch, today's sessions, pending requests, shortcuts to messages and notifications.
11. Requests: accept / decline.
12. Agenda: Jour / Semaine / Mois, blocking and reopening hours, the day's earnings estimate.
13. « Profil et revenus »: settings (public information, parcours, where and how the coach works, prices and their visibility, cancellation policy, SAP, social networks, map visibility, account, notifications, documents) and revenue / statistics (figures computed from the coach's real sessions; net estimate at 78.8 % flagged « estimation indicative »; week / month / day explorer; six-month chart; transactions).
14. Subscription management: Starter 29 €, Pro 49 €, Premium 69 € per month, « aucune commission BoldUP sur vos séances »; choosing a plan is saved; billing is labelled as not active in this demonstration.
15. Card imprint (« empreinte bancaire ») per client and cancellation policy: the full flow of the prototype, labelled as a demonstration (no payment provider is connected).
16. Athlete tracking and performance monitoring: a dedicated screen that shows what is coming, **clearly marked as a future feature** (« Bientôt »), with nothing that pretends to work.

**Everywhere**: splash and logo reveal, page transitions, skeletons, animated figures and progress, fluid sheets, success confirmations, hover states on desktop, reduced-motion support, no horizontal overflow at 360 px, usable at 1440 px.

## 5. Who owns what

| Area | Owns (create and edit only these) |
|---|---|
| **A · Home, activity, athlete profile** | `src/app/(site)/page.tsx`, `src/app/(site)/activite/**`, `src/app/(site)/compte/**`, `src/app/(site)/favoris/**`, `src/components/site/home-*.tsx`, `src/components/activity/**`, `src/components/account/**`, `src/lib/demo/activity.ts`, `src/lib/loyalty.ts`, `src/lib/i18n/dict/athlete.ts` (new namespace `t.athlete`), `src/lib/i18n/dict/account.ts`, `src/lib/i18n/dict/explore.ts` |
| **B · Map** | `src/components/map/**`, `src/components/explore/**`, `src/app/(site)/carte/**`, `src/lib/explore.ts`, `src/lib/demo/partners.ts`, `src/lib/i18n/dict/map.ts` (new namespace `t.map`), follow-up migration `…100010_noir_volt_places_more.sql`, `scripts/lib/demo-places.ts`, `scripts/seed-places.ts`, the map block at the end of `src/app/globals.css` (from the `/* ---------- map ---------- */` comment to the splash block) |
| **C · Discovery, coach profile, booking, agenda** | `src/app/(site)/coachs/**`, `src/app/(site)/coach/**`, `src/app/(site)/reservations/**`, `src/components/site/discovery.tsx`, `src/components/site/city-combobox.tsx`, `src/components/coach/**`, `src/components/booking/**`, `src/components/calendar/**`, `src/lib/search.ts`, `src/lib/search-params.ts`, `src/lib/disciplines.ts`, `src/lib/data/coaches.ts`, `src/lib/data/bookings.ts`, `src/lib/actions/bookings.ts`, `src/lib/actions/favorites.ts`, `src/lib/i18n/dict/site.ts`, `src/lib/i18n/dict/calendar.ts`, follow-up migration `…100110_noir_volt_sports_data.sql`, `tests/unit/search.test.ts`, `tests/unit/calendar.test.ts` |
| **D · BoldUP Pro** | `src/app/pro/**`, `src/app/(auth)/devenir-coach/**`, `src/components/pro/**`, `src/lib/actions/pro.ts`, `src/lib/actions/documents.ts`, `src/lib/data/pro.ts`, `src/lib/demo/pro.ts`, `src/lib/i18n/dict/pro.ts`, `src/lib/verification/**`, follow-up migration `…100210_noir_volt_pro_more.sql`, `scripts/seed.ts`, `tests/unit/domain.test.ts`, `tests/unit/verification.test.ts`, and an append-only section at the end of `src/lib/domain.ts` |
| **E · Shell, sign-in, events, places, messages, admin** | `src/components/site/site-*.tsx`, `tab-bar.tsx`, `nav-link.tsx`, `user-menu.tsx`, `language-switch.tsx`, `legal-page.tsx`, `venue-card.tsx`, `src/app/(site)/layout.tsx`, `loading.tsx`, `src/app/(auth)/**` except `devenir-coach`, `src/components/auth/**`, `src/app/(site)/evenements/**`, `evenement/**`, `clubs/**`, `club/**`, `street-workout/**`, `salles/**`, `salle/**`, `messages/**`, `notifications/**`, `conditions/**`, `confidentialite/**`, `src/components/events/**`, `src/components/places/**`, `src/components/messages/**`, `src/app/admin/**`, `src/components/admin/**`, `src/app/error.tsx`, `not-found.tsx`, `src/components/ui/**` (the shared kit: additive changes only, keep every existing prop), `src/lib/i18n/dict/common.ts`, `admin.ts`, `events.ts`, `places.ts`, `tests/unit/i18n.test.ts`, `tests/e2e/**` (text expectations only) |

Shared files nobody else edits: `src/app/globals.css` (except B's block), `src/app/layout.tsx`, `src/lib/i18n/index.ts`, `src/lib/database.types.ts` (generated), `CLAUDE.md`, this folder. New dictionary namespaces (`athlete`, `map`) are already registered in `src/lib/i18n/index.ts` with empty files: fill yours.

**Database**: three migrations are already written, applied locally, and reflected in `src/lib/database.types.ts`. Read them before you start; they are the contract between areas.

| Migration | What it adds | Used by |
|---|---|---|
| `20261130100000_noir_volt_places.sql` | `venues.partner_offer`, `venues.brand_initials`, `venues.opening_hours` | B (map), E (place pages) |
| `20261130100100_noir_volt_sports.sql` | `sports.group_key` (discipline family, see `src/lib/disciplines.ts`) | C (creates the sub-category sports and fills `group_key`), A (search panel) |
| `20261130100200_noir_volt_pro.sql` | `coach_profiles`: `birth_date`, `palmares`, `interventions`, `specialties`, `languages`, `travel_modes`, `departments`, `at_company`, `monthly_price_cents`, `monthly_sessions`, `prices_hidden`, `socials`, `socials_hidden`, `hidden_fields`, `not_provided`, `cancel_free_hours`, `cancel_fee_pct`, `sap_declared`, `plan`; document types `identity` and `sap`; table `availability_blocks` | D (writes them), C (reads them on the public profile: a field listed in `hidden_fields` is never rendered; `prices_hidden` shows « Prix sur demande »; the SAP badge needs an approved `sap` document) |

`hidden_fields` / `not_provided` keys (D defines the constant in `src/lib/domain.ts`, C imports it): `photo`, `birth_date`, `bio`, `palmares`, `interventions`, `specialties`, `languages`, `formats`, `travel_modes`, `departments`, `radius`, `school`, `prices`.

If you need more, add **one** follow-up migration under your reserved name, apply it with `npx supabase migration up --include-all`, then run `npm run db:types`: B `20261130100010_noir_volt_places_more.sql`, C `20261130100110_noir_volt_sports_data.sql`, D `20261130100210_noir_volt_pro_more.sql`. Additive changes only (nullable columns, columns with defaults, new tables with row level security following `supabase/migrations/*_policies.sql`, `create or replace function`). Seeds are not run during the build: try things with SQL (`psql postgresql://postgres:postgres@127.0.0.1:54322/postgres`) on the local database, and write the seed code so that the final `npm run db:seed` produces your demo content. D owns `scripts/seed.ts`, B owns `scripts/lib/demo-places.ts`.

## 6. The map (owner: B)

It has to feel alive and be worth opening even with no coach in mind.

- Dark base map (done in `map-theme.ts`); pins are React buttons (`map-view.tsx`).
- **Coaches**: portrait in a volt ring, price label; a soft pulse on coaches currently accepting requests (`accepting_bookings`, real data). Entrance, hover and selection animations.
- **Places**: independent gyms, sports clubs, street workout spots, shops. **Partners** (`venues.partner_status = 'partner'`) get a branded marker: their monogram logo on a volt tile, an offer flag when they have one (e.g. « −20 % »), and an enhanced sheet. **Non-partners** are small, discreet, grey. The difference must be obvious at a glance. Demo partners are fictional and labelled.
- **Events**: dated markers.
- **Clusters**: animated split and merge; a cluster shows its count and what it holds.
- **Filters**: layers (Coachs, Salles, Clubs, Street workout, Boutiques, Évènements, Partenaires only), disciplines; smooth `flyTo` on every change of selection; « autour de moi »; 3D tilt.
- **Bottom sheet** (phone) / side panel (desktop): opens on a pin at peek height with the essentials, **expands** by drag or tap to the full card (photos, description, facilities, offer, actions: itinéraire, appeler, voir la fiche, réserver, favori). Fluid, interruptible, closes by drag down. Sheets never navigate away from the map unless the person asks.
- A « à découvrir » rail when nothing is selected, so the map is useful on its own.

## 7. Checking your work

```bash
npx tsc --noEmit                 # the whole project must stay clean of errors in YOUR files
npx eslint <your files>
npm test                         # unit tests
node scripts/dev/shot.cjs http://localhost:3001/<page> .shots/<name>.png 390 844 '[{"loginAs":"coach"}]'
```

`scripts/dev/shot.cjs` takes a headless screenshot (phone at 390×844, desktop at 1440×900), can sign in with the local demo accounts (`loginAs`: `customer`, `coach`, `admin`, `pending`), click, type, scroll, and reports console errors and horizontal overflow. **Look at your screens** (open the PNG with the Read tool) at both sizes before you say a screen is done, and fix what looks wrong: clipped text, low contrast, crowded areas, leftover light-theme colours, anything that looks like a generic template. `scripts/dev/sheet.cjs` puts several captures side by side.

Errors in files you do not own can appear while others work: leave them, fix only yours.

## 8. Final report (short)

Files created and changed; what each screen does; what is demonstration data and how it is labelled; database changes; what you could not finish or verify; anything you need changed in files you do not own.
