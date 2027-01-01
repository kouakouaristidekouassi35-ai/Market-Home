# Mise en production

1. **Base** : PostgreSQL 16 ou plus, avec les extensions utilisées par `001_schema.sql`. Le compte de `DATABASE_ADMIN_URL` ne sert qu'aux migrations ; le site utilise `mh_app`.
2. **Variables** : voir `.env.example`. `SITE_URL` doit être l'adresse publique exacte.
3. `npm run db:migrate && npm run db:seed`, avec `ADMIN_EMAIL` et `ADMIN_PASSWORD`. Ne pas lancer `db:demo`.
4. `npm run build && npm start`, derrière HTTPS.
5. **Tâche planifiée** : toutes les 5 minutes, `GET /api/cron/expiration` avec l'en-tête `Authorization: Bearer CRON_SECRET`. Elle libère les stocks des paniers non payés.
6. Suivre `docs/paiements.md`.

## Aperçu sur Vercel et Neon

Relier une base Neon au projet Vercel suffit : elle fournit `DATABASE_URL` et `DATABASE_URL_UNPOOLED`. Ajouter `APP_DB_PASSWORD`, `DB_PREPARE=non`, `DB_POOL=3`, `SITE_URL`, `PAYMENT_MODE=sandbox`, `SANDBOX_WEBHOOK_SECRET`, `CRON_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, avec la commande de compilation `npm run db:apercu && npm run build`. En `PAYMENT_MODE=live`, cette commande ne fait que la structure et les données de référence. Les préversions partagent la base du site : leur donner le même `PAYMENT_MODE=live`, sans les clés du prestataire, pour qu'aucun paiement n'y soit possible. Le site remplace toujours le compte propriétaire par `mh_app`. `vercel.json` lance la tâche planifiée une fois par heure, pour laisser la base gratuite se mettre en veille ; passer à 5 minutes en production.

## Reprendre les vendeurs de l'ancien site

`REPRISE_URL` (adresse du catalogue public de l'ancien site) fait copier à la mise en ligne les vendeurs, articles et photos publiés (`db/reprise.ts`). Un vendeur déjà repris n'est jamais retouché. Rien n'est en vente avant son abonnement. Retirer la variable une fois la reprise faite. Les comptes, mots de passe et commandes ne sont pas repris : dans Clients, « Créer un lien de mot de passe » donne à chaque vendeur un lien d'activation valable 7 jours.

## Sauvegardes

Les images et justificatifs sont dans la base : la sauvegarder suffit.

```bash
pg_dump --format=custom "$DATABASE_ADMIN_URL" > market-home-$(date +%F).dump   # chaque nuit, copie hors du serveur
pg_restore --clean --if-exists --dbname "$DATABASE_ADMIN_URL" fichier.dump     # à essayer avant l'ouverture
```

## Avant d'ouvrir au public

- Compléter dans `/admin` : raison sociale, RCCM, contacts, villes et zones réellement desservies, tarifs.
- Faire valider les textes légaux et effectuer les formalités de protection des données auprès de l'ARTCI.
- Supprimer la démonstration depuis le tableau de bord. Les moteurs de recherche restent bloqués tant qu'elle est visible ou que les paiements sont en test.

## Market Place ouvert ou fermé
Réglage `market_place` (administration, Réglages). Sur `non`, la valeur de départ, le site présente les restaurants et Service : les adresses du Market Place mènent à `/food`, aucun produit ne se vend, et les boutiques ne peuvent ni s’\inscrire ni payer. Vendeurs et articles restent enregistrés. Sur `oui`, tout revient.
