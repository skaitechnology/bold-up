# Proposition : espace partenaire

## Option A — Géré par BoldUP

Le partenaire envoie son offre par formulaire, l'équipe la vérifie et la publie. L'administration sait **déjà** modifier le statut partenaire, l'offre, le monogramme et les horaires d'un lieu.

À ajouter : formulaire d'envoi, dates de début et de fin, file « offres à valider ».

## Option B — Espace partenaire

Le partenaire se connecte et gère sa fiche, ses photos, ses promotions, ses offres exclusives, leurs dates et sa visibilité. Rien n'est public avant validation.

À ajouter :
- un rôle `partner` et une table `venue_members` (qui gère quel lieu) ;
- `venue_drafts` et `offers` avec les états brouillon, à valider, publié, refusé, expiré ;
- une règle de base de données : un partenaire ne touche qu'à ses lieux, et ne peut pas se publier lui-même ;
- la vérification que la personne représente bien l'établissement (fonction de revendication, champ `claim_status` déjà présent).

| | A | B |
|---|---|---|
| Effort | faible | élevé |
| Charge pour l'équipe | chaque offre à la main | validation seulement |
| Bon moment | jusqu'à une vingtaine de partenaires | au-delà |

## Option payante

Gratuit : fiche et une offre. Payant : plusieurs offres, mise en avant sur la carte (signalée comme sponsorisée), statistiques réelles. Aucun prix n'est fixé ici.

## Recommandation

Commencer par **A**, avec les tables `offers` conçues pour B. Passer à B quand le modèle commercial est validé.
