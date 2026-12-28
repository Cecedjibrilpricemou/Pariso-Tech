import tailwindcss from '@tailwindcss/vite';

// Adresse de l'API pour le serveur Nuxt (rendu SSR) et pour le relais local.
const apiBase = process.env.NUXT_API_BASE ?? 'http://localhost:3001/api';
// Site lancé dans Docker sous Windows : les changements de fichiers ne sont
// visibles qu'en interrogeant le disque régulièrement.
const polling = process.env.NUXT_DEV_POLLING === 'true';
const pollingWatch = polling ? { usePolling: true, interval: 300 } : undefined;

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  telemetry: false,

  modules: ['@nuxtjs/i18n', '@nuxt/fonts', '@pinia/nuxt', '@vite-pwa/nuxt'],

  // Application installable et lecture hors connexion des pages déjà vues.
  // Le service worker est public : il ne connaît que les pages du site
  // (liste fermée ci-dessous), jamais l'adresse du back office.
  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      id: '/',
      name: 'Pariso Tech',
      short_name: 'Pariso Tech',
      description: 'Plateformes, applications et services numériques, conçus en Guinée.',
      lang: 'fr',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      theme_color: '#0A1A33',
      background_color: '#FFFFFF',
      icons: [
        { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
      shortcuts: [{ name: 'Faire une demande', url: '/demande', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] }],
    },
    generateSW: {
      // Rien n'est servi « par défaut » : une adresse inconnue va au réseau.
      navigateFallback: null,
      // Préchargé à l'installation : la page hors connexion et les icônes.
      globPatterns: ['offline.html', 'favicon.svg', 'icons/*.png'],
      // Adresses gardées telles quelles (« offline.html », pas « offline ») ;
      // les fichiers de version de Nuxt (builds/*.json) ne sont pas préchargés.
      manifestTransforms: [
        async (entries) => ({ manifest: entries.filter((e) => !e.url.endsWith('.json')), warnings: [] }),
      ],
      cleanupOutdatedCaches: true,
      runtimeCaching: [
        {
          // Pages publiques, en français et en anglais. Le réseau d'abord ; la
          // copie gardée sert hors connexion ou si le réseau tarde trop.
          urlPattern: ({ request, url }) =>
            request.mode === 'navigate' &&
            /^\/(en\/?)?$|^\/(demande|actualites|carrieres)\/?$|^\/(actualites|carrieres|plateformes|realisations)\/[a-z0-9-]+\/?$|^\/en\/(request|news|careers)\/?$|^\/en\/(news|careers|platforms|projects)\/[a-z0-9-]+\/?$/.test(
              url.pathname,
            ),
          handler: 'NetworkFirst',
          options: {
            cacheName: 'pages',
            networkTimeoutSeconds: 5,
            matchOptions: { ignoreSearch: true },
            expiration: { maxEntries: 60, maxAgeSeconds: 7 * 24 * 3600 },
            precacheFallback: { fallbackURL: '/offline.html' },
          },
        },
        {
          // Données publiques chargées en changeant de page.
          urlPattern: ({ url }) => url.pathname.startsWith('/api/public/'),
          handler: 'NetworkFirst',
          options: {
            cacheName: 'donnees',
            networkTimeoutSeconds: 5,
            expiration: { maxEntries: 120, maxAgeSeconds: 7 * 24 * 3600 },
          },
        },
        {
          // Textes du site (français, anglais), chargés au démarrage de chaque
          // page : sans eux, une page lue hors connexion afficherait des clés.
          urlPattern: ({ url }) => url.pathname.startsWith('/_i18n/'),
          handler: 'StaleWhileRevalidate',
          options: {
            cacheName: 'textes',
            expiration: { maxEntries: 10, maxAgeSeconds: 30 * 24 * 3600 },
          },
        },
        {
          // Images de la médiathèque.
          urlPattern: ({ url }) => url.pathname.startsWith('/api/uploads/'),
          handler: 'CacheFirst',
          options: {
            cacheName: 'images',
            expiration: { maxEntries: 200, maxAgeSeconds: 30 * 24 * 3600 },
          },
        },
        {
          // Scripts, styles et polices : noms uniques à chaque version. Sauf
          // _nuxt/builds/, qui annonce les nouvelles versions : jamais gardé.
          urlPattern: ({ url }) =>
            (url.pathname.startsWith('/_nuxt/') && !url.pathname.startsWith('/_nuxt/builds/')) ||
            url.pathname.startsWith('/_fonts/'),
          handler: 'CacheFirst',
          options: {
            cacheName: 'ressources',
            expiration: { maxEntries: 200, maxAgeSeconds: 365 * 24 * 3600 },
          },
        },
      ],
    },
    client: { installPrompt: false },
    devOptions: { enabled: false },
  },

  css: ['~/assets/css/main.css'],
  vite: {
    plugins: [tailwindcss()],
    server: { watch: pollingWatch },
  },
  watchers: { chokidar: pollingWatch ?? {} },

  runtimeConfig: {
    // Serveur uniquement : NUXT_API_BASE
    apiBase,
    // Adresse secrète du back office, sans « / » : NUXT_ADMIN_PATH.
    // Jamais envoyée au navigateur ; vide = back office fermé.
    adminPath: '',
    public: {
      // Navigateur : même origine que le site
      apiBase: '/api',
      // Clé publique Cloudflare Turnstile : NUXT_PUBLIC_TURNSTILE_SITE_KEY
      turnstileSiteKey: '',
    },
  },

  // En local, /api est relayé vers l'API NestJS (en production : Dokploy).
  nitro: {
    // Scripts, styles et icônes aussi enregistrés compressés (brotli, gzip) :
    // envoyés tels quels aux navigateurs qui les acceptent.
    compressPublicAssets: true,
    devProxy: {
      '/api': { target: apiBase, changeOrigin: true },
    },
  },

  app: {
    head: {
      titleTemplate: '%s – Pariso Tech',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#0A1A33' },
      ],
      // Mode sombre posé avant l'affichage (choix gardé, sinon réglage du système).
      script: [
        {
          innerHTML:
            "(function(){try{var s=localStorage.getItem('pariso-theme');var d=s?s==='dark':matchMedia('(prefers-color-scheme: dark)').matches;if(d)document.documentElement.classList.add('dark')}catch(e){}})()",
          tagPosition: 'head',
        },
      ],
      link: [
        // Clés reprises dans app.vue : le logo choisi dans Paramètres les remplace.
        { key: 'favicon', rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { key: 'apple-touch-icon', rel: 'apple-touch-icon', href: '/icons/apple-touch-icon.png' },
      ],
    },
  },

  fonts: {
    defaults: { subsets: ['latin'] },
    families: [
      // Police des titres préchargée : le grand titre de l'accueil s'affiche
      // directement dans sa police, sans second calcul de la page.
      { name: 'Sora', provider: 'google', weights: [600, 700], preload: { weights: [700] } },
      { name: 'Inter', provider: 'google', weights: [400, 500, 600] },
    ],
  },

  i18n: {
    // Adresse publique du site (liens hreflang) : NUXT_PUBLIC_I18N_BASE_URL
    baseUrl: 'http://localhost:3000',
    defaultLocale: 'fr',
    strategy: 'prefix_except_default',
    locales: [
      { code: 'fr', language: 'fr', name: 'Français', file: 'fr.json' },
      { code: 'en', language: 'en', name: 'English', file: 'en.json' },
    ],
    detectBrowserLanguage: false,
    customRoutes: 'config',
    // Adresses anglaises des pages (le français suit les noms de fichiers).
    // À garder en phase avec server/routes/sitemap.xml.ts.
    pages: {
      demande: { en: '/request' },
      confidentialite: { en: '/privacy' },
      carrieres: { en: '/careers' },
      'carrieres-slug': { en: '/careers/[slug]' },
      actualites: { en: '/news' },
      'actualites-slug': { en: '/news/[slug]' },
      'plateformes-slug': { en: '/platforms/[slug]' },
      'realisations-slug': { en: '/projects/[slug]' },
      'conversation-jeton': { en: '/conversation/[jeton]' },
      // Back office (pages/[espace]) : en français seulement.
      espace: false,
      'espace-connexion': false,
      'espace-demandes': false,
      'espace-demandes-id': false,
      'espace-messages': false,
      'espace-messages-id': false,
      'espace-creneaux': false,
      'espace-avis': false,
      'espace-compte': false,
      'espace-accueil': false,
      'espace-contenus': false,
      'espace-contenus-type': false,
      'espace-contenus-type-id': false,
      'espace-images': false,
      'espace-coordonnees': false,
      'espace-parametres': false,
      'espace-administrateurs': false,
      'espace-administrateurs-securite': false,
      'espace-journal': false,
      // Lien de l'e-mail d'invitation au back office : en français seulement.
      invitation: false,
    },
  },
});
