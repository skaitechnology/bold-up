# Architecture

One Next.js application, one Supabase project. No other backend.

```
Browser ──► Next.js on Vercel (Paris region)
              ├─ Server Components  → read through src/lib/data (user session, RLS applies)
              ├─ Server Actions     → write through src/lib/actions (Zod validation)
              └─ Route handlers     → /auth/callback, /api/documents/[id], /api/geo, /api/events/[slug]/ics,
                                      /api/cron/*, /pro/export
                       │
                       ▼
            Supabase: Postgres + Auth + Storage + Realtime
              ├─ Row Level Security on every table
              ├─ SECURITY DEFINER functions = the business rules
              └─ private bucket for documents, public buckets for photos
```

## Code layout

| Path | Contents |
|---|---|
| `src/app/(site)` | BoldUP, the athletes' side: public site and customer area (header + phone tab bar) |
| `src/app/(auth)` | Sign-up, sign-in, password, become a coach |
| `src/app/pro` | BoldUP Pro, the coaches' side (own layout, guarded by `requireCoach`) |
| `src/app/admin` | Back office (own layout, guarded by `requireAdmin`, 404 for everyone else) |
| `src/app/api` | Document access, place search, event calendar file, daily job |
| `src/proxy.ts` | Session refresh and early redirect for protected paths |
| `src/components/ui` | Design system: buttons, fields, badges, chips, sheet, toast, segmented control, the motion kit (`motion.tsx`), page fade |
| `src/components/brand` | Logo, splash, sport and place icons |
| `src/components/*` | Feature components (map, explore, booking, calendar, coach, activity, account, places, events, messages, pro, admin, site) |
| `src/lib/data` | Read side, server only |
| `src/lib/actions` | Write side: Server Actions |
| `src/lib/domain.ts`, `search.ts`, `disciplines.ts`, `loyalty.ts`, `explore.ts`, `calendar.ts`, `geo.ts`, `format.ts` | Pure logic, unit-tested |
| `src/lib/demo` | Demonstration data and rules, kept apart from live data (see below) |
| `src/lib/verification/checks.ts` | The simulated pre-check |
| `src/lib/i18n` | French and English dictionaries, locale cookie |
| `supabase/migrations` | Schema, functions, policies, reference data |
| `scripts` | Seeds, migration helper, database test runner; `scripts/dev` holds the headless screenshot tools used for visual review |
| `tests` | Unit, database and end-to-end tests |

## Data model

| Table | Role |
|---|---|
| `profiles` | One row per account: role, name, town, preferences. Private (self and admin). |
| `sports`, `document_types` | Reference lists, editable by admins. A sport carries the discipline family it belongs to (`group_key`) |
| `coach_profiles` | Public profile, location, booking settings, verification status; since Noir / Volt also the richer profile, what the coach hides, their cancellation policy, plan and notification preferences |
| `coach_sports`, `coach_services`, `coach_qualifications`, `coach_media` | What a coach offers and states |
| `coach_documents` | Uploaded files and their status |
| `verification_events` | Append-only history of every status change |
| `availability_rules`, `availability_exceptions` | Weekly hours and days off, in Paris local time |
| `availability_blocks` | Single hours a coach closes by hand |
| `bookings` | Session requests, with a snapshot of the service at request time |
| `conversations`, `messages` | One conversation per coach and customer |
| `favorites`, `notifications` | Customer shortlist, in-app notifications |
| `venues`, `venue_inquiries` | Gyms, shops, clubs, street workout spots and other places; partner and claim status; a partner's monogram, offer and opening hours |
| `events` | Sports events (since V2) |
| `audit_logs` | Who decided what, and when |
| `rate_limits` | Counters for sensitive operations |

`profile_cards` is a view exposing only a name and town of the people a user actually deals with.

`coach_profiles_public` and `coach_services_public` are what visitors read of a coach (hidden fields blanked, an age instead of the date of birth, no price under « Prix sur demande »); `coach_profiles_private` and `coach_services_private` give the real values to the coach they belong to and to administrators. See point 2 of the security model.

## State machines

Each one is a SQL function listing the allowed pairs, checked by a trigger on every update, whoever makes it. `src/lib/domain.ts` mirrors them for the interface and a unit test fails if the two drift.

- **Profile**: `draft → awaiting_review → approved | rejected | changes_requested`, `approved → changes_requested | suspended`, `suspended → approved`, `changes_requested | rejected → awaiting_review`.
- **Document**: `uploaded → precheck_pending → precheck_completed → awaiting_review | needs_attention`, `awaiting_review → approved | rejected | info_requested`, `approved → expired`.
- **Booking**: `requested → accepted | declined | cancelled`, `accepted → cancelled | completed`.

## Security model

1. **Row Level Security everywhere.** API roles start with no privileges and get explicit grants. Public visitors can read approved and published coaches, their services, and published venues; nothing else.
2. **What a coach hides is hidden by the database** (`20261130100300_noir_volt_privacy.sql`). Row level security is per row, so the API roles only hold a column-level `SELECT` on the columns of `coach_profiles` that are public by nature (name, town, status, booking settings); everything a coach can hide (`COACH_FIELD_KEYS`, networks, prices, including `coach_services.price_cents`), the switches themselves and the account settings are unreadable from the tables. Public pages read `coach_profiles_public` / `coach_services_public`, which blank hidden values for every caller and never return the date of birth; BoldUP Pro and the back office read `coach_profiles_private` / `coach_services_private` (own row, or every row for an administrator). Writes still go to the tables. **A column added to those two tables is private until it is added to the grant or to the public view**, and `tests/db/test.sql` lists the public columns exactly.
3. **Guard triggers** freeze sensitive columns for API clients (`role`, `verification_status`, `verified_by`, `slug`…). Inside a `SECURITY DEFINER` function the current role is the function owner, which is how a trusted path is told apart from a direct write.
4. **Business actions are functions** that check the caller: `submit_coach_profile`, `register_document`, `admin_review_document`, `admin_decide_coach`, `request_booking`, `respond_booking`, `start_conversation`… Admin functions call `is_admin()`; an admin can never decide on their own profile.
5. **No double booking**: an exclusion constraint forbids two live bookings on overlapping time ranges for the same coach, and `request_booking` re-checks the slot with the same function that lists free slots.
6. **Documents**: private bucket, files under `<coach id>/…`, storage policies for owner and admin, access through `/api/documents/[id]` which returns a signed URL valid for one minute.
7. **Service role** is used in three places only: creating accounts, recording the pre-check result, rate limiting. The key never reaches the browser (`server-only`).
8. **Rate limits** (database-backed, per IP or user): sign-up, sign-in, magic link, password reset, document upload, venue enquiries, plus a cap on messages per minute and on pending requests per customer.
9. **Headers**: `X-Frame-Options: DENY`, `nosniff`, strict referrer policy, restricted permissions policy.

## Map and location

MapLibre GL renders OpenStreetMap vector tiles served by OpenFreeMap (no key, production use allowed, attribution shown). The style URL is configurable with `NEXT_PUBLIC_MAP_STYLE_URL`; the default ("liberty") is recoloured at runtime by `applyMapTheme` (`src/components/map/map-theme.ts`), layer by source layer, so the map wears BoldUP's dark colours without hosting a style.

`MapView` (`src/components/map/map-view.tsx`) is the only component that talks to MapLibre. Pins are React elements rendered through portals into MapLibre markers, so they are real buttons (keyboard, screen readers) styled and animated in CSS. What a pin looks like says what it is:

- a **coach** is their portrait in a volt ring with their starting price under it; the ring pulses softly while the coach accepts requests (`accepting_bookings`, real data);
- a **partner place** is its monogram on a volt tile, with a flag when it has an offer (the percentage, or a gift);
- a **listed place** (not a partner) is a small grey pin told apart by its icon;
- an **event** is a white label carrying its date.

Pins that would overlap are grouped on screen into a counted bubble at each zoom change. The grouping is pure logic in `cluster.ts` (greedy, in screen pixels, deterministic): people merge with people, partners with partners, everything else together, and the selected pin always stands alone. A bubble shows its count and what it holds. Between two layouts `planTransitions` says which pins come out of which bubble, so splits and merges are animated; pins of different families that would cover each other are nudged apart by a few pixels; from zoom 15.2 every pin stands on its own. `cluster="places"` keeps every coach on their own pin (used by the coach search). Selecting a pin flies the camera to it; `padding` keeps pins clear of floating panels.

Around it: `markers.ts` turns coaches, places and events into pins, `map-preview.tsx` holds the pieces of a pin's card (visual, essentials, actions), `HomeMap` is a section map for any mix of the three, `PinMap` shows one location, and `ExploreMap` (`/carte`) is the full-screen experience: layers (coaches, gyms, clubs, street workout, shops, events), a partners-only toggle and discipline filters, all mirrored in the URL (`src/lib/explore.ts`). A selected pin opens `MapSheet` (`map-sheet.tsx`): on phones a bottom sheet that rests at a peek height, expands to the full card and closes by drag (the snap arithmetic is in `sheet-snap.ts`), from 768 px a side panel. With nothing selected, `discoverRail` (`src/lib/explore.ts`) fills an "À découvrir" rail: partner places first, then events starting within fourteen days, then whatever is nearest. Directions are offered for places and events only, never for a coach. Town search uses the French national address base (Géoplateforme) through `/api/geo`, with a built-in list of launch-area towns as an instant fallback. Distances are haversine distances between real coordinates; the search logic is isolated in `src/lib/search.ts` so it can move to PostGIS when volume requires it.

## Places and events (V2)

Gyms, shops, sports clubs and street workout spots share the `venues` table; `category` tells them apart (`GYM_CATEGORIES` versus `club` and `street_workout` in `src/lib/domain.ts`) and `placeHref` gives each its own route. `sports` lists the disciplines practised, `facilities` holds filterable keys (`PLACE_FEATURES`) or free text, `is_free` and `always_open` describe open-air spots. Events have their own table (`events`): local Paris dates, a kind, an optional discipline, coordinates. Both follow the venue security model: anyone reads published rows, only administrators write.

Filtering stays in `src/lib/search.ts` (`searchVenues`, `searchEvents`), pure and unit-tested; each listing keeps its state in the URL through a small reader/writer pair (`src/components/places/params.ts`, `src/components/events/utils.ts`), like the coach search.

## Partners (Noir / Volt)

A partner is a row of `venues` with `partner_status = 'partner'`. Three columns make it look different from a plain listing: `brand_initials` (one to three letters drawn as its monogram; without it the initials of the name are used), `partner_offer` (a short text such as "−20 % sur l'abonnement") and `opening_hours`. An administrator edits them from the venue editor (`/admin/salles`); row level security lets nobody else update a venue. On the map and on cards a partner takes `data-tone="partner"`; everything else is `listed`.

There is no partner programme behind it yet: no agreement, no redemption. The partners seeded by `scripts/lib/demo-places.ts` are fictional businesses flagged `is_demo`, and the code shown when an offer is "activated" comes from `src/lib/demo/partners.ts`.

## Discipline families (Noir / Volt)

The search presents disciplines as families, each with sub-categories. A family is an entry of `DISCIPLINE_FAMILIES` in `src/lib/disciplines.ts` (key, labels, icon, order); its sub-categories are the rows of `sports` whose `group_key` is that key. There are ten families and 44 sports; the ten sports of the first schema kept their slug. Which coach teaches what stays in `coach_sports`. In the search URL `sport=` names one discipline and `famille=` a whole family (ignored when `sport` is present); `searchCoaches` then keeps the coaches who teach at least one sport of the family.

## Coach profile fields and their privacy (Noir / Volt)

`coach_profiles` carries a richer profile: date of birth, palmarès, interventions, specialities, languages, travel modes, départements, sessions at the workplace, a monthly package, social networks, a cancellation policy (`cancel_free_hours`, `cancel_fee_pct`), a self-declared SAP status, a plan and notification preferences. The vocabulary and the small rules built on it (known specialities and languages, plans, policy values, earnings estimates) are the last section of `src/lib/domain.ts`.

A coach controls what athletes see, field by field:

- `hidden_fields` lists the keys the coach hides (the eye button). The value stays stored. Keys are `COACH_FIELD_KEYS`: `photo`, `birth_date`, `bio`, `palmares`, `interventions`, `specialties`, `languages`, `formats`, `travel_modes`, `departments`, `radius`, `school`, `prices`.
- `not_provided` lists the optional fields the coach chose to leave out (`OPTIONAL_COACH_FIELDS`).
- `prices_hidden` shows "Prix sur demande" instead of any amount; `socials_hidden` hides the networks.

The rule ("a field is public unless hidden or, for an optional one, not provided") exists twice: in SQL, in the `coach_profiles_public` view, which is what enforces it (point 2 of the security model), and in TypeScript (`showsField` / `visitorView` in `src/lib/domain.ts`), which BoldUP Pro uses to explain to the coach what athletes will see and the data layer uses to tidy what the view returns. `tests/unit/privacy.test.ts` reads the migration and fails if the two lists of keys drift. The date of birth is never published: the view returns an age in whole years, or nothing.

The "Crédit d'impôt 50 %" badge follows the rule of every other badge: `sap_declared` is only what the coach says. The public badge needs a `sap` document approved by an administrator, which `sap_approved_coach_ids()` reports without exposing anything else about the document.

## Hour blocks (Noir / Volt)

Next to weekly hours (`availability_rules`) and days off (`availability_exceptions`), a coach can close single hours from the agenda. Each is a row of `availability_blocks` (owner writes, owner and administrators read). A unique index on the coach and the start time makes tapping the same hour twice a toggle. A trigger refuses a block longer than a day or one that overlaps a requested or accepted booking, so the athlete is always told first. `open_slots` leaves out any candidate that overlaps a block, and since `request_booking` re-checks every request with `open_slots`, a blocked hour is refused there too, whatever the client sends.

## Demonstration data (Noir / Volt)

Some screens show things no connected service provides yet. That data lives in `src/lib/demo/`, never in a component and never mixed with a query, and every screen that shows it carries a "Démo" marker (`DemoBadge`):

| File | What it stands in for |
|---|---|
| `activity.ts` | Daily steps, calories, active minutes and the weather. Deterministic, no network call. The athlete's goals are kept in their browser. |
| `partners.ts` | The code and the code-like pattern shown when a partner offer is "activated" (decoration, not a scannable code), and three fictional online shops. |
| `pro.ts` | The card-imprint flow per client (state kept in the coach's browser), the "next payout" figure, and the flag saying plan billing is not active. |

What is real on the same screens comes from the database: sessions, the loyalty status (`src/lib/loyalty.ts`, computed from bookings), a coach's revenue and statistics (`src/components/pro/stats.ts`, computed from the sessions carried out), the chosen plan and the cancellation policy. Seeded demo content (coaches, customers, places, events) is a different thing: it lives in the database, flagged `is_demo`.

## Design system (Noir / Volt)

Everything is in `src/app/globals.css`; components never name a colour outside its tokens. The full rules are in [noir-volt/SPEC.md](noir-volt/SPEC.md).

- **Palette**: dark first. Pure black for the page, three near-black surfaces (`paper`, `sand`, `sand2`), two hairlines (`line`, `line2`), white and greys for text (`ink`, `ink2`, `muted`, `faint`), and volt `#C2F53F` with its soft and line forms. Token names kept their role from earlier versions, so `paper` is the surface (now black) and `ink` what is written on it (now white); the old accent names (`flame`, `gold`, `violet`…) all resolve to volt.
- **Use of volt**: the main action of a screen, active states, key figures. Success is volt, waiting is neutral, and red (`danger`) exists for errors only. No gradient except `bg-night`, a faint volt glow on black. Depth comes from a lighter surface and a hairline rather than from a drop shadow.
- **Tone**: `data-tone` no longer gives each discipline a colour. It only tells a partner or active element (`partner`, volt) from one that is merely listed (`listed`, grey), through the same `tone-*` utilities.
- **Type**: Archivo for titles (`display`) and figures (`stat`, tabular numerals), Inter for text, `eyebrow` for small labels.
- **Photography**: shown in black and white or darkened, so volt stays the only colour.
- **Logo**: `Logo`, `LogoMark` and `Wordmark` in `src/components/brand/logo.tsx`, redrawn from the official mark on its 100-unit grid; `pro` adds the BoldUP Pro pill.
- **Motion**: `src/components/ui/motion.tsx` (`CountUp`, `Meter`, `ActivityRing`, `BarChart`, `SuccessMark`, `Reveal`) and the `animate-*`, `stagger`, `press`, `hover-lift` and `skeleton` utilities. `PageFade` fades each layout's content when the path changes (opacity only, so fixed bars are not re-anchored). `Splash` plays the logo reveal once per browser tab, in CSS, without blocking input. Entrances and feedback animate `transform` and `opacity` (colour transitions and the skeleton shimmer aside); a single `prefers-reduced-motion` rule neutralises them all. Every route that loads data has a `loading.tsx` skeleton shaped like its content.
- **Map paint**: WebGL cannot read CSS variables, so the base map's colours are in `map-theme.ts`.

## Calendar (V2)

`src/lib/calendar.ts` holds the pure date arithmetic (Monday weeks, month grids, clamping to the booking horizon), always on Paris date keys. `SlotPicker` offers the free slots returned by the database in day, week and month views (week by default); `BookingsCalendar` shows an athlete's sessions the same three ways on `/reservations`. Since Noir / Volt the coach's agenda (`/pro/agenda`) has its own component (`src/components/pro/agenda.tsx`), which adds the hour blocks and the day's earnings estimate; after a request is sent, the athlete can download the session as a calendar file built in the browser (`src/components/booking/ics.ts`).

## Internationalisation

Each namespace declares French and English together with `dict(fr, en)`; TypeScript rejects a missing key. The locale is a cookie (`bu_locale`, French by default), switchable from every screen and saved on the profile. Dates, times and prices go through `src/lib/format.ts` (Europe/Paris, EUR). Content typed by users is stored in one language; reference lists carry both names.

## Extension points

- **Real document analysis**: replace `runTechnicalChecks` (same report shape) or call a provider from `runPrecheckAction`. The workflow around it does not change.
- **Payments**: `bookings` already snapshots price and duration; add a payment table keyed on booking and a status alongside, without touching the booking state machine. The screens that will need a provider already exist as labelled demonstrations (the athlete's "Garantir ma réservation" step, the coach's card imprint, payouts, plan billing): connecting one means replacing what `src/lib/demo/pro.ts` stands in for.
- **Health data**: `src/lib/demo/activity.ts` is the only source of steps, calories and active minutes; a real connection (Apple Health, Google Fit) replaces it behind the same shapes.
- **More languages**: add a locale to `src/lib/i18n/config.ts` and a third argument to `dict()`.
