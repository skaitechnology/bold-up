# Product specification

## Purpose

BoldUP makes it easy for an independent sports coach in France to have a professional presence online, and for someone nearby to find, evaluate and book that coach. Independent gyms are the third side: places where coaches can run sessions.

Launch area: **Créteil, Val-de-Marne and nearby Île-de-France**. The data model is national; the content is local on purpose.

This document was written for the MVP and is extended release by release. "What the MVP implemented" and "Verification policy" describe the core that later releases build on (screens have since been reorganised and restyled, the capabilities remain); "Added in V2" and "Added in Noir / Volt" say what each release put on top. Noir / Volt (0.3.0) is built on the `noir-volt` branch and is **not released**: production still runs V2.

## Roles

| Role | Can do |
|---|---|
| Visitor | Browse coaches, the map, venues and coach profiles without an account |
| Customer | Request sessions, cancel them, save favourites, message coaches, edit their account, ask for deletion |
| Coach | Everything a customer can read, plus: profile editor, documents, availability, requests, agenda, messages |
| Administrator | Review documents and coach applications, publish or hide listings, manage venues, users, sports and required documents |

## What the MVP implemented

### Coach
- Sign-up in three actions (choose "Je suis coach", three fields, submit). No diploma or insurance asked at sign-up.
- Dashboard with a status card, a completion ring computed from real data (nine steps), a checklist with direct links, real counters (pending requests, upcoming and completed sessions).
- Profile editor in five independent sections: identity and photo, coaching (sports, levels, formats, experience), services and prices, location (town + radius, never an address), qualifications and links. Each section saves on its own.
- Documents: upload of PDF, JPG or PNG to private storage, simulated pre-check with visible states, history, replacement and deletion.
- Submit for review, unlocked when the nine steps are complete.
- Weekly availability with several ranges per day, slot step, minimum notice, pause switch, days off.
- Requests: accept, decline, cancel, mark as completed. Week agenda.
- Public profile at `/coach/<slug>` with share link and Open Graph preview.

### Customer
- Home with sport and town search, sport shortcuts, nearby coaches, live map preview.
- Discovery page: list and map in sync, filters by sport, town or "near me", distance and maximum price. Split layout on desktop, map with a results sheet on phones.
- Coach profile and booking request: service, day, free time slot, place, optional message. Signing in mid-way keeps the selection.
- Bookings (upcoming, past), favourites, messages, notifications, account.

### Administrator
- Overview with counters read from the database, the review queue, recent decisions, venue enquiries.
- Coach list with search and filters; coach review page with secure document access, pre-check report, external-check note, per-document decision, qualification check, application decision, full history.
- Venues: create, edit, locate an address, partner and claim status, publish or hide, delete. Enquiries sent from venue pages.
- Users: search, suspend, reinstate, see deletion requests.
- Settings: sports list, which documents are required.

### Venues
- Directory and detail pages. Three honest states: **official partner**, **claimed listing**, **public listing** (unclaimed, from OpenStreetMap). A "Do you manage this venue?" form reaches the admin.

## Verification policy

Two levels, never merged:

1. **Simulated pre-check** (automatic). Technical only: the file exists, it really is a PDF/JPEG/PNG, its size is acceptable, metadata is present. It is labelled "simulated" everywhere and extracts nothing.
2. **Human approval**. An administrator opens each document, may record an external check (for example a lookup on the official sports educators portal), then approves, rejects or asks for more.

The public "Vérifié" badge exists only when an administrator has approved the profile **and** every required document is approved. If a required document is deleted or expires, the approval is withdrawn automatically until a new one is reviewed.

The official pages on sports.gouv.fr could not be read while this version was built (the site answered 503), so the regulatory wording in the product comes from general knowledge of the French rules and has not been checked line by line against the official text. It must be reviewed before launch.

Required documents are platform policy, editable by the admin (default: professional sports educator card and professional liability insurance; diploma, business registration, identity document, SAP approval and others are optional). They are not a statement that the law requires the same in every case: a diploma does not authorise every discipline, and the admin screen says so.

## Added in V2

After the first demo the client asked for a product that feels alive. V2 adds, without removing anything:

- **A live map as an experience of its own** (`/carte`): about half of the customer experience. Coaches with their portrait, clubs, street workout spots, gyms and events, each with its own pin; grouping, animated selection, previews in place, quick filters.
- **A home page that asks one question**, "Trouver mon COACH": the magnifier opens disciplines and filters; events sit right under it.
- **More ways to search coaches**: availability, where the session takes place, sort by price.
- **A calendar in three views** (day, week, month; week first) for booking and for following sessions.
- **Sports clubs and street workout spots** as their own categories, with their own filters and pages.
- **Sports events**: HYROX, marathons, trails, competitions, challenges, local events.
- **A colourful identity**: one colour per discipline, a flame gradient for key actions, micro-interactions.

What V2 still does not claim: clubs, spots and events are demonstration content until real data is imported; the map shows no live presence; events cannot be booked through BoldUP. Details in [V2.md](V2.md).

## Added in Noir / Volt (0.3.0, not released)

On 2026-11-30 the client asked for a complete redesign, from the official logo mark and two HTML prototypes (one for athletes, one for coaches). The brief also mentioned a meeting transcript, which was not provided. Details, screen by screen, in [NOIR_VOLT.md](NOIR_VOLT.md) (in French).

- **A new identity**: dark first, black, volt green `#C2F53F` and white, greys when needed. Volt is kept for the action and the active state, red for errors. The colour per discipline of V2 is gone. A motion system: animated splash, page fades, skeletons, animated figures, a success confirmation.
- **Two environments on one design system**: BoldUP for athletes and BoldUP Pro for coaches. The brand is written BoldUP.
- **For athletes**: a home page that opens on the day at a glance and the search; 44 disciplines in 10 families; more search filters (language, SAP tax credit, verified diploma, monthly package, sessions at the workplace); a richer coach profile; an animated booking confirmation with a calendar file; an activity page; a profile with a loyalty status.
- **The map**: coaches who accept requests pulse; partner places carry a monogram and an offer flag while other listings stay discreet and grey; a shops layer; a "Partenaires" toggle; an expandable sheet; an "À découvrir" rail.
- **For coaches (BoldUP Pro)**: a two-step onboarding where optional fields can be left as "non renseigné" and personal fields hidden from the public profile; a "today" dashboard; an agenda where single hours can be blocked, with an estimate of the day's earnings; revenue and statistics; a cancellation policy per coach; a choice of plan (Starter 29 €, Pro 49 €, Premium 69 € per month, no commission on sessions).

Rules this release adds to the verification policy above:

- **What a coach hides is never shown, and never sent.** Each personal field can be hidden; the database blanks hidden values before they reach a visitor, including prices under "Prix sur demande". A date of birth is published as an age at most.
- **The SAP badge ("Crédit d'impôt 50 %") needs an approved document.** A coach may declare an SAP approval; the public badge appears only when an administrator has approved the matching document.
- **Approval has no shortcut.** The prototype unlocked the coach space with one tap after the documents step; in the product only an administrator's decision publishes a profile.
- **Demonstration is labelled.** Whatever is not read from the database carries a "Démo" marker.

What Noir / Volt still does not claim:

- **No payment.** Sessions are paid to the coach directly. The "Garantir ma réservation" step, the coach's card imprint, payouts and plan billing are labelled demonstrations with no payment provider behind them. Choosing a plan is saved; nothing is charged, and no feature depends on the plan yet.
- **No health data.** Steps, calories, active minutes and weather are demonstration data; connecting a health app is planned.
- **No real partners.** Partner places and their offers are fictional demo content; no real brand is shown as a partner and no offer can be redeemed.
- **No reviews, ratings, rankings or "Top Coach" badge.** The prototype showed them with invented figures; the product shows none until a review system exists.
- **Loyalty is a status, not money.** The status is computed from the sessions a person really carried out. Its thresholds are partly our choice (only Or at 35 sessions and "up to −25 %" come from the prototype) and no "saved" amount is displayed.
- **Athlete tracking for coaches is announced**, on a screen marked "Bientôt" that shows no figure.

## Deliberately not in this version

Online payment and payouts, billing of coach subscriptions, reviews and ratings, per-coach promotions, redeemable partner discounts, a connection to health apps, nutrition and training tracking, real OCR or AI document analysis, group class capacity, a native app. See [ROADMAP.md](ROADMAP.md). Prices are shown for information; the app never says a payment was collected.

## Assumptions made

- **E-mail confirmation is skipped at sign-up** so a coach reaches the dashboard immediately. Accounts are created server-side as confirmed. Ownership of the address is therefore not proven at sign-up; passwordless sign-in and password reset do prove it. To require confirmation, switch `signUpAction` to the public sign-up call.
- **A requested slot is held** until the coach answers, so two customers cannot request the same time.
- **Sample prices** on demo coaches are examples, not BoldUP pricing.
- **Demo imagery** shows no identifiable face (see [CREDITS.md](CREDITS.md)); replace it before a public launch.
- **A session at the workplace** ("en entreprise") can be offered and searched for, but a request cannot name it as the place yet: it goes through "à convenir".
- **The athlete's training profile and activity goals** (date of birth, sex, height, weight, sessions per week, daily goals) are kept on the device only, and the screens say so: the account has no column for them.
- **The net figures shown to coaches** are an estimate (net ≈ 78.8 % of gross, about 21 % of self-employed contributions), always flagged as indicative.

## Open legal and compliance decisions

These need the founder and legal counsel, and are not settled by the code:

- Publisher identity, legal notice and data-protection contact on the privacy and terms pages (both are marked provisional).
- Retention periods for professional documents, messages and closed accounts.
- The exact list of required documents per discipline, and the process for checking a professional card against the official register.
- Whether BoldUP needs its own insurance or a specific status as an intermediary once payments are added.
- The wording of the "Crédit d'impôt 50 %" badge and what exactly an administrator must check before approving an SAP document.
- The price and the content of each BoldUP Pro plan, and the terms of the loyalty programme (thresholds, discounts, who funds them): the figures in the product come from the prototype or are placeholders of ours.
- Partner agreements. No real business can be shown as a partner, and no offer published, before one is signed.
- Whether a coach's date of birth should be collected at all, given that only an age is ever shown.
- Processing agreement terms with the hosting providers, and the record of processing activities.
- Account deletion is a request handled by an admin today; an automated, time-bound erasure job is not built yet.
