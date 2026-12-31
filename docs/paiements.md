# Brancher les vrais paiements

Sans clés, le site utilise un prestataire de test interne : la page de paiement propose de simuler un succès ou un échec, et le webhook suit le même chemin signé que les vrais. Aucun argent ne circule.

Les connecteurs Wave et CinetPay sont écrits d'après leur documentation publique. **Ils n'ont jamais été essayés avec un vrai compte** : l'essai décrit plus bas est indispensable.

## Wave

1. Ouvrir un compte Wave Business et demander l'accès à l'API Checkout.
2. Dans le portail, créer une clé d'API avec le droit Checkout : `WAVE_API_KEY`.
3. Créer un webhook vers `https://VOTRE-DOMAINE/api/paiements/wave`, sécurité par **signature** (signing secret), événements `checkout.session.*` : `WAVE_WEBHOOK_SECRET`.

Wave ne rembourse par API que la totalité d'un paiement. Un remboursement partiel (une seule commande d'un panier à plusieurs vendeurs) apparaît dans `/admin/paiements` et se fait à la main.

## Wave, Orange Money, MTN Mobile Money, Moov Money (CinetPay)

Un seul compte CinetPay couvre les quatre moyens. Si `WAVE_API_KEY` est aussi renseignée, Wave passe en direct.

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
