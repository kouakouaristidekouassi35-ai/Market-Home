# Architecture

- `app/(site)` : site public et espace client. `app/(pro)` : partenaire, livreur, administration. `app/api` : webhooks, recherche, tâche planifiée.
- `lib/` : règles côté serveur. `components/` : interface. `db/migrations` : schéma SQL, appliqué dans l'ordre par `db/migrate.ts`.

## Commandes

Un panier crée un **checkout** (un seul paiement), découpé en une **commande par vendeur**, chacune avec ses articles, ses frais, son statut et sa livraison. Les prix, promotions, zones et stocks sont toujours recalculés par le serveur ; ceux du navigateur ne servent qu'à l'affichage.

Le stock est réservé à la création de la commande, dans la même transaction, puis rendu si elle expire ou est annulée. L'enchaînement des statuts est contrôlé par un déclencheur PostgreSQL : un statut impossible est refusé même en cas d'erreur dans le code.

## Sécurité

- Le site se connecte avec le rôle limité `mh_app`, soumis au **Row Level Security**. Chaque transaction annonce qui agit ; un partenaire ne peut donc pas lire les commandes d'un autre, même si un filtre était oublié.
- Mots de passe hachés avec scrypt, sessions stockées sous forme d'empreinte, cookie `HttpOnly`, `SameSite=Lax`, limites de tentatives en base.
- Toutes les entrées sont validées avec Zod. Les images sont réencodées, les justificatifs partenaires sont privés.
- Les opérations sensibles sont inscrites au journal (`/admin/journal`).
