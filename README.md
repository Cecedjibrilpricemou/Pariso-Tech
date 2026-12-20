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
cp .env.example .env
npm run dev:api   # API sur http://localhost:3001
npm run dev:web   # Site sur http://localhost:3000
```

## Ajouter un paquet

```bash
npm i -w web  <paquet>     # au site
npm i -w api  <paquet>     # à l'API
npm i -D -w api <paquet>   # outil de développement de l'API
```
