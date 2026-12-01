# Deployment

Production runs on **Vercel** (functions in the Paris region, `cdg1`) with a **Supabase** project in the same region.

**State on 2026-11-30**: production (https://bold-up.vercel.app, branch `main`) runs V2 (0.2.0). Noir / Volt (0.3.0, branch `noir-volt`) has **not** been deployed: neither its migrations, nor its demo content, nor its code. How it would be done is described under "Deploying Noir / Volt over a V2 production" below.

- Vercel project: `bold-up` in the team `skaitechnologys-projects`, linked to the GitHub repository `skaitechnology/bold-up`.
- Database: a Supabase project provisioned through the Vercel Marketplace, so its keys arrive as Vercel environment variables.

## First deployment

### 1. Provision the database

The Supabase integration needs its terms accepted once, in a browser, by a team owner:

https://vercel.com/skaitechnologys-projects/~/integrations/accept-terms/supabase

Then, from the repository:

```bash
npx vercel integration add supabase --name bold-up-db --billing-plan free --meta region=cdg1
```

This creates the project and adds `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `POSTGRES_URL_NON_POOLING` and friends to the Vercel project.

Using an existing Supabase project instead: add those four variables by hand in Vercel (Project → Settings → Environment Variables).

### 2. Remaining environment variables

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | The public URL, for example `https://bold-up.vercel.app` |
| `CRON_SECRET` | A long random string (protects the daily document-expiry job) |
| `NEXT_PUBLIC_GOOGLE_AUTH` | `1` only after Google sign-in is configured in Supabase |

```bash
npx vercel env add NEXT_PUBLIC_SITE_URL production
npx vercel env add CRON_SECRET production
```

### 3. Create the schema and the demo data

```bash
npx vercel env pull .env.production.local --environment=production
ENV_FILE=.env.production.local npm run db:push -- --yes            # applies supabase/migrations
ENV_FILE=.env.production.local npm run db:seed -- --allow-remote   # demo scenario + accounts
```

The seed writes the production demo passwords to `.demo-credentials.md` (git-ignored). `.env.production.local` contains secrets and is git-ignored too: delete it when you are done.

For a real launch without demo content, skip the seed and create the first administrator:

```sql
-- in the Supabase SQL editor, after that person has signed up normally
update public.profiles set role = 'admin' where email = 'you@example.com';
```

### 4. Supabase Auth settings

In the Supabase dashboard (opened from the Vercel integration page), under Authentication → URL Configuration:

- **Site URL**: the production URL.
- **Redirect URLs**: `https://<production-domain>/auth/callback` (add the preview pattern `https://*-skaitechnologys-projects.vercel.app/auth/callback` if previews should be able to sign in by e-mail link).

Password sign-up and sign-in work without this. It is required for the passwordless link and the password-reset e-mail. For real traffic, also configure a custom SMTP provider: the built-in Supabase mailer is limited to a few e-mails per hour.

Google sign-in (optional): create an OAuth client in Google Cloud, enable the Google provider in Supabase with its id and secret, then set `NEXT_PUBLIC_GOOGLE_AUTH=1`.

### 5. Deploy

Pushing to `main` deploys to production; any other branch gets a preview URL. From the command line:

```bash
npx vercel deploy --prod
```

### 6. Verify the live site

A green build is not proof. Check, on the public URL:

- [ ] Home page loads, language switch works
- [ ] `/coachs`: results and map pins appear
- [ ] Sign up as a coach, reach the dashboard, log out and back in
- [ ] Upload a document: it reaches "en attente de validation"
- [ ] As admin: open the document, approve it, approve the coach
- [ ] As a customer: request a session; as the coach: accept it
- [ ] `/admin` answers 404 when signed in as a customer

## Later deployments

Schema change: add a file in `supabase/migrations`, then `ENV_FILE=.env.production.local npm run db:push -- --yes` **before** deploying code that needs it. That order is safe for a migration that only adds things. A migration that takes something away from the code already running (a column, a grant) has to go out together with the code that no longer needs it: see the Noir / Volt section below for such a case.

### Deploying V2 over a V1 production

V2 needs two additive migrations and its demo content. In this order:

```bash
npx vercel env pull .env.production.local --environment=production
ENV_FILE=.env.production.local npm run db:push -- --yes                  # venue categories, events table
ENV_FILE=.env.production.local npm run db:seed:places -- --allow-remote  # demo clubs, spots and events
npx vercel deploy --prod
rm .env.production.local
```

`db:seed:places` replaces only its own demo rows: accounts and the passwords already shared stay as they are. Run it again whenever the demo events have drifted into the past (their dates are computed from the day it runs). Because the migrations only add things, rolling the code back to V1 needs no database change.

After deploying, also check on the public URL: `/carte` shows portraits and coloured pins, `/clubs`, `/street-workout` and `/evenements` list their content, and the booking panel opens on the week view.

### Deploying Noir / Volt over a V2 production

**Not done yet.** This is the procedure for the day it is decided. Details and the reasoning, in French, in [NOIR_VOLT.md](NOIR_VOLT.md), section 8.

Before starting, on the final state of the `noir-volt` branch: `npm run lint && npm run typecheck && npm test && npm run test:db && npm run test:e2e`.

```bash
npx vercel env pull .env.production.local --environment=production
ENV_FILE=.env.production.local npm run db:push -- --yes                  # the six Noir / Volt migrations, in file-name order
ENV_FILE=.env.production.local npm run db:seed:places -- --allow-remote  # demo partner places, shops, clubs, spots and events
npx vercel deploy --prod                                                 # from the noir-volt branch
rm .env.production.local
```

The six migrations, applied in this order by `db:push`:

| File | Adds |
|---|---|
| `20261130100000_noir_volt_places.sql` | Partner fields on `venues` |
| `20261130100100_noir_volt_sports.sql` | `sports.group_key` |
| `20261130100110_noir_volt_sports_data.sql` | Discipline families, 34 sports, "Boxe" renamed "Boxe anglaise", `sap_approved_coach_ids()` |
| `20261130100200_noir_volt_pro.sql` | Coach profile fields, document types `identity` and `sap`, `availability_blocks` |
| `20261130100210_noir_volt_pro_more.sql` | `notification_prefs`, the block guard, `open_slots` without blocked hours |
| `20261130100300_noir_volt_privacy.sql` | Column-level grants on `coach_profiles` and `coach_services`, the public and private views, `request_booking` |

Three things differ from the V2 deployment:

1. **The last migration is not compatible with the V2 code.** The first five add columns, tables, sports and one condition to `open_slots`; they take nothing away from what the V2 code reads, though they show at once (V2 would start listing the 34 new sports, and "Boxe anglaise" instead of "Boxe"). The privacy migration removes the API roles' direct read access to columns that the V2 code selects from `coach_profiles` and `coach_services`. Between the end of `db:push` and the end of the deployment, coach listings and coach profiles on the live site will fail. Run the two steps back to back, at a quiet time. The new code cannot go first either: it reads the views this migration creates.
2. **Rolling the code back needs a database change too**: give the two tables back their `SELECT` grant, drop the four views and restore `request_booking`, as written at the top of `20261130100300_noir_volt_privacy.sql`. The other five migrations can stay.
3. **`db:seed:places` does not fill coach profiles.** It leaves accounts and passwords alone, so the demo coaches already in production would keep empty new sections (languages, palmarès, specialities), the default plan and cancellation policy, no SAP badge, and none of the six months of sessions that fill the revenue screen. The full scenario needs `npm run db:seed -- --allow-remote`, which **deletes and recreates every demo account**; their passwords stay the same only if `.demo-credentials.json` on the machine still holds the production entries, or if `DEMO_PASSWORD_COACH`, `DEMO_PASSWORD_CUSTOMER` and `DEMO_PASSWORD_ADMIN` are set. Decide which one before the release.

Pushing the `noir-volt` branch creates a Vercel preview deployment. Which database a preview connects to has not been checked: check it before pushing, since the new code expects the migrated schema.

After deploying, also check on the public URL:

- [ ] The splash plays once, then the home page shows the day and "Trouver mon COACH"
- [ ] `/coachs`: results, pins, and the filters (family, language, SAP)
- [ ] A coach profile opens; a coach who hides prices shows "Prix sur demande"
- [ ] `/carte`: portraits, partner tiles with their offer flag, grey listed pins, the sheet opens and expands
- [ ] A coach signs in and reaches `/pro`; `/pro/agenda` and `/pro/profil?vue=revenus` load
- [ ] An administrator signs in and opens a coach to review
- [ ] The first-deployment checklist above (sign-up, upload, approval, booking, `/admin` as a customer)

## Local development

See the README. `npm run db:start` runs the whole Supabase stack in Docker with the same migrations.
