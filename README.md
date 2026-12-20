# Pariso Tech

Plateforme web de Pariso Tech : site public (Nuxt, rendu côté serveur, PWA, FR/EN), back office protégé et API (NestJS + PostgreSQL).

## Structure

```
pariso-tech/
├── apps/
│   ├── web/   Nuxt : site public + back office
│   └── api/   NestJS : API et règles métier
├── docker/    (lot 12) Caddy et configuration de production
└── .env.example
```

Le dépôt utilise les **npm workspaces** : un seul `npm install` à la racine installe le site et l'API.

## Prérequis

- Node.js 24 ou plus, npm 11
- Docker Desktop (WSL 2)

## Démarrer en local

```bash
npm install
cp .env.example .env   # puis remplir les mots de passe et ADMIN_EMAIL
npm run db:up          # PostgreSQL dans Docker
npm run db:migrate     # crée / met à jour les tables
npm run db:seed        # compte admin, blocs de l'accueil, réglages
npm run dev:api        # API sur http://localhost:3001/api
npm run dev:web        # Site sur http://localhost:3000
```

## API

- Toutes les routes sont sous `/api` (santé : `/api/health`).
- Documentation Swagger : http://localhost:3001/api/docs (désactivée en production).
- Les variables du `.env` sont vérifiées au démarrage : une valeur manquante ou
  invalide arrête l'API avec un message qui la nomme.
- Sécurité : en-têtes Helmet, CORS limité au site, 120 requêtes par minute et
  par IP, champs inconnus refusés dans les requêtes.
- Tests : `npm test -w api` (unitaires), `npm run test:e2e -w api` (bout en bout).

## Base de données

| Commande             | Rôle                                                        |
| -------------------- | ----------------------------------------------------------- |
| `npm run db:up`      | démarre PostgreSQL (port 5432, accessible en local seulement) |
| `npm run db:down`    | l'arrête (les données restent dans le volume Docker)        |
| `npm run db:migrate` | crée une migration après une modification du schéma         |
| `npm run db:seed`    | ajoute les données de départ manquantes, sans rien écraser  |
| `npm run db:studio`  | ouvre Prisma Studio pour consulter les tables               |

Le schéma est dans `apps/api/prisma/schema.prisma`. Les textes du site sont
bilingues et stockés en JSON : `{ "fr": "...", "en": "..." }`.

## Branches et CI

- Un lot = une branche (`lot-N/nom`), fusionnée dans `main` par pull request.
- La CI (GitHub Actions) vérifie chaque pull request : migrations sur une base
  de test, concordance schéma / migrations, seed, lint, tests et compilation
  de l'API, compilation du site.

## Ajouter un paquet

```bash
npm i -w web  <paquet>     # au site
npm i -w api  <paquet>     # à l'API
npm i -D -w api <paquet>   # outil de développement de l'API
```
