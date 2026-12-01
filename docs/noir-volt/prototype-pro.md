<!-- Inventory of the client's coach-side HTML prototype ("BoldUP Pro — Espace Coach", file boldup-pro-app (2).html, received 2026-11-30).
     Written by an analysis pass that read the whole file. It describes the prototype; it is reference material, not a specification. -->

# BoldUP Pro — Espace Coach: full prototype inventory

Source: `src-pro/pro.html` (1,729 lines, 178 KB, single file: CSS + HTML + vanilla JS, no framework, no build, no persistence). Read in full; not executed. Line 1397 alone is 33 KB of SVG path data for a map. No text in the file reads like an instruction to a reader or a tool; the only notable code comments are `PLANNING (même logique que BeautyUP)` (a sister product), `EMPREINTE BANCAIRE : à la main du coach, jamais automatique`, `Parcours professionnel (type LinkedIn, tout facultatif)` and `report inscription -> paramètres du profil`.

## 1. Overview

- **What it is**: an interactive, phone-framed demo of the coach side of BoldUP (French sports-coaching marketplace). `<title>`: "BoldUP Pro — Espace Coach". `<html lang="fr">`. Demo persona: coach **Léa Fontaine**. Demo "today": Monday 9 November 2026 (agenda week 9 to 15 Nov 2026).
- **Stage (outside the phone)**: dark page with two radial glows; centred header = logo tile (56 px), wordmark "Bold**UP**" + pill "PRO", subtitle "Prototype interactif · Espace professionnel" (uppercased by CSS). Below: the phone.
- **Phone frame**: max-width 392 px, aspect ratio 392/840, radius 46 px, 10 px bezel `#060f18`, notch 118×24 px, status bar 44 px (DM Mono "9:41", 4 signal bars, wifi glyph, battery at 78 %).
- **Layer stack inside the phone** (z-index): splash 200 > custom scroll indicator 125 > lock/onboarding 120 (covers everything below the status bar, tab bar included) > toast 80 > overlays (notifications, messages) and imprint sheet backdrop 60 > notch 50 > status bar 40 > tab bar 30 > screens.
- **Navigation model**: splash, then a blocking onboarding ("lock") in 3 stages, then the app. The app is a 3-tab bottom bar switching `display` of absolutely positioned screens (`showTab(name)`); two full-height overlays slide up from the bottom (Notifications, Messages); one bottom sheet (bank imprint); one global toast. No router, no back stack, no URL state.
- **Tab bar (3 tabs)**: "Aujourd'hui" (home, dashboard-grid icon), "Agenda" (planning, calendar icon), "Profil" (profile, person icon). Active tab = `--brand` colour, inactive = `--faint`.
- **Screens**: Splash; Onboarding step 1 "Création de votre profil"; Onboarding step 2 "Vos documents"; "Vérification en cours"; Home "Activité d'aujourd'hui"; "Mon agenda" (views Jour / Semaine / Mois); "Demandes" (a 4th screen with **no tab**, reached by links); "Profil et revenus" (sub-tabs "Paramètres" / "Mes revenus / stats"); overlay "Notifications"; overlay "Messages clients" (list + thread); bottom sheet "empreinte bancaire"; toast.
- **Embedding hook**: when the coach space is unlocked the page does `window.parent.postMessage({type:'boldup-coach-unlocked'}, '*')` (meant to run inside an iframe of a larger demo).

## 2. Design tokens

**CSS variables (`:root`)**

| Token | Hex | Use |
|---|---|---|
| `--brand` | `#111827` | primary dark: CTAs, active tab, own chat bubble, links, time labels |
| `--brand-ink` | `#000000` | text on brand tint (contact box), payout gradient end |
| `--brand-tint` | `#EEF1F4` | icon buttons, unread notification row, selected plan, doc icon tile |
| `--accent` | `#C2F53F` | "volt" lime: logo, progress fill, pending outline, selected chips/map |
| `--accent-ink` | `#4E6A00` | text on accent tint, "En attente" |
| `--accent-tint` | `#F3FCDB` | pending blocks, warn badges, sheet icon tile |
| `--success` | `#1A8A5A` | accept button, confirmed blocks, switch on, verified |
| `--success-tint` | `#E7F6EF` | status pill, summaries, SAP panels |
| `--danger` | `#E24B4A` | decline text, red dots, error badge, logout, delete |
| `--danger-tint` | `#FCEAEA` | logout icon tile, alert notification tile |
| `--ink` | `#0D1B2A` | main text, toast background |
| `--muted` | `#6B7A8D` | secondary text |
| `--faint` | `#9AA6B5` | tertiary text, chevrons, inactive tabs |
| `--line` | `#E4E9F1` | borders, dividers, switch off |
| `--paper` | `#FFFFFF` | cards, headers |
| `--canvas` | `#F6F8FB` | screen background |

**Hard-coded colours**: page `#0E1726` with `radial-gradient(1000px 650px at 15% -12%, rgba(194,245,63,0.22), transparent 42%)` and `radial-gradient(900px 700px at 110% 10%, #1E2A3F, transparent 55%)`; bezel/notch `#060f18`; avatar gradient `linear-gradient(135deg,#111827,#2A3850)`; payout card `linear-gradient(135deg,#111827,#000000)`; SAP panel border `#C6E8D7`; map: département fill `#CBD5E3`, hover `#AEBCCF`, label `#2B3647`, selected fill `#C2F53F` with label `#111827`; eye-button icon `#5E7A00`; legend note border `#D9F0A8`; unused warning box `#FFF7E6` / `#F3D98A` / `#7A5B00`; fallback grey `#EEF1F5`; reminder icon `#44546A`; tooltip `#0D1B2A`. Avatar gradients: Antoine `#111827,#1874C4`; Julie `#1A8A5A,#2FB878`; Marc `#4E6A00,#C2F53F`; Sarah `#534AB7,#8A7FE0`; Thomas `#B3492F,#E2704B`; Nina `#0F7C87,#1FB6C4`.

**Fonts** (Google Fonts): `DM Serif Display` (400, italic available) for page titles, big numbers, avatar initials, wordmark; `DM Mono` (400/500) for times, prices, status bar, counters; `DM Sans` (400/500/600/700, optical size 9..40) for everything else. Type scale: page title 1.45rem serif; onboarding h2 1.5rem serif; section h3 15 px/700; body 12.5 px; secondary 10.5 to 11.5 px; uppercase micro-labels 10 px/600–700 with letter-spacing .04–.06em; tab labels 9.5 px/600; big stat 2.1rem serif; payout 2rem serif.

**Radii**: phone 46; payout card 20; avatar 19–20; big-stat 18; cards 16 (request, chart, where, plan box, progress, menu, pcard); 14 (rows, toast, doc row, bio card, CTA, notification row); 13 (settings field, slots); 12 (inputs, month day, sheet buttons); 10–11 (small buttons, icon tiles); bottom sheet 22 22 0 0; pills/chips/switch 40 or 999; icon buttons 50 %.

**Shadows**: phone `0 40px 80px -20px rgba(0,0,0,.6), 0 0 0 1px rgba(255,255,255,.06)`; toast `0 12px 30px rgba(0,0,0,.3)`; switch knob `0 2px 4px rgba(0,0,0,.2)`; active segment `0 1px 3px rgba(13,27,42,.14)`; logo glow `drop-shadow(0 8px 24px rgba(194,245,63,.35))` (stage) and `drop-shadow(0 12px 32px rgba(194,245,63,.42))` (splash); splash CTA `0 10px 26px rgba(194,245,63,.32)`. Cards are flat: 1 px `--line` border, no shadow.

**Spacing habits**: screen header padding 18/20/14 with bottom border; scroll area padding 0 20 24; section header margin 20 0 12 (title left, optional link right); card padding 11–16; list gaps 8–12; chip gaps 6–8; hidden scrollbars everywhere (`::-webkit-scrollbar{display:none}`).

**Components**: switch 42×24 (knob 18, on = green, translateX 18); segmented control (pill container, 3 or 2 equal buttons, `aria-pressed`); chips "opt" / "parc-chip" (pill, 1.5 px volt border, selected = volt fill + `#111827` text, parc chips prefix "✓ "); settings "field" row (uppercase label, bold value, chevron or switch or badge); round 26 px helper buttons: "×" (dashed, becomes solid `--brand` when on) and eye (volt border, volt fill when on); tag "Masqué" (10 px pill); badges `docbadge` (green) / `docbadge warn` (lime).

**Icons**: inline SVG, 24×24 viewBox, `stroke="currentColor"`, stroke-width 2 (2.2–3 for checks), round caps/joins, no fill (Feather style). Emojis used as pictograms: 👋 🏆 🏋️ 🏠 📱 🏢 🙂 🙏 👍 (plus 🥇 🥈 🏅 in dead data).

**Logo** (rounded dark tile; lime lowercase "b" built from a vertical stem, a ring and a small joining bar; a thin quarter-circle arrow sweeps from under the bowl up its right side and ends in an upward arrowhead = "UP"). Stage copy, verbatim:

```html
<svg width="56" height="56" viewBox="0 0 100 100" aria-hidden="true" style="display:block;margin:0 auto 12px;filter:drop-shadow(0 8px 24px rgba(194,245,63,.35))"><rect x="4" y="4" width="92" height="92" rx="24" fill="#111827"/><rect x="30" y="20" width="13" height="60" rx="6.5" fill="#C2F53F"/><circle cx="55" cy="60" r="18" fill="none" stroke="#C2F53F" stroke-width="13"/><rect x="30" y="47.5" width="20" height="13" rx="6" fill="#C2F53F"/><path d="M55 88 A 28 28 0 0 0 83 60" fill="none" stroke="#C2F53F" stroke-width="3" stroke-linecap="round"/><path d="M83 60 l-3 3.2 M83 60 l3 3.2" fill="none" stroke="#C2F53F" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>
```

The splash copy is identical except `class="splash-logo"` (92×92) and classes `sp-arc` on the arc path and `sp-tip` on the arrowhead path (for animation). Wordmark: "Bold" white + "UP" in `#C2F53F`, DM Serif Display, followed by a pill "PRO" (lime text on `rgba(194,245,63,.18)`, 10–11 px, bold, letter-spaced).

## 3. Screen by screen

### 3.1 Splash (`#splash`)
Full-phone dark panel (`#0E1726` + lime radial glow). Centre column: animated logo, wordmark "Bold**UP** PRO", button "Continuer →" (lime pill, fades in after 2.6 s). No auto-dismiss: only the button calls `dismissSplash()` (fade 0.5 s, then `display:none`). Reveals the onboarding underneath.

### 3.2 Onboarding step 1 — "Création de votre profil" (`#lockScreen`, stage `profile`)
Scrollable panel over the whole app (below the status bar), with a custom thin scroll indicator on the right. Top to bottom:
1. Step label "Étape 1 sur 2" (uppercase).
2. Title "Création de votre profil"; subtitle "Soignez votre profil : c'est lui qui donne envie aux clients de vous choisir."
3. Pill button "ⓘ Que veulent dire les icônes ?" (prefix becomes "▾" when open) toggling a legend card with 4 rows and a note:
 - eye-off icon, "Masquer": "L'info reste enregistrée mais n'apparaît pas sur votre profil public."
 - dashed "×", "Pas obligatoire": "Vous pouvez laisser ce champ vide, ça ne bloque pas votre avancée."
 - lime disc with single check, "Validé": "Votre profil et vos documents ont été vérifiés par BoldUP."
 - lime disc with double check, "Double validé": "Vous avez l'agrément Service à la Personne : vos clients bénéficient d'un crédit d'impôt de 50%."
 - note: "Plus votre profil est complet, plus vous inspirez confiance — et plus les clients vous choisissent. Ajoutez ce qui vous valorise : tout reste modifiable et masquable à tout moment dans vos paramètres."
4. Photo row: 72 px dashed tile with camera icon; label "Photo de profil"; text button "Ajouter une photo". Tapping either marks the photo as added (no picker): tile turns solid gradient with initials (from first/last name, default "LF"), button reads "Photo ajoutée ✓ · Modifier", toast "Photo de profil" / "Choisissez une photo depuis votre galerie ou appareil photo (démo)". Eye button (hide) on the right.
5. Two-column inputs: "Nom" (placeholder "Ex. Fontaine") and "Prénom" (placeholder "Ex. Léa").
6. "Date de naissance": native date input + "×" button (marks not provided: clears, disables and strikes the input) + eye button.
7. "Votre présentation": hint "C’est souvent ce qui décide un sportif à vous choisir — prenez le temps de la soigner."; textarea (max 400, placeholder "Votre approche, votre spécialité, pour qui vous coachez et ce qui vous rend unique…"); counter "n/400"; eye button.
8. Heading "Votre parcours" followed by the shared Parcours block (3.3).
9. Shared "Où coachez-vous ?" block (3.4).
10. "Vos tarifs": two boxed number inputs, "€ [45] / séance" and "€ [149] / mois" (45 and 149 are placeholders); eye button. When hidden, note: "Tarif masqué : votre prix n'est pas affiché, mais vous ressortez quand même dans les recherches par budget. Les clients intéressés vous contactent pour le découvrir."
11. Primary CTA: "Finaliser" while incomplete, "Continuer vers les documents" once complete (never disabled).
12. Dashed secondary button "Accès direct (démo) →" (jumps to step 2 without validation).

Validation on CTA: if incomplete, red "!" badges (title "À remplir") appear next to each missing label, inputs get a red border, the photo row a red outline, and the panel smooth-scrolls to the first error. Every hideable field shows a "Masqué" tag next to its eye when hidden.

### 3.3 Shared block — Parcours (rendered in onboarding and in Profil > Paramètres, same state)
Four cards, each with a title and, on the right, an optional "Masqué" tag, a "×" button (tooltip "Information pas obligatoire") and an eye button (tooltip "Masquer du profil public", when on "Afficher sur le profil public"):
1. "Palmarès & distinctions": free textarea, placeholder (3 lines) "Ex. Champion régional de boxe 2022 / Vice-champion de France de CrossFit 2021 / Certification nutrition sportive".
2. "Événements & interventions": free textarea, placeholder "Ex. Coach invité au salon Body Fitness 2024 / Intervenant au semi-marathon de Paris / Atelier remise en forme en entreprise".
3. "Spécialités": 12 multi-select chips (list in section 5). Conditional sub-panels: "Précisez vos sports de balle" (11 chips) when "Sports de balle" is on; "Précisez vos sports de contact" (10 chips) when "Sports de contact" is on; "Précisez vos autres spécialités (séparées par des virgules)" text input (placeholder "Ex. Suivi sportif ados, pilates, préparation course…") when "Autres" is on.
4. "Langues parlées": 8 multi-select chips; "Autres" opens "Précisez vos autres langues (séparées par des virgules)" (placeholder "Ex. Russe, Wolof, Vietnamien…").
"×" on a textarea card disables and strikes it; on a chip card it strikes the chips and hides sub-panels, and tapping any chip again cancels the "not provided" state.

### 3.4 Shared block — "Où coachez-vous ?" (onboarding and Profil > Paramètres, same state)
Card, top to bottom:
- Title "Où coachez-vous ?"; text "Ces informations apparaissent sur votre profil public. Votre zone reste approximative : jamais votre adresse exacte."
- "Format de cours proposé" + eye: 2×2 grid of multi-select chips "🏋️ En salle", "🏠 À domicile", "📱 En visio", "🏢 Entreprise"; hint "Cochez tout ce que vous proposez. Visible sur votre profil public."
- "Comment vous déplacez-vous ?" + eye: multi-select chips "Voiture", "Transports en commun" + "×" (clears and strikes both).
- "Vos départements d’intervention" + eye: hint "Touchez un ou plusieurs départements sur la carte."; inline SVG map of Île-de-France (viewBox 320×259, 8 clickable département shapes labelled with their number, multi-select, selected = lime).
- "Jusqu’où vous déplacez-vous ?" + eye: single-select chips "2 km", "5 km", "10 km", "20 km" (cannot be unselected).
- "Votre école de formation" + eye: URL input (placeholder "Lien de votre école (https://…)") + "×".
- Green live summary: "Les sportifs verront : cours **{formats}** · se déplace en **{modes}** · zone **{départements}** · rayon **{rayon}**" + " · école renseignée" when a link exists. Fallback wordings: "aucun format renseigné", "mode de déplacement non renseigné" (or "non précisé" when "×" is on), "aucun département choisi". Format wording in the sentence: "en salle", "à domicile", "en visio", "en entreprise"; modes joined with " et "; départements by name, comma-separated.

### 3.5 Onboarding step 2 — "Vos documents" (stage `docs`)
- "Étape 2 sur 2"; padlock tile; title "Vos documents"; text "Pour protéger les sportifs, chaque coach est vérifié. Ajoutez vos documents pour débloquer votre espace."
- 4 document rows (icon, name, hint, button "Ajouter"). Tapping marks the row done (green tile, button "Envoyé ✓"); no file picker, no removal.
- SAP panel (green): question "Avez-vous votre agrément Services à la Personne ?" with pill "Facultatif"; text "Si oui, vos clients auront un crédit d'impôt de 50% et vous obtenez un badge « double validé ». Si non, pas de souci — ça n'empêche pas l'envoi."; two buttons "Oui, je l'ai" / "Pas encore" (selected = green). If "Pas encore": help box with star icon, "**BoldUP peut vous aider dans vos démarches.** On s'occupe de votre déclaration Services à la Personne et de l'avance immédiate pour vos clients. Option disponible une fois votre espace ouvert."
- Counter "n / 4 documents envoyés".
- CTA: disabled "Ajoutez vos documents pour continuer" until 4/4, then "Envoyer pour vérification".
- Text button "‹ Retour au profil"; note "Vos documents restent privés : les sportifs n’y ont jamais accès."; dashed button "Accéder à l’espace pro (démo)".

### 3.6 "Vérification en cours" (stage `review`)
Padlock tile; title "Vérification en cours"; text "Nous contrôlons vos documents. Votre espace s’ouvrira dès que la vérification est terminée."; tinted box "Un de nos représentants ou membres de l’équipe reviendra vers vous dans les plus brefs délais."; the 4 documents each with sub-label "Reçu" and lime badge "En cours"; dashed button "Accéder à l’espace pro (démo)". No back button.

### 3.7 Home — "Activité d'aujourd'hui" (`#screen-home`)
- Header: "Bonjour **Léa** 👋", title "Activité d'aujourd'hui". Right: two round buttons, messages (speech bubble, red dot) opening Messages, and bell (red dot `#bellDot`) opening Notifications.
- Availability row: pulsing green dot + "Disponible pour de nouvelles demandes" + switch (on). Off: text "Indisponible actuellement", dot grey; toast "Profil masqué" / "Vous n’apparaissez plus sur la carte live". On again: toast "Vous êtes visible" / "Vous recevrez de nouvelles demandes".
- Section "Aujourd'hui · 3 séances" with link "Agenda" (opens the Agenda tab). List of today's sessions (Monday): time "9h00" + "60 min", gradient initials avatar, name, "Musculation · Studio Nation", green pill "Confirmé", bank-imprint button (3.13).
- Imprint legend line: card icon "Empreinte bancaire :" then grey dot "non demandée", lime dot "envoyée", green dot "reçue".
- Section "Demandes en attente" with link "Voir tout" (opens Demandes). Shows only the first pending request as a read-only card (avatar, name, "Mar. 10 nov. · 10h00 · Musculation", "45€") and a line "+ 2 autres demandes" ("+ 1 autre demande" when two remain). Empty: "Aucune demande en attente."

### 3.8 Agenda — "Mon agenda" (`#screen-planning`)
Common top: segmented control "Jour" / "Semaine" / "Mois" (default Semaine); 3 summary tiles: "**9** séances cette semaine", "**3** à confirmer", "**319 €** net estimé" (all live).

**Semaine**: card with a header row of 7 buttons "Lun 9" … "Dim 15" (tap = open that day in Jour view); hour gutter "8h" to "20h" (13 rows of 30 px); 7 columns of tappable hour cells. Confirmed sessions = green absolute blocks showing "9:00" + first name (tap = Jour view of that day). Pending requests = lime dashed blocks "10:00" + "Demande" (tap = Demandes screen). Blocked hours = diagonal hatch. Legend: "Confirmé", "À confirmer", "Indisponible". Note: "Touchez une heure libre pour la bloquer (pause, déplacement, perso). Les sportifs ne pourront plus la réserver." Tapping a free cell toggles it: toast "Créneau bloqué" / "Les sportifs ne peuvent plus le réserver", or "Créneau rouvert" / "Les sportifs peuvent à nouveau le réserver". Tapping an hour overlapped by a confirmed session: toast "Séance déjà prévue" / "Cette heure est prise par une séance confirmée".

**Jour**: nav "‹" / "Lundi 9 novembre" / "›" (disabled at Monday and Sunday). Card titled "3 séances" / "1 séance" / "Journée libre" (count includes pending requests). Rows sorted by time: confirmed = time, name, "Musculation · Studio Nation", "45 €", imprint button; pending = time, name + tag "À confirmer", "type · lieu", green pill button "Accepter" (no decline here). Empty: "Aucune séance ce jour. Vos créneaux restent ouverts aux réservations." Blocked hours listed as "Bloqué : 12h". If the day has confirmed sessions, a second card "Ce que vous gagnez ce jour": "Séances confirmées" (gross), "Cotisations micro-entreprise (≈ 21 %)" (shown "− 29 €"), "Net estimé", "Soit, trajets compris (4 h 00)" with an hourly figure "27 €/h"; note "Estimation indicative : ≈ 25 min de trajet par séance, hors frais de transport. À valider avec un expert-comptable."

**Mois**: card "Novembre 2026", header L M M J V S D, greyed out-of-month days (26 to 31 before, 1 to 6 after), 30 day buttons each with up to 4 green dots (confirmed) and hollow lime dots (pending). Days 9 to 15 open the Jour view; any other day: toast "Démonstration" / "Seule la semaine du 9 au 15 novembre est remplie". Legend: "Séance confirmée", "À confirmer".

### 3.9 "Demandes" (`#screen-requests`, no tab highlighted)
Header "Demandes" + "Acceptez ou déclinez sous 24h pour garder votre badge de réactivité". One card per request: avatar, name, "Mar. 10 nov. · 10h00 · Musculation", price "45€", buttons "Décliner" (white, red text) and "Accepter" (green). Empty state: speech-bubble icon + "Aucune demande en attente." / "Vous êtes à jour !".

### 3.10 Profil — header (`#screen-profile`, title "Profil et revenus")
66 px gradient avatar "LF" (button, aria "Changer la photo de profil") with a camera badge top-right and a green verified check bottom-right (becomes a double check when SAP is on). Name "Léa Fontaine"; "Musculation · Perte de poids · Paris 11e"; badges "BPJEPS vérifié", "🏆 Top Coach", and (hidden until SAP is on) a green badge made of a double-check icon and "Crédit d'impôt 50%". Social row: Instagram, TikTok, YouTube icon buttons (toast e.g. "Instagram" / "@lea.fontaine.coach · visible sur votre profil public") and a switch (title "Afficher mes réseaux"): off dims the icons to 30 % with toast "Réseaux masqués" / "Vos réseaux n’apparaissent plus sur votre profil"; on: "Réseaux affichés" / "Les sportifs voient vos réseaux". Then a 2-way segmented control "Paramètres" | "Mes revenus / stats".

### 3.11 Profil > "Paramètres"
In order (T = toast title / subtitle):
- Section "Informations publiques".
- "Photo de profil" = "Ajoutée ✓" (T "Photo de profil" / "Choisissez une photo depuis votre galerie ou appareil photo (démo)").
- Card "Description de votre profil": textarea max 400 (placeholder "Présentez-vous en quelques lignes : votre parcours, votre approche, pour qui vous coachez…"), prefilled (text in section 5), counter "n/400 · visible sur votre profil public".
- Section "Parcours professionnel"; intro "Ajoutez ce qui vous valorise. Tout est facultatif — vous choisissez quoi afficher."; Parcours block (3.3); "Où coachez-vous ?" block (3.4).
- "Tarif séance" = "45€ / séance · 60 min" (T "Tarifs" / "Modifier vos tarifs par séance").
- "Abonnement mensuel" = "149€ / mois · 8 séances" (T "Abonnement" / "Modifier votre abonnement mensuel").
- "Afficher mes prix" switch on = "Visibles par les sportifs"; off = "Masqués : les sportifs voient « Prix sur demande »". T "Prix masqués" / "Les sportifs verront « Prix sur demande » et vous écriront"; "Prix affichés" / "Les sportifs voient vos tarifs".
- Group "Annulation et absences": card with "Chaque sportif laisse une empreinte bancaire pour réserver. Vous fixez ici ce qui se passe s’il annule trop tard ou ne vient pas."; "Annulation gratuite jusqu’à": chips "12 h avant", "24 h avant" (default), "48 h avant"; "Ensuite, ou en cas d’absence, vous gardez": chips "50 % de la séance", "100 % de la séance" (default); green summary: "Le sportif annule **gratuitement jusqu’à 24 h** avant. Après, ou s’il ne vient pas, **100 % de la séance** est prélevé sur son empreinte bancaire et versé sur votre compte." then "L’empreinte n’est **jamais demandée automatiquement** : vous choisissez, élève par élève, d’envoyer la demande ou non (icône carte à côté de chaque séance confirmée)."
- "Certification" = "BPJEPS AF · Vérifié ✓" (T "Certifications" / "BPJEPS Activités de la forme — vérifié le 12/03/2024").
- "Agrément Services à la Personne" switch off = "Non renseigné"; on = "Déclaré ✓ · crédit d’impôt 50%". T "Agrément SAP activé" / "Double validé : le badge « Crédit d’impôt 50% » est affiché sur votre profil"; "Agrément SAP retiré" / "Le badge n’apparaît plus sur votre profil". Permanent green note below: "Si vous êtes déclaré SAP, vos clients bénéficient d'un **crédit d'impôt de 50%** sur vos séances à domicile. Un badge apparaîtra sur votre profil. Facultatif : vous pouvez coacher sans."
- "Réseaux sociaux" = "Instagram · TikTok · YouTube" (T "Réseaux sociaux" / "Instagram, TikTok, YouTube — modifier vos liens affichés sur votre profil public").
- "Visibilité carte live" switch on = "Profil visible"; off = "Profil masqué". T "Profil masqué" / "Vous n’apparaissez plus sur la carte live"; "Profil visible" / "Vous apparaissez sur la carte live".
- Section "Abonnement": radio list of 3 plans (section 5), Pro preselected; T "Abonnement mis à jour" / "Plan {nom} activé dès le prochain cycle".
- Section "Paramètres du compte":
- "Informations personnelles": "Nom" = "Léa Fontaine" (T "Nom" / "Modifier votre nom"); "E-mail" = "lea.fontaine@exemple.fr" (T "E-mail" / "Modifier votre adresse e-mail"); "Téléphone" = "06 •• •• •• 78" (T "Téléphone" / "Modifier votre numéro").
- "Notifications" (switch rows, T "{libellé}" / "Activé" or "Désactivé"): "Demandes de réservation" = "Être prévenu à chaque nouvelle demande" (on); "Messages" = "Nouveaux messages de vos clients" (on); "Rappels de séance" = "La veille et une heure avant" (on); "Actualités BoldUP" = "Nouveautés et conseils" (off).
- "Sécurité": "Mot de passe" = "Modifié il y a 3 mois" (T "Mot de passe" / "Changer votre mot de passe"); "Double authentification" = "Un code par SMS à chaque connexion" (switch, off).
- "Versements": "Compte bancaire de versement" = "FR76 •••• •••• •••• 4471" (T "Versements" / "Modifier votre compte bancaire").
- "Documents professionnels" (T "{document}" / "Voir ou remplacer le document"): "Diplôme BPJEPS" = "Vérifié le 12/03/2024", badge "Vérifié"; "Carte professionnelle" = "Éducateur sportif", badge "Vérifiée"; "Assurance RC pro" = "À renouveler avant le 31/03/2027", lime badge "À renouveler".
- "Langue": "Langue de l’application" = "Français" (T "Langue" / "Choisir la langue").
- "Données et compte": "Exporter mes données" = "Recevoir une copie par e-mail" (T "Export" / "Une copie de vos données vous sera envoyée"); red row "Supprimer mon compte" = "Action définitive, avec confirmation" (T "Suppression" / "Dans la vraie application, une confirmation est demandée avant toute suppression").
- Menu card: "Aide & support coach" (T "Aide" / "Centre d’aide coachs BoldUP"); red "Se déconnecter" (T "À bientôt 👋" / "Vous avez été déconnecté"; nothing else happens).

### 3.12 Profil > "Mes revenus / stats"
- Section "Vos chiffres du mois": 2×2 big-number tiles: "42" "Séances" "+6 vs mois dernier"; "4,9★" "Note moyenne" "132 avis"; "92%" "Remplissage" "Excellent"; "1 890€" "Chiffre d'affaires" "+12% · net ≈ 1 490 €". Note: "Visibles par vous seul : vos revenus n'apparaissent pas sur votre profil public."
- Progress card: "Vers le badge "Top Coach +"", "42 / 50 avis 5★", lime bar at 84 %, "Encore 8 avis 5★ et 1 an d'activité déjà validé — la mise en avant sur la carte live sera renforcée."
- Dark payout card: "Prochain virement", "585€", "13 séances payées · versement prévu le 14 novembre · aucune commission BoldUP sur vos séances".
- Section "Mes revenus": segmented "Jour" / "Semaine" / "Mois" (default Semaine).
- Semaine: "450 €", "7 derniers jours", 7 bars labelled D L M M J V S (tallest highlighted dark, each bar tappable, `title` = amount); note "Touchez une barre pour voir le détail du jour."
- Mois: "1 890 €", "4 dernières semaines", bars "Sem. 1" to "Sem. 4" (not tappable); note "La semaine 4 est la semaine en cours."
- Jour: nav "‹" / "Samedi 7 novembre · aujourd’hui" / "›" (range Dimanche 1 to Samedi 7); card "3 séances" / "Journée sans séance" with rows (time, name, type, "45 €") or "Aucune séance ce jour."; card "Chiffre d’affaires du jour" and "Net estimé (≈ 21 % de cotisations)"; note "Estimation indicative, à valider avec un expert-comptable."
- Section "6 derniers mois": static chart "1 890€", "Août 2026", bars Mar 42 %, Avr 55 %, Mai 63 %, Juin 71 %, Juil 80 %, Août 100 % (highlighted).
- Plan box: star tile, "Abonnement Pro", "49€/mois · profil boosté + carte live", button "Gérer" (switches to "Paramètres" and smooth-scrolls to the "Abonnement" section).
- Section "Transactions récentes": 3 rows (section 5) with green check tile + "Payé", or lime clock tile + "En attente".

### 3.13 Bottom sheet — bank imprint (`#impBack` / `#impSheet`)
Trigger: the 22 px card-icon button next to every confirmed session (Home list and Agenda > Jour). Button states: none (grey; tooltip "Envoyer une demande d'empreinte"), sent (lime border + lime dot; "Demande envoyée, en attente"), ok (green border + green dot; "Empreinte reçue"); aria-label "Empreinte bancaire de {nom} : {état}" with "Empreinte non demandée" for none. Sheet = dimmed backdrop (tap outside closes), lime icon tile, title, paragraph, 1 or 2 buttons:
- none: "Demander une empreinte bancaire à {prénom} ?" / "{prénom} recevra une demande pour enregistrer sa carte. Aucun débit à l’enregistrement. La carte n’est prélevée que selon votre politique : annulation à moins de {24} h ou absence, {100} % de la séance. Rien n’est envoyé tant que vous ne le décidez pas." / buttons "Ne pas demander", "Envoyer la demande".
- sent: "Demande envoyée à {prénom}" / "{prénom} n’a pas encore enregistré sa carte. Vous pouvez relancer ou annuler la demande." / "Annuler la demande", "Relancer".
- ok: "Empreinte reçue de {prénom}" / "La carte de {prénom} est enregistrée : ses séances sont garanties. Aucun débit à l’enregistrement. La carte n’est prélevée que selon votre politique : …" / "Fermer".
Toasts: "Demande d’empreinte envoyée" or "Relance envoyée" / "{prénom} doit maintenant enregistrer sa carte"; "Demande annulée" / "Aucune empreinte demandée à {prénom}".

### 3.14 Overlay — "Notifications" (`#notifOverlay`)
Header: round close "×", title "Notifications", text button "Tout marquer comme lu" (disabled when nothing is unread). Body: section "Demandes de réservation" with one full request card per pending request (sub-line adds the place: "Mar. 10 nov. · 10h00 · Musculation · Studio Nation"; buttons "Décliner" / "Accepter" work in place); then groups "Aujourd’hui" and "Plus tôt" of notification rows (coloured icon tile, bold title, description, time; unread = tinted row + dark dot). Tapping a row marks it read and runs its action (section 5).

### 3.15 Overlay — "Messages clients" (`#messagesOverlay`)
- List view: close "×", title "Messages clients". Section "En discussion": row per client with a conversation (avatar with green online dot, name, last-message preview prefixed "Vous : " when the coach wrote last, time, dark unread dot). Fallback "Aucune conversation en cours". Section "Nouvelles demandes · à traiter" (only while requests exist): row per request (avatar, name, "Demande · {type} · {lieu}", lime badge "Demande"); tap closes the overlay and opens Demandes.
- Thread view: back arrow, avatar, name, green "En ligne"; bubbles (theirs light grey left, mine `--brand` right, time under the text); input "Écrire un message…" + round send button (Enter also sends). Sending appends the message with time "À l’instant", shows a 3-dot typing indicator for 1.4 s, then a random canned reply. Opening a thread resets its unread count.

### 3.16 Toast (`#toast`)
Dark rounded bar 96 px above the bottom of the app area: green check disc, bold title (default "Confirmé"), muted subtitle. Auto-hides after 2.6 s; a new toast replaces the current one. It is the feedback for every action and the stand-in for every unbuilt edit screen.

## 4. Flows

1. **Launch**: splash → "Continuer →" → onboarding step 1.
2. **Profile creation (step 1)**. Fields and rules:

| Field | Required to continue? | "×" not provided | Eye (hide from public profile) |
|---|---|---|---|
| Photo de profil | yes, unless hidden | no | yes |
| Nom, Prénom | yes | no | no |
| Date de naissance | no | yes | yes |
| Votre présentation (400 chars) | yes, unless hidden | no | yes |
| Palmarès & distinctions | no | yes | yes |
| Événements & interventions | no | yes | yes |
| Spécialités (+ sub-sports, autres) | no | yes | yes |
| Langues parlées (+ autres) | no | yes | yes |
| Format de cours proposé | yes, unless hidden | no | yes |
| Comment vous déplacez-vous ? | no | yes | yes |
| Départements d’intervention | yes, unless hidden | no | yes |
| Jusqu’où vous déplacez-vous ? | no | no | yes |
| École de formation (URL) | no | yes | yes |
| Tarif / séance | yes, unless tarifs hidden | no | yes (both prices together) |
| Tarif / mois | no | no | same eye |

 "Finaliser" with gaps → error badges + scroll to first gap. Complete → CTA text "Continuer vers les documents" → step 2. "Accès direct (démo) →" skips validation.
3. **Documents (step 2)**: tap "Ajouter" on the 4 documents (each becomes "Envoyé ✓", counter up to "4 / 4 documents envoyés") → optionally answer the SAP question → "Envoyer pour vérification" → "Vérification en cours" (each document "Reçu" / "En cours"). "‹ Retour au profil" returns to step 1 with data kept.
4. **Unlock**: only through the demo buttons. From step 2: toast "Accès démonstration" / "Vérification des documents ignorée". From the review screen: toast "Espace coach débloqué" / "Vos documents ont été vérifiés". On unlock: onboarding hidden, SAP badge applied if the answer was "Oui, je l'ai", onboarding bio copied into the profile description, Parcours and "Où coachez-vous ?" already shared, `postMessage` sent to the parent window.
5. **SAP badge**: answer "Oui, je l'ai" at onboarding, or switch "Agrément Services à la Personne" in Paramètres → value "Déclaré ✓ · crédit d’impôt 50%", profile badge "Crédit d'impôt 50%" with double check, avatar check becomes a double check ("double validé"). Switch off reverts everything. Purely declarative: no SAP document is requested.
6. **Dashboard**: read today's 3 sessions, manage each client's imprint, peek at the first pending request, toggle availability, open messages or notifications.
7. **Request accept / decline** (from Demandes, from the Notifications overlay, or "Accepter" in Agenda > Jour): the request disappears everywhere. Accept: session inserted into that day's agenda (sorted by time, price 45), counters and net estimate update, toast "Séance confirmée" / "{nom} est dans votre agenda. Empreinte bancaire : à vous de décider, via l’icône carte." Decline: toast "Demande déclinée" / "{nom} sera notifiée". When none remain: empty states, bell dot can clear, "à confirmer" tile shows 0, the "Nouvelles demandes" section leaves Messages.
8. **Availability / planning**: block or reopen any free hour in the week grid (8h to 20h, 7 days); see blocked hours per day; browse day by day; month overview with drill-down on the demo week.
9. **Bank imprint**: per client, manual. none → "Envoyer la demande" → sent → "Relancer" (stays sent) or "Annuler la demande" (back to none). The received state exists only as seed data (Antoine); nothing simulates the client registering a card.
10. **Cancellation policy**: pick free-cancellation window (12 / 24 / 48 h) and retained share (50 / 100 %); the summary and the imprint sheet text update live. No toast.
11. **Revenue and statistics**: Profil > "Mes revenus / stats": monthly KPIs, badge progress, next payout, revenue explorer (week bars → tap a bar → day detail with gross and estimated net; month = 4 weekly bars), 6-month chart, current plan, recent transactions.
12. **Subscription management**: "Gérer" in the plan box → Paramètres, scrolled to "Abonnement" → tap a plan → radio moves, toast "Abonnement mis à jour" / "Plan Starter activé dès le prochain cycle". No payment, no confirmation, no feature comparison.
13. **Messaging**: bubble icon → list → thread → send → typing dots → auto-reply. Request rows in the list lead to Demandes.
14. **Notifications**: bell → act on requests inline, tap a notification to deep-link (thread with Marc, Home, Paramètres, revenue tab, Profil) or "Tout marquer comme lu".
15. **Visibility controls after onboarding**: availability switch (Home), "Afficher mes prix", social networks switch, "Visibilité carte live", per-section eye buttons in Parcours and "Où coachez-vous ?".
16. **Account settings**: every edit row only shows a toast; notification and 2FA rows are working switches (toast "Activé" / "Désactivé").
17. **Athlete tracking / performance monitoring**: absent. There is no client list, client profile, programme, session notes, attendance or progress view. Clients only appear as names in sessions, requests, transactions and message threads.

## 5. Data

**Constants**: `H0 = 8`, `H1 = 21` (grid 8h to 20h), `HPX = 30` px per hour, `TRAJET = 25` min of travel per session, `PRICE = 45` € per session, net factor `0.788`, contributions factor `0.212`. Money format: `Math.round(n).toLocaleString('fr-FR') + ' €'`.

**Coach persona (static)**: Léa Fontaine, initials LF; tagline "Musculation · Perte de poids · Paris 11e"; bio "Coach diplômée d'État depuis 8 ans, spécialisée en remise en forme et perte de poids. J'accompagne débutants comme confirmés avec des programmes sur mesure, dans la bienveillance et sans jugement."; certification "BPJEPS AF" ("BPJEPS Activités de la forme", verified 12/03/2024); badges "BPJEPS vérifié", "🏆 Top Coach"; e-mail lea.fontaine@exemple.fr; phone "06 •• •• •• 78"; IBAN "FR76 •••• •••• •••• 4471"; language Français; socials: instagram "@lea.fontaine.coach", tiktok "@leacoach", youtube "Léa Fontaine Coaching"; offer: "45€ / séance · 60 min" and "149€ / mois · 8 séances"; platform plan Pro.

**Agenda week `PLAN`** (index 0 = Lun 9 … 6 = Dim 15 novembre 2026; fields: time, client, session type, place, duration min, price):

| Day | Sessions |
|---|---|
| Lun 9 | 9:00 Antoine Mercier, Musculation, Studio Nation, 60, 45 · 14:00 Julie Dumont, Suivi personnalisé, Studio Nation, 45, 45 · 18:00 Marc Thibault, Remise en forme, Domicile, 60, 45 |
| Mar 10 | 15:00 Julie Dumont, Suivi personnalisé, Studio Nation, 45, 45 |
| Mer 11 | 11:00 Marc Thibault, Remise en forme, Domicile, 60, 45 |
| Jeu 12 | 13:00 Antoine Mercier, Musculation, Studio Nation, 60, 45 |
| Ven 13 | 17:00 Antoine Mercier, Musculation, Studio Nation, 60, 45 |
| Sam 14 | 9:00 Julie Dumont, Suivi personnalisé, Studio Nation, 45, 45 · 11:00 Marc Thibault, Remise en forme, Domicile, 60, 45 |
| Dim 15 | none |

Blocked hours at start: Mar 12h, Jeu 12h, Dim 10h. Initial state: `calView='semaine'`, `calDay=0`. Monday earnings card: gross 135 €, contributions − 29 €, net 106 €, 4 h 00, 27 €/h.

**Pending requests `requests`**:

| id | Name | Init. | Gradient | Day | Time | Type | Place | Dur. | Price | Displayed date |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Sarah Klein | SK | #534AB7,#8A7FE0 | Mar 10 | 10:00 | Musculation | Studio Nation | 60 | 45€ | "Mar. 10 nov. · 10h00" |
| 2 | Thomas Riva | TR | #B3492F,#E2704B | Mer 11 | 17:00 | Remise en forme | Domicile | 60 | 45€ | "Mer. 11 nov. · 17h00" |
| 3 | Nina Perrot | NP | #0F7C87,#1FB6C4 | Jeu 12 | 9:00 | Musculation | Studio Nation | 60 | 45€ | "Jeu. 12 nov. · 9h00" |

**Clients / avatars**: 1 Antoine Mercier (AM), 2 Julie Dumont (JD), 3 Marc Thibault (MT), 4 Sarah Klein (SK). **Imprint seed**: Antoine = ok ("Empreinte reçue"), Julie = sent ("Demande envoyée, en attente"), Marc = none ("Empreinte non demandée").

**Month view dots (Novembre 2026)**: days 9 to 15 use real data (confirmed 3, 1, 1, 1, 1, 2, 0; one pending on the 10th, 11th, 12th). Other days are fake: `fake(n) = [2,0,3,1,0,4,2,1,0,3][n % 10]`, used as is for days 1 to 8 (0, 3, 1, 0, 4, 2, 1, 0) and as `max(0, fake − 1)` for days 16 to 30 (1, 0, 0, 2, 1, 0, 2, 0, 0, 3, 1, 0, 0, 2, 1).

**Revenue week `REVSESS`** (Dim 1 to Sam 7 novembre, 45 € each):

| Day | Sessions | Gross |
|---|---|---|
| Dim 1 | none | 0 € |
| Lun 2 | 9:00 Antoine Mercier, Musculation · 14:00 Julie Dumont, Suivi personnalisé | 90 € |
| Mar 3 | 10:00 Marc Thibault, Remise en forme | 45 € |
| Mer 4 | 9:00 Julie Dumont, Suivi personnalisé | 45 € |
| Jeu 5 | 11:00 Marc Thibault, Remise en forme | 45 € |
| Ven 6 | 9:30 Antoine Mercier, Musculation · 14:00 Julie Dumont, Suivi personnalisé | 90 € |
| Sam 7 ("aujourd’hui") | 9:00 Antoine Mercier · 14:00 Julie Dumont · 18:00 Marc Thibault | 135 € |

Week total 450 €. `REVWEEKS = [480, 510, 450, 450]` (total 1 890 €; Sem. 2 highlighted). Initial state `revView='semaine'`, `revDay=6`.

**Monthly KPIs**: 42 séances (+6 vs mois dernier); 4,9★ (132 avis); 92 % remplissage ("Excellent"); 1 890€ chiffre d'affaires (+12 %, net ≈ 1 490 €). **Badge progress**: 42 / 50 avis 5★ (84 %). **Payout**: 585€, 13 séances payées, 14 novembre. **6-month chart**: Mar 42, Avr 55, Mai 63, Juin 71, Juil 80, Août 100 (percent heights), headline 1 890€ "Août 2026".

**Transactions**: Antoine Mercier, "Séance musculation · 6 nov.", +45€, "Payé" · Julie Dumont, "Suivi personnalisé · 6 nov.", +45€, "Payé" · Marc Thibault, "Remise en forme · 7 nov.", +45€, "En attente".

**Platform plans** (`data-plan`):

| Plan | Price | Description | Default |
|---|---|---|---|
| Starter | 29€/mo | "Profil de base sur l'annuaire" | |
| Pro | 49€/mo | "Boost carte live + statistiques avancées" (plan box: "49€/mois · profil boosté + carte live") | selected |
| Premium | 69€/mo | "Mise en avant prioritaire + badge Or" | |

**Documents**: onboarding list `LOCK_DOCS`: `id` "Pièce d’identité" ("Carte d’identité ou passeport"); `dip` "Diplôme" ("BPJEPS, DEJEPS, STAPS…"); `pro` "Carte professionnelle" ("Éducateur sportif"); `ins` "Assurance RC pro" ("Attestation en cours de validité"). Statuses seen: not sent ("Ajouter"), "Envoyé ✓", "Reçu" + "En cours", and in settings "Vérifié" / "Vérifiée" / "À renouveler".

**Conversations**: (1) Antoine, 1 unread: them "Salut Léa, tout est bon pour demain 9h ?" 08:12. (2) Julie, 0 unread: me "Séance de demain confirmée, pensez à apporter une serviette 🙂" Hier; them "Parfait, merci !" Hier. (3) Marc, 2 unread: them "Je vais avoir 10 minutes de retard ce soir, désolé 🙏" 12:40; them "Vous confirmez que ça passe ?" 12:41. **Auto-replies** (random): "Merci pour l’info, à tout à l’heure 👍" · "Parfait, aucun souci de mon côté." · "D’accord, je note ça dans mon agenda." · "Top, on se voit à la séance !".

**Notifications `NOTIFS`**:

| id | Type | Title | Description | Time | Unread | Group | Action |
|---|---|---|---|---|---|---|---|
| 1 | request | "Nouvelle demande de réservation" | "Sarah Klein · mardi 10 nov. · 10h00" | 10:32 | yes | Aujourd’hui | (filtered out of the list; would open Demandes) |
| 2 | message | "Nouveau message de Marc Thibault" | "Je vais avoir 10 minutes de retard ce soir" | 12:40 | yes | Aujourd’hui | open thread with Marc |
| 3 | reminder | "Aujourd’hui : 3 séances" | "La première est à 9h00 avec Antoine Mercier" | 08:00 | yes | Aujourd’hui | Home tab |
| 4 | alert | "Votre assurance RC pro arrive à échéance" | "À renouveler avant le 31/03/2027" | Hier | yes | Plus tôt | Profil > Paramètres |
| 5 | money | "Versement prévu le 14 novembre" | "585 € pour 13 séances" | Hier | no | Plus tôt | Profil > Mes revenus / stats |
| 6 | review | "Nouvel avis 5★ de Julie Dumont" | "Séance claire et très bien adaptée" | Lun. | no | Plus tôt | toast "Avis" / "Visible sur votre profil public" |
| 7 | review | "Plus que 8 avis 5★ pour « Top Coach + »" | "Vous êtes à 42 sur 50" | Lun. | no | Plus tôt | Profil tab |

Icon tiles (background / stroke): booking `#E7F6EF`/`#1A8A5A` check; message `#EEF1F4`/`#111827` bubble; offer `#F3FCDB`/`#4E6A00` percent; reminder `#EEF1F5`/`#44546A` clock; review `#F3FCDB`/`#4E6A00` star; request `#EEF1F4`/`#111827` calendar-plus; money `#E7F6EF`/`#1A8A5A` euro coin; alert `#FCEAEA`/`#E24B4A` shield with "!". Types booking and offer have no data.

**Option lists**:
- Spécialités: Perte de poids, Prise de masse, Prépa physique, Remise en forme, Post-partum, Seniors, Nutrition, Préparation mentale, Rééducation, Sports de balle, Sports de contact, Autres.
- Sports de balle: Football, Futsal, Basketball, Volleyball, Handball, Rugby, Tennis, Padel, Badminton, Ping-pong, Baseball.
- Sports de contact: Boxe anglaise, Boxe thaï, MMA, Kickboxing, Judo, Karaté, Taekwondo, Lutte, Jiu-jitsu (JJB), Krav maga.
- Langues: Français, Anglais, Vietnamien, Arabe, Portugais, Wolof, Mandarin, Autres.
- Formats: salle "🏋️ En salle", domicile "🏠 À domicile", visio "📱 En visio", entreprise "🏢 Entreprise". Déplacement: car "Voiture", transport "Transports en commun". Rayons: 2 km, 5 km, 10 km, 20 km.
- Départements: Paris (75), Hauts-de-Seine (92), Seine-Saint-Denis (93), Val-de-Marne (94), Seine-et-Marne (77), Yvelines (78), Essonne (91), Val-d’Oise (95). Map data `IDF_MAP`: W 320, H 259, per département `k`, `n`, path `d`, label position `cx`/`cy`, `sm` (small label for 75, 92, 93, 94).
- Policy: hours 12 / 24 / 48 (default 24); fee 50 / 100 (default 100).

**State objects (all empty at start)**: `proProfile` {specs, langs, ballSports, contactSports, specsOther, langsOther, palmaresText, eventsText, plus `…NA` and `…Hide` flags for specs, langs, palmares, events, exp}; `myWhere` {format[], travel[], dept[], radius, schoolLink, travelNA, schoolNA, formatHide, travelHide, deptHide, radiusHide, schoolHide}; `lockState` {stage 'profile' | 'docs' | 'review', sent{}, sap null | 'oui' | 'non', firstName, lastName, photo, bio, priceSeance, priceAbo, dob, dobNA, bioHide, dobHide, tarifsHide, photoHide, legendOpen}; `myPolicy` {h, fee}; `imprint` {name → 'sent' | 'ok'}; `available`.

**Unused data**: `POOL` (sample palmarès: "🥇 Champion régional IDF — Haltérophilie" 2023, "🥈 Vice-champion de France — Cross training" 2022, "🏅 Finaliste Hyrox Paris" 2024, "🥇 1re place — Semi-marathon de Vincennes" 2023; events: "Coach invité — Salon du Fitness Paris" 2024, "Intervenant bootcamp Nike Run Club" 2023, "Stage de préparation Hyrox — 40 participants" 2024, "Masterclass nutrition & force" 2023; experience: "Coach personnel indépendant" Depuis 2019, "Coach — Basic-Fit Nation" 2017–2019, "Préparateur physique — Club de boxe Bastille" 2016–2018, "Éducateur sportif — Ville de Paris" 2015–2016); `schoolOpts` (Académie du Coach Paris, Institut Forme & Sport IDF, École du Sport Vincennes, Campus Coaching Évry, "Autre / pas d’école").

## 6. Business rules and vocabulary

- **Revenue model**: the coach pays a monthly platform subscription (Starter 29 €, Pro 49 €, Premium 69 €) and BoldUP takes nothing on sessions: "aucune commission BoldUP sur vos séances". No free tier and no trial are mentioned. Plan changes apply "dès le prochain cycle". Features are described in one line per plan and nothing is actually gated by plan.
- **Coach pricing**: per-session price and optional monthly package ("149€ / mois · 8 séances"). All demo sessions cost 45 €.
- **Price visibility**: prices can be hidden; athletes then see "Prix sur demande" and write to the coach. Onboarding wording: "votre prix n'est pas affiché, mais vous ressortez quand même dans les recherches par budget".
- **Net estimate**: "Cotisations micro-entreprise (≈ 21 %)": net = gross × 0.788, contributions = gross × 0.212. Hourly figure = net ÷ (session minutes + 25 min travel per session), "hors frais de transport". Always flagged "Estimation indicative … À valider avec un expert-comptable."
- **Payout**: "Prochain virement" on a dated schedule to the "Compte bancaire de versement"; transactions are "Payé" or "En attente".
- **Cancellation / no-show**: coach-defined. Free cancellation until 12, 24 or 48 h before; afterwards or on absence the coach keeps 50 % or 100 % of the session, "prélevé sur son empreinte bancaire et versé sur votre compte".
- **Empreinte bancaire** (card imprint): "Aucun débit à l’enregistrement"; "jamais demandée automatiquement : vous choisissez, élève par élève, d’envoyer la demande ou non"; once received "ses séances sont garanties". States: non demandée / envoyée / reçue.
- **Requests**: "Acceptez ou déclinez sous 24h pour garder votre badge de réactivité".
- **Verification**: "Pour protéger les sportifs, chaque coach est vérifié." Four mandatory documents (identity, diploma, professional card, RC pro insurance) unlock the space after a manual review ("Un de nos représentants ou membres de l’équipe reviendra vers vous"). "Vos documents restent privés : les sportifs n’y ont jamais accès." Insurance has an expiry and a renewal alert.
- **Badges**: "Validé" (single check) = "Votre profil et vos documents ont été vérifiés par BoldUP". "Double validé" (double check) = coach holds the SAP approval. "BPJEPS vérifié" = diploma checked. "🏆 Top Coach" = current distinction (criteria not given). "Top Coach +" = 50 five-star reviews and 1 year of activity; reward "la mise en avant sur la carte live sera renforcée". "badge de réactivité" = answering requests within 24 h. "badge Or" = Premium plan perk.
- **SAP** = "Services à la Personne" (written "Service à la Personne" once, in the legend), a French state approval. Wording: "Si vous êtes déclaré SAP, vos clients bénéficient d'un crédit d'impôt de 50% sur vos séances à domicile. Un badge apparaîtra sur votre profil. Facultatif : vous pouvez coacher sans." Profile badge text: "Crédit d'impôt 50%".
- **Privacy**: "Votre zone reste approximative : jamais votre adresse exacte."; revenue "Visibles par vous seul"; hidden info "reste enregistrée mais n'apparaît pas sur votre profil public"; "tout reste modifiable et masquable à tout moment dans vos paramètres". A hidden field counts as filled for onboarding validation.
- **Announced, not built**: SAP assistance ("On s'occupe de votre déclaration Services à la Personne et de l'avance immédiate pour vos clients. Option disponible une fois votre espace ouvert."); account deletion confirmation ("Dans la vraie application, une confirmation est demandée…"); "statistiques avancées"; help centre; data export; 2FA by SMS; language choice.
- **Vocabulary**: "sportif(s)" = athlete / customer (also "clients", once "élève"); "séance" = session; "demande" = booking request; "à confirmer" = pending; "créneau" = slot; "carte live" = live map of coaches on the athlete side; "annuaire" = directory; "espace pro" / "espace coach" = this app; "versement" / "virement" = payout; "remplissage" = fill rate; "trajet" = travel time.

## 7. Animations and micro-interactions

- Splash: logo pop-in (`splashPop` 0.6 s, scale .6 → 1, overshoot bezier .2,.9,.3,1.3) then endless float (`splashFloat` 2.4 s, −6 px); arrow arc draws itself in a loop (`spDraw` 1.8 s, stroke-dashoffset 60 → 0, then fades) with the arrowhead appearing at mid-cycle (`spTip`); wordmark fades in at 0.35 s; CTA fades in at 2.6 s and scales to .97 on press; exit = opacity 0 over 0.5 s. `prefers-reduced-motion` disables all of it.
- Screen change: `screenIn` 0.32 s (opacity 0 → 1, translateY 10 px → 0).
- Overlays: slide up from the bottom, `transform .32s cubic-bezier(.22,.9,.35,1)`.
- Availability dot: radar ring `ping` 1.8 s infinite (scale .6 → 2.4, opacity .8 → 0).
- Switch: 0.2 s knob slide and colour change.
- Toast: 0.25 s rise (20 px) and fade, auto-dismiss at 2.6 s.
- Chat: typing dots `typingBounce` 1.2 s staggered .15 s, reply after 1.4 s, auto-scroll to bottom.
- Chips: press scale .96, 0.12–0.15 s colour transitions; map département hover and selection fill transition 0.15 s.
- Hover tooltips (CSS only) on imprint buttons and on "×" / eye buttons.
- Bars: 0.3 s height transition; rows dim on press (`:active`).
- Smooth scroll to the "Abonnement" section ("Gérer") and to the first validation error.
- Custom scroll indicator on the onboarding panel (4 px track, thumb sized and positioned from scroll metrics, updates on scroll and resize).
- The bottom sheet has no animation (display toggle).

## 8. Inventory checklist

1. Phone-frame demo shell with stage header, notch and fake status bar.
2. Animated splash with logo, wordmark and manual "Continuer →".
3. Blocking onboarding overlay with 3 stages (profile, documents, review).
4. Step indicator "Étape 1 sur 2" / "Étape 2 sur 2".
5. Icon legend toggle ("Que veulent dire les icônes ?") explaining Masquer, Pas obligatoire, Validé, Double validé.
6. Profile photo placeholder → added state with initials.
7. Last name / first name inputs (required).
8. Date of birth input with "not provided" and "hide" controls.
9. Presentation textarea, 400-character limit and counter.
10. Free-text "Palmarès & distinctions".
11. Free-text "Événements & interventions".
12. Specialities multi-select chips (12).
13. Conditional sub-selection: ball sports (11).
14. Conditional sub-selection: contact sports (10).
15. Conditional free text for other specialities.
16. Spoken languages chips (8) with free text for others.
17. Per-section "×" (information not mandatory) toggle with strike-through state.
18. Per-section eye toggle (hide from public profile) with "Masqué" tag.
19. Course formats multi-select (salle, domicile, visio, entreprise).
20. Travel mode multi-select (car, public transport) with "not provided".
21. Clickable Île-de-France map, multi-select of 8 départements.
22. Travel radius single-select (2 / 5 / 10 / 20 km).
23. Training school URL with "not provided".
24. Live "Les sportifs verront…" summary sentence.
25. Session price and monthly price inputs, hide-prices note.
26. Profile completeness validation, error badges, red borders, scroll to first error, CTA label change.
27. Demo shortcuts ("Accès direct (démo) →", "Accéder à l’espace pro (démo)").
28. Document checklist (4 documents) with per-document sent state and counter.
29. Optional SAP question (Oui / Pas encore) with assistance teaser.
30. Submit for verification, "Vérification en cours" screen with per-document "En cours".
31. Unlock: carry-over of bio, SAP, parcours and location data; `postMessage` to parent.
32. Three-tab bottom bar (Aujourd'hui, Agenda, Profil).
33. Home greeting header with messages and notifications buttons and red dots.
34. Availability switch with pulsing status and toasts.
35. Today's sessions list with status pill.
36. Bank-imprint button per session with 3 states and legend.
37. Bank-imprint bottom sheet: request, remind, cancel, received info.
38. Pending-request preview with "+ n autres demandes" and "Voir tout".
39. Agenda summary tiles (sessions this week, to confirm, estimated net).
40. Agenda view switcher Jour / Semaine / Mois.
41. Week grid 8h–20h with confirmed blocks, pending blocks, hatched blocked hours and legend.
42. Tap-to-block / reopen an hour; busy-hour guard.
43. Day view with previous / next navigation, sorted sessions, inline "Accepter", blocked hours line.
44. Daily earnings card (gross, contributions, net, hourly rate including travel).
45. Month grid with dots, drill-down, demo toast for other days.
46. Requests screen with accept / decline and empty state.
47. Accepting a request inserts the session into the agenda and refreshes all counters.
48. Profile header: avatar with camera and verified badge, tagline, badges, social buttons, social visibility switch.
49. Profile sub-tabs "Paramètres" / "Mes revenus / stats".
50. Public description editor with counter.
51. Session price and monthly package rows.
52. Price visibility switch ("Prix sur demande").
53. Cancellation and no-show policy selector with live summary.
54. Certification row.
55. SAP switch with badge, double-check avatar and explanatory note.
56. Social links row.
57. Live-map visibility switch.
58. Platform subscription picker (Starter / Pro / Premium).
59. Personal information rows (name, e-mail, phone).
60. Notification preference switches (4).
61. Security: password row, two-factor switch.
62. Payout bank account row.
63. Professional documents with statuses (Vérifié, Vérifiée, À renouveler).
64. Language row.
65. Data export row and account deletion row.
66. Help and logout rows.
67. Monthly KPI tiles (sessions, rating, fill rate, revenue with net).
68. Privacy note on revenue.
69. "Top Coach +" progress card.
70. Next payout card with no-commission statement.
71. Revenue explorer: week bars (tappable), month bars, day detail with net estimate.
72. Six-month revenue chart.
73. Current plan box with "Gérer" deep link.
74. Recent transactions list with paid / pending status.
75. Notifications overlay: inline request cards, grouped notifications, unread styling, deep links, "Tout marquer comme lu", bell dot logic.
76. Messages overlay: conversation list with previews, unread dots, online dots, request section.
77. Chat thread: bubbles, input, send on Enter, typing indicator, simulated reply.
78. Global toast system.
79. Custom scroll indicator on onboarding.
80. Reduced-motion support on the splash.

## 9. Weak spots

- **No real editing**: every "edit" row (prices, name, e-mail, phone, password, bank account, documents, socials, language, export, delete, help, logout, photo) only fires a toast. Logout does not log out.
- **Onboarding data is mostly dropped**: first name, last name, date of birth and both prices are never shown afterwards; the app stays "Léa Fontaine", "45€", "149€". Only bio, SAP answer, parcours and location carry over.
- **Hiding satisfies "required"**: hiding photo, bio, prices, formats or départements lets the coach continue with those fields empty.
- **Toasts are invisible during onboarding**: the toast (z 80) sits under the onboarding panel (z 120), so the photo toast is never seen there.
- **Onboarding bio counter bug**: `lockBio` updates `document.querySelector('.bio-foot span')`, which is the profile screen's counter, so the onboarding "n/400" does not move while typing.
- **CSS collision on `.legend`**: the later onboarding rule (bordered column card) also applies to the Agenda week and month legends, changing their intended inline layout. `.social-row` and `.phone` are also declared twice.
- **Dates disagree**: dashboard and agenda treat Monday 9 Nov as today; the revenue explorer says "Samedi 7 novembre · aujourd’hui"; the 6-month chart ends at "Août 2026"; transactions are dated 6 and 7 Nov.
- **Hard-coded numbers**: "Aujourd'hui · 3 séances", KPI tiles, the plan box ("Abonnement Pro" stays after choosing another plan), "42 / 50" (same figure as sessions), the profile tagline (not derived from chosen specialities or départements).
- **Policy text contradiction**: the card opens with "Chaque sportif laisse une empreinte bancaire pour réserver" while the summary says the imprint is "jamais demandée automatiquement".
- **Requests screen is orphaned**: no tab (leftover `reqDot` lookup and `.tbdot` style show a removed 4th tab); when it is open no tab is highlighted. Agenda > Jour offers "Accepter" but no decline.
- **Notification 1** (type request) is hidden from the list yet counted as unread, so the bell dot only clears with "Tout marquer comme lu" and no pending request. The messages dot is static and never clears. Reading Marc's thread does not mark notification 2 as read.
- **Decline toast** is always feminine ("{nom} sera notifiée"), including for Thomas.
- **Availability switch**: pausing targets the dot, but the animation is on its `::after`, so the green ring keeps pulsing when unavailable. Home availability and "Visibilité carte live" are two unlinked switches with the same message.
- **Documents**: no file picker, no removal, no rejection state; identity document is absent from the settings list; SAP is self-declared with no proof; the only way past review is a demo button.
- **Imprint**: no path from "envoyée" to "reçue"; keyed by client name; newly accepted clients have no avatar mapping.
- **Blocking**: pending requests do not stop an hour from being blocked; blocked hours do not affect requests.
- **"Où coachez-vous ?" summary** ignores the hide flags, shows an empty bold radius when none is picked, and only reflects the school link after another re-render. Radius cannot be cleared.
- **Parcours**: text is injected into textareas unescaped; re-render on chip tap drops focus; chips stay clickable while struck.
- **Month view**: other weeks use fake dots; the "current day" highlight (`.mday.cur`) can never apply.
- **Dead code**: `POOL`, `listBlock`, `addFrom` / `addPalmares` / `addEvents` / `addExp` / `rm…`, experience fields (`exp`, `expNA`, `expHide`), `schoolOpts`, `pickSchool`, `SHIELD_ICON`, `lockState.showErrors`, notification types booking and offer; unused styles `.stat-card`, `.day-strip` / `.day-chip`, `.slot-*`, `.splash-bar`, `.parc-add`, `.parc-item`, `.opt-na`, `.cp-missing`, `.lock-ic.ok`; undefined variable `--bg` (fallback used).
- **Missing entirely**: athlete tracking or performance monitoring, client list or client file, reviews list, session creation by the coach, recurring availability, payment setup, sign-in / sign-up credentials (no e-mail or password step), plan comparison or checkout, any persistence (state resets on reload).
