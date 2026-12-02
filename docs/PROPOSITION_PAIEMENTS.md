# Proposition : paiements, empreinte bancaire, abonnement coach

Rien de ce qui suit n'est activé. Aucun paiement n'existe dans l'application. Sources lues le 2 décembre 2026.

## 1. Payer une séance : Stripe Connect

- **Montage conseillé : « destination charges »** avec `on_behalf_of`. Le client paie sur BoldUP, Stripe verse la part du coach sur son compte. Stripe présente ce type de paiement comme le plus adapté aux places de marché ([source](https://docs.stripe.com/connect/charges)).
- **Conséquence** : remboursements et litiges passent d'abord par le compte de BoldUP. Il faut une réserve et une règle de récupération auprès du coach.
- **Carte** : saisie dans les composants de Stripe (Checkout ou Payment Element). BoldUP ne voit et ne stocke jamais un numéro de carte.
- **Coach** : il ouvre un compte Stripe hébergé (identité, IBAN). BoldUP ne garde que son identifiant de compte.
- **Source de vérité** : les webhooks signés de Stripe, jamais le retour du navigateur.

Tables à ajouter : `payment_accounts` (coach), `payments` (réservation, montant, état, identifiants Stripe), `payment_events` (webhooks déjà traités). Écriture réservée au serveur.

## 2. Empreinte bancaire contre les absences

Une préautorisation en ligne dure **7 jours en général**, parfois moins ([source](https://docs.stripe.com/payments/place-a-hold-on-a-payment-method)). Elle ne convient donc pas à une séance réservée trois semaines avant.

| Séance | Solution |
|---|---|
| Dans 5 jours ou moins | Préautorisation (`capture_method=manual`), prélevée en tout ou partie, sinon libérée |
| Plus loin | Carte enregistrée avec accord écrit (SetupIntent), puis préautorisation quelques jours avant |

- Le débit d'une carte enregistrée peut être refusé ou demander une nouvelle validation de la banque. Le coach doit le savoir.
- Le client accepte avant : montant maximum, délai d'annulation gratuite, cas de prélèvement ([source](https://docs.stripe.com/payments/save-and-reuse)). Ces conditions sont à faire relire par un juriste.
- Le coach déclare l'absence, le client a 24 h pour contester, puis le prélèvement part.
- L'écran est prêt : « Demander une empreinte bancaire », à côté de « Envoyer un rappel », est affiché inactif avec la mention « Bientôt ».

## 3. Abonnement BoldUP Pro

1. Le coach crée son compte sur le site. 2. Il s'abonne avec Stripe Billing. 3. Il se connecte à son espace. 4. Un webhook met à jour `subscriptions`, et la base ouvre ou ferme les fonctions.

En cas d'impayé : quelques jours de grâce, puis retour à l'offre de base. Jamais de perte de données ni de réservations.

## 4. Apple et Google

Sur le **site web**, ces règles ne s'appliquent pas. Elles comptent pour la future application.

| Cas | Apple | Google Play |
|---|---|---|
| Séance en personne | Service consommé hors de l'app (3.1.3(e)) : paiement par carte probablement admis | Services physiques hors du système de paiement Google |
| Séance en visio, à deux, en direct | Règle 3.1.3(d) : autre moyen de paiement possible, à confirmer | Admis si entre deux personnes et sans rediffusion ; les coachs sportifs sont cités |
| Abonnement coach (numérique) | 3.1.3(b) et 3.1.1 : **à confirmer**. Accéder à un abonnement acheté ailleurs est encadré, et un lien vers le site exige une autorisation hors des États-Unis | Vendu dans l'app : facturation Google. App de simple consultation admise |
| Union européenne | Règles propres (DMA), **non étudiées ici** | Alternatives soumises à un programme |

Le texte d'Apple n'a pu être lu qu'en partie (résumé). **Ne pas considérer la commission d'Apple comme évitée** : faire confirmer le texte complet avant tout développement mobile. [Apple](https://developer.apple.com/app-store/review/guidelines/) · [Google](https://support.google.com/googleplay/android-developer/answer/10281818)

## 5. À décider avant de commencer

1. Commission sur les séances, ou abonnement seul ?
2. Qui paie les frais Stripe ?
3. Conditions d'annulation communes, ou choisies par chaque coach ?
4. Facture : émise par le coach ou par BoldUP en son nom ?

Ordre conseillé : comptes Stripe de test, abonnement coach, paiement à l'avance, puis empreinte.
