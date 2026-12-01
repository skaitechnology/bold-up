# Roadmap

What exists today:

- the core loop (a coach gets verified and published, a customer finds them and requests a session);
- since V2, in production: the live map, clubs, street workout spots, events and the three calendar views;
- since Noir / Volt (0.3.0), **built on the `noir-volt` branch and not released**: the black / volt / white redesign, BoldUP Pro for coaches, discipline families, richer coach profiles with hidden fields, hour blocks, partner places on the map, the athlete's activity page and loyalty status. See [NOIR_VOLT.md](NOIR_VOLT.md).

Everything below is still to do.

## Before Noir / Volt is released

1. **Client review of the deliberate differences with the prototypes**: no shortcut past verification; required documents follow the platform's policy (two required, two recommended) rather than the prototype's four; loyalty thresholds below Or are our choice; the map's weather layer and compass were not rebuilt.
2. **The meeting transcript** mentioned in the brief was not provided. Compare it with what was built when it arrives.
3. **Decide what happens to the demo accounts in production.** Refreshing only the places keeps accounts and passwords but leaves the existing demo coaches without the new profile content; the full seed recreates every demo account. See [DEPLOYMENT.md](DEPLOYMENT.md).
4. **Run the whole test chain again** on the final state of the branch, then plan the release window: the privacy migration and the new code have to go out together.
5. **Try it on real devices**: the map sheet's gestures on real phones, Safari and Firefox.
6. **Review the English copy** line by line (it is complete, but was only spot-checked).
7. **End-to-end tests for the new journeys** (17 to 25 in [USER_JOURNEYS.md](USER_JOURNEYS.md)).

## Turning the demonstrations into the real thing

Each of these exists today as a labelled demonstration, or is kept on the device, because nothing is connected behind it.

1. **Online payment.** A payment provider for the card imprint on the coach's request ("Garantir ma réservation"), late-cancellation fees under the coach's policy, payouts to coaches, and billing of the BoldUP Pro plans. Needs the legal decisions listed in [PRODUCT_SPEC.md](PRODUCT_SPEC.md).
2. **What each plan includes.** Plans can be chosen but gate nothing; the benefits announced per plan (map boost, advanced statistics, priority placement) are marked "Bientôt".
3. **Health data.** Connect Apple Health and Google Fit; until then steps, calories and active minutes are demonstration data. A real weather source if the weather stays on the home page.
4. **A real partner programme**: signed agreements, real offers, and a way to redeem one at the till. Today's partners and codes are fictional.
5. **The athlete's training profile and goals on the account**, not only on the device.
6. **Notification preferences that do something**: they are stored (for coaches) or kept on the device (for athletes), but reminders and e-mails are not sent yet.
7. **Sessions at the workplace as a bookable place**, not through "à convenir".
8. **Athlete tracking for coaches** (programmes, session notes, attendance, performance, measurements, goals): announced on `/pro/suivi`, nothing built behind it.

## Still open from V2

1. **Real data for clubs, street workout spots and events.** Import clubs and outdoor fitness stations from OpenStreetMap (as was done for gyms), and enter or feed real events. Today they are demonstration content.
2. **Photos** for clubs, spots and events (`photo_path` exists; a few demo partner places have one).
3. **Favourites and reminders** for places and events; "I'm going" on an event.
4. **Opt-in live presence on the map** (who trains where, now). It needs consent, privacy rules and moderation before any code. The pulse on a coach's pin only says that the coach accepts requests.
5. **Coaches attached to clubs and spots**: "trains here", sessions offered at a given spot.

## Next (after the first real coaches)

1. **Transactional e-mail**: confirmation of a request, acceptance, document decisions. Needs a mail provider configured in Supabase.
2. **Reviews after a completed session**, only from customers who actually trained with the coach. Until then the product shows no rating, no review count and no ranking.
3. **Coach onboarding polish**: photo cropping, gallery upload from the editor.
4. **Admin tooling**: bulk actions, document expiry reminders ahead of time, an automated account-erasure job.
5. **Google sign-in** in production (the flow is built; it needs an OAuth client).

## Partner ecosystem

- Venue claim flow with verification of the manager.
- Session spaces: a coach picks a partner venue when accepting a request.
- Training schools as a directory category of their own, and "coaches trained at this school" (the prototype's school filter). The `venues.category` field allows `school`; one fictional partner school is seeded.

## Product depth

- Group sessions with capacity.
- Nutrition tracking.
- Real document analysis (OCR, expiry extraction) behind the existing pre-check interface.
- National coverage, search moved to PostGIS, more languages.
- **BoldUP GYM** as a separate connected product.

## Prototype features not rebuilt

They were simulated in the client's prototypes; each needs real data or a commercial decision before it is built.

- Per-coach promotions ("Offre du moment", first session at a reduced price, packs) and the "Bons plans" filter.
- A "Top Coach" badge, ratings and review counts.
- Search by département on a map of Île-de-France for athletes (coaches do choose their départements; athletes search by town and radius), and time-of-day filters.
- An amount "saved" on the athlete's profile.
- A weather layer and a compass on the map.
