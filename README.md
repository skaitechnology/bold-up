# BoldUP

A French marketplace that connects independent sports coaches with people who want to train near home. Launch area: Créteil and the Val-de-Marne.

This repository is the working product: real accounts, a real database, a real interactive map. It comes as two environments built on one design system, plus a back office:

- **BoldUP**, for athletes (`/`): a home page that opens on the day at a glance and on "Trouver mon COACH"; coach search by discipline family, distance, budget, availability, place, language and more; a live map of coaches, partner places, gyms, shops, clubs, street workout spots and events; coach profiles and session requests on a free slot; an agenda, an activity page, favourites, messages, and a profile with a loyalty status.
- **BoldUP Pro**, for coaches (`/pro`): a two-step onboarding with real document uploads; a "today" dashboard; requests; an agenda where hours can be blocked; "Profil et revenus" (settings, and revenue computed from real sessions); subscription plans; messages and notifications.
- **Back office**, for administrators (`/admin`): reviews coach documents, approves or rejects applications, manages venues and partners, clubs, street workout spots, events, users and reference lists. A coach is published only after a human approval.

## Versions

| Version | State |
|---|---|
| **0.3.0, "Noir / Volt"** | The current work, on the `noir-volt` branch: a complete redesign (black, volt green `#C2F53F`, white) and the two environments above. **Not released**: nothing is deployed and no migration has been applied to production. See [docs/NOIR_VOLT.md](docs/NOIR_VOLT.md) (in French). |
| 0.2.0, "V2" | In production on https://bold-up.vercel.app since 2026-11-26, from `main`. See [docs/V2.md](docs/V2.md) (in French). |

History: [CHANGELOG.md](CHANGELOG.md).

Some of what Noir / Volt shows is a labelled demonstration, because the service behind it is not connected yet: daily steps, calories and weather, card imprints, payouts, plan billing and partner offers. That data is kept apart in `src/lib/demo/` and carries a "Démo" marker on screen. Nothing is invented elsewhere: there are no ratings, no review counts and no rankings, and no real brand is shown as a partner.

The interface is available in **French (default) and English**.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Supabase (Postgres, Auth, Storage, Row Level Security, Realtime) · MapLibre GL with OpenStreetMap data (OpenFreeMap tiles) · Zod · Playwright · Vitest · Vercel.

## Run it locally

Prerequisites: Node.js 22.13 or newer, Docker Desktop (for the local Supabase stack).

```bash
npm install
npm run db:start          # starts local Supabase and applies supabase/migrations
cp .env.example .env.local
# paste the values printed by `npx supabase status -o env`:
#   API_URL -> NEXT_PUBLIC_SUPABASE_URL, ANON_KEY -> NEXT_PUBLIC_SUPABASE_ANON_KEY,
#   SERVICE_ROLE_KEY -> SUPABASE_SERVICE_ROLE_KEY
npm run db:seed           # demo data + demo accounts
npm run dev               # http://localhost:3000
```

`npm run db:seed` prints nothing secret on screen: it writes the demo logins to `.demo-credentials.md` (git-ignored).

| Role | E-mail | State |
|---|---|---|
| Coach | alexandre@boldup.test | Alexandre Moreau, approved and published, with an approved SAP document and six months of sessions |
| Customer | camille@boldup.test | Camille Reynaud, with bookings and a favourite |
| Administrator | admin@boldup.test | BoldUP Admin |
| Coach (to review) | yanis@boldup.test | Yanis Bellamy, awaiting validation: approve him from `/admin` |

Six more demo coaches and three more demo customers are listed in `.demo-credentials.md`. All seeded people, documents, partner places, shops, clubs, street workout spots, events and two of the gyms are fictional and flagged "Démo" in the interface. Event dates are computed from the day the seed runs, so there is always something coming up.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server on port 3000 |
| `npm run build` / `npm run start` | Production build and server |
| `npm run lint` · `npm run typecheck` | ESLint · TypeScript |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end tests (Playwright) against local Supabase |
| `npm run test:db` | Database rule tests on plain PostgreSQL |
| `npm run db:start` · `db:stop` · `db:reset` | Local Supabase lifecycle |
| `npm run db:seed` | Recreate the whole demo scenario (accounts included) |
| `npm run db:seed:places` | Refresh only the demo partner places, shops, clubs, street workout spots and events (accounts untouched) |
| `npm run db:push` | Apply migrations to a hosted project (`ENV_FILE=…`) |
| `npm run db:types` | Regenerate `src/lib/database.types.ts` |
| `node scripts/dev/shot.cjs <url> .shots/<name>.png` | Headless screenshot of a screen, for visual review (see the file header) |

## Documentation

- [Noir / Volt: what was asked, what is delivered, what is real](docs/NOIR_VOLT.md) (in French) · [build specification](docs/noir-volt/SPEC.md)
- [V2: what changed and where](docs/V2.md) (in French) · [Changelog](CHANGELOG.md)
- [Product specification](docs/PRODUCT_SPEC.md): what the product does and does not do
- [Architecture](docs/ARCHITECTURE.md): code layout, data model, security model
- [User journeys](docs/USER_JOURNEYS.md): the journeys and how each is verified
- [Testing](docs/TESTING.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Roadmap](docs/ROADMAP.md)
- [Image and data credits](docs/CREDITS.md)
