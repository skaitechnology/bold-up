<!-- Inventory of the client's athlete-side HTML prototype ("BoldUP — Prototype de l'application", file boldup-app-noir-volt.html, received 2026-11-30).
     Written by an analysis pass that read the application part of the file. It describes the prototype; it is reference material, not a specification. -->

# BoldUP athlete prototype: full inventory (`athlete.html`)

Source: one self-contained HTML file, 3,447 lines / 422 KB. Lines 8-928 app CSS, 929-1591 embedded Leaflet 1.9.4 CSS (3 base64 PNGs, Leaflet's own), 1592-1616 map CSS, 1618-2130 markup, 2137 Leaflet JS (one 147 KB line), 2140-3395 app JS (line 2341 = 33 KB of SVG paths for the Île-de-France map), 3396-3445 Leaflet glue + splash. Read statically, never executed: every "broken / unreachable" statement below is a conclusion from the code. Tags used throughout: **[LIVE]** reachable and working, **[BROKEN]** reachable but defective, **[DORMANT]** coded but never rendered or called. No text in the application part reads like an instruction to a reader or tool.

## 1. Overview

- **What it is**: the athlete (client) side of BoldUP, a French marketplace for booking certified sports coaches in Île-de-France. Page `<title>`: "BoldUP — Prototype de l'application". Demo user: Camille Reynaud. Vanilla JS, no framework, no persistence (state resets on reload), all data hard-coded and marked fictitious ("données fictives").
- **Shell**: a dark presentation stage (logo, wordmark "Bold**UP**", caption "Prototype interactif · Application mobile") around a phone frame (max-width 392 px, ratio 392/840, 46 px radius, 10 px bezel `#060f18`, 118x24 notch). Inside: fake status bar ("9:41", signal bars, wifi, battery 78 %), `app-body`, bottom tab bar.
- **Navigation model**: 4 tabs switch full `screen` sections (fade + 10 px rise). Everything else is a full-height **overlay** sliding up from the bottom inside `app-body`, or a **bottom sheet** (same overlay class shown with `display:flex`). Overlays cover `app-body` only: status bar and tab bar stay visible and clickable, and switching tab does not close an open overlay. A single toast component sits above everything. A splash covers the whole phone at load.
- **Tabs** (icon + label): "Accueil" (house), "Carte" (map pin), "Agenda" (calendar), "Profil" (person). A fifth "Perks/Avantages" tab was removed (comment `PERKS` left empty).
- **Overlays**: "Rechercher un coach", "Sports de contact" / "Sports de balle" picker, results ("N coachs"), "Filtres", coach profile, "Garantir ma réservation", "Notifications" (bell), "Messages" (list + thread). **Sheets**: "Mes informations", "Moyens de paiement", "Notifications" (preferences), "Aide & support", "Partenaires exclusifs".
- **Stacking**: all overlays share z-index 60, so DOM order decides: partners < info < payment sheet < notif prefs < help < coach profile < search < results < guarantee < discipline picker < filters < notifications < messages. Toast z 80, splash z 200.

## 2. Design tokens

**CSS variables (`:root`)**

| Token | Hex | Use |
|---|---|---|
| `--brand` | `#111827` | primary buttons, active tab, selected states, map coach colour |
| `--brand-ink` | `#000000` | hero gradient start |
| `--brand-tint` | `#EEF1F4` | icon-button background, unread notification row, date block |
| `--accent` ("volt") | `#C2F53F` | logo, selected slot, splash CTA, map chips, "me" dot, loyalty bar |
| `--accent-ink` | `#4E6A00` | text on accent tint, promo text |
| `--accent-tint` | `#F3FCDB` | promo banners, cross-sell banner (border `#DDF2A8`) |
| `--success` / tint | `#1A8A5A` / `#E7F6EF` | verified tick, "Confirmé" pills, gym markers |
| `--ink` | `#0D1B2A` | text, toast background |
| `--muted` / `--faint` | `#6B7A8D` / `#9AA6B5` | secondary text / placeholders, inactive tabs |
| `--line` | `#E4E9F1` | borders, dividers |
| `--paper` / `--canvas` | `#FFFFFF` / `#F6F8FB` | cards, headers / screen background |
| `--danger` | `#E24B4A` | badges, cancel, logout |

Other literals: stage background `#0E1726` with radial glows `rgba(194,245,63,.22)` and `#1E2A3F`; bezel `#060f18`; school purple `#6B4FBF`; online-shop teal `#0F7C87`; shop marker olive `#7a6410`; map background `#e8eef2`; profile avatar gradient `#111827 -> #2A3850`; Visa chip `#1A1F71`; logout icon bg `#FCE9E9`; confirmed pill bg `#E8F5EE`; today card bg `#F7FAFF`; IDF map fill `#9FC0E3`, hover `#79A7D6`, label `#083863`, selected = brand, wrapper `#F0F5FB -> #E4EDF7` border `#D7E2F0`; promo toggle card `#FFF6E5 -> #FDE7BC` border `#C2F53F`, "on" border `#E08F00` (orange leftover from an older palette).
Avatar gradients (135 deg, picked by `coachId % 6`): 0 `#111827,#1874C4` · 1 `#1A8A5A,#2FB878` · 2 `#4E6A00,#C2F53F` · 3 `#534AB7,#8A7FE0` · 4 `#B3492F,#E2704B` · 5 `#0F7C87,#1FB6C4`.

- **Fonts** (Google Fonts): `DM Serif Display` (page titles 1.5rem, overlay titles 1.3rem, section titles 1.35rem, wordmark, avatar initials, big numbers, footer price); `DM Sans` 400/500/600/700 (body; 9.5-14 px, most text 11-13.5 px); `DM Mono` 400/500 (status bar, prices, distances, slots, times).
- **Radii**: phone 46; sheets 22 top; cards 16-18; sport tiles 20; inputs and buttons 12-14; pills and chips 40/999; avatars 15 (54 px), 14 (46 px), 18 (66 px hero); icon buttons circular 38 px; toast 14.
- **Shadows**: phone `0 40px 80px -20px rgba(0,0,0,.6)`; sheet `0 -8px 30px rgba(13,27,42,.15)`; toast `0 12px 30px rgba(0,0,0,.3)`; event card `0 2px 10px rgba(17,24,39,.05)`; map search `0 6px 18px rgba(13,27,42,.16)`; map chip `0 4px 12px rgba(13,27,42,.12)`; marker `0 5px 12px rgba(13,27,42,.3)`; locate button `0 6px 16px rgba(13,27,42,.24)`; segmented active `0 2px 6px rgba(13,27,42,.08)`; splash CTA `0 10px 26px rgba(194,245,63,.32)`; logo glow `drop-shadow(0 8px 24px rgba(194,245,63,.35))`.
- **Spacing habits**: 20 px horizontal screen gutter (16 in agenda and results), header padding 18/20/14, card padding 12-16, gaps 8-12, section margin 20-24 above. Borders 1 px (cards) or 1.5 px (chips, inputs, selectable rows). Scrollbars hidden everywhere.
- **Icons**: inline SVG, 24 viewBox, stroke `currentColor`, width 2 (2.2-2.4 for back/close), round caps, 15-22 px. Sport icons are flat multi-colour 64x64 illustrations shown at 46 px (36 px in the picker). Emoji carry meaning in pills and chips: 🦶 🔥 ⏱ 📍 🏋️ 🏠 📱 🏢 🏆 plus weather emoji.
- **Logo**: rounded dark square holding a lime lowercase "b" (stem + ring + bridge) with a thin quarter-circle arc and arrowhead rising at bottom right (the "UP"). Verbatim (stage version, 56 px; splash uses the same at 92 px with classes `sp-arc` / `sp-tip` on the last two paths):

```html
<svg width="56" height="56" viewBox="0 0 100 100" aria-hidden="true"><rect x="4" y="4" width="92" height="92" rx="24" fill="#111827"/><rect x="30" y="20" width="13" height="60" rx="6.5" fill="#C2F53F"/><circle cx="55" cy="60" r="18" fill="none" stroke="#C2F53F" stroke-width="13"/><rect x="30" y="47.5" width="20" height="13" rx="6" fill="#C2F53F"/><path d="M55 88 A 28 28 0 0 0 83 60" fill="none" stroke="#C2F53F" stroke-width="3" stroke-linecap="round"/><path d="M83 60 l-3 3.2 M83 60 l3 3.2" fill="none" stroke="#C2F53F" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>
```
Wordmark: "Bold" white + "UP" in `#C2F53F`, DM Serif Display.

## 3. Screen by screen

### 3.1 Splash [LIVE]
Dark `#0E1726` with lime radial glow. Logo (pops in, then floats; arc redraws in a loop), wordmark "Bold**UP**", pill button "Continuer →" (lime, appears after 2.6 s). Tap: splash fades 0.5 s then is removed. No auto-dismiss, no login, no onboarding.

### 3.2 Accueil [LIVE, reduced]
- **Header** (white): row of pills "🦶 **6 842** pas" and "🔥 **312** kcal" (count up from 0 at load), plus a weather pill (hidden until the weather call answers, then e.g. "☀️ 18°"). Title "Trouvez votre coach". Right: messages button (speech bubble, red dot always on) -> Messages overlay; bell button (aria "Notifications", red dot only while a notification is unread) -> Notifications overlay.
- **Search bar**: read-only input, placeholder "Coach, activité, quartier…"; tapping anywhere opens "Rechercher un coach". Inside it, a square filter button (sliders icon, aria "Filtres") opens "Filtres" and carries a round counter badge = number of active filters (hidden at 0).
- **Body**: section title "Événements près de chez vous" with side note "Préparez-vous avec un coach", then 5 event cards (data in 5.9). Card = 84 px gradient banner (brand -> accent, 130 deg) with 40 px emoji, white uppercase tag top right, dark date pill bottom right; body with name, "📍 lieu", full-width button "S'informer et s'inscrire ↗". The whole card is a link opening the organiser's site in a new tab.
- **Hidden (attribute + CSS rule)**: three containers carry the `hidden` attribute and nothing removes it: the 9 sport tiles (`#catChips`), the speciality chips (`#subChips`) and the school chip (`#schoolChip`, "École : {nom} ✕"). They are rendered into the DOM but invisible. There is no coach list on the home screen (`renderCoaches()` only counts).

### 3.3 Carte [LIVE, standalone data]
Full-bleed Leaflet map (see section 7). Floating on top: white pill "Coachs autour de Saint-Maur" (magnifier icon, not interactive); three toggle chips "Coachs" (dot `#111827`), "Salles" (dot `#1A8A5A`), "Boutiques" (dot `#C2F53F`), all on by default (lime fill when on, white with lime border when off); zoom +/- control top right (offset 112 px down, 12 px radius); round locate button bottom right (aria "Où je me situe"); weather temperature pill bottom centre and an animated weather layer over the tiles. No bottom sheet, no list.

### 3.4 Agenda [LIVE] (screen id `bookings`, title "Mon agenda")
Segmented control "Jour" / "Semaine" / "Mois" / "Activité" (default "Semaine", selected day Sunday 15). The demo week is 9-15 November 2026.
- **Semaine**: card with header buttons "Lun 9 … Dim 15" (tap -> day view), hour gutter "7h … 20h" (14 rows of 52 px), one column per day; sessions are dark blocks positioned by start time and duration showing "10:00" and the coach's first name (tap -> day view).
- **Jour**: "‹" / "›" arrows (disabled and 30 % opacity at week ends), title "{Lundi…Dimanche} {n} novembre"; card titled "N séance(s)" or "Pas de séance" with "Aucune séance ce jour."; each row: time (mono), coach name, "{activité} · {lieu}", green pill "Confirmé". Below, card "Activité du jour" with three tiles: steps "🦶 pas", "🔥 kcal", "⏱ min".
- **Mois**: card "Novembre 2026", weekday row "L M M J V S D", grid with greyed disabled out-of-month days (26-31 before, 1-6 after). Days 9-15 open the day view; the selected one is filled dark; a green dot marks days with sessions. Any other day shows toast "Démonstration" / "Seule la semaine du 9 au 15 novembre est remplie".
- **Activité**: header "7 derniers jours" + "Synchro auto"; 7-bar step chart (oldest left, today dark, others grey, height = steps/max x 52 + 4 px, labels "Lun … Dim"); then 7 day cards newest first (today has a dark border and `#F7FAFF` background): date, optional "🏋️ {séance}", and steps / kcal / active minutes.
- **Not shown here**: bookings made in the app and the booking cards (see 3.17).

### 3.5 Profil [LIVE, partly broken]
Title "Profil". Round avatar "C", "Camille Reynaud", "Membre depuis mars 2026 · Paris 11e". Loyalty card (dark gradient, star outline): "Statut BoldUP", "Argent", progress bar 64 % in lime, "8 séances de plus pour le statut Or · remises jusqu'à -25%". Three stats: "27 / Séances", "4 / Coachs favoris", "168€ / Économisés". Menu rows with chevrons: "Mes informations", "Moyens de paiement", "Notifications", "Aide & support" (each opens its sheet). Lime banner "Vous êtes coach diplômé ?" / "Envoyez vos documents pour ouvrir votre espace coach" with button "Devenir coach": if the page is inside an iframe it posts `{type:'boldup-open-coach'}` to the parent, otherwise toast "Espace coach" / "Ouvrez la démo complète pour passer côté coach". Red row "Se déconnecter": toast "À bientôt 👋" / "Vous avez été déconnecté" (no state change).

### 3.6 Overlay "Rechercher un coach" [LIVE]
Head: back chevron (aria "Retour"), title, text button "Tout effacer". Scrolling body:
1. Meter card "Précision de la recherche" with "n / 5" and a progress bar; text "Remplissez ce que vous voulez et lancez la recherche quand vous voulez. Plus vous précisez, plus les coachs trouvés vous correspondent." The 5 criteria: discipline, price (a maximum or subscription mode), zone, format, promo.
2. "Discipline": 3x3 grid of tinted tiles (icon + label), single-select, tap again to clear. Tiles "Sports de contact" and "Sports de balle" (dashed border) open the picker (3.7); once a sub-discipline is chosen the tile shows its name and is selected. Selected tile: dark border, lifted 2 px. When the chosen discipline has coaches, label "Spécialité" and single-select chips built from those coaches' specialities.
3. "Zone": label "Département", clickable real-geometry SVG map of the 8 Île-de-France departments labelled by number (75, 77, 78, 91, 92, 93, 94, 95; smaller numerals on 75, 92, 93, 94), multi-select (selected = dark fill, white number).
4. "Format de cours": 2x2 multi-select chips "🏋️ En salle", "🏠 À domicile", "📱 En visio", "🏢 Entreprise".
5. "Prix": mode chips "Par séance" / "Abonnement mensuel"; label "Prix maximum par séance" (or "par mois") with live value "Tous les prix" or "Jusqu'à 60 €" (+ " / mois"); stepped range slider with end labels "20 € / séance" - "200 € / séance" or "50 € / mois" - "1000 € / mois".
6. "Bons plans": large toggle card (tag icon, switch) "Seulement les coachs en promo" / "1re séance à prix réduit, packs, abonnements…".
Sticky footer button: "Voir N coach(s)" (opens results) or disabled "Aucun coach pour ces critères". Initial HTML label "Voir les coachs".

### 3.7 Overlay discipline picker [LIVE]
Title = "Sports de contact" or "Sports de balle" (static default "Autres disciplines"). Hint "Choisissez une discipline pour voir les coachs qui la proposent." Two-column grid of cards: icon, name, and "N coach(s)" or "Bientôt". Tap: bounce animation, then (180 ms) select that discipline (or deselect if already chosen), close, refresh search.

### 3.8 Overlay results [LIVE]
Head: back chevron (aria "Modifier la recherche"), title "N coach(s)". Recap row of chips (discipline "· spécialité", price label or "Abonnement mensuel", department numbers joined by " · ", formats, "Promos") or the text "Tous les coachs, du plus proche au plus éloigné". List sorted by distance. Card: gradient avatar with initials; name; speciality line; price "45€" + "/séance" or "Prix sur demande"; meta "★ 4.9 (132) · 0.8 km · {zone}"; formats line with emoji; lime promo pill if any; up to 4 slot chips "Auj. 18h30", "Dem. 9h00", "Lun. 12h30"… then "+N", or "Aucun créneau cette semaine". Tap: closes results and search, opens the coach profile. Empty: "Aucun coach ne correspond." / "Essayez d'élargir le jour, le prix ou la zone."

### 3.9 Overlay "Filtres" [LIVE, dead-end]
Head: close X (aria "Fermer"), "Filtres", "Réinitialiser". Sections: "Zone d'intervention" with hint "Touchez un ou plusieurs départements sur la carte." and the same department map; "Format de cours" (same 4 chips); "Prix maximum par séance / par mois" with value, mode chips "Par séance" / "Abonnement mensuel" and slider. Footer button "Voir N coach(s)" / "Aucun coach pour ces critères": it only closes the overlay (back to a home screen with no list). The filter state is shared with the search overlay.

### 3.10 Overlay coach profile [LIVE]
- **Hero** (black -> brand gradient): close X; 66 px gradient avatar with initials and green verified tick; name (serif); speciality; "★ 4.9 (132 avis)" and distance; badges "Diplôme vérifié" (shield-check), the diploma (e.g. "BPJEPS"), "🏆 Top Coach" (shown for every coach); round social buttons (Instagram / TikTok / YouTube when the coach has a handle): tap -> toast with network name and handle.
- **Body sections** (uppercase grey headings): "À propos" (bio); "Offre du moment" (only with a promo: lime banner, label + note); "Formation" (row with school initials, school name, "École de formation · voir les coachs de cette école"; tap applies a school filter, closes the profile, goes to Accueil, toast "Coachs formés à cette école" / school name); "Où et comment il se déplace" (green chips "Voiture" and/or "Transports en commun", then row "{zone}" / "Zone d'intervention · rayon {x km}"); "Annulation et garantie" (shield row "Empreinte bancaire à la demande du coach" / "Aucune carte à la réservation. Si le coach demande une garantie : {politique}"); "Choisir un créneau" (day pills "Sam 7", "Dim 8", "Lun 9", "Mar 10", "Mer 11", first selected; slots "9h00", "10h30", "14h00", "16h00", "17h30", "19h00"; full slots greyed and struck through; selected slot lime); "Avis récents" (two static reviews, same for all coaches: "Antoine M." ★★★★★ "Séance très efficace, programme adapté à mes objectifs dès le premier rendez-vous." and "Julie D." ★★★★★ "Pédagogie top, ponctuel, et le badge diplôme vérifié rassure vraiment.").
- **Footer**: message button (opens the thread with this coach); "Tarif séance · sans commission BoldUP" + price, or "Prix à définir avec le coach" + "Sur demande"; button "Réserver la séance".

### 3.11 Overlay "Garantir ma réservation" [BROKEN: never visible]
Intended content: recap card (avatar, name, speciality, date and time, price; promo shows "20 € ~~45€~~"; hidden price shows "Prix à régler avec le coach"). Info box "Aucun paiement maintenant" / "{Prénom} vous demande une empreinte bancaire. Nous enregistrons votre carte pour garantir la séance. Vous ne payez qu'après la séance, ou si vous annulez trop tard ou ne venez pas." Lime box "Politique d'annulation de {Prénom}" + policy sentence. Heading "Carte bancaire": radio "Visa •••• 4417" / "Expire 09/28 · carte enregistrée" (default) and radio "Utiliser une autre carte", which reveals fields "Numéro de carte" (auto-grouped by 4, 16 digits), "MM/AA" (auto slash), "Cryptogramme" (3), "Nom sur la carte" and the note "Paiement sécurisé : vos données de carte sont traitées par notre prestataire de paiement, jamais stockées par BoldUP." Checkbox "J'accepte la politique d'annulation et que ma carte soit débitée selon ses conditions." Footer button disabled as "Acceptez la politique d'annulation" until ticked, then "Confirmer et garantir la séance". Why it never shows: two elements share the id `payOverlay`; the code opens the first one (the "Moyens de paiement" sheet, which keeps `display:none`).

### 3.12 Overlay "Notifications" (bell) [LIVE]
Head: close X, "Notifications", "Tout marquer comme lu" (disabled when nothing is unread). Groups "Aujourd'hui" and "Plus tôt". Row: 38 px tinted icon square by type, bold title, grey detail, time, dark dot if unread; unread rows have a tinted background. Tapping marks it read, updates the bell dot and runs its action (5.10). An empty-state style exists but is never used.

### 3.13 Overlay "Messages" [LIVE]
- **List**: close X, "Messages". Row per conversation: gradient avatar with green online dot (always on), coach name, one-line preview (prefixed "Vous : " for own messages; "Envoyez un premier message" when empty), time, dark unread dot.
- **Thread**: back arrow, small avatar, coach name, green status text "Shop en ligne" (wrong label, should read as an online status). Bubbles: theirs grey left, mine dark right, each with a time. Input "Écrire un message…" (Enter sends) and round send button. Sending appends the message ("À l'instant"), shows three bouncing dots for 1.4 s, then a random canned reply. Opening a thread clears its unread flag.

### 3.14 Sheet "Mes informations" [BROKEN in part]
Groups and fields: "IDENTITÉ": "PRÉNOM" (Camille), "NOM" (Reynaud), "DATE DE NAISSANCE" (1998-03-15), "SEXE" single-select "Femme" (default) / "Homme" / "Autre". "CONTACT": "EMAIL" (camille.reynaud@gmail.com), "TÉLÉPHONE" (06 12 34 56 78). "CORPS": "TAILLE (cm)" 168 (100-250), "POIDS (kg)" 58 (30-300). "SPORT": "NIVEAU" single-select "Débutant" / "Intermédiaire" (default) / "Confirmé"; "OBJECTIF" multi-select "Perdre du poids" (default), "Prendre du muscle", "Cardio", "Flexibilité", "Bien-être", "Compétition"; "SÉANCES PAR SEMAINE" single-select "1", "2" (default), "3", "4", "5+". Button "Enregistrer": toast "Profil mis à jour" / "Vos informations ont été enregistrées", sheet closes (nothing saved). Footnote "Ces données sont privées et servent à personnaliser vos recommandations." Defects: the "OBJECTIF" and "SÉANCES PAR SEMAINE" buttons are written as JavaScript template code inside static HTML, so the page shows raw code and one button labelled `${o}` / `${n}`; a BMI calculator runs on open (labels "Insuffisance pondérale" < 18.5, "Poids normal" < 25, "Surpoids" < 30, "Obésité") but its two output elements do not exist, so it throws.

### 3.15 Sheet "Moyens de paiement" [LIVE, static]
Card row: dark-blue "VISA" chip, "Visa ····4471", "Expire 09/27", green pill "Principale". Dashed button "+ Ajouter une carte" (no handler). Note "Vos données bancaires sont sécurisées par Stripe. BoldUP ne stocke aucun numéro de carte."

### 3.16 Sheets "Notifications" (preferences), "Aide & support", "Partenaires exclusifs"
- **Preferences [BROKEN]**: five rows with a toggle: "Rappels de séance" / "30 min avant chaque séance" (on); "Messages" / "Nouveaux messages de vos coachs" (on); "Confirmations" / "Séance acceptée ou annulée" (on); "Promotions" / "Offres et nouveaux coachs près de chez vous" (off); "Newsletter" / "Conseils sport et bien-être" (off). The toggle element has no CSS, so it is invisible.
- **Help [LIVE]**: four Q&A: "Comment réserver une séance ?" / "Recherchez un coach, choisissez un créneau et confirmez. Le paiement se fait en fin de séance."; "Comment annuler ?" / "Annulez depuis "Réservations" jusqu'à l'heure limite fixée par le coach sans frais."; "Que se passe-t-il si le coach annule ?" / "Vous êtes remboursé intégralement et notifié immédiatement."; "Comment contacter un coach ?" / "Via la messagerie intégrée, accessible depuis son profil ou vos réservations." Button "Contacter le support": toast "Support" / "Un conseiller vous répondra sous 24h".
- **Partners [DORMANT]**: title "Partenaires exclusifs", 2-column grid of deal cards: coloured 2-letter logo, name, green "-15% sur l'abonnement", button "Activer", which flips the card to a fake QR pattern with "Présentez ce code en caisse" and "Valable jusqu'à minuit". Nothing opens this sheet.
- Sheet behaviour: opened by setting `display:flex` on a white full-height overlay with the panel pinned to the bottom (max 80 % height, 90vh for "Mes informations"); no dimmed scrim, no slide animation; closed by the X.

### 3.17 Dormant UI worth rebuilding (coded, never shown)
- **Booking cards** (`upcomingHTML` / `pastHTML`): date block ("18" / "Août"), coach name, "{activité} · {heure} · {lieu}", status pill "Confirmé" / "Empreinte demandée" (lime) / "Garantie", or "Terminée" (grey) for past. With a pending request: line "{Prénom} vous demande une empreinte bancaire pour garantir cette séance. Aucun débit maintenant." and dark button "Garantir ma séance" (opens 3.11). Guaranteed: "Voir la garantie" -> toast "Garantie par carte" / policy. No request: "Détails" -> toast "Sans empreinte bancaire" / "Votre coach n'a pas demandé de garantie pour cette séance". Every upcoming card: red "Annuler" -> toast "Séance annulée" / "Annulation gratuite : aucun débit sur votre carte". Static upcoming card "Sophie Marchand", "Yoga · 8h30 · Parc de Belleville", 21 Août, "Itinéraire" -> toast "Itinéraire" / "Ouverture du plan vers Parc de Belleville". Past card "Karim Belkacem", "Boxe · 19h00 · Ring Club Bastille", 02 Août: "Laisser un avis" -> toast "Merci !" / "Avis 5★ envoyé à Karim"; "Réserver à nouveau" -> coach profile.
- **Home coach cards**: compact card (avatar with tick, name, speciality, "★ 4.9 • 0.8 km", price) and promo card (lime flag with the offer, struck-through price next to the promo price), plus CSS for two auto-scrolling marquees (recommended coaches, partner schools) and a `showPromoResults()` shortcut.
- **Older hand-drawn map**: percent-positioned pins for gyms, shops and schools, a "me" dot with a compass vision cone, filter chips, a bottom sheet list, and an "online shops" mode ("Shops en ligne" / "Pas d'adresse physique : commandez depuis chez vous, avec livraison à domicile.", cards with button "Visiter" -> toast "{nom}" / "Ouverture du site (démo)"). Locate toast: "Vous êtes ici" / "Vous regardez vers le {nord…nord-ouest} · boussole du téléphone" or "· direction simulée (démo)".
- **Unused filter dimensions** in state: distance, rating, diploma, travel mode; day and time-of-day pickers for search (labels "Aujourd'hui · sam. 7", "Demain · dim. 8", "Lun. 9"…"Ven. 13"; "Matin / avant 12h", "Midi / 12h – 14h", "Après-midi / 14h – 18h", "Soir / après 18h").

## 4. Flows

1. **Launch**: splash -> "Continuer →" -> Accueil (steps and kcal count up, weather pill appears if the network answers).
2. **Find a coach**: tap search bar -> set any of discipline (+ speciality), departments, formats, price mode and maximum, promo toggle -> meter and CTA count update live -> "Voir N coachs" -> results sorted by distance -> tap a card -> coach profile. Back from results returns to the criteria; "Tout effacer" resets everything, including any school filter.
3. **Filters shortcut**: home filter button -> "Filtres" (zone, format, price) -> badge on the button shows the active count -> the CTA only closes. To see coaches the user must then open search (same state).
4. **Discipline groups**: tile "Sports de contact" or "Sports de balle" -> picker -> choose (bounce) -> back on search with the tile renamed and specialities listed.
5. **School filter**: coach profile -> "Formation" row -> profile closes, Accueil shown, toast; the filter then silently restricts search results (its chip is hidden) until "Tout effacer".
6. **Booking**: coach profile -> pick a day pill (resets the slot) -> pick a free slot -> "Réserver la séance". Without a slot: toast "Choisissez un créneau" / "Sélectionnez d'abord un horaire disponible". Success: a booking record is created with guarantee state `none`, profile closes, toast "Séance réservée" / "Aucune carte demandée. {Prénom} peut vous demander une empreinte bancaire s'il le souhaite.", app jumps to Agenda, day view. No payment step, no confirmation screen. The new booking is not drawn in the agenda.
7. **Card imprint (guarantee)** as designed: coach requests it -> notification "Léa Fontaine demande une empreinte bancaire" or button "Garantir ma séance" -> screen 3.11 -> choose saved or new card -> tick the policy box -> "Confirmer et garantir la séance". Errors: toast "Un dernier point" / "Acceptez la politique d'annulation pour continuer"; toast "Carte incomplète" / "Vérifiez le numéro, la date, le cryptogramme et le nom" (needs 16 digits, MM/AA, 3-digit code, a name). Success: booking state `ok`, toast "Séance garantie" / "{Coach} · {date · heure} · aucun débit pour le moment", jump to Agenda day view. Today only the notification entry point exists and the screen stays invisible.
8. **Cancel / review / rebook / directions**: only in the dormant booking cards (toasts listed in 3.17); cancelling does not remove anything.
9. **Messaging**: home bubble -> list -> thread -> type + Enter or send -> typing dots -> auto-reply. Or coach profile footer bubble -> thread with that coach (created empty if new). Or notification "Karim Belkacem vous a répondu".
10. **Notifications**: bell -> tap a row (marks read, runs its action) or "Tout marquer comme lu" -> bell dot disappears when none is unread.
11. **Events**: tap a card -> external registration site in a new tab.
12. **Activity**: header pills on Accueil; Agenda -> "Activité" for the 7-day chart and list; Agenda -> "Jour" shows that day's activity card.
13. **Agenda browsing**: week grid -> tap a day or a block -> day view -> arrows; month grid -> tap 9-15.
14. **Map**: Carte tab (map initialises on first visit) -> toggle categories -> tap a marker for a popup -> locate button recentres on the user at zoom 15 and opens "Vous êtes ici".
15. **Profile**: edit "Mes informations" -> "Enregistrer" (toast only); view the saved card; preferences; help -> "Contacter le support"; "Devenir coach"; "Se déconnecter".

## 5. Data

### 5.1 Disciplines and tiles
Main tiles (key, label, tint, icon): `muscu` "Musculation" `#EEF1F4` tilted dark dumbbell · `fitness` "Fitness" `#FDEFE6` orange kettlebell · `crossfit` "CrossFit" `#FCEAEA` barbell with red plates · `yogapilates` "Yoga" `#E1F5EE` green lotus figure · `danse` "Danse" `#FDE8F0` pink ballet slipper · `contact` "Sports de contact" `#F0EAF7` white kimono with black belt (group) · `natation` "Natation" `#E3F4F6` blue goggles over a wave · `running` "Running" `#F3FCDB` navy running shoe · `balle` "Sports de balle" `#F3F8DF` three balls (group, dashed tile).
- **Sports de contact** (13; fighter figures with lime heads): "Boxe anglaise" (`boxemma`, 4 coaches), "Boxe thaï", "Muay Thai", "Kickboxing", "MMA", "Jiu-jitsu brésilien", "Judo" (1 coach), "Karaté", "Taekwondo", "Krav Maga", "Lutte", "Sambo", "Capoeira"; all others show "Bientôt".
- **Sports de balle** (10): "Tennis" (1), "Padel" (1), "Football" (1), "Basketball" (1), "Handball", "Volleyball", "Rugby", "Badminton", "Squash", "Tennis de table" ("Bientôt").
- Coaches per main tile: Musculation 4, Fitness 4, CrossFit 1, Yoga 4, Danse 2, Natation 2, Running 2. Tags `escalade`, `cyclisme`, `sante`, `mental` (coaches 29-32) have no tile.
- **Specialities shown per discipline**: Musculation: Perte de poids, Remise en forme, Force athlétique, Prise de masse, Cross training · Fitness: HIIT, Cardio training, Circuit training, Rééquilibrage, Reprise douce, Cardio · CrossFit: CrossFit, Haltérophilie · Yoga: Hatha, Yin, Vinyasa, Méditation, Pilates tapis, Pilates reformer, Posture et dos · Danse: Danse fitness, Zumba, Hip-hop · Natation: Aquagym, Technique de nage, Perfectionnement, Triathlon · Running: Trail, Marathon, Débutant, 10 km, Semi-marathon · Boxe anglaise: Boxe anglaise, Cardio boxe, Boxe féminine, Boxe thaï, Kickboxing, Krav maga, Self-défense · Judo: Judo, Self-défense · Tennis: Technique, Match · Padel: Débutants, Perfectionnement · Football: Gardien de but, Technique individuelle · Basketball: Dribble, Tir.
- Unused extra icons: red boxing glove, purple Pilates ball, green scale ("perte"), orange shopping bag, grey three-dot circle. Icon SVG sources: lines 2589-2626 of the prototype.

### 5.2 Coaches: identity (32)
| id | Name (init) | Speciality line | Tag | Diploma | ★ (avis) | Price | Dist | Bio |
|---|---|---|---|---|---|---|---|---|
| 1 | Léa Fontaine (LF) | Musculation · Perte de poids | muscu | BPJEPS | 4.9 (132) | 45€ | 0.8 km | Coach BPJEPS depuis 7 ans, spécialisée en remise en forme et musculation fonctionnelle. Programmes sur mesure, suivi nutritionnel inclus. |
| 2 | Karim Belkacem (KB) | Boxe · Cardio training | boxemma | DEJEPS | 4.8 (98) | 50€ | 1.4 km | Ancien compétiteur, DEJEPS boxe anglaise. Séances intenses orientées cardio et défense, du débutant au confirmé. |
| 3 | Sophie Marchand (SM) | Yoga · Pilates | yogapilates | BPJEPS | 5.0 (76) | 40€ | 0.5 km | Professeure certifiée, approche douce et posturale. Idéale pour la récupération, la mobilité et la gestion du stress. |
| 4 | Thomas Dubreuil (TD) | Running · Trail | running | STAPS | 4.7 (64) | 42€ | 2.1 km | Diplômé STAPS, prépare des coureurs du 10km au marathon. Plans d'entraînement personnalisés et analyse de foulée. |
| 5 | Emma Laurent (EL) | Natation · Aquagym | natation | BPJEPS | 4.9 (53) | 48€ | 1.9 km | Maître-nageuse BPJEPS AAN, spécialiste technique de nage et perfectionnement pour tous niveaux. |
| 6 | Yanis Traoré (YT) | Musculation · Force athlétique | muscu | DEJEPS | 4.8 (141) | 55€ | 1.1 km | DEJEPS musculation, ex-athlète de force. Programmes prise de masse et powerlifting encadrés avec rigueur. |
| 7 | Camille Roux (CR) | Yoga · Vinyasa | yogapilates | BPJEPS | 4.9 (61) | 38€ | 1.6 km | Professeure de yoga certifiée, séances dynamiques et respiration. Cours individuels et petits groupes, en studio ou à domicile. |
| 8 | Nassim Haddad (NH) | Running · Semi-marathon | running | STAPS | 4.8 (47) | 40€ | 0.9 km | Entraîneur running, préparation 10 km et semi-marathon. Plans personnalisés et séances de fractionné en groupe. |
| 9 | Inès Moreau (IM) | Boxe · Boxe féminine | boxemma | DEJEPS | 4.9 (72) | 48€ | 2.3 km | Ancienne compétitrice, DEJEPS boxe. Technique, cardio et confiance en soi, dans une ambiance bienveillante. |
| 10 | Paul Girard (PG) | Natation · Perfectionnement | natation | BPJEPS AAN | 4.7 (39) | 46€ | 2.8 km | Maître-nageur, spécialiste du crawl et de la respiration. Pour les adultes qui veulent nager mieux et plus longtemps. |
| 11 | Maëlle Faure (MF) | Musculation · Remise en forme | muscu | BPJEPS | 4.8 (55) | 42€ | 1.8 km | Coach de remise en forme, programmes progressifs pour reprendre le sport en douceur, avec suivi à chaque séance. |
| 12 | Rayan Cherif (RC) | Musculation · Cross training | muscu | DEJEPS | 4.7 (83) | 50€ (hidden) | 2.5 km | Coach cross training et préparation physique. Séances intenses, adaptées au niveau de chacun, en salle ou en extérieur. |
| 13 | Samir Benali (SB) | Boxe · Boxe thaï | boxemma | DEJEPS | 4.8 (64) | 52€ | 3.1 km | Combattant et entraîneur de boxe thaï et de kickboxing. Technique, condition physique et sparring encadré. |
| 14 | Lola Martin (LM) | Pilates · Reformer et tapis | yogapilates | BPJEPS | 4.9 (58) | 44€ | 1.2 km | Instructrice de Pilates sur tapis et sur reformer. Renforcement profond, posture et souplesse, pour tous les niveaux. |
| 15 | Hugo Lambert (HL) | Pilates · Dos et posture | yogapilates | BPJEPS | 4.8 (36) | 42€ | 2.0 km | Spécialisé dans le mal de dos et la posture : séances douces, progressives, pour les sédentaires et les sportifs. |
| 16 | Jade Robin (JR) | Fitness · HIIT et cardio | fitness | BPJEPS | 4.8 (70) | 40€ | 1.4 km | Coach fitness, séances HIIT et cardio courtes et intenses. Idéal pour brûler des calories sans y passer la journée. |
| 17 | Karl Dumas (KD) | Fitness · Circuit training | fitness | STAPS | 4.7 (44) | 38€ | 2.6 km | Circuits training en petit groupe ou en individuel, en salle, en extérieur ou chez vous. |
| 18 | Aïcha Benali (AB) | Danse · Danse fitness | danse | BPJEPS | 4.9 (81) | 35€ | 1.9 km | Professeure de danse fitness et de Zumba : de la bonne humeur, du cardio et zéro prise de tête. |
| 19 | Léo Marchetti (LM) | Danse · Hip-hop | danse | DE danse | 4.7 (52) | 36€ (hidden) | 3.4 km | Danseur et chorégraphe hip-hop. Cours individuels et ateliers pour débutants comme pour confirmés. |
| 20 | Mathis Perrin (MP) | Arts martiaux · Krav maga | boxemma | DEJEPS | 4.8 (59) | 48€ | 2.2 km | Instructeur de krav maga et de self-défense : réflexes, confiance en soi et condition physique. |
| 21 | Sarah Kone (SK) | Arts martiaux · Judo | judo | BPJEPS | 4.7 (41) | 45€ | 1.7 km | Ceinture noire de judo. Judo, self-défense et préparation physique pour adultes et adolescents. |
| 22 | Chloé Bernard (CB) | Perte de poids · Rééquilibrage | fitness | BPJEPS | 4.8 (49) | 40€ | 1.3 km | Coach en perte de poids : rééquilibrage alimentaire simple et reprise du sport en douceur, sans régime extrême. |
| 23 | Dylan Roux (DR) | Perte de poids · Cardio et circuit | fitness | STAPS | 4.7 (37) | 38€ | 2.7 km | Séances de cardio et de circuit training pour brûler des calories, avec un suivi hebdomadaire. |
| 24 | Antoine Leclerc (AL) | CrossFit · Haltérophilie | crossfit | DEJEPS | 4.8 (62) | 50€ | 2.0 km | Coach CrossFit et haltérophilie : technique des mouvements, intensité adaptée et progression mesurée. |
| 25 | Julien Marchand (JM) | Tennis · Technique et match | tennis | DE tennis | 4.9 (44) | 55€ | 3.2 km | Professeur de tennis diplômé : technique, tactique et préparation au match, pour tous les niveaux. |
| 26 | Sofia Rodriguez (SR) | Padel · Débutants et loisir | padel | BPJEPS | 4.8 (31) | 45€ | 2.4 km | Coach de padel : initiation, jeu à quatre et perfectionnement dans une ambiance conviviale. |
| 27 | Karim Diallo (KD) | Football · Gardien de but | football | BMF | 4.7 (28) | 40€ | 1.9 km | Entraîneur de gardiens de but et de technique individuelle, pour jeunes et adultes. |
| 28 | Ethan Moulin (EM) | Basketball · Dribble et tir | basketball | BPJEPS | 4.7 (25) | 38€ | 2.6 km | Coach de basket : dribble, tir et lecture de jeu, en séance individuelle ou à deux. |
| 29 | Lucas Petit (LP) | Escalade · Bloc et initiation | escalade | BPJEPS | 4.8 (33) | 42€ | 3.0 km | Moniteur d'escalade en salle : initiation, bloc et progression technique en sécurité. |
| 30 | Manon Girard (MG) | Cyclisme · Route et cardio indoor | cyclisme | BPJEPS | 4.7 (29) | 40€ | 2.2 km | Entraîneuse de cyclisme : préparation sur route, sorties encadrées et séances de cardio indoor. |
| 31 | Clément Roy (CR) | Sport-santé · Activité adaptée | sante | STAPS | 4.9 (57) | 45€ | 1.5 km | Enseignant en activité physique adaptée : reprise après une pause, douleurs chroniques, sédentarité. |
| 32 | Rémi Vidal (RV) | Préparation mentale · Sportifs | mental | DU prépa mentale | 4.8 (24) | 60€ | 3.5 km | Préparateur mental : gestion du stress, concentration et confiance avant les compétitions. |

### 5.3 Coaches: logistics and offers
Travel: C = "Voiture", T = "Transports en commun". Formats: S salle, D domicile, V visio, E entreprise. Abo = monthly subscription in €/month. Policy blank = default (24 h, 100 %).
| id | School | Travel | Zone · rayon | Dept | Formats | Abo | Promo label | Policy | Instagram / TikTok / YouTube |
|---|---|---|---|---|---|---|---|---|---|
| 1 | s1 | C | Paris 11e · 12e · 20e · 5 km | 75 | S D E | 149 | 1re séance à 20 € | | @lea.fontaine.coach / @leacoach / Léa Fontaine Coaching |
| 2 | s2 | T | Val-de-Marne (94) · 8 km | 94 | S V | | | | @karim.boxe / @karimbelkacem / - |
| 3 | s1 | T C | Paris 5e · 6e · 13e · 6 km | 75 | S D V E | 99 | -20 % sur le pack de 5 | 12 h, 100 % | @sophie.yoga.paris / - / Sophie Marchand Yoga |
| 4 | s3 | C | Vincennes · Saint-Mandé · Fontenay · 10 km | 94 | S | 89 | 1re séance à 20 € | | @thomas.runs / @tdubreuil / Thomas Dubreuil Running |
| 5 | s4 | C | Essonne (91) · 12 km | 91 | D V | 129 | Abonnement mensuel -15 % | | @emma.swims / - / - |
| 6 | s2 | T C | Créteil · Maisons-Alfort · Alfortville · 7 km | 94 | S D | 189 | 2e séance offerte | 48 h, 50 % | @yanis.force / @yanistraore / Yanis Traoré Force |
| 7 | s1 | T | Paris 10e · 11e · 19e · 5 km | 75 | V E | 89 | 1re séance à 20 € | | @camille.yoga / - / - |
| 8 | s3 | T C | Vincennes · Nogent · Fontenay · 8 km | 94 | S D | | | | @nassim.runs / @nassimrun / - |
| 9 | s2 | C | Val-de-Marne (94) · 10 km | 94 | S | 159 | -10 % à deux (duo) | 12 h, 50 % | @ines.boxe / @inesboxe / - |
| 10 | s4 | C | Essonne · Val-de-Marne sud · 12 km | 91, 94 | S V E | | | | @paul.swim / - / Paul Girard Natation |
| 11 | s1 | T | Paris 12e · 13e · 4 km | 75 | D V | 119 | Abonnement mensuel -20 % | | @maelle.coach / - / - |
| 12 | s3 | C | Vincennes · Montreuil · Bagnolet · 9 km | 94, 93 | S D E | 249 | | | @rayan.crosstraining / @rayancherif / Rayan Cherif Training |
| 13 | s2 | C | Créteil · Choisy · Vitry · 10 km | 94 | S | | | | @samir.thai / - / - |
| 14 | s1 | T | Paris 11e · 12e · 20e · 5 km | 75 | V E | 139 | 1re séance à 20 € | | @lola.pilates / - / - |
| 15 | s2 | T C | Val-de-Marne (94) · 8 km | 94 | S D V | | | | @hugo.posture / - / - |
| 16 | s1 | T | Paris 10e · 11e · 5 km | 75 | S | 179 | -15 % sur le pack de 10 | | @jade.hiit / @jadefit / - |
| 17 | s3 | C | Vincennes · Saint-Mandé · 7 km | 94 | D | | | | @karl.circuit / - / - |
| 18 | s2 | T | Créteil · Maisons-Alfort · 6 km | 94 | S V | 79 | 1re séance à 15 € | 24 h, 50 % | @aicha.dance / @aichadance / - |
| 19 | s3 | T | Vincennes · Montreuil · 8 km | 94, 93 | S D E | | | | @leo.hiphop / @leomarchetti / Léo Marchetti Dance |
| 20 | s2 | C | Val-de-Marne (94) · 10 km | 94 | V | 199 | 1re séance à 25 € | | @mathis.kravmaga / - / - |
| 21 | s1 | T C | Paris 12e · 13e · 6 km | 75 | S D | 149 | | | @sarah.judo / - / - |
| 22 | s1 | T | Paris 11e · 12e · 5 km | 75 | S | 129 | -15 % sur le pack de 10 | | @chloe.coach / - / - |
| 23 | s3 | C | Vincennes · Fontenay · 8 km | 94 | D V E | | | | @dylan.fit / - / - |
| 24 | s2 | C | Val-de-Marne (94) · 10 km | 94 | S D | 169 | | | @antoine.wod / @antoinewod / - |
| 25 | s4 | C | Hauts-de-Seine (92) · 12 km | 92 | S | 220 | Cours d'essai à 25 € | | @julien.tennis / - / - |
| 26 | s2 | C | Val-de-Marne (94) · 10 km | 94 | V | 109 | 1re séance à 20 € | | @sofia.padel / @sofiapadel / - |
| 27 | s3 | T C | Val-de-Marne (94) · 8 km | 94 | S D E | | | | @karim.gk / - / - |
| 28 | s2 | T | Montreuil · Créteil · 7 km | 93, 94 | S | 99 | | | @ethan.hoops / - / - |
| 29 | s1 | T | Paris 11e · 20e · 6 km | 75 | D V | 129 | | | @lucas.bloc / - / - |
| 30 | s3 | C | Val-de-Marne (94) · 10 km | 94 | S | | | | @manon.velo / - / - |
| 31 | s2 | T C | Paris 12e · Val-de-Marne · 8 km | 75, 94 | S V E | 99 | 1re séance à 25 € | | @clement.apa / - / - |
| 32 | s1 | T | Paris 10e · 11e · 5 km | 75 | S D | | | | @remi.mental / - / - |

Specialities per coach (`coachSub`): 1 Perte de poids, Remise en forme · 2 Boxe anglaise, Cardio boxe · 3 Hatha, Yin · 4 Trail, Marathon · 5 Aquagym, Technique de nage · 6 Force athlétique, Prise de masse · 7 Vinyasa, Méditation · 8 Débutant, 10 km, Semi-marathon · 9 Boxe anglaise, Boxe féminine · 10 Perfectionnement, Triathlon · 11 Remise en forme, Perte de poids · 12 Cross training, Prise de masse · 13 Boxe thaï, Kickboxing · 14 Pilates tapis, Pilates reformer · 15 Pilates tapis, Posture et dos · 16 HIIT, Cardio training · 17 Circuit training, Cardio training · 18 Danse fitness, Zumba · 19 Hip-hop, Danse fitness · 20 Krav maga, Self-défense · 21 Judo, Self-défense · 22 Rééquilibrage, Reprise douce · 23 Cardio, Circuit training · 24 CrossFit, Haltérophilie · 25 Technique, Match · 26 Débutants, Perfectionnement · 27 Gardien de but, Technique individuelle · 28 Dribble, Tir · 29 Bloc, Initiation · 30 Route, Cardio indoor · 31 Activité adaptée, Reprise douce · 32 Gestion du stress, Concentration.

### 5.4 Promotions (kind, promo price, note)
- `first` ("1re séance à 20 €": coaches 1, 4, 7, 14, 26 · "à 15 €": 18 · "à 25 €": 20, 31 · "Cours d'essai à 25 €": 25): "Valable pour votre première séance avec ce coach."
- `pack` ("-20 % sur le pack de 5": 3 · "-15 % sur le pack de 10": 16, 22): "Valable à l'achat d'un pack de 5 séances." / "…de 10 séances."
- `abo` ("Abonnement mensuel -15 %": 5 · "-20 %": 11): "Valable pour un abonnement mensuel."
- `second` ("2e séance offerte": 6): "Offerte à l'achat de votre première séance." · `duo` ("-10 % à deux (duo)": 9): "Valable pour deux personnes qui réservent ensemble."

### 5.5 Schools ("Écoles partenaires", fictitious)
s1 "Académie du Coach Paris" (AC, Paris 11e) · s2 "Institut Forme & Sport IDF" (IF, Créteil) · s3 "École du Sport Vincennes" (EV, Vincennes) · s4 "Campus Coaching Évry" (CE, Évry). Old-map positions and distances: s1 1.4 km, s2 2.1 km, s3 2.9 km, s4 3.4 km; subtitle "École de formation · {ville} · N coach(s) sur BoldUP".

### 5.6 Availability
- **Coach profile**: days "Sam 7", "Dim 8", "Lun 9", "Mar 10", "Mer 11"; six fixed slots; full slots = 2nd and 5th when `(dayIndex + coachId) % 3 == 0`, otherwise the 3rd.
- **Search results**: 7 days (short labels "Auj.", "Dem.", "Lun.", "Mar.", "Mer.", "Jeu.", "Ven."). Per coach and day `d`: `n = 2 + (id*3 + d) % 3` candidates; hour = `[7,8,9,10,12,13,17,18,19,20][(id*5 + d*3 + k*4) % 10]`, plus 30 min when `(id + d + k)` is odd; today keeps only slots from 17h; coach 1 skips hours already taken (`{2:[9,14,18], 3:[15], 4:[11], 5:[13], 6:[17]}`); duplicates removed, sorted. Format "18h00" / "18h30".

### 5.7 Bookings, agenda, activity
- Seed booking: Léa Fontaine, "Musculation", 18 Août, 18h00, "Studio Nation", guarantee `asked`, "Jeu. 18 août · 18h00".
- Agenda week plan (start, coach, activity, place, minutes): Mar 10: 10:00 Léa Fontaine, HIIT, Salle CrossFit Nation, 55 · Jeu 12: 09:00 Sophie Marchand, Yoga, Parc de Vincennes, 60; 14:30 Léa Fontaine, Cardio, À domicile, 45 · Sam 14: 11:00 Karim Diallo, Natation, Piscine Municipale, 50.
- Activity (date, steps, kcal, active min, session): "Aujourd'hui" Dim 15: 6842, 312, 48 · "Hier" Sam 14: 9124, 421, 62, "Yoga · Sophie Marchand" · "Ven 13 nov.": 4320, 198, 31 · "Jeu 12 nov.": 11250, 534, 74, "HIIT · Léa Fontaine" · "Mer 11 nov.": 3800, 175, 22 · "Mar 10 nov.": 7640, 348, 51 · "Lun 9 nov.": 8900, 410, 67, "Natation · Karim Diallo".
- Profile numbers: 27 sessions, 4 favourite coaches, 168 € saved, status Argent, 64 % towards Or (8 sessions left).

### 5.8 Map places
- **Live Leaflet spots** (centre and user position: Saint-Maur, 48.7994, 2.4927):

| Kind | Label | Lat | Lng | Extra |
|---|---|---|---|---|
| coach | "Léo M. · boxe" (LM) | 48.8012 | 2.4885 | promo flag "-20%" |
| coach | "Sarah A. · yoga" (SA) | 48.7972 | 2.4968 | |
| coach | "Nadia K. · running" (NK) | 48.7941 | 2.4905 | |
| coach | "Thomas D. · prépa physique" (TD) | 48.8028 | 2.4958 | |
| salle | "Basic-Fit · -15%" | 48.8036 | 2.4870 | dumbbell glyph |
| salle | "Fitness Park · -20%" | 48.7958 | 2.4852 | dumbbell glyph |
| shop | "Decathlon" | 48.8002 | 2.5005 | bag glyph |

- **Old-map places [DORMANT]** (the only partner / non-partner wording in the file):

| Type | Name | Subtitle | Status | Dist |
|---|---|---|---|---|
| salle | Basic-Fit Nation | Salle partenaire · -15% · 8 rue Victor Hugo | partner | 0.6 km |
| salle | Fitness Park Voltaire | Salle partenaire · -20% · 3 bd Voltaire | partner | 1.2 km |
| salle | Studio Pilates République | Studio indépendant · 21 av. de la République | non-partner | 1.5 km |
| salle | Boxing Club Nation | Club de boxe · 12 rue de Charonne | non-partner | 1.9 km |
| shop | Running Store Bastille | Boutique running · 9 rue de la Roquette | non-partner | 1.8 km |
| shop | Decathlon Bastille | Boutique · -12% · 4 rue de Lyon | discount | 1.7 km |
| shop | Sport 2000 République | Boutique · -18% · 15 rue Oberkampf | discount | 2.0 km |

Type labels: "Salle", "Boutique", "École de formation", "Shop en ligne", fallback "Lieu". No online shop records and no street-workout places exist anywhere in the file.
- **Partner deals [DORMANT]** (name, offer, logo colour, code): Basic-Fit "-15% sur l'abonnement" `#111827` BF · Fitness Park "-20% sur l'inscription" `#1A8A5A` FP · Decathlon "-12% tout le magasin" `#0072CE` DK · Sport 2000 "-18% Nike / Adidas" `#E24B4A` S2 · MyProtein "-25% avec code promo" `#1D1D1D` MP · Keep Cool "-10% sur la mensualité" `#C2F53F` KC.

### 5.9 Events (static)
| Emoji | Tag | Date | Name | Place | Link |
|---|---|---|---|---|---|
| 🏋️ | Fonctionnel | 15 mars | Hyrox Paris | Paris Expo · Porte de Versailles | https://france.hyrox.com |
| 🏃 | Course | 12 avril | Marathon de Paris | Départ Champs-Élysées | https://www.schneiderelectricparismarathon.com |
| 🧗 | Obstacles | 24 mai | Spartan Race Île-de-France | Jablines · Seine-et-Marne (77) | https://fr.spartan.com/fr/races/paris |
| 🏊 | Triathlon | 28 juin | Triathlon de Paris | Bois de Vincennes | https://www.garmintriathlondeparis.com |
| 👟 | 10 km | 14 sept | La Parisienne | Pont d'Iéna · Tour Eiffel | https://www.laparisienne.net |

### 5.10 Notifications
| # | Type | Title | Detail | Time | Group | Unread | Action |
|---|---|---|---|---|---|---|---|
| 1 | alert | Léa Fontaine demande une empreinte bancaire | Pour garantir votre séance de jeudi 18h00 · aucun débit | 10:24 | Aujourd'hui | yes | guarantee screen for Léa's pending booking, else Agenda |
| 2 | message | Karim Belkacem vous a répondu | Avec plaisir, à bientôt 👊 | 09:10 | Aujourd'hui | yes | thread with coach 2 |
| 3 | reminder | Rappel : séance demain | Sophie Marchand · yoga · 8h30 au parc | 08:00 | Aujourd'hui | yes | Agenda |
| 4 | offer | Nouvelle remise : -15 % | Basic-Fit Nation · à activer avec votre QR code | Hier | Plus tôt | yes | Profil |
| 5 | review | Donnez votre avis | Comment s'est passée votre séance avec Karim ? | Hier | Plus tôt | no | Agenda |
| 6 | offer | Plus que 8 séances pour le statut Or | Vous êtes au statut Argent | Lun. | Plus tôt | no | Profil |
| 7 | request | De nouveaux créneaux sont ouverts | Maëlle Faure a ajouté des séances cette semaine | Lun. | Plus tôt | no | coach 11 profile |

Icon styles (background, colour, glyph): booking `#E7F6EF` `#1A8A5A` tick · message `#EEF1F4` `#111827` bubble · offer `#F3FCDB` `#4E6A00` percent · reminder `#EEF1F5` `#44546A` clock · review `#F3FCDB` `#4E6A00` star · request `#EEF1F4` `#111827` calendar-plus · money `#E7F6EF` `#1A8A5A` euro · alert `#FCEAEA` `#E24B4A` shield-warning (booking and money unused).

### 5.11 Messages
- Coach 1 (2 unread): "Bonjour Camille ! On garde notre séance de jeudi 18h ?" 10:24; "N'oubliez pas votre tapis 🙂" 10:25.
- Coach 2: me "Merci pour la séance d'hier, j'ai bien senti les épaules !" Hier; them "Avec plaisir, à bientôt 👊" Hier.
- Coach 3 (1 unread): "Petit rappel : cours de yoga demain 8h30 au parc 🧘" 09:10.
- Auto-replies: "Bien reçu, je vous confirme ça 👍" · "Parfait, à très vite !" · "Merci pour votre message, je regarde mon agenda et je reviens vers vous." · "Avec plaisir ! On se voit à la séance."

### 5.12 Weather
Open-Meteo `https://api.open-meteo.com/v1/forecast` (latitude 48.858, longitude 2.370 = Paris 11e, `current=temperature_2m,weathercode`, timezone Europe/Paris), at load and every 10 minutes; silent on failure. Display "{emoji} {rounded temp}°". Codes: 0 ☀️ Ensoleillé (sun) · 1 🌤 Peu nuageux (sun) · 2 ⛅ Nuageux · 3 ☁️ Couvert · 45, 48 🌫 Brouillard (fog) · 51, 53 🌦 Bruine, 55 🌧 Bruine forte, 61, 63 🌧 Pluie, 65 🌧 Pluie forte, 80 🌦 / 81 🌧 Averses (rain) · 71 🌨 / 73 ❄️ Neige, 75 ❄️ Neige forte (snow) · 82 ⛈ Averses fortes, 95 ⛈ Orage, 96 ⛈ Orage avec grêle, 99 ⛈ Orage violent (storm) · unknown 🌡. Labels are defined but never shown.

## 6. Business rules and vocabulary

- **No commission on the session price**: "Tarif séance · sans commission BoldUP".
- **No payment at booking**: "Aucune carte à la réservation." Booking toast: "Aucune carte demandée. {Prénom} peut vous demander une empreinte bancaire s'il le souhaite."
- **Card imprint on the coach's request** ("Empreinte bancaire à la demande du coach"): states `none` -> `asked` -> `ok`, shown as "Confirmé", "Empreinte demandée", "Garantie". "Aucun paiement maintenant"; "Vous ne payez qu'après la séance, ou si vous annulez trop tard ou ne venez pas."; "aucun débit pour le moment". Consent wording: "J'accepte la politique d'annulation et que ma carte soit débitée selon ses conditions."
- **Cancellation policy per coach**: "Annulation gratuite jusqu'à {h} h avant la séance. Ensuite, ou en cas d'absence, {fee} % de la séance est prélevé." Default 24 h and 100 %; overrides: coach 3 = 12 h / 100 %, coach 6 = 48 h / 50 %, coach 9 = 12 h / 50 %, coach 18 = 24 h / 50 %. Cancel toast: "Annulation gratuite : aucun débit sur votre carte".
- **Pricing**: per session ("/séance", 35-60 €) and optional monthly subscription (79-249 €/month, 21 coaches). Filter steps per session 20, 30, 40, 50, 60, 70, 80, 100, 120, 150, 200 €; per month 50, 100, 150, 200, 300, 400, 500, 600, 700, 850, 1000 €; the last step means "Tous les prix". Subscription mode lists only coaches offering one. Coaches may hide their price ("Prix sur demande", "Sur demande", "Prix à définir avec le coach", "Prix à régler avec le coach"; coaches 12 and 19) and are then excluded as soon as a maximum price is set.
- **Promotions**: five kinds (first session at a fixed price, pack discount, subscription discount, second session free, duo discount). Only `first` carries a numeric price, shown next to the struck-through regular price.
- **Verification and badges**: green tick on every avatar; "Diplôme vérifié"; the diploma itself (BPJEPS, BPJEPS AAN, DEJEPS, STAPS, DE danse, DE tennis, BMF, DU prépa mentale); "🏆 Top Coach" (no rule, shown to all). Becoming a coach requires sending documents: "Envoyez vos documents pour ouvrir votre espace coach".
- **Schools**: each coach is attached to a training school ("École de formation"); schools are called partners; one tap lists that school's coaches.
- **Course formats**: "En salle", "À domicile", "En visio", "Entreprise". **Travel**: "Voiture", "Transports en commun", with an intervention zone and a radius (4-12 km). **Territory**: Île-de-France, 8 departments.
- **Partners vs non-partners** (old map and deals only): partners are labelled "Salle partenaire" with a member discount (-10 % to -25 %) redeemed by QR code "Présentez ce code en caisse", "Valable jusqu'à minuit"; non-partners are plain listings ("Studio indépendant", "Club de boxe", "Boutique running") with no discount.
- **Loyalty**: "Statut BoldUP" tiers by number of sessions (Argent -> Or), "remises jusqu'à -25%", running total "Économisés".
- **Payments and privacy**: "Vos données bancaires sont sécurisées par Stripe. BoldUP ne stocke aucun numéro de carte."; "…traitées par notre prestataire de paiement, jamais stockées par BoldUP."; profile data "privées et servent à personnaliser vos recommandations".
- **Help-centre rules**: payment at the end of the session; free cancellation until the coach's deadline; if the coach cancels "Vous êtes remboursé intégralement et notifié immédiatement"; support answers "sous 24h"; session reminders "30 min avant chaque séance".
- **Disciplines without coaches** are advertised as "Bientôt".

## 7. Map

- **Engine**: Leaflet 1.9.4 embedded in the file. **Tiles**: OpenStreetMap standard raster `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`, attribution "© OpenStreetMap". Created lazily on first visit to the tab; centre 48.7994, 2.4927, zoom 14 (min 12, max 19); zoom buttons top right; `invalidateSize()` on each return.
- **Markers** (HTML div icons, 40x48, anchored at the tip): white 40 px disc, 3 px ring in the category colour, small triangle pointer, drop shadow. Coaches: ring `#111827`, bold initials inside, optional dark flag with lime text at top right ("-20%"). Gyms: ring `#1A8A5A`, green dumbbell line icon. Shops: ring `#7a6410`, olive bag line icon.
- **User**: 18 px lime dot with white border plus a 300 m lime circle (15 % fill); popup "Vous êtes ici". Position is fixed, no geolocation call.
- **Filters**: three independent toggles add or remove each category's markers. **Tap**: a Leaflet popup with the bold label only; no link to a coach profile, gym page or booking.
- **Clustering**: none. **Partner logos**: none on the live map (generic glyphs; the discount is in the label text). Coloured 2-letter "logos" exist only in the dormant deals grid.
- **Weather**: temperature pill and a CSS weather layer over the tiles (rain streaks, faster streaks for storm, falling snowflakes, grey fog veil, faint warm tint for sun).
- **Legacy map** (dormant): types coach `#111827`, salle `#1A8A5A`, shop `#C2F53F`, école `#6B4FBF`, online `#0F7C87`; teardrop markers with white pictograms; name tag on selection; pulsing ring; compass cone (device orientation, iOS permission request, simulated sway otherwise).

## 8. Animations and micro-interactions

- Tab change: fade + 10 px rise, 0.32 s. Overlays: slide up, 0.32 s, `cubic-bezier(.22,.9,.35,1)`. Sheets: instant.
- Splash: logo pop (0.6 s overshoot) then 6 px float loop (2.4 s); arc stroke draws and fades in a 1.8 s loop with the arrowhead blinking; wordmark fades at 0.35 s; CTA fades at 2.6 s; exit fade 0.5 s. All disabled under `prefers-reduced-motion`.
- Steps and kcal count-up: 1.8 s, cubic ease-out, 30 ms ticks, French thousands separator.
- Toast: rises 20 px and fades in 0.25 s, auto-hides after 2.6 s; a new toast restarts the timer. Layout: green tick circle, bold title, grey subtitle, 96 px above the bottom.
- Press feedback: scale 0.94-0.99 on chips, cards, tiles, primary buttons, locate button. Selected tile lifts 2 px.
- Discipline card bounce (0.35 s) before the picker closes. Search meter bar width eases 0.3 s. Promo switch knob slides 0.2 s.
- Chat typing indicator: three dots bouncing (1.2 s loop, staggered), 1.4 s before the reply; thread auto-scrolls to the bottom.
- Department hover fill transition 0.15 s. Map pan and zoom animations; animated recentre.
- Weather loops: rain 0.4 s, storm 0.25 s, snow 4 s.
- Dormant: pin ping (1.8-2 s), locate ping (twice), cone sway (7 s), school marquee (26 s) and coach marquee (60 s, opposite direction, paused on hover or press), deal card flip, expandable sheet.

## 9. Inventory checklist

1. Presentation stage with logo, wordmark and caption [LIVE]
2. Phone frame, notch, fake status bar [LIVE]
3. Animated splash with "Continuer →" [LIVE]
4. Four-tab bar: Accueil, Carte, Agenda, Profil [LIVE]
5. Global toast (title + subtitle, auto-hide) [LIVE]
6. Home steps pill with count-up [LIVE]
7. Home calories pill with count-up [LIVE]
8. Home live weather pill (Open-Meteo, 10-minute refresh) [LIVE]
9. Home messages button with dot [LIVE, dot never clears]
10. Home bell with unread dot [LIVE]
11. Home search entry (read-only field) [LIVE]
12. Home filter button with active-filter counter [LIVE]
13. Home events list with external links [LIVE]
14. Home sport tiles, speciality chips, school chip [DORMANT, hidden]
15. Home recommended and promo coach cards, marquees [DORMANT]
16. Search criteria screen with precision meter (n / 5) [LIVE]
17. Discipline grid, single-select, 9 tiles [LIVE]
18. Discipline group picker (contact, ball) with coach counts and "Bientôt" [LIVE]
19. Speciality chips derived from the chosen discipline [LIVE]
20. Clickable Île-de-France department map, multi-select [LIVE]
21. Course format multi-select (4 formats) [LIVE]
22. Price mode switch (per session / monthly subscription) [LIVE]
23. Stepped maximum-price slider with live label [LIVE]
24. "Promo only" toggle card [LIVE]
25. Live result count on the CTA, disabled at zero [LIVE]
26. "Tout effacer" reset [LIVE]
27. Results list sorted by distance with recap chips [LIVE]
28. Result card: price or "Prix sur demande", rating, distance, zone, formats, promo, next slots [LIVE]
29. Results empty state [LIVE]
30. Filters overlay (zone, format, price) with "Réinitialiser" [LIVE, CTA leads nowhere]
31. Hidden school filter set from a coach profile [BROKEN, invisible and sticky]
32. Coach profile hero: avatar, tick, rating, distance, badges [LIVE]
33. Coach social links (toast only) [LIVE]
34. Coach bio, current offer, school, travel modes, zone and radius [LIVE]
35. Coach cancellation and guarantee summary [LIVE]
36. Day and slot picker with full slots [LIVE]
37. Static reviews [LIVE]
38. Message-the-coach shortcut [LIVE]
39. Book a session without payment [LIVE, booking not shown afterwards]
40. Card-imprint guarantee screen (saved or new card, consent, validation) [BROKEN, invisible]
41. Booking cards with statuses, cancel, details, directions, review, rebook [DORMANT]
42. Agenda week grid [LIVE]
43. Agenda day view with daily activity [LIVE]
44. Agenda month grid with session dots and demo-range toast [LIVE]
45. Agenda activity view: 7-day chart and list [LIVE]
46. Notifications centre: grouping, unread state, mark all read, deep links [LIVE]
47. Messages list with previews and unread dots [LIVE]
48. Chat thread with typing indicator and auto-reply [LIVE]
49. Leaflet map with OSM tiles and zoom control [LIVE]
50. Map markers for coaches (initials, promo flag), gyms, shops [LIVE]
51. Map category toggles [LIVE]
52. Map popups [LIVE]
53. Map user dot, accuracy circle, recentre button [LIVE, fixed position]
54. Map weather pill and animated weather layer [LIVE]
55. Legacy pin map, bottom sheet, school pins, online shops, compass [DORMANT]
56. Profile header, loyalty card, three stats [LIVE]
57. "Mes informations" form (identity, contact, body, sport) [BROKEN in part]
58. BMI calculation with four labels [BROKEN]
59. "Moyens de paiement" sheet with saved card [LIVE, add-card dead]
60. Notification preferences (5 toggles) [BROKEN, toggles unstyled]
61. Help FAQ and contact support [LIVE]
62. "Devenir coach" hand-off (postMessage to parent or toast) [LIVE]
63. Logout toast [LIVE]
64. Partner deals sheet with QR activation [DORMANT]
65. Favourites (stat only, heart button style unused) [DORMANT]

## 10. Weak spots

1. **Guarantee screen unreachable**: duplicate id `payOverlay` (payment-methods sheet and guarantee overlay). `payFor()` adds `open` to the first, which stays `display:none`.
2. **Bookings are invisible**: `upcomingHTML()` and `pastHTML()` are never called; "Réserver la séance" stores a record that no screen displays; the agenda reads a separate hard-coded plan. Cancel, review, rebook and directions therefore do not exist for the user.
3. **Home is nearly empty**: tiles and chips are `hidden`; `renderCoaches()` computes a list and renders nothing; the only content is events.
4. **Filters CTA is a dead end**; "Réinitialiser" does not redraw the department map or the price heading.
5. **Invisible school filter** keeps narrowing search results with no visible chip.
6. **No text search**: the home field is read-only and the search screen has no text input, despite the placeholder "Coach, activité, quartier…". Day and time criteria are coded without UI, although the empty state mentions "le jour".
7. **Map is disconnected**: 7 hard-coded spots around Saint-Maur; its 4 coaches do not exist in the 32-coach data set; markers open only a text popup; position is fixed; the search pill is decorative.
8. **"Mes informations"**: raw template code in static HTML; BMI code targets missing elements and throws; nothing is saved.
9. **Notification toggles** have no CSS; "+ Ajouter une carte" has no handler; logout only shows a toast; partners sheet has no entry point (notification 4 lands on Profil).
10. **Overlays leave the tab bar active** and do not close on tab change; sheets have a white backdrop instead of a scrim and no animation.
11. **Date and place inconsistencies**: profile slots and search say Saturday 7; the agenda says today is Sunday 15 November 2026; the seed booking and dormant cards are in August; the map is in Saint-Maur while the user, weather and coach distances are Paris 11e.
12. **Content inconsistencies**: saved card "Visa ····4471, 09/27" vs "Visa •••• 4417, 09/28"; thread status "Shop en ligne"; texts refer to a "Réservations" tab that is named "Agenda"; FAQ promises a full refund although nothing is paid upfront; activity sessions do not match the agenda plan; Karim Diallo (football goalkeeper coach) teaches "Natation"; Léa Fontaine (musculation) teaches "HIIT" and "Cardio".
13. **Taxonomy drift**: the "Yoga" tile also holds Pilates coaches; the krav maga coach is filed under "Boxe anglaise" while "Krav Maga" shows "Bientôt"; four coaches have tags with no tile; initials "LM", "KD" and "CR" are each shared by two coaches.
14. **Availability mismatch**: slots on result cards come from a generator, the profile uses an unrelated fixed list.
15. **Static placeholders**: same two reviews and "Top Coach" badge for every coach; all coaches verified; all chat contacts online; messages dot always on; loyalty and stats are constants; weather labels unused; a large share of the CSS belongs to removed features.
