# Changelog

## 0.4.0 — Feedback of 2 December 2026

### Added
- Two themes (dark and light, `data-theme`, cookie `bu_theme`), switched from the header and the settings.
- Global search `/recherche`: keywords over coaches, places and events, grid or list, budget sliders, five discipline categories that unfold. `/coachs` redirects to it.
- Map rebuilt for places only: towns, real commune borders, tilted view on a place, live weather (Open-Meteo).
- Street workout reviews (stars, text, photos, reports) and moderation in `/admin/avis`.
- Second coach badge (SAP), with an explanation and no tax promise.
- Session reminders, manual and automatic, with a history; moving a session.
- Coach onboarding in three mandatory steps; `/pro/clients`, `/pro/revenus`.
- Private address on the profile, used for what is nearby.

### Changed
- Home: one question, one field, coaches, then events in two columns. Weather, places and map sections removed.
- Navigation: Carte, Agenda, magnifier, « ? — Bientôt », Mon profil. `/activite` and `/pro/suivi` are closed for now.
- Language choice moved to the settings and the footer.

### Database
Migrations `20261202100000` to `20261202100400`, additive: nothing is deleted. Apply them before deploying the code.

## 0.3.0 — Noir / Volt (2026-11-30, live on https://bold-up.vercel.app since 2026-12-01)

A complete redesign of BoldUP from the client's brief of 2026-11-30 (the official logo mark and two HTML prototypes, one for athletes and one for coaches). Full description (in French): [docs/NOIR_VOLT.md](docs/NOIR_VOLT.md).

**Not released.** The work is on the `noir-volt` branch, local only: nothing is deployed, the branch is not pushed, and no migration has been applied to production. Production (`main`, https://bold-up.vercel.app) still runs 0.2.0.

### Added

- **BoldUP Pro**, the coaches' side, rebuilt under `/pro`: a two-step onboarding (`/pro/bienvenue`) where every optional field can be marked "non renseigné" and every personal field hidden from the public profile; a "today" dashboard with an availability switch; an agenda where single hours can be blocked and reopened, with an indicative earnings estimate for the day; "Profil et revenus" (settings, and revenue computed from the coach's real sessions); subscription plans Starter 29 €, Pro 49 €, Premium 69 € (`/pro/abonnement`, the choice is saved, nothing is billed); a cancellation policy per coach; `/pro/notifications`; a data export (`/pro/export`); athlete tracking announced as "Bientôt" (`/pro/suivi`).
- **Richer coach profiles**: age, specialities, languages, palmarès, interventions, sessions at the workplace, travel modes, départements, monthly package, social networks, "Prix sur demande", and a "Crédit d'impôt 50 %" badge shown only when an administrator approved the coach's SAP document.
- **44 disciplines in 10 families** (34 new sports), searchable by family or by single discipline.
- **Coach search filters**: language, SAP tax credit, verified diploma, monthly package, sessions at the workplace.
- **Athlete screens**: a home page that opens on the day at a glance; `/activite` (steps, calories, active minutes: demonstration data, labelled); a profile with a loyalty status computed from the sessions really carried out; an animated booking confirmation with a calendar file; the optional "Garantir ma réservation" walkthrough (a labelled demonstration with no card field).
- **Map**: a soft pulse on coaches who accept requests, partner places with a monogram and an offer flag, discreet grey pins for listed places, a shops layer, a "Partenaires" toggle, animated cluster split and merge, a bottom sheet that expands by drag (side panel on desktop), an "À découvrir" rail.
- **Partner places**: monogram, offer and opening hours, editable from `/admin/salles`; fictional demo partners and shops in `npm run db:seed:places`.
- A motion kit (`src/components/ui/motion.tsx`), an animated splash with the logo reveal, page fades, and a `loading.tsx` skeleton for every screen that loads data.
- A demonstration-data module (`src/lib/demo/`): whatever is not read from the database is kept there and labelled "Démo" on screen.
- Unit tests for the map, the athlete screens, BoldUP Pro and the privacy rules (`tests/unit/map.test.ts`, `athlete.test.ts`, `pro.test.ts`, `privacy.test.ts`); database rule tests for hidden fields and hour blocks.
- `scripts/dev/shot.cjs` and `sheet.cjs`: headless screenshots for visual review (`.shots/` is git-ignored).

### Changed

- **Design system**: dark first, black / volt green `#C2F53F` / white, greys when needed. Volt is kept for the action and the active state; red is for errors only. The flame gradient and the one-colour-per-discipline system of 0.2.0 are gone: `data-tone` now only tells a partner (volt) from a listing (grey). Photographs are shown in black and white.
- **Brand**: written BoldUP (BoldUP Pro for coaches); the logo is redrawn from the official mark.
- **Navigation**: athletes get Accueil · Coachs · Carte · Agenda · Profil on phones; coaches get Aujourd'hui · Agenda · Profil, and a side navigation from 1024 px.
- "Boxe" is now named "Boxe anglaise" (its slug, `boxe`, is unchanged).
- Public pages read coaches through `coach_profiles_public` / `coach_services_public`; BoldUP Pro and the back office read `coach_profiles_private` / `coach_services_private`.

### Database

Six migrations, `20261130100000` to `20261130100300`:

- `venues` gains `partner_offer`, `brand_initials`, `opening_hours`.
- `sports` gains `group_key` (the discipline family); 34 sports are added; `sap_approved_coach_ids()` tells which coaches hold an approved SAP document.
- `coach_profiles` gains the new profile fields, `hidden_fields`, `not_provided`, `prices_hidden`, `socials`, `socials_hidden`, the cancellation policy, `sap_declared`, `plan`, `notification_prefs`; document types `identity` and `sap`; new table `availability_blocks`; `open_slots` no longer offers a blocked hour.
- **Privacy**: what a coach hides is withheld by the database. API roles lose direct read access to the personal columns of `coach_profiles` and to `coach_services.price_cents`, and read through views that blank hidden values. Unlike the earlier migrations, this one is **not compatible with the 0.2.0 code**, which reads those columns from the tables: apply it and deploy the new code together.

### Known limits

A session "en entreprise" cannot be booked as such yet; payments, card imprints, payouts and plan billing are demonstrations; activity figures are demonstration data; partners are fictional; no reviews or ratings exist; the athlete's training profile and activity goals are kept on the device; Safari, Firefox and real phones are untested; the new screens have no dedicated end-to-end test yet. The full list is in [docs/NOIR_VOLT.md](docs/NOIR_VOLT.md).

## 0.2.0 — V2 (2026-11-26)

Built from the client's feedback on the first demo. Nothing from 0.1.0 was removed. Full description (in French): [docs/V2.md](docs/V2.md).

Deployed to production (https://bold-up.vercel.app) on 2026-11-26 from the `v2` branch.

### Added

- **Live map** at `/carte`: coach portraits as pins ringed in their discipline colour, one shape and colour per kind of place, dated event pins, counted bubbles that open on click, selection animations, previews that open on the map, quick layer and discipline filters, a "nearby" rail, 3D view.
- **Home page** rebuilt around "Trouver mon COACH": a magnifier opens the disciplines with their icons and every filter; the events section sits directly under it.
- **Coach search filters**: availability (today, weekdays, weekend), where the session takes place, sort by price.
- **Calendar views** Day / Week / Month (Week by default) for choosing a slot, and for the customer's and the coach's sessions.
- **Sports clubs** (`/clubs`, `/club/<slug>`) and **street workout spots** (`/street-workout`, `/street-workout/<slug>`), each with their own filters and detail pages; managed from `/admin/salles`.
- **Sports events** (`/evenements`, `/evenement/<slug>`): HYROX, marathons, trails, competitions, challenges, local events; calendar file download; managed from `/admin/evenements`.
- Demo content for all of the above (`npm run db:seed:places`), always labelled "Démo".
- Unit tests for the new search, calendar, places and events logic; end-to-end tests in `tests/e2e/v2.spec.ts`.

### Changed

- **Design system**: deep night base, flame gradient for key actions, volt highlight, one colour per discipline through `data-tone`. Gold now means "verified" only.
- **Navigation**: the map is the featured entry in the header and the centre tab on phones; clubs, street workout and events are linked from the header, the tab bar, the footer and the home page.
- Base map style is OpenFreeMap "liberty", recoloured at runtime.
- `/salles` lists indoor venues only; clubs and spots opened under `/salle/` redirect to their own pages.

### Database

- `venue_category` gains `club` and `street_workout`; `venues` gains `sports`, `is_free`, `always_open`.
- New table `events` with row level security (public read of published rows, admin write).

## 0.1.0 — MVP (2026-11-20)

Coach, customer and administrator journeys end to end: sign-up, verified coach profiles, search with a map, session requests, messaging, back-office.
