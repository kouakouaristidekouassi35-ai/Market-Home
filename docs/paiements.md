# Brancher les vrais paiements

Sans clés, le site utilise un prestataire de test interne : la page de paiement propose de simuler un succès ou un échec, et le webhook suit le même chemin signé que les vrais. Aucun argent ne circule.

Les connecteurs sont écrits d'après la documentation publique des prestataires. **SasPay** a été essayé avec un vrai compte (essai réel de 200 FCFA réussi le 31/12/2026). **Wave et CinetPay ne l'ont jamais été** : l'essai décrit plus bas est indispensable.

## Modèle économique

- Inscription et compte vendeur gratuits.
- Pour vendre : abonnement de 5 000 FCFA par mois, réglé depuis `/partenaire/abonnement` une fois le dossier validé. Prix modifiable dans `/admin/gerer/reglages`. Pas de prélèvement automatique ; rappel cinq jours avant la fin.
- Commission de 1 % sur les articles livrés, hors frais de livraison. Taux modifiable par vendeur.
- Le commerce Market Home et les vendeurs de démonstration sont dispensés d'abonnement.

## SasPay (prestataire retenu)

Un seul compte couvre Wave, Orange Money, MTN et Moov : le client choisit son opérateur sur la page sécurisée de SasPay.

1. Ouvrir un compte sur https://app.saspay.me, créer le marchand et faire valider le dossier de l'entreprise.
2. Créer une clé d'API avec le droit PAYIN : `SASPAY_API_KEY`. `sk_test_…` ne fonctionne qu'avec `PAYMENT_MODE=sandbox`, `sk_live_…` qu'avec `PAYMENT_MODE=live`.
3. Dans Développeur, Webhooks, créer un webhook vers `https://VOTRE-DOMAINE/api/paiements/saspay` pour les événements `transaction.*` : son secret va dans `SASPAY_WEBHOOK_SECRET`. L'adresse doit être publique : la protection Vercel des aperçus bloque les notifications (le site relit alors l'état du paiement quand le client revient).
   Avant d'ouvrir les paiements, `/admin/paiements` propose à l'administrateur un essai réel de 200 FCFA. Il suffit de `SASPAY_API_KEY`, même en `PAYMENT_MODE=sandbox` ; les visiteurs restent en paiement de test.
4. **Frais** : activer « Autoriser le choix du mode de frais par l'API », ou régler le compte pour que le client paie les frais. L'exemple de leur documentation est de 2,5 % par encaissement : pris sur le montant, ils dépasseraient la commission de 1 %. Vérifier ses propres taux dans l'espace SasPay.

Les remboursements se font à la main puis se confirment dans `/admin/paiements`. Les reversements aux vendeurs aussi : l'API de versement de SasPay exige une adresse IP fixe.

SasPay demande l'email du client. Pour un compte sans email, le site utilise celui du service client (Réglages) ; s'il est vide, le client est invité à compléter son profil.

## Wave

1. Ouvrir un compte Wave Business et demander l'accès à l'API Checkout.
2. Dans le portail, créer une clé d'API avec le droit Checkout : `WAVE_API_KEY`.
3. Créer un webhook vers `https://VOTRE-DOMAINE/api/paiements/wave`, sécurité par **signature** (signing secret), événements `checkout.session.*` : `WAVE_WEBHOOK_SECRET`.

Wave ne rembourse par API que la totalité d'un paiement. Un remboursement partiel (une seule commande d'un panier à plusieurs vendeurs) apparaît dans `/admin/paiements` et se fait à la main.

## Wave, Orange Money, MTN Mobile Money, Moov Money (CinetPay)

Solution de rechange, utilisée si SasPay n'est pas configuré. Un seul compte CinetPay couvre les quatre moyens. Si `WAVE_API_KEY` est aussi renseignée, Wave passe en direct.

1. Ouvrir un compte marchand CinetPay et faire valider le dossier de l'entreprise.
2. Relever la clé d'API, l'identifiant de site et la clé secrète : `CINETPAY_API_KEY`, `CINETPAY_SITE_ID`, `CINETPAY_SECRET_KEY`.
3. L'adresse de notification est transmise à chaque paiement : `https://VOTRE-DOMAINE/api/paiements/cinetpay`.

Les remboursements CinetPay se font depuis l'espace marchand, puis se confirment dans `/admin/paiements`.

## Activer

1. Renseigner les clés dans les variables d'environnement du serveur, jamais dans le code.
2. Passer `PAYMENT_MODE=live`. Les paiements de test sont alors refusés ; un moyen sans clé reste « non configuré ».
3. Faire un achat réel de faible montant avec chaque moyen, vérifier la commande, puis la rembourser.

## Garanties

- Seule une notification authentifiée confirme un paiement ; revenir sur le site ne suffit jamais.
- Une notification reçue deux fois n'agit qu'une fois. Montant et devise doivent correspondre exactement.
- Un paiement arrivé après l'expiration ou l'annulation de la commande est remboursé ou placé dans les remboursements à traiter.

## Ajouter un prestataire

Écrire un objet `PaymentProvider` (`lib/payments/types.ts`) et l'ajouter à `providers` dans `lib/payments/index.ts`.
