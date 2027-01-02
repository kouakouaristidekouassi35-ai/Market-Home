// Textes de départ, modifiables dans l'administration. À faire valider par un juriste avant l'ouverture.
const D = '> Projet de texte à faire valider par un juriste ivoirien avant l’ouverture commerciale. Les mentions entre crochets sont à compléter.\n\n'
export const LEGAL = [
  { slug: 'mentions-legales', title: 'Mentions légales', description: 'Éditeur, hébergement et contact de Market Home.', body: D + `## Éditeur
Le site Market Home est édité par [raison sociale], [forme juridique] au capital de [montant] FCFA, immatriculée au RCCM sous le numéro [RCCM], compte contribuable [numéro], dont le siège est situé [adresse], Côte d’Ivoire.

Directeur de la publication : [nom].

## Contact
Téléphone : [numéro]. Email : [adresse].

## Hébergement
[Nom, adresse et contact de l’hébergeur].

## Propriété intellectuelle
Le nom, le logo, les textes et le graphisme de Market Home sont protégés. Les photographies créditées restent la propriété de leurs auteurs, dans les conditions de leurs licences respectives, indiquées sur la page « Crédits photos ».` },
  { slug: 'conditions-generales', title: 'Conditions générales de vente', description: 'Commande, prix, paiement, livraison et réclamations sur Market Home.', body: D + `## 1. Objet
Ces conditions régissent les ventes conclues sur Market Home, plateforme de commerce alimentaire et de restauration opérant en Côte d’Ivoire. Elles s’inscrivent notamment dans le cadre de la loi n° 2013-546 du 30 juillet 2013 relative aux transactions électroniques.

## 2. Vendeurs
Certains articles sont vendus par Market Home, d’autres par des commerçants et restaurants partenaires. Le nom du vendeur figure sur chaque fiche, dans le panier et sur chaque commande.

## 3. Prix
Les prix sont affichés en francs CFA (XOF). Les frais de livraison sont calculés pour chaque vendeur et présentés avant le paiement.

## 4. Commande
Un panier contenant plusieurs vendeurs donne lieu à autant de commandes distinctes, préparées et livrées séparément. Une commande non payée dans les 30 minutes est annulée automatiquement.

## 5. Paiement
Le paiement s’effectue par les moyens de mobile money proposés au moment de la commande. La commande n’est transmise au vendeur qu’après confirmation par le prestataire de paiement.

## 6. Livraison et retrait
Les zones desservies, les frais et les délais sont ceux affichés lors de la commande. Un code de remise est communiqué au client ; il ne doit être donné qu’à la réception.

## 7. Annulation et rétractation
Le client peut annuler sans frais tant que le vendeur n’a pas accepté la commande. Les denrées périssables et les repas préparés à la demande ne peuvent, par nature, être repris une fois leur préparation commencée. [Conditions de rétractation des autres produits à préciser.]

## 8. Réclamations et remboursements
Toute réclamation est à adresser au service client dans un délai de [délai]. Les remboursements sont effectués sur le moyen de paiement utilisé.

## 9. Droit applicable
Ces conditions sont soumises au droit ivoirien. À défaut de solution amiable, les tribunaux d’Abidjan sont compétents.` },
  { slug: 'confidentialite', title: 'Protection des données personnelles', description: 'Quelles données Market Home collecte, pourquoi, et comment exercer vos droits.', body: D + `Market Home traite vos données conformément à la loi n° 2013-450 du 19 juin 2013 relative à la protection des données à caractère personnel, dont le respect est contrôlé par l’ARTCI. Déclaration ou autorisation : [numéro à compléter].

## Données collectées
- Compte : nom, téléphone, email, mot de passe (conservé sous forme chiffrée irréversible).
- Commandes : articles, adresses, instructions, montants et statuts.
- Paiements : moyen utilisé, référence et montant. Nous ne voyons ni ne conservons jamais votre code secret mobile money.
- Position GPS : uniquement si vous choisissez de la partager pour une adresse.

## Utilisation
Ces données servent à préparer et livrer vos commandes, à vous informer de leur avancement, à prévenir la fraude et à respecter nos obligations légales. Elles ne sont pas vendues.

## Destinataires
Le vendeur voit ce qui est nécessaire à la préparation. Le livreur affecté voit le nom, le téléphone et l’adresse de livraison. Le prestataire de paiement traite la transaction.

## Durée de conservation
[Durées à préciser par catégorie de données.]

## Vos droits
Vous disposez d’un droit d’accès, de rectification, d’opposition et de suppression. Depuis votre profil, vous pouvez télécharger vos données et supprimer votre compte. Vous pouvez aussi saisir l’ARTCI.

## Cookies
Market Home n’utilise que des cookies nécessaires : session, panier et ville choisie.` },
  { slug: 'conditions-partenaires', title: 'Conditions partenaires', description: 'Engagements des commerçants et restaurants présents sur Market Home.', body: D + `## Inscription
Chaque candidature est examinée par Market Home, qui peut demander des justificatifs : registre du commerce, pièce d’identité, autorisations sanitaires.

## Engagements du partenaire
- Publier des informations, des prix et des photographies conformes aux produits réellement vendus.
- Tenir à jour ses stocks, ses horaires et ses disponibilités.
- Respecter les règles d’hygiène et de sécurité alimentaire en vigueur.
- Préparer les commandes acceptées dans les délais annoncés.

## Abonnement
L’inscription et l’ouverture du compte sont gratuites. Pour mettre ses articles en vente, le partenaire règle un abonnement de 5 000 FCFA par mois. Il n’y a pas de prélèvement automatique : chaque mois se paie depuis l’espace partenaire. Sans abonnement en cours, les articles ne sont plus proposés aux clients ; les commandes déjà payées restent à honorer.

## Commission et reversements
La commission s’applique au montant des articles livrés, hors frais de livraison. Son taux est de 1 % sur chaque vente. Les reversements sont effectués [fréquence].

## Suspension
Market Home peut suspendre un partenaire en cas de manquement, après l’en avoir informé.` },
  { slug: 'aide', title: 'Centre d’aide', description: 'Réponses aux questions fréquentes sur les commandes, la livraison et le paiement.', body: `## Puis-je commander des courses et un repas en même temps ?
Oui. Un seul panier et un seul paiement suffisent. Chaque vendeur prépare et livre ensuite sa partie séparément, avec ses propres frais et délais.

## Où livrez-vous ?
Uniquement dans les zones affichées comme desservies. Choisissez votre ville en haut du site : seuls les vendeurs qui la desservent restent visibles, et les frais exacts s’affichent dans le panier.

## Comment payer ?
Les moyens de paiement disponibles s’affichent au moment de la commande. Votre commande est transmise au vendeur dès que le paiement est confirmé.

## À quoi sert le code de remise ?
Ce code à quatre chiffres prouve que vous avez reçu votre commande. Donnez-le au livreur, ou au vendeur en cas de retrait, seulement une fois la commande en main.

## Puis-je annuler ?
Oui, depuis le suivi de commande, tant que le vendeur ne l’a pas acceptée. Vous êtes alors remboursé.

## J’ai oublié mon mot de passe
Contactez le service client : après vérification de votre identité, il vous transmet un lien personnel pour en choisir un nouveau.` },
]
