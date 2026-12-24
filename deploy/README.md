# Mise en ligne de Pariso Tech sur Dokploy

Le site et l'API tournent sur le VPS, dans Dokploy, à partir de `docker-compose.prod.yml`.

- `pariso-web` : le site Nuxt (port 3000), sur `pariso.tech` et `www.pariso.tech`.
  `www` renvoie vers `pariso.tech`.
- `pariso-api` : l'API NestJS (port 3001), sur `pariso.tech/api`. À chaque démarrage, elle
  applique les migrations, crée le compte admin s'il n'existe pas, puis démarre.
  Les contenus déjà saisis ne sont jamais écrasés.
- Les images envoyées depuis le back office sont gardées dans le volume `pariso-images`.

## 1. Base de données

Dokploy › projet **Pariso Tech** › **Create Service › Database › PostgreSQL**.

- Nom : `pariso-db`. Mot de passe : généré par Dokploy.
- Une fois créée, copier l'**Internal Connection URL** : c'est `DATABASE_URL`.

## 2. Application

**Create Service › Compose**.

- Fournisseur : GitHub, dépôt `Pariso-Tech`, branche `main`.
- Fichier : `docker-compose.prod.yml`.

## 3. Variables (onglet Environment)

| Variable | Valeur |
|---|---|
| `DATABASE_URL` | l'Internal Connection URL de l'étape 1 |
| `JWT_SECRET` | 48 caractères au hasard : `openssl rand -base64 48` |
| `TOTP_ENCRYPTION_KEY` | `openssl rand -base64 32` |
| `ADMIN_EMAIL` | l'adresse du compte admin |
| `ADMIN_PASSWORD` | au moins 12 caractères (à changer ensuite si besoin) |
| `NUXT_ADMIN_PATH` | l'adresse secrète du back office, sans `/` |
| `CORS_ORIGINS` | `https://pariso.tech` |
| `PUBLIC_SITE_URL` | `https://pariso.tech` |
| `NUXT_PUBLIC_I18N_BASE_URL` | `https://pariso.tech` |
| `ALERT_EMAIL` | la boîte qui reçoit les nouvelles demandes |
| `SMTP_HOST` | `smtp-relay.brevo.com` |
| `SMTP_PORT` | `587` |
| `SMTP_SECURE` | `false` |
| `SMTP_USER` | l'identifiant SMTP Brevo |
| `SMTP_PASSWORD` | la clé SMTP Brevo `pariso-tech` |
| `MAIL_FROM` | `Pariso Tech <contact@pariso.tech>` |
| `TURNSTILE_SECRET` | clé secrète Cloudflare Turnstile |
| `NUXT_PUBLIC_TURNSTILE_SITE_KEY` | clé publique Cloudflare Turnstile |

Les secrets ne vont jamais dans le dépôt. Sans `SMTP_HOST`, `ALERT_EMAIL` ou `TURNSTILE_SECRET`,
l'API refuse de démarrer en production : c'est voulu.

**Turnstile** : sur dash.cloudflare.com › Turnstile › Add widget, domaines `pariso.tech` et
`www.pariso.tech`, mode « Managed ». Cloudflare donne la clé publique et la clé secrète.

**Brevo** : Paramètres › Sécurité › IP autorisées : l'IP du VPS doit être autorisée.
Sinon les e-mails sont refusés (« Unauthorized IP address »).

## 4. Domaines (onglet Domains)

| Service | Hôte | Chemin | Port | HTTPS |
|---|---|---|---|---|
| `pariso-web` | `pariso.tech` | `/` | 3000 | Let's Encrypt |
| `pariso-web` | `www.pariso.tech` | `/` | 3000 | Let's Encrypt |
| `pariso-api` | `pariso.tech` | `/api` | 3001 | Let's Encrypt |

Pour `pariso-api`, ne pas retirer le préfixe `/api` (pas de « Strip Path ») : l'API l'attend.

## 5. Déployer

Cliquer sur **Deploy**. Vérifier ensuite :

- `https://pariso.tech` : le site ;
- `https://pariso.tech/api/health` : réponse `"status":"ok"` ;
- `https://pariso.tech/<NUXT_ADMIN_PATH>/connexion` : le back office, puis l'enrôlement 2FA ;
- une demande envoyée depuis `/demande` : l'alerte et l'accusé de réception arrivent.

## Outil de secours du compte admin

Dokploy › service `pariso-api` › **Terminal** :

```
npm run admin -- unlock <email>
npm run admin -- reset-2fa <email>
npm run admin -- reset-password <email>
```

## À ne jamais faire

- « Clean unused volumes » ou « Clean all » dans Dokploy : le volume des images serait perdu.
