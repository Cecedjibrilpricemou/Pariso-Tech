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

  modules: ['@nuxtjs/i18n', '@nuxt/fonts', '@pinia/nuxt'],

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

  // En local, /api est relayé vers l'API NestJS (en production : Caddy).
  nitro: {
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
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    },
  },

  fonts: {
    defaults: { subsets: ['latin'] },
    families: [
      { name: 'Sora', provider: 'google', weights: [600, 700] },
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
      carrieres: { en: '/careers' },
      'carrieres-slug': { en: '/careers/[slug]' },
      actualites: { en: '/news' },
      'actualites-slug': { en: '/news/[slug]' },
      'plateformes-slug': { en: '/platforms/[slug]' },
      'realisations-slug': { en: '/projects/[slug]' },
      // Back office (pages/[espace]) : en français seulement.
      espace: false,
      'espace-connexion': false,
      'espace-demandes': false,
      'espace-demandes-id': false,
      'espace-creneaux': false,
      'espace-avis': false,
      'espace-compte': false,
      'espace-accueil': false,
      'espace-contenus': false,
      'espace-contenus-type': false,
      'espace-contenus-type-id': false,
      'espace-images': false,
      'espace-coordonnees': false,
    },
  },
});
