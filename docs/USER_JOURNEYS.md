# User journeys

The journeys of the product, release by release, and where each is verified. The eleven journeys of the MVP come first. "E2E" refers to `tests/e2e/marketplace.spec.ts` unless noted. Since Noir / Volt the athletes' side is called BoldUP and the coaches' side BoldUP Pro; the journeys below run on the redesigned screens.

| # | Journey | What happens | Verified by |
|---|---|---|---|
| 1 | Coach registration | `/inscription` → "Je suis coach" → name, e-mail, password → dashboard greets "Bienvenue sur BoldUP, …". Log out, log in: same account, same role. | E2E journey 1: asserts the role and draft profile in the database |
| 2 | Progressive profile | Identity, photo, sports, a service and price, town, qualification, weekly hours. Each save persists; progress goes from 0 % to 89 %. | E2E journey 2: reload, database rows, draft not public |
| 3 | Document submission | Upload → "Document reçu" → "Pré-vérification en cours" → "Pré-vérification terminée — en attente de validation". Then submit the profile. | E2E journey 3: four recorded events per document, no public URL, 401 for anonymous access |
| 4 | Admin approval | Queue → coach page → open documents → approve each → approve the coach. The coach sees "Votre profil est publié." | E2E journeys 4 and 4b: approval blocked until documents are approved, audit log, internal note |
| 5 | Customer discovery | Home → the boxing discipline ("Boxe anglaise", slug `boxe`) → results near Créteil on the list and the map → the coach's profile. | E2E journey 5: one pin per result, distance filter, pin preview |
| 6 | Booking request | Service, day, free slot → sign-up → back on the profile with the choice kept → "Votre demande a été envoyée." | E2E journey 6: booking row with service snapshot |
| 7 | Coach accepts | "Accepter" → both sides see "Confirmée". The slot disappears and a second request on it is refused. | E2E journey 7: `open_slots` and a rejected second booking |
| 8 | Messaging | Customer writes, coach reads and replies, customer sees it after reload. | E2E journey 8: exactly the two typed messages are stored |
| 9 | Profile editing | The coach changes a price; the public profile shows it. A qualification added after approval stays "declared". | E2E journey 9 |
| 10 | Responsive | Home, search, coach profile and booking sheet, coach area, admin review, sign-up and customer screens on a phone. | `tests/e2e/mobile.spec.ts`: no horizontal overflow, key controls reachable |
| 11 | Security | A coach cannot approve themselves, a customer cannot edit a coach, a coach cannot read another coach's documents, non-admins get 404 on `/admin`, admins cannot read messages. | E2E journey 11 (through the API, bypassing the interface) and `tests/db/test.sql` |

## V2 journeys

| # | Journey | What happens | How it is verified |
|---|---|---|---|
| 12 | Home search | "Trouver mon COACH": the search opens in place on the disciplines (since Noir / Volt, families and their sub-categories) and the filters; the choices arrive in the results URL. Events are the section right after the search. | `tests/e2e/v2.spec.ts` (home) |
| 13 | Live map | Coach portraits, place and event pins, bubbles that open on click, layer and discipline filters, a preview that opens on the map and leads to the right page. | `tests/e2e/v2.spec.ts` (map) |
| 14 | Clubs and street workout | Each listing filters with its own criteria; each place has its page; a club or spot opened under `/salle/` goes to its own route. | `tests/e2e/v2.spec.ts` (places), `tests/unit/places.test.ts` |
| 15 | Events | Upcoming events only, filters by type, a detail page that says demo content is fictional, a calendar file. | `tests/e2e/v2.spec.ts` (events), `tests/unit/events.test.ts` |
| 16 | Calendar | Week view first when choosing a slot; day and month one tap away; the customer sees their sessions on the same calendar. | `tests/e2e/v2.spec.ts` (calendar), `tests/unit/calendar.test.ts` |

## Noir / Volt journeys

Built on the `noir-volt` branch, not released. These journeys have **no dedicated end-to-end test yet**: the end-to-end suite still plays journeys 1 to 16 on the new interface. Their rules are covered by unit tests and database rule tests; the screens themselves are checked by hand, with `scripts/dev/shot.cjs` for headless captures.

| # | Journey | What happens | How it is verified |
|---|---|---|---|
| 17 | Coach onboarding | `/pro/bienvenue`, step 1: the profile, where an optional field can be marked "non renseigné" and a personal field hidden with the eye. Step 2: documents (two required by default, two recommended, SAP optional), then "Vérification en cours". Only an administrator's approval publishes the profile. | `tests/unit/pro.test.ts` (onboarding validation, profile forms); uploads and the review itself by E2E journeys 3 and 4; by hand |
| 18 | Hidden fields | A coach hides a field or shows "Prix sur demande": the value disappears from the public profile, the cards, the map and the search filters, for every visitor. | `tests/db/test.sql` (privacy section: table, views and booking function, as the coach, an anonymous visitor, a customer, another coach and an administrator); `tests/unit/privacy.test.ts`; `tests/unit/pro.test.ts` (what a visitor sees) |
| 19 | SAP badge | A coach declares an SAP approval and uploads the document; "Crédit d'impôt 50 %" appears on the public profile only once an administrator approved it. | `tests/unit/pro.test.ts` and `tests/unit/search.test.ts` (the rule and the filter); by hand with the seeded coaches (one approved, one still under review) |
| 20 | Hour blocks | In the agenda the coach taps an open hour to close it, taps again to reopen it; a closed hour is not offered to athletes and cannot be requested. The day view estimates the day's earnings. | `tests/db/test.sql` (hour blocks section); `tests/unit/pro.test.ts` (agenda arithmetic, earnings estimate); by hand |
| 21 | Search by family and new filters | A discipline family or one discipline, language, SAP, verified diploma, monthly package, sessions at the workplace; everything is in the URL. | `tests/unit/search.test.ts` (advanced coach filters, discipline families, search URL) |
| 22 | Map: partners and sheet | A partner shows its monogram and offer, a listed place stays grey; "Partenaires" keeps partners only; the sheet opens at a peek, expands and closes by drag; the "À découvrir" rail suggests partners, coming events, then what is nearest. | `tests/unit/map.test.ts` (clustering, transitions, sheet snap points, partner markers, rail); pins, bubbles, filters and previews by `tests/e2e/v2.spec.ts` (map); gestures by hand with emulated touch |
| 23 | Athlete profile and activity | `/compte`: a loyalty status computed from the sessions carried out, real counters, a menu in which every row works. `/activite`: demonstration figures, labelled, and the real sessions of the week. | `tests/unit/athlete.test.ts` (which sessions count, status, demo week, goals, training profile) |
| 24 | Booking confirmation | After a request: an animated confirmation, a recap, a calendar file, and the optional "Garantir ma réservation" walkthrough, a labelled demonstration with no card field. | `tests/unit/calendar.test.ts` (a session as a calendar file); the request itself by E2E journey 6; by hand |
| 25 | Revenue and plan | `/pro/profil?vue=revenus`: figures computed from the coach's real sessions, an indicative net, a "next payout" labelled as a demonstration. `/pro/abonnement`: choosing a plan is saved, billing is labelled as not active. | `tests/unit/pro.test.ts` (revenue figures, plans, demonstrations); by hand |

## Trying them by hand

1. `npm run db:seed`, then open `.demo-credentials.md` for the passwords.
2. **As admin** (`admin@boldup.test`): the queue shows Yanis Bellamy. Open him, open each document, approve both, then "Approuver le coach".
3. **As a visitor**: search "Boxe anglaise" around Créteil. Yanis now appears, with his pin on the map.
4. **As Camille** (`camille@boldup.test`): open Alexandre Moreau, pick a slot, request a session, download the calendar file, write to him. Then open `/compte` (loyalty status) and `/activite`.
5. **As Alexandre** (`alexandre@boldup.test`): accept the request in "Demandes", reply in "Messages", change a price in "Profil et revenus", block an hour in "Agenda", open "Mes revenus / stats" and "Abonnement".
6. Create your own coach account from `/inscription`, follow `/pro/bienvenue`, hide a field, and watch the dashboard checklist fill up.
7. **The map** (`/carte`): click a counted bubble, then a coach portrait; open a partner (volt tile) and expand its sheet; try "Partenaires", "Boutiques", "Évènements" and the 3D view.
8. **Clubs, street workout, events**: filter each listing, open a page, download an event's calendar file.
9. **Hidden fields**: as a visitor, open Sarah Lemoine (`/coachs`): "Prix sur demande" and no amount anywhere.
