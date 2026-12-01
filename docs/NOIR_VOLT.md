# BoldUP — Noir / Volt

Noir / Volt est la refonte complète de BoldUP demandée par le client le 30 novembre 2026 : une nouvelle identité (noir, vert volt `#C2F53F`, blanc), une application pour les sportifs et une application pour les coachs (« BoldUP Pro »), construites sur la base de la V2, dont les parcours restent en place.

Ce document décrit ce qui a été demandé, ce qui est livré écran par écran, ce qui est réel et ce qui est une démonstration, où trouver chaque chose dans l'application et dans le code, comment le vérifier, et ce qu'il faudrait faire pour le mettre en ligne.

**État au 1er décembre 2026 : cette version est en ligne sur https://bold-up.vercel.app.** Le code est celui de la branche `noir-volt` (commit `3864243`, publiée sur le dépôt distant). Les six migrations `20261130*` ont été appliquées à la base de production, et les lieux de démonstration (clubs, spots, évènements, 9 lieux partenaires fictifs, 5 boutiques) y ont été recréés avec `db:seed:places`. Les comptes existants et leurs mots de passe n'ont pas changé. Le scénario complet de démonstration (`db:seed`) n'a **pas** été relancé en production : les coachs de démonstration en ligne n'ont donc pas encore les nouveaux contenus (palmarès, langues, badge SAP, historique de revenus). La branche `main` contient toujours la version précédente.

L'interface est en français par défaut ; l'anglais reste disponible depuis le sélecteur FR / EN. La marque s'écrit **BoldUP** (et **BoldUP Pro** côté coachs).

## 1. Ce qui a été demandé

Trois sources ont été reçues le 30 novembre 2026 :

- le logo officiel (la marque « b » et sa flèche), redessiné dans `src/components/brand/logo.tsx` avec les formes et les deux couleurs de la marque ;
- un prototype HTML de l'application des sportifs, inventorié dans [noir-volt/prototype-athlete.md](noir-volt/prototype-athlete.md) ;
- un prototype HTML de l'application des coachs, inventorié dans [noir-volt/prototype-pro.md](noir-volt/prototype-pro.md).

Les fichiers reçus (logo et prototypes) ne sont pas conservés dans le dépôt : seuls leurs inventaires le sont.

Le brief mentionnait aussi la transcription d'une réunion. **Elle n'a pas été fournie** : rien dans cette version n'en tient compte.

Le brief, en résumé : noir, volt, blanc, des gris si nécessaire. Une application sportive, énergique, haut de gamme et sobre, pour les hommes comme pour les femmes. Typographie forte, photographie de sport, icônes cohérentes, espacement généreux. Pas d'apparence générique, pas de dégradés superflus, pas de murs de cartes identiques. La carte est la priorité. Un vrai système d'animation. D'abord pour le téléphone, utilisable sur grand écran. Tout en français. Garder toutes les fonctions des deux prototypes et de l'application existante. Aucun bouton mort, aucun écran inachevé. Des données de démonstration réalistes, clairement séparées des données réelles.

Le cahier des charges de construction qui en a été tiré (système graphique, liste de recette, contrat de base de données) est dans [noir-volt/SPEC.md](noir-volt/SPEC.md).

## 2. Ce qui est livré

### 2.1 Identité et mouvement (partout)

| Sujet | Ce qui est en place |
|---|---|
| Couleurs | Fond noir, trois niveaux de surface gris très foncé, texte blanc et gris. Le volt est réservé à l'action principale, à l'état actif et aux chiffres clés. Le rouge ne sert qu'aux erreurs. **Il n'y a plus de couleur par discipline** : `data-tone` ne distingue plus que « partenaire » (volt) et « référencé » (gris). |
| Typographie | Titres en Archivo (grands, serrés), chiffres en numéraux tabulaires, texte en Inter. |
| Photos | Affichées en noir et blanc ou assombries, pour que le volt reste la seule couleur. |
| Logo | Marque officielle redessinée sur sa grille, mot « Bold » en blanc et « UP » en volt, pastille « PRO » côté coachs. |
| Ouverture | Écran d'ouverture animé : le « b » monte, la flèche se dessine, puis l'écran se retire. Joué une fois par onglet du navigateur, sans bloquer les gestes. |
| Mouvement | Fondu à chaque changement de page, squelettes de chargement à la forme du contenu (31 écrans), chiffres qui comptent, jauges et anneaux qui se remplissent, coche de confirmation qui se dessine, entrées en cascade, retour au toucher, survol sur grand écran. Le réglage « réduire les animations » du système (`prefers-reduced-motion`) les neutralise toutes. |
| Navigation sportifs | Téléphone : Accueil · Coachs · **Carte** (au centre, surélevée) · Agenda · Profil. Grand écran : navigation dans l'en-tête. |
| Navigation coachs | Téléphone : Aujourd'hui · Agenda · Profil, avec Demandes, Messages et Notifications dans la barre du haut. À partir de 1024 px : navigation latérale qui liste tous les écrans. |

### 2.2 Côté sportifs

| Écran | Où | Ce que ça fait |
|---|---|---|
| **Accueil** | `/` | La journée en un coup d'œil (pas, calories, minutes actives, météo : données de démonstration, étiquetées), puis « Trouver mon COACH ». La recherche s'ouvre sur place : familles de disciplines et leurs sous-catégories, jauge de précision, ville et rayon, budget, disponibilité, lieu de séance, tri ; le même panneau cherche aussi un club, un spot ou un évènement. Viennent ensuite les évènements, les recommandations locales (partenaires en tête, onglets Tout / Partenaires / Salles / Clubs / Street workout / Boutiques), les coachs proches, une fenêtre sur la carte, « comment ça marche » et l'invitation BoldUP Pro. |
| **Activité** | `/activite` | Pas, calories et minutes actives du jour et des sept derniers jours, en anneaux et en barres, avec des objectifs réglables. Ces chiffres et la météo sont une démonstration ; la page le dit et annonce la connexion à Apple Santé et Google Fit. Les **séances avec un coach de la semaine**, elles, sont lues dans les réservations de la personne connectée. |
| **Recherche de coachs** | `/coachs` | Liste et carte synchronisées. 44 disciplines rangées en 10 familles. Filtres : discipline ou famille entière, distance, budget, disponibilité (aujourd'hui, en semaine, le week-end), lieu de séance (domicile, salle, extérieur, visio, entreprise), langue parlée, crédit d'impôt SAP, diplôme vérifié, forfait mensuel, tri par distance ou par prix. Un coach qui masque ses prix reste dans les résultats quel que soit le budget choisi (sa présence ne dit donc rien du montant) et passe en dernier dans le tri par prix. |
| **Profil d'un coach** | `/coach/<slug>` | Photo, badges, spécialités, langues, palmarès, interventions, prestations et prix (ou « Prix sur demande »), forfait mensuel, lieux et modes de déplacement, départements et rayon, diplômes (vérifié ou déclaré), école de formation, politique d'annulation du coach, réseaux sociaux. **Un champ que le coach a masqué n'est jamais rendu** : il n'est même pas transmis par la base (§5). Le badge « Crédit d'impôt 50 % » n'apparaît que si un administrateur a approuvé le justificatif SAP du coach. |
| **Réservation** | Profil d'un coach | Prestation, créneau (vues Jour / Semaine / Mois), lieu, message, récapitulatif avec la politique d'annulation. Après l'envoi : confirmation animée, récapitulatif, lien vers l'agenda et **fichier d'agenda** (.ics, fabriqué dans le navigateur). L'étape facultative « Garantir ma réservation » est une démonstration du parcours d'empreinte bancaire : elle ne contient aucun champ de carte et n'enregistre rien. |
| **Mon agenda** | `/reservations` | La prochaine séance et trois compteurs, le calendrier Jour / Semaine / Mois avec une porte vers « Activité », puis une carte par séance (à venir, passées). |
| **Profil** | `/compte` | Identité, **Statut BoldUP** calculé sur les séances réellement effectuées (Bronze dès l'inscription, Argent à 10 séances, Or à 35 ; remises jusqu'à −10 %, −15 %, −25 %), trois compteurs réels (séances, favoris, à venir), puis un menu dont chaque ligne fonctionne : Mes informations, Moyens de paiement, Notifications, Aide, Partenaires, déconnexion, suppression du compte. Aucun montant « économisé » n'est affiché : les séances sont réglées au coach, BoldUP ne peut pas le calculer. |
| **Favoris** | `/favoris` | Les coachs enregistrés. |
| **Évènements, clubs, street workout, salles, boutiques** | `/evenements`, `/clubs`, `/street-workout`, `/salles`, `/salles?type=shop` | Les listes et les fiches de la V2, à la nouvelle identité. Les lieux partenaires portent leur monogramme, leur offre et leurs horaires. |
| **Messages, notifications** | `/messages`, `/notifications` | Inchangés dans leur fonctionnement, à la nouvelle identité. |

### 2.3 La carte (`/carte`)

| Élément | Ce qui est en place |
|---|---|
| Coachs | Portrait dans un anneau volt, tarif de départ dessous. L'anneau **pulse doucement quand le coach accepte les demandes** (son propre réglage, donnée réelle). La position reste le centre de sa commune avec un décalage, jamais une adresse. |
| Lieux partenaires | Monogramme sur une tuile volt, drapeau d'offre (« −20 % », ou un cadeau quand l'offre n'a pas de pourcentage), fiche enrichie. |
| Lieux référencés (non partenaires) | Petit repère gris, discret. La différence se voit au premier regard. |
| Boutiques | Nouvelle couche. Les boutiques en ligne (sans adresse) sont listées avec la couche Boutiques ou le filtre Partenaires. |
| Évènements | Étiquette blanche portant la date. |
| Regroupements | Les repères proches fusionnent dans une bulle qui donne leur nombre et ce qu'elle contient ; la séparation et la fusion sont animées. Les personnes se regroupent entre elles, les partenaires entre eux, le reste ensemble ; le repère sélectionné reste seul. |
| Filtres | Tout, Coachs, Salles, Clubs, Street workout, Boutiques, Évènements ; bascule **« Partenaires »** ; disciplines ; recherche par ville ; « autour de moi » ; vue 3D ; « tout afficher ». L'état est dans l'adresse. |
| Fiche | Sur téléphone, un panneau qui s'ouvre en bas de l'écran sur un repère, à hauteur réduite, avec l'essentiel ; il s'étend jusqu'à la fiche complète en le tirant ou en le touchant, et se ferme en le tirant vers le bas. À partir de 768 px, un panneau latéral. Actions selon le repère : itinéraire (lieux et évènements, jamais un coach), appeler, voir la fiche, réserver, favori. La fiche ne quitte pas la carte tant que la personne ne le demande pas. |
| « À découvrir » | Quand rien n'est sélectionné, un rail propose d'abord les partenaires, puis les évènements des quatorze prochains jours, puis ce qui est le plus proche. |
| Offre partenaire | « Activer » une offre affiche un code et un motif carré. C'est une démonstration étiquetée : le code n'ouvre aucun droit et le motif n'est pas lisible par un lecteur. |

### 2.4 BoldUP Pro (`/pro`)

| Écran | Où | Ce que ça fait |
|---|---|---|
| **Création du profil** | `/pro/bienvenue` | Deux étapes. **Étape 1** : photo, nom, date de naissance, présentation, disciplines, diplôme, parcours (palmarès, interventions, spécialités, langues), où et comment le coach travaille (ville, formats, modes de déplacement, départements d'Île-de-France sur une carte, rayon, école de formation), horaires, prix. Chaque champ facultatif peut être marqué « non renseigné » (bouton ×) et chaque champ personnel peut être masqué du profil public (bouton œil) ; une légende explique les deux icônes. **Étape 2** : documents (pièce d'identité, diplôme, carte professionnelle, assurance, et agrément SAP facultatif), téléversés pour de bon dans le stockage privé. Puis « Vérification en cours ». **Seule la validation par un administrateur publie un profil** : l'application n'offre aucun raccourci. |
| **Aujourd'hui** | `/pro` | Interrupteur de disponibilité, trois chiffres réels de la journée, séances du jour, demandes en attente, raccourcis vers les messages, les notifications, les revenus et le suivi. Avant la validation : carte d'état, pourcentage d'avancement et liste des étapes restantes. |
| **Demandes** | `/pro/demandes` | Accepter ou refuser ; onglets En attente, Confirmées, Historique. |
| **Mon agenda** | `/pro/agenda` | Vues Jour / Semaine / Mois. Dans la semaine, toucher une heure ouverte la **bloque**, la toucher de nouveau la rouvre ; une heure bloquée n'est plus proposée aux sportifs. La vue Jour donne une **estimation de ce que rapporte la journée** (brut, cotisations, net, net horaire trajets compris), marquée « estimation indicative ». L'onglet Disponibilités garde les horaires hebdomadaires, le pas des créneaux, le délai minimum et les jours de congé. |
| **Profil et revenus** | `/pro/profil` | **Paramètres** : informations publiques, disciplines, parcours, lieux, prestations et forfait mensuel avec leur visibilité, politique d'annulation, diplômes et documents avec leur état réel, SAP, réseaux sociaux, visibilité sur la carte, plan, compte, notifications. **Mes revenus / stats** (`?vue=revenus`) : chiffres du mois, explorateur Jour / Semaine / Mois, six mois en barres, dernières transactions, tous calculés à partir des séances réellement effectuées. Le net est une estimation à 78,8 % du brut, signalée comme telle. |
| **Abonnement** | `/pro/abonnement` | Starter 29 €, Pro 49 €, Premium 69 € par mois, « aucune commission BoldUP sur vos séances ». Le choix du plan est enregistré. **Rien n'est facturé** : la section Facturation est étiquetée « Démo ». Aucune fonction n'est aujourd'hui réservée à un plan ; les avantages annoncés par plan sont marqués « Bientôt ». |
| **Empreinte bancaire** | Agenda, tableau de bord, paramètres | Le parcours du prototype (envoyer, relancer, annuler, reçue), client par client, étiqueté « Démo » : aucun prestataire de paiement n'est connecté et l'état reste dans le navigateur du coach. La **politique d'annulation** (gratuit jusqu'à 12, 24 ou 48 h avant ; ensuite 50 ou 100 %) est, elle, enregistrée et affichée sur le profil public. |
| **Documents** | `/pro/documents` | Téléversement, pré-vérification technique simulée, historique : comme avant, avec deux types de plus (pièce d'identité, agrément SAP). |
| **Suivi des sportifs** | `/pro/suivi` | Écran marqué **« Bientôt »**. Il liste les vrais clients du coach (tirés de ses séances) et six aperçus verrouillés, dessinés sans aucun chiffre. Rien n'y fait semblant de fonctionner. |
| **Notifications** | `/pro/notifications` | En deux groupes (aujourd'hui, plus tôt) ; une demande en attente se traite sur place ; « tout marquer comme lu ». |
| **Export** | `/pro/export` | Télécharge en un fichier JSON les données du coach connecté (profil, prestations, disponibilités, documents listés, réservations). |
| **Messages** | `/pro/messages` | Inchangés, à la nouvelle identité. |

### 2.5 Back-office (`/admin`)

Il fonctionne comme avant et prend la nouvelle identité. Deux ajouts : la fiche d'un lieu partenaire reçoit son monogramme, son offre et ses horaires (`/admin/salles`), et les deux nouveaux types de document (pièce d'identité, SAP) passent par la même revue que les autres.

## 3. Ce qui est réel, ce qui est une démonstration

Règle tenue partout : un chiffre qu'une personne voit sur elle-même vient de la base, ou porte l'étiquette « Démo ». Les données de démonstration qui ne sont pas dans la base vivent dans `src/lib/demo/`.

| Réel (lu ou écrit dans la base) | Démonstration (étiquetée « Démo ») |
|---|---|
| Comptes, profils de coach, documents téléversés, revue par un administrateur | Pas, calories, minutes actives, météo (`src/lib/demo/activity.ts`) : fictifs, la météo n'appelle aucun service |
| Recherche, disponibilités, créneaux libres, demandes de séance, messagerie, favoris | « Garantir ma réservation » côté sportif : aucun champ de carte, rien d'enregistré |
| Statut BoldUP : calculé sur les séances effectuées | Empreinte bancaire côté coach : état gardé dans le navigateur |
| Revenus et statistiques du coach : calculés sur ses séances effectuées (BoldUP ne prélevant rien, le revenu est la somme des prix) | « Prochain virement » : BoldUP ne verse rien ; le montant reprend les séances des 14 derniers jours |
| Choix du plan, politique d'annulation, champs masqués, heures bloquées, réseaux sociaux | Facturation du plan : rien n'est débité, aucune facture |
| Badge SAP : uniquement sur document approuvé | Lieux partenaires, boutiques, clubs, spots et évènements créés par le seed (marqués `is_demo`), boutiques en ligne, codes d'offre |
| Pulsation d'un coach sur la carte : son réglage « j'accepte les demandes » | Coachs, clients et documents du scénario de démonstration (marqués `is_demo`) |

Ce qui n'existe pas et n'est pas simulé : **aucune note, aucun nombre d'avis, aucun classement, aucun badge « Top Coach »** (il n'y a pas de système d'avis ; l'écran des revenus le dit à la place du chiffre). **Aucune marque réelle n'est présentée comme partenaire** : les partenaires de démonstration sont des commerces inventés, avec des numéros de téléphone de la plage réservée à la fiction (01 99 00).

Enregistré sur l'appareil seulement, et l'écran le dit : le profil sportif facultatif du sportif (date de naissance, sexe, taille, poids, séances par semaine), ses objectifs d'activité, et ses préférences de rappels et d'e-mails (qui ne sont pas encore envoyés). Les préférences de notification du coach sont enregistrées dans la base, mais ne changent pas encore ce qui est envoyé : tout arrive dans l'application.

## 4. Adresses et paramètres

| Page | Paramètres d'URL |
|---|---|
| `/coachs` | Existants : `sport`, `ville`, `lat`, `lng`, `moi`, `rayon`, `prix`, `salles=0`, `dispo=aujourdhui\|semaine\|weekend`, `lieu=domicile\|salle\|exterieur\|visio`, `tri=prix`. Nouveaux : `famille=<famille de disciplines>` (ignoré si `sport` est présent), `lieu=entreprise`, `langue=<langue>`, `sap=1`, `diplome=1`, `forfait=1`, et `prix=100` |
| `/carte` | `couche=coachs\|salles\|clubs\|street-workout\|boutiques\|evenements`, `partenaires=1`, `sport`, `ville`, `lat`, `lng`, `moi=1`, `id=<repère à ouvrir>` |
| `/salles` | `type=<catégorie>` (par exemple `shop` pour les boutiques), `partenaires=1` |
| `/reservations` | `cal=jour\|semaine\|mois`, `date=AAAA-MM-JJ`, `vue=passees` |
| `/activite`, `/compte`, `/favoris` | Aucun |
| `/pro/bienvenue` | `etape=documents` (étape 2) |
| `/pro/agenda` | `cal`, `date`, `vue=disponibilites` |
| `/pro/demandes` | `vue=confirmees\|historique` |
| `/pro/profil` | `vue=revenus` ; ancres `#identite`, `#coaching`, `#parcours`, `#lieu`, `#prestations`, `#annulation`, `#qualifications`, `#reseaux`, `#visibilite`, `#compte` |
| `/pro/abonnement`, `/pro/suivi`, `/pro/notifications`, `/pro/documents` | Aucun |
| `/pro/export` | Téléchargement JSON, réservé au coach connecté |

Les familles de disciplines (`famille=`) : `musculation`, `forme`, `cross`, `yoga`, `danse`, `combat`, `eau`, `running`, `balle`, `autres`. Les pages de la V2 (`/clubs`, `/street-workout`, `/evenements`, fiches, `/api/events/<slug>/ics`) gardent leurs paramètres : voir [V2.md](V2.md).

## 5. Données

Six migrations, dans `supabase/migrations/`, à appliquer dans l'ordre de leur nom.

| Migration | Ce qu'elle fait |
|---|---|
| `20261130100000_noir_volt_places.sql` | `venues` : `partner_offer` (offre courte), `brand_initials` (monogramme, 1 à 3 lettres), `opening_hours`. |
| `20261130100100_noir_volt_sports.sql` | `sports.group_key` : la famille d'une discipline. |
| `20261130100110_noir_volt_sports_data.sql` | Range les dix disciplines existantes dans leur famille, renomme « Boxe » en « Boxe anglaise », ajoute 34 disciplines (données de référence, pas de démonstration). Crée `sap_approved_coach_ids()`, qui répond à une seule question publique : quels coachs ont un document SAP approuvé. |
| `20261130100200_noir_volt_pro.sql` | `coach_profiles` : date de naissance, palmarès, interventions, spécialités, langues, modes de déplacement, départements, séances en entreprise, forfait mensuel, prix masqués, réseaux sociaux, `hidden_fields`, `not_provided`, politique d'annulation, déclaration SAP, plan. Types de document `identity` et `sap` (non obligatoires). Table `availability_blocks` (heures fermées à la main) : seul le coach y écrit, lui et les administrateurs la lisent. |
| `20261130100210_noir_volt_pro_more.sql` | `coach_profiles.notification_prefs`. Un bloc par heure de début ; un bloc ne peut ni dépasser 24 h ni recouvrir une séance ou une demande en cours. `open_slots` n'offre plus un créneau qui recouvre un bloc, donc `request_booking` le refuse aussi. |
| `20261130100300_noir_volt_privacy.sql` | **Ce qu'un coach masque est masqué par la base, pas seulement par les écrans.** Détail ci-dessous. |

### Confidentialité des champs masqués

Les clés que le coach peut masquer ou laisser « non renseigné » : `photo`, `birth_date`, `bio`, `palmares`, `interventions`, `specialties`, `languages`, `formats`, `travel_modes`, `departments`, `radius`, `school`, `prices`, plus les réseaux sociaux (`socials_hidden`). « Non renseigné » ne vaut que pour les champs facultatifs : `birth_date`, `palmares`, `interventions`, `specialties`, `languages`, `travel_modes`, `school`.

La dernière migration retire aux rôles de l'API (`anon`, `authenticated`) la lecture directe de `coach_profiles` et de `coach_services`, et ne leur rend, colonne par colonne, que ce qui est public par nature (nom, ville, statut, réglages de réservation, politique d'annulation). Ensuite :

- le public lit `coach_profiles_public` et `coach_services_public`. Ces vues renvoient les mêmes lignes que les règles de sécurité existantes, avec les valeurs masquées vidées **pour tout le monde**, y compris l'aperçu du coach lui-même et un administrateur. La date de naissance ne sort jamais de la base : au plus un âge, et seulement s'il n'est pas masqué. Sous « Prix sur demande », aucun montant n'est renvoyé. Un réglage dont la valeur serait inconnue vaut « masqué » ;
- le coach (sa propre ligne) et les administrateurs lisent les vraies valeurs par `coach_profiles_private` et `coach_services_private` ;
- les écritures ne changent pas : le coach modifie toujours sa ligne dans la table ;
- `request_booking` n'accepte plus que le lieu « à convenir » quand le coach masque où il travaille, pour que la réponse ne révèle pas ce que le profil ne montre plus.

Deux conséquences à connaître. Une colonne ajoutée plus tard à ces deux tables est **privée par défaut** tant qu'on ne l'ajoute pas à l'autorisation ou à la vue publique. Et cette migration **n'est pas compatible avec le code de la V2**, qui lit ces colonnes directement dans les tables (voir §8). L'en-tête du fichier donne la marche à suivre pour l'annuler.

### Données de démonstration

`npm run db:seed` (scénario complet, comptes compris) crée huit coachs, quatre clients et un administrateur fictifs. Les coachs portent maintenant un profil complet : par exemple un coach approuvé avec un document SAP approuvé, six mois de séances effectuées et des heures bloquées ; une coach qui masque ses prix ; une coach dont le SAP est déclaré mais pas encore validé (donc sans badge) ; un coach qui masque sa date de naissance.

`npm run db:seed:places` (uniquement les lieux, sans toucher aux comptes) crée, en plus des 10 clubs, 10 spots et 13 évènements de la V2 : **7 lieux partenaires** (deux salles, un studio, trois boutiques, une école de formation) et **5 boutiques simplement référencées**. Deux des dix clubs deviennent partenaires, et la salle partenaire du scénario principal reçoit son monogramme et son offre. Trois boutiques en ligne fictives sont définies dans le code (`src/lib/demo/partners.ts`), pas dans la base.

Tout est fictif, marqué `is_demo` et affiché avec l'étiquette « Démo ».

## 6. Dans le code

| Sujet | Fichiers |
|---|---|
| Couleurs, typographie, animations, repères de carte | `src/app/globals.css` |
| Logo, écran d'ouverture | `src/components/brand/logo.tsx`, `splash.tsx`, `public/brand/boldup-mark.svg` |
| Kit d'animation, fondu de page | `src/components/ui/motion.tsx` (`CountUp`, `Meter`, `ActivityRing`, `BarChart`, `SuccessMark`, `Reveal`), `page-fade.tsx` ; un `loading.tsx` par écran qui charge des données |
| Accueil | `src/app/(site)/page.tsx`, `src/components/site/home-day.tsx`, `home-finder.tsx`, `home-places.tsx`, `home-map-teaser.tsx` |
| Activité | `src/app/(site)/activite`, `src/components/activity/*` |
| Profil du sportif, Statut BoldUP | `src/app/(site)/compte`, `src/components/account/*`, `src/lib/loyalty.ts` |
| Familles de disciplines | `src/lib/disciplines.ts` (les disciplines elles-mêmes sont dans la table `sports`) |
| Recherche de coachs | `src/components/site/discovery.tsx`, `src/lib/search.ts`, `src/lib/search-params.ts` |
| Profil public d'un coach | `src/app/(site)/coach/[slug]/page.tsx`, `src/lib/data/coaches.ts` |
| Réservation, fichier d'agenda, démonstration de garantie | `src/components/booking/booking-panel.tsx`, `ics.ts`, `guarantee-demo.tsx` |
| Carte | `src/app/(site)/carte`, `src/components/explore/explore-map.tsx`, `src/components/map/map-view.tsx`, `markers.ts`, `cluster.ts`, `map-sheet.tsx`, `sheet-snap.ts`, `map-theme.ts`, `src/lib/explore.ts` |
| BoldUP Pro | `src/app/pro/*`, `src/components/pro/*`, `src/lib/actions/pro.ts`, `src/lib/data/pro.ts` |
| Vocabulaire et règles du profil coach (champs masquables, plans, politique d'annulation, estimations de revenu) | fin de `src/lib/domain.ts` |
| Calcul des revenus et statistiques | `src/components/pro/stats.ts` |
| Données de démonstration hors base | `src/lib/demo/activity.ts`, `partners.ts`, `pro.ts` |
| Données de démonstration en base | `scripts/seed.ts`, `scripts/lib/demo-places.ts`, `scripts/seed-places.ts` |
| Textes | `src/lib/i18n/dict/*.ts`, dont deux nouveaux espaces : `athlete.ts` et `map.ts` (français et anglais côte à côte) |
| Captures d'écran pour la revue visuelle | `scripts/dev/shot.cjs`, `scripts/dev/sheet.cjs` ; le dossier `.shots/` est ignoré par git |

## 7. Vérifications

| Niveau | Commande | Résultat au 30 novembre 2026 |
|---|---|---|
| Types et lint | `npm run typecheck`, `npm run lint` | Sans erreur (relancés à la rédaction de ce document) |
| Tests unitaires | `npm test` | 243 tests dans 11 fichiers, tous passés (relancés à la rédaction) : recherche et familles de disciplines, calendrier, regroupements et fiche de la carte, rail « À découvrir », Statut BoldUP, données d'activité, règles et revenus de BoldUP Pro, concordance entre la vue SQL de confidentialité et le code |
| Règles de la base | `npm run test:db` | Passés selon l'équipe de construction ; couvrent les champs masqués, les heures bloquées et les vues. Non relancés à la rédaction |
| Bout en bout | `npm run test:e2e` | 21 tests (parcours V1, V2 et téléphone) passés selon l'équipe de construction. Non relancés à la rédaction |

La migration de confidentialité était encore en cours de finalisation pendant la rédaction de ce document ; le §5 décrit le fichier tel qu'il était alors. **Relancer toute la chaîne avant une mise en ligne** :

```bash
npm run lint && npm run typecheck && npm test && npm run test:db && npm run test:e2e
```

Les tests de bout en bout sont ceux de la V1 et de la V2, ajustés à la nouvelle interface. Les écrans nouveaux (activité, création du profil coach, abonnement, suivi, export, heures bloquées, fiche de carte) n'ont pas encore de test de bout en bout dédié : leur logique est couverte par les tests unitaires et les règles par les tests de base.

### En local

```bash
npm install
npm run db:start      # Supabase local, applique supabase/migrations
npm run db:reset      # sur une base locale déjà créée : l'efface et rejoue toutes les migrations
npm run db:seed       # scénario de démonstration complet, comptes compris
npm run dev           # http://localhost:3000
```

Comptes de démonstration (les mots de passe sont écrits par le seed dans `.demo-credentials.md`, ignoré par git) :

| Rôle | E-mail | État |
|---|---|---|
| Coach | alexandre@boldup.test | Approuvé et publié, SAP approuvé, six mois de séances, heures bloquées |
| Coach à valider | yanis@boldup.test | En attente de validation : à approuver depuis `/admin` |
| Sportive | camille@boldup.test | Des réservations et un favori |
| Administrateur | admin@boldup.test | Back-office |
| Autres coachs | nadia@, sarah@, thomas@, ines@, mehdi@, lucas@boldup.test | Sarah masque ses prix ; Inès a un SAP déclaré, pas encore validé ; Thomas masque sa date de naissance |
| Autres clients | julien@, sofia@, hugo@boldup.test | Historique de séances avec Alexandre |

À la main :

1. Ouvrir `/` dans un nouvel onglet : l'écran d'ouverture, puis la journée et « Trouver mon COACH ». Ouvrir la recherche, choisir « Sports de contact » puis une discipline : le bouton annonce le nombre de coachs trouvés (« Voir 3 coachs ») et mène aux résultats.
2. `/coachs` : ouvrir les filtres, activer « Crédit d'impôt 50 % (SAP) » : seul le coach dont le justificatif est approuvé reste.
3. Profil de Sarah Lemoine : « Prix sur demande », aucun montant nulle part. Profil d'Alexandre Moreau : badge « Crédit d'impôt 50 % », choisir un créneau, envoyer la demande, télécharger le fichier d'agenda, ouvrir « Garantir ma réservation ».
4. `/carte` : toucher un partenaire (tuile volt), étendre la fiche, activer l'offre ; activer « Partenaires » ; essayer Boutiques et la vue 3D.
5. `/compte` en tant que Camille : le Statut BoldUP et ses compteurs ; `/activite`.
6. En tant qu'Alexandre : `/pro` (interrupteur de disponibilité), `/pro/agenda` (bloquer une heure, vue Jour pour l'estimation), `/pro/profil?vue=revenus`, `/pro/abonnement` (changer de plan), `/pro/suivi`.
7. Créer un compte coach depuis `/inscription`, suivre `/pro/bienvenue`, masquer un champ, envoyer les documents ; puis approuver le coach en tant qu'administrateur et vérifier que le champ masqué n'apparaît pas sur le profil public.
8. Sur téléphone (ou fenêtre étroite) : les barres d'onglets, la fiche de la carte tirée au doigt.

## 8. Mise en ligne

**Elle a été faite le 1er décembre 2026**, dans cet ordre : construction du déploiement de production sans bascule du domaine (`vercel deploy --prod --skip-domain`), application des migrations (`db:push`), bascule du domaine (`vercel promote`), puis `db:seed:places`. Les pages coachs de l'ancienne version ont été indisponibles une quinzaine de secondes entre les migrations et la bascule. Vérifié ensuite sans connexion : toutes les pages publiques répondent, la carte affiche portraits, partenaires et bulles, la fiche s'ouvre, le profil coach et le calendrier de réservation s'affichent, aucune erreur dans la console. Les parcours connectés n'ont pas été rejoués sur la production. Ce qui suit reste la marche à suivre pour un prochain déploiement.

```bash
npx vercel env pull .env.production.local --environment=production
ENV_FILE=.env.production.local npm run db:push -- --yes                  # les six migrations Noir / Volt, dans l'ordre
ENV_FILE=.env.production.local npm run db:seed:places -- --allow-remote  # lieux partenaires, boutiques, clubs, spots, évènements de démonstration
npx vercel deploy --prod                                                 # depuis la branche noir-volt
rm .env.production.local
```

Trois différences avec la mise en ligne de la V2, à lire avant de lancer quoi que ce soit :

1. **Les migrations ne sont plus toutes sans effet sur l'ancien code.** Les cinq premières ajoutent des colonnes, des tables, des disciplines et une condition à `open_slots` ; elles ne retirent rien de ce que lit le code de la V2, mais se voient dès leur application : la V2 listerait les 34 nouvelles disciplines et « Boxe anglaise » à la place de « Boxe ». La sixième (confidentialité) ferme aux visiteurs la lecture directe de colonnes que le code de la V2, aujourd'hui en production, lit dans les tables. Entre la fin de `db:push` et la fin du déploiement, les listes et les profils de coachs du site en ligne échoueront. Enchaîner les deux étapes sans attendre, à une heure creuse. Inversement, le nouveau code a besoin des vues créées par cette migration : il ne peut pas être déployé avant.
2. **Un retour arrière du code demande un retour arrière de la base** : rendre la lecture des deux tables, supprimer les quatre vues et rétablir `request_booking` (la procédure est en tête de `20261130100300_noir_volt_privacy.sql`). Les cinq autres migrations peuvent rester.
3. **`db:seed:places` ne remplit pas les profils des coachs.** Il ne touche ni aux comptes ni aux mots de passe. Les coachs de démonstration déjà en production garderaient donc des rubriques vides (langues, palmarès, spécialités), le plan et la politique d'annulation par défaut, pas de badge SAP, et aucun des six mois de séances qui alimentent l'écran des revenus. Pour obtenir le scénario complet il faut `npm run db:seed -- --allow-remote`, qui **supprime et recrée tous les comptes de démonstration** ; leurs mots de passe ne restent les mêmes que si le fichier `.demo-credentials.json` de la machine contient encore ceux de la production (ou si `DEMO_PASSWORD_COACH`, `_CUSTOMER`, `_ADMIN` sont fournis). C'est une décision à prendre avant la mise en ligne.

La branche est publiée sur le dépôt distant. Si Vercel crée des déploiements de prévisualisation pour les branches, la base à laquelle ils se connectent n'a pas été vérifiée.

Après le déploiement, vérifier sur l'adresse publique : l'accueil et l'écran d'ouverture, `/coachs` (résultats et repères), un profil de coach, `/carte` (portraits, partenaires, fiche), la connexion d'un coach et `/pro`, la connexion d'un administrateur et la file de validation. Puis les parcours connectés de la liste [DEPLOYMENT.md](DEPLOYMENT.md).

## 9. Limites connues et suite

**Écarts avec les prototypes**

Les cinq premiers ont été signalés par l'équipe de construction. Les trois derniers ont été relevés en relisant le code pour écrire ce document : ils sont à confirmer avec elle et avec le client.

- **Pas de raccourci de démonstration après l'envoi des documents.** Le prototype déverrouille l'espace coach d'un geste ; ici seule la validation par un administrateur publie un profil. C'est voulu.
- **L'étape 2 de la création du profil suit les documents exigés par la base** : carte professionnelle et assurance obligatoires, pièce d'identité et diplôme recommandés. Le prototype en exigeait quatre. La liste des documents obligatoires se règle dans le back-office.
- **Seuils du Statut BoldUP en partie choisis par nous.** Le prototype place Or à 35 séances et annonce des remises « jusqu'à −25 % ». Bronze dès l'inscription, Argent à 10 séances et les plafonds de −10 % et −15 % sont notre choix, à confirmer par le client.
- **La couche météo et la boussole de la carte du prototype ne sont pas reconstruites.**
- **Aucun avis ni note**, ceux du prototype étant fictifs.
- **Pas de promotions par coach** (« Offre du moment », filtre « Bons plans ») : la base ne contient aucune donnée de promotion, et rien n'est inventé.
- **Pas de recherche par département ni par école de formation côté sportifs.** La recherche se fait par ville et rayon ; les départements et l'école d'un coach sont affichés sur son profil.
- **Un coach à « Prix sur demande » reste dans les recherches par budget.** Le prototype l'en retirait dès qu'un prix maximum était choisi ; ici il reste listé quel que soit le budget, pour que le filtre ne révèle rien du montant masqué.

**Limites fonctionnelles**

- **Une séance « en entreprise » ne peut pas encore être réservée comme telle.** Le filtre et le profil l'affichent, mais la demande passe par « à convenir ».
- **Profil sportif et objectifs d'activité enregistrés sur l'appareil seulement** : ils ne suivent pas la personne d'un appareil à l'autre.
- **Activité : données de démonstration.** La connexion à Apple Santé et Google Fit reste à faire.
- **Aucun paiement.** Garantie de réservation, empreinte bancaire, virements et facturation des plans sont des démonstrations ; il faudra un prestataire de paiement.
- **Les plans n'ouvrent ni ne ferment aucune fonction** pour l'instant.
- **Suivi des sportifs : écran d'annonce uniquement.**
- **Partenaires fictifs.** Un vrai programme demande des accords signés et un moyen de valider une offre en caisse.
- **Préférences de notification** : enregistrées, pas encore appliquées ; aucun rappel par e-mail ni notification push n'est envoyé.

**Vérifications qui restent à faire**

- **L'anglais est complet** (une clé manquante est une erreur de compilation) **mais n'a été relu que par sondage.**
- **Les gestes de la fiche de carte ont été testés avec un toucher émulé**, pas sur un vrai téléphone.
- **Safari et Firefox n'ont pas été testés** ; les tests automatiques tournent sur Chromium.
- **Pas de test de bout en bout dédié aux nouveaux écrans** (§7).
- **La transcription de réunion citée par le brief n'a pas été reçue** : la comparer à cette version quand elle le sera.

**Suite proposée** : relancer toute la chaîne de tests sur l'état final de la branche ; faire valider par le client les écarts ci-dessus et les seuils de fidélité ; décider du sort des comptes de démonstration en production (§8) ; relire l'anglais ; essayer sur de vrais téléphones et sur Safari ; ajouter les tests de bout en bout des nouveaux parcours ; puis mettre en ligne.
