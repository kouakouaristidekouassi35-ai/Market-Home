# Market Home

Plateforme ivoirienne à trois univers : **Market Place** (boutiques et produits, `/supermarket` et `/boutiques`), **Mark Food** (restaurants et repas, `/food`) et **Service** (services numériques sur devis, `/services`).
Next.js 16, React 19, TypeScript, Tailwind 4, Motion, PostgreSQL 16.

## Démarrer

```bash
npm install
cp .env.example .env.local      # puis remplir les valeurs
npm run db:migrate              # schéma, règles métier, sécurité par ligne
npm run db:seed                 # villes, catégories, réglages, premier administrateur
npm run db:demo                 # facultatif : catalogue de démonstration, étiqueté « Démo »
npm run dev
```

`npm run build && npm start` pour la version de production. `npm test` pour les tests d'intégration, `npm run test:e2e` pour les parcours complets (les deux utilisent la base `TEST_DATABASE_ADMIN_URL`, jamais celle du site).

## Espaces

| Adresse | Pour qui |
| --- | --- |
| `/compte` | Client : commandes, adresses, favoris, paiements, avis, données personnelles |
| `/partenaire` | Vendeur ou restaurant : catalogue, stocks, commandes, promotions, revenus |
| `/livreur` | Livreur : courses affectées, remise par code |
| `/admin` | Équipe : tout le reste, selon les permissions de chaque rôle |

## Documentation

- [Architecture et sécurité](docs/architecture.md)
- [Brancher les vrais paiements](docs/paiements.md)
- [Mise en production et sauvegardes](docs/production.md)

## À savoir avant l'ouverture

Les paiements sont en mode **test** tant que `PAYMENT_MODE` ne vaut pas `live` : aucun argent n'est débité et le site le signale. Le catalogue « Démo » est fictif et se supprime depuis le tableau de bord. Les textes légaux sont des projets à faire valider par un juriste.
