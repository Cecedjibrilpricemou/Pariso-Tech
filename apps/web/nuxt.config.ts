import tailwindcss from '@tailwindcss/vite';

// Adresse de l'API pour le serveur Nuxt (rendu SSR) et pour le relais local.
const apiBase = process.env.NUXT_API_BASE ?? 'http://localhost:3001/api';

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  telemetry: false,

  modules: ['@nuxtjs/i18n', '@nuxt/fonts', '@pinia/nuxt'],

  css: ['~/assets/css/main.css'],
  vite: { plugins: [tailwindcss()] },

  runtimeConfig: {
    // Serveur uniquement : NUXT_API_BASE
    apiBase,
    public: {
      // Navigateur : même origine que le site
      apiBase: '/api',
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
    pages: {
      demande: { fr: '/demande', en: '/request' },
      carrieres: { fr: '/carrieres', en: '/careers' },
    },
  },
});
