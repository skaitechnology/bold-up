# Testing

| Layer | Command | Needs | Covers |
|---|---|---|---|
| Types and lint | `npm run typecheck`, `npm run lint` | nothing | Whole codebase, including translation key parity |
| Unit | `npm test` | nothing | State machines (compared with the SQL), completion %, search and distance, search URL and filters (availability, place, price sort, discipline families, language, SAP, diploma, monthly package), calendar arithmetic, place and event filters, the event and session calendar files, pre-check, formatting in Paris time, dictionaries. Since Noir / Volt also: map clustering, split and merge transitions, the sheet's snap points, partner markers and the "À découvrir" rail (`map.test.ts`); loyalty status and demo activity data (`athlete.test.ts`); coach vocabulary, plans, cancellation policy, earnings estimate, onboarding validation, agenda arithmetic and revenue figures (`pro.test.ts`); the privacy view compared with the TypeScript rule (`privacy.test.ts`) |
| Database rules | `npm run test:db` | local PostgreSQL (`psql`, `createdb`) | Permissions, verification workflow, double booking, message privacy, and since Noir / Volt what a coach hides (table, views and booking function, for every kind of caller) and hour blocks, on a throwaway database |
| End to end | `npm run test:e2e` | Docker + `npm run db:start` | The full multi-role story in a real browser against local Supabase |
| Build | `npm run build` | env vars | Production build |

## End-to-end tests

`playwright.config.ts` builds the app into `.next-e2e`, serves it on port 3100 and runs two projects: `desktop` (the story, serial) and `mobile` (responsive checks).

- `marketplace.spec.ts` is the V1 story (eleven journeys, twelve tests); `v2.spec.ts` (five tests) covers the home search, the live map (pins, bubbles, filters, previews), clubs and street workout, events, and the calendar views; `mobile.spec.ts` (four tests) checks the main screens on a phone. Twenty-one tests in all. `v2.spec.ts` relies on the seeded demo content (10 clubs, 10 spots, 13 events).
- For Noir / Volt these specs were adjusted to the new interface (texts, the BoldUP name, a few selectors) and keep playing the same journeys on the redesigned screens. **There is no dedicated spec for the Noir / Volt screens yet** (`/activite`, the `/pro/bienvenue` onboarding, hour blocks, `/pro/abonnement`, `/pro/suivi`, `/pro/export`, the expandable map sheet): see journeys 17 to 25 in [USER_JOURNEYS.md](USER_JOURNEYS.md) for what covers them meanwhile.
- `tests/e2e/global-setup.ts` **reseeds the demo scenario** and clears rate-limit counters, so every run starts from the same state.
- The story creates its own coach and customer with unique e-mails and **deletes them afterwards**.
- The suite **refuses to run against a hosted project**: it checks that the Supabase URL is local.
- Assertions read the database with the service role (status, events, audit log) and probe the API as real users to confirm that forbidden actions are refused by the server, not just hidden.

Faster loop while developing, against a running `npm run dev`:

```bash
E2E_BASE_URL=http://localhost:3000 npx playwright test --project=desktop
```

## Database rule tests

`scripts/test-db.sh` creates a temporary database, loads `tests/db/shim.sql` (a minimal stand-in for Supabase's `auth` and `storage` schemas and API roles), applies every migration and runs `tests/db/test.sql`. It needs no Docker. Note: it creates three login-less roles (`anon`, `authenticated`, `service_role`) in the local PostgreSQL cluster if they do not exist.

Since Noir / Volt the scenario also proves the privacy rules from every side: the coach reads their own hidden values through the private view and sees the masked public face; an anonymous visitor, an unrelated customer, another coach and an administrator all get blank values from the public view; the hidden columns cannot be selected from the tables at all; the views are read-only; a hidden language or price answers no filter; booking a coach reveals nothing they hide. It also checks hour blocks: only the owner writes them, a block cannot overlap a booking or exceed a day, a blocked hour is neither offered nor bookable, and a customer cannot read them.

## Visual review

`scripts/dev/shot.cjs` takes a headless screenshot of any page of a running dev server, at phone or desktop size, optionally signed in as one of the local demo accounts and after a few steps (click, type, scroll); it reports console errors. `scripts/dev/sheet.cjs` puts several captures side by side. They are development tools, not tests: nothing asserts on the images. Captures go to `.shots/`, which is git-ignored.

```bash
node scripts/dev/shot.cjs http://localhost:3000/carte .shots/carte.png 390 844
node scripts/dev/shot.cjs http://localhost:3000/pro .shots/pro.png 1440 900 '[{"loginAs":"coach"}]'
```

## Status on 2026-11-30 (Noir / Volt, branch `noir-volt`)

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint` | Clean (run when this page was updated) |
| `npm test` | 243 tests in 11 files, all passing (run when this page was updated) |
| `npm run test:db` | Passing, as reported by the build; not re-run when this page was updated |
| `npm run test:e2e` | 21 tests passing, as reported by the build; not re-run when this page was updated |

The privacy migration (`20261130100300`) was finished last. Run the whole chain again before any release:

```bash
npm run lint && npm run typecheck && npm test && npm run test:db && npm run test:e2e
```

## What is not automated

- The Noir / Volt screens end to end (see above).
- Touch gestures on a real phone: the map sheet was tried with emulated touch only.
- `sap_approved_coach_ids()`: the rule behind it and the search filter are unit-tested, the SQL function itself is only exercised through the seeded coaches.
- The English copy: key parity is enforced by the type-checker, the wording was only spot-checked.
- Safari and Firefox (tests run in Chromium).
- E-mail flows (magic link, password reset): they depend on the mail provider configured in Supabase. Locally, messages arrive in Mailpit at http://127.0.0.1:54324.
- Google sign-in: needs a Google OAuth client.
- Realtime delivery of messages is exercised indirectly; the thread also refreshes on a timer, which is what the test relies on.
