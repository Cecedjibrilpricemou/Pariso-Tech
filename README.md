# Pariso Tech

Plateforme web de Pariso Tech : site public (Nuxt, rendu côté serveur, PWA, FR/EN), back office protégé et API (NestJS + PostgreSQL).

## Structure

```
pariso-tech/
├── apps/
│   ├── web/   Nuxt : site public + back office
│   └── api/   NestJS : API et règles métier
├── deploy/    Mise en ligne sur Dokploy (guide pas à pas)
├── Dockerfile et docker-compose.prod.yml   Images de production
└── .env.example
```

Le dépôt utilise les **npm workspaces** : un seul `npm install` à la racine installe le site et l'API.

## Prérequis

- Node.js 24 ou plus, npm 11
- Docker Desktop (WSL 2)

## Démarrer en local

```bash
npm install
cp .env.example .env   # puis remplir les mots de passe, ADMIN_EMAIL et NUXT_ADMIN_PATH
npm run db:up          # PostgreSQL dans Docker
npm run db:migrate     # crée / met à jour les tables
npm run db:seed        # compte admin, blocs de l'accueil, réglages
npm run dev:api        # API sur http://localhost:3001/api
npm run dev:web        # Site sur http://localhost:3000
```

## Site (Nuxt)

- Rendu côté serveur, en français par défaut (`/`) et en anglais sous `/en`.
  Les traductions sont dans `apps/web/i18n/locales/` ; une page française et
  sa version anglaise peuvent avoir des adresses différentes (`/demande` et
  `/en/request`, réglées dans `nuxt.config.ts`). En production, renseigner
  `NUXT_PUBLIC_I18N_BASE_URL` avec l'adresse publique du site.
- Le navigateur appelle toujours l'API sur `/api`, à la même adresse que le
  site : en local, Nuxt relaie `/api` vers `NUXT_API_BASE` ; en production,
  Dokploy (Traefik) s'en charge. Le serveur du site, lui, appelle `NUXT_API_BASE` en direct.
- Identité : couleurs et polices dans `apps/web/app/assets/css/main.css`
  (Tailwind 4). Seules ces couleurs existent, l'orange est réservé aux boutons
  d'action, avec un texte bleu nuit pour rester lisible.
- Coordonnées et réseaux sociaux du pied de page : `GET /api/public/settings`,
  modifiables dans le back office. Un champ vide n'est pas affiché.
- Mentions légales et confidentialité : page `/confidentialite` (`/en/privacy`),
  textes du back office (`GET /api/public/legal`), sinon textes par défaut de
  `apps/web/app/utils/legal-defaults.ts`. Ces textes décrivent ce que le site
  collecte : à mettre à jour si un formulaire ou un service extérieur change.
- Il n'y a aucun lien de connexion sur le site.
- Vérification : `npm run typecheck -w web`, puis `npm run build -w web`.
- Tests dans un navigateur (Playwright), sur le site construit et une fausse
  API (`apps/web/e2e/mock-api.mjs`), sans base de données : envoi d'une
  demande, connexion au back office avec le code en 6 cases, page légale et
  coordonnées. Chaque test passe sur ordinateur et sur téléphone.

  ```bash
  npm run build -w web
  npx playwright install chromium   # une seule fois
  npm run test:e2e -w web
  ```

  Le back office y répond à une adresse de test (`espace-tests-e2e`), jamais
  à celle du vrai site.

### Back office

Le back office est dans le même site, à une adresse secrète choisie dans
`NUXT_ADMIN_PATH` (au moins 8 caractères : minuscules, chiffres, tirets). Avec
`NUXT_ADMIN_PATH=mon-espace-x7q2`, il s'ouvre sur `/mon-espace-x7q2`.

- L'adresse n'est jamais écrite dans le dépôt : elle vit seulement dans le
  `.env` de chaque machine. Vide, le back office est fermé.
- Elle n'est lue que par le serveur du site et n'apparaît dans aucun fichier
  envoyé au navigateur. Toute autre adresse affiche la page 404 habituelle du site.
- Pages renvoyées avec `X-Robots-Tag: noindex, nofollow` et `Cache-Control:
  no-store`, absentes du plan du site, sans statistiques de visite.
- Première connexion : e-mail et mot de passe, puis scanner le QR code
  affiché avec Google Authenticator (ou équivalent) et saisir le premier code.
  Ensuite, chaque connexion demande le code à 6 chiffres.
- Suivi : tableau de bord (raccourcis « à faire », visites et demandes avec
  leur évolution par rapport à la période précédente, taux de demandes,
  prochaines démos ; graphique lisible au survol ou aux flèches du clavier),
  demandes (recherche par nom ou référence, statut, notes internes,
  réponse WhatsApp ou e-mail préremplie), créneaux de démo, avis à valider,
  mon compte (mot de passe, appareils connectés).
- Site : page d'accueil (bandeau, photos, ordre, affichage et titres des blocs),
  contenus (plateformes, services, réalisations, témoignages, partenaires,
  chiffres clés, valeurs, questions fréquentes), actualités (Markdown avec
  aperçu, brouillon ou publié), offres d'emploi, images (envoi, description,
  suppression, photos des pages) et coordonnées (contact, WhatsApp, réseaux
  sociaux, mentions légales et confidentialité).
- Menu : réductible en icônes (choix gardé sur l'appareil), recherche rapide
  d'une demande (touche « / »).
- Chaque contenu a un texte français obligatoire et un anglais facultatif :
  sans traduction, le site anglais affiche le français. Le site public est à
  jour d'ici une minute (cache de l'API).
- Code : `apps/web/app/pages/[espace]/`, gardé par
  `apps/web/app/middleware/espace.global.ts`. En français uniquement. Les
  rubriques de contenu sont décrites dans `apps/web/app/utils/content.ts` :
  une même page de liste et un même formulaire servent pour toutes.

### Pages publiques

| Page | Français | Anglais |
|---|---|---|
| Accueil (blocs dans l'ordre du back office) | `/` | `/en` |
| Fiche d'une plateforme ou application | `/plateformes/<slug>` | `/en/platforms/<slug>` |
| Réalisation | `/realisations/<slug>` | `/en/projects/<slug>` |
| Actualités, article | `/actualites`, `/actualites/<slug>` | `/en/news`, `/en/news/<slug>` |
| Carrières, offre | `/carrieres`, `/carrieres/<slug>` | `/en/careers`, `/en/careers/<slug>` |
| Faire une demande | `/demande` | `/en/request` |
| Mentions légales et confidentialité | `/confidentialite` | `/en/privacy` |

- Un bloc de l'accueil masqué ou vide n'est pas affiché ; le bloc « Avis »
  reste visible même sans avis, pour permettre d'en laisser un (le formulaire
  s'ouvre avec le bouton « Donner votre avis »).
- Les blocs « Comment nous travaillons » (quatre étapes, textes du site) et
  « L'équipe » (photo et trois engagements) s'affichent toujours, sauf s'ils
  sont masqués. Les fonds blanc et gris alternent d'un bloc à l'autre.
- Les cartes des plateformes montrent leur première capture d'écran.

### Photos

- Accueil (bandeau, « Comment nous travaillons », « L'équipe ») : photo
  choisie dans le back office (Page d'accueil, « Photos de l'accueil »).
- Pages Faire une demande, Actualités et Carrières : photo choisie dans le
  back office (Images, « Photos des pages »).
- Sans photo choisie, le site affiche sa photo par défaut, rangée dans
  `apps/web/public/images/` (WebP, trois largeurs ; liste dans
  `apps/web/app/utils/site-photos.ts`).
- Photos par défaut : [Pexels](https://www.pexels.com/license/), licence
  libre, usage commercial permis, sans attribution obligatoire.
  - `accueil/bandeau` : https://www.pexels.com/photo/30677714/
  - `accueil/methode` : https://www.pexels.com/photo/9301248/
  - `accueil/equipe` : https://www.pexels.com/photo/30689114/
  - `pages/demande` : https://www.pexels.com/photo/30690402/
  - `pages/actualites` : https://www.pexels.com/photo/30677598/
  - `pages/carrieres` : https://www.pexels.com/photo/30688588/
  - `back-office/connexion` (écran de connexion, fixe) :
    https://www.pexels.com/photo/1181336/
- Les avis déposés sur le site attendent la validation du back office.
- Les articles s'écrivent en Markdown (le HTML brut est ignoré). Les autres
  textes longs sont du texte simple : une ligne vide crée un paragraphe.
- Icônes des services et des valeurs, à saisir par leur nom : `code`, `mobile`,
  `web`, `security`, `payment`, `card`, `server`, `cloud`, `data`, `chart`,
  `design`, `support`, `team`, `partnership`, `idea`, `launch`, `care`,
  `goal`, `education`, `health`, `privacy`, `quality`.
- Vidéos des témoignages (YouTube, Vimeo) : chargées seulement quand le
  visiteur clique sur « Voir le témoignage vidéo ».
- Statistiques : chaque page vue est comptée (chemin et langue, sans cookie).

### Formulaire « Faire une demande »

Une seule page : le visiteur choisit le type, puis les questions propres à ce
type s'affichent (voir [Demandes](#demandes)), puis ses coordonnées.

- Liens préremplis : `?type=demo|devis|partenariat|support|candidature`,
  avec `&produit=<slug>`, `&offre=<slug>` ou `&service=<slug>`.
- Démo : les créneaux libres s'affichent par jour, en heure de Conakry (GMT).
  Si le créneau vient d'être pris, la liste se recharge et le visiteur en
  choisit un autre.
- Numéro WhatsApp : `620 00 00 00` ou `00224…` deviennent `+224620000000`.
- Candidature : CV en PDF (5 Mo) ou lien LinkedIn / portfolio.
- Après l'envoi : la référence de la demande, le canal de réponse et, pour une
  démo, la date réservée.

### Référencement

- Titre, description et aperçu de partage (Open Graph) sur chaque page ;
  image par défaut `apps/web/public/og-image.png`.
- Lien canonique et versions FR/EN (`hreflang`) générés automatiquement.
- `/sitemap.xml` (pages publiques dans les deux langues, avec leur date) et
  `/robots.txt`, construits à partir de l'API.
- Données structurées : entreprise (accueil), article, offre d'emploi.
- Anti-robots des formulaires : renseigner `NUXT_PUBLIC_TURNSTILE_SITE_KEY`
  (site) avec `TURNSTILE_SECRET` (API). Vides en local : pas de vérification.

### Application installable et hors connexion

- Le site s'installe sur téléphone (« Ajouter à l'écran d'accueil ») : nom,
  couleurs et icônes dans `nuxt.config.ts` (`pwa.manifest`), icônes tirées du
  monogramme P dans `apps/web/public/icons/` (192, 512, version « maskable »
  pour Android, 180 pour iPhone).
- Pages publiques déjà ouvertes lisibles sans connexion (liste fermée dans
  `pwa.generateSW.runtimeCaching`, en français et en anglais). Une page jamais
  ouverte affiche `apps/web/public/offline.html`. Le back office n'est jamais
  gardé ni connu du service worker.
- Nouvelle page publique : ajouter son adresse (FR et EN) à cette liste.
- Le service worker (`/sw.js`) n'existe qu'après `npm run build` ; il est
  désactivé avec `npm run dev`. En production, `/sw.js` et `/manifest.webmanifest`
  ne doivent pas être gardés en cache longtemps par le serveur (lot 12), sinon
  les mises à jour tardent à arriver.
- Performance : les fichiers sont compressés au moment du build (brotli, gzip) ;
  en production, le site les sert tels quels.
  Score Lighthouse mobile mesuré : 93 accueil, 94 demande et actualités.

### Windows avec le « contrôle intelligent des applications »

Windows peut bloquer un module natif récent (par exemple `oxc-transform`) :
`nuxt dev` s'arrête alors sur « Cannot find native binding ». Ce n'est pas un
défaut du projet (le site se construit normalement sous Linux : CI, production),
et `npm install` va quand même jusqu'au bout. Dans ce cas, lancer le site dans
Docker, l'API restant sous Windows :

```bash
npm run dev:api          # premier terminal
npm run dev:web:docker   # second terminal : site sur http://127.0.0.1:3000
```

Les modifications de fichiers sont prises en compte en direct. Le premier
lancement installe les modules dans des volumes Docker (quelques minutes).
Après une modification de `nuxt.config.ts`, relancer la commande.

## API

- Toutes les routes sont sous `/api` (santé : `/api/health`).
- Documentation Swagger : http://localhost:3001/api/docs (désactivée en production).
- Les variables du `.env` sont vérifiées au démarrage : une valeur manquante ou
  invalide arrête l'API avec un message qui la nomme.
- Sécurité : en-têtes Helmet, CORS limité au site, 120 requêtes par minute et
  par IP, champs inconnus refusés dans les requêtes.
- Tests : `npm test -w api` (unitaires), `npm run test:e2e -w api` (bout en bout,
  sur une base séparée `<nom>_test` créée automatiquement).

## Connexion au back office

Toutes les routes exigent une session admin, sauf celles marquées `@Public()`.

1. `POST /api/auth/login` (e-mail + mot de passe) → `{ next: 'totp' }`, ou
   `{ next: 'totp_setup' }` à la toute première connexion.
2. Première connexion : `GET /api/auth/totp/setup` renvoie le QR code à scanner
   dans Google Authenticator (ou équivalent), puis `POST /api/auth/totp/setup`
   avec le premier code active la vérification en deux étapes.
3. Ensuite : `POST /api/auth/totp` avec le code à 6 chiffres ouvre la session.

L'application d'authentification sert seulement au propriétaire (rôle OWNER).
Les autres administrateurs (invités, rôle MEMBER) n'en ont pas besoin :

1. `POST /api/auth/login` → `{ next: 'email_code' }` et un code à 6 chiffres
   part par e-mail (valable 10 minutes, 5 essais, un seul usage, stocké
   sous forme d'empreinte HMAC).
2. `POST /api/auth/email-code` avec ce code ouvre la session ;
   `POST /api/auth/email-code/resend` renvoie un code (une fois par minute,
   5 envois par quart d'heure).
3. Pour changer son mot de passe ou son e-mail, un membre demande un code
   avec `POST /api/admin/profile/code`. Les membres n'ont pas de codes de secours.

Protections : session dans un cookie httpOnly / SameSite=Strict, fermée après
8 h d'inactivité et au plus tard après 7 jours ; un code ne sert qu'une fois ;
5 essais par minute et par IP ; compte bloqué 15 minutes après 5 échecs ;
clé 2FA chiffrée en base ; chaque action inscrite au journal d'audit.

### Outil de secours (à lancer sur le serveur)

```bash
npm run admin -- reset-2fa <email>          # téléphone perdu : nouveau QR code
npm run admin -- reset-password <email>     # nouveau mot de passe aléatoire
npm run admin -- set-email <ancien> <nouveau>
npm run admin -- unlock <email>             # débloque après trop d'échecs
```

## Contenus du site

Tout ce que montre l'accueil se gère depuis le back office, sans code.

| Contenu | Administration | Site public |
| --- | --- | --- |
| Blocs de l'accueil (ordre, affichage, titres) | `/api/admin/home-sections` | `GET /api/public/home` |
| Réglages : bandeau, contact, WhatsApp, réseaux, photos de l'accueil (`home_images`) et des pages (`page_images`) | `/api/admin/settings/:clé`, `GET /api/admin/home-images`, `GET /api/admin/page-images` | accueil, `GET /api/public/settings` |
| Chiffres clés, services, valeurs, FAQ | `/api/admin/key-figures`, `services`, `values`, `faqs` | accueil, `/api/public/faqs` |
| Plateformes et applications | `/api/admin/products` | `/api/public/products/:slug` |
| Réalisations | `/api/admin/projects` | `/api/public/projects/:slug` |
| Partenaires, témoignages | `/api/admin/partners`, `testimonials` | accueil |
| Actualités (brouillon / publié) | `/api/admin/posts` | `/api/public/posts`, `/api/public/posts/:slug` |
| Offres d'emploi | `/api/admin/job-offers` | `/api/public/jobs`, `/api/public/jobs/:slug` |
| Avis (déposés puis validés) | `/api/admin/reviews` | `POST /api/public/reviews`, accueil |
| Images | `/api/admin/media` | `/api/uploads/<fichier>.webp` |

- Chaque collection : liste, fiche, création, modification (`isVisible: false`
  pour masquer), suppression et `PUT …/order` pour l'ordre d'affichage.
- Le site public reçoit les textes dans sa langue (`?locale=fr|en`), avec repli
  sur le français, et seulement les contenus visibles ou publiés.
- Images : converties en WebP en 480, 960 et 1600 px (sans agrandir),
  métadonnées retirées, SVG converti en image ; 10 Mo maximum.

## Demandes

`POST /api/public/requests` reçoit les demandes du site : démo, devis,
partenariat, support ou candidature.

- **Canal de réponse** : WhatsApp (numéro `+224…` obligatoire) ou e-mail.
- **Questions guidées** dans `answers`, propres à chaque type (taille de
  l'organisation, type de projet, urgence…), vérifiées par l'API.
- **Démo** : `slotId` réserve un créneau libre (`GET /api/public/demo-slots`),
  dans la même transaction que la demande ; un créneau ne peut être pris qu'une fois.
- **Candidature** : en `multipart/form-data`, champ `payload` (la demande en
  JSON) et champ `cv` (PDF, 5 Mo), rangé dans un dossier privé ; ou un lien
  LinkedIn / portfolio.
- **Réponse** : `{ reference, status: "received", appointment }`.
- **Anti-robots** : jeton Cloudflare Turnstile (en-tête `X-Turnstile-Token`),
  champ piège `website`, 5 demandes par heure et par IP.
- **E-mails** : alerte à `ALERT_EMAIL` et confirmation à l'internaute dans sa
  langue, envoyées en arrière-plan. Sans `SMTP_HOST`, ils sont seulement journalisés.

Back office : `/api/admin/requests` (filtres, recherche, statut, notes, CV),
`/api/admin/demo-slots` (créneaux, dont une journée entière en une fois),
`/api/admin/analytics/summary` (visites, demandes par type et par service,
taux de demandes gagnées). Les visites sont comptées sans cookie ni IP.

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
  de l'API, compilation et tests du site dans un navigateur. En cas d'échec,
  le rapport des tests du site est joint à l'exécution (« playwright-report »).

## Ajouter un paquet

```bash
npm i -w web  <paquet>     # au site
npm i -w api  <paquet>     # à l'API
npm i -D -w api <paquet>   # outil de développement de l'API
```
