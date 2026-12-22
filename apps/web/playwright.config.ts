import { defineConfig, devices } from '@playwright/test';
import { ADMIN_PATH } from './e2e/fixtures';

/**
 * Tests du site dans un vrai navigateur, sur le site construit
 * (npm run build -w web), avec une fausse API (e2e/mock-api.mjs).
 * Lancer : npm run test:e2e -w web
 */
const SITE_PORT = 3100;
const API_PORT = 3101;

export default defineConfig({
  testDir: './e2e',
  // Une seule fausse API, partagée : les tests passent l'un après l'autre.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${SITE_PORT}`,
    locale: 'fr-FR',
    timezoneId: 'Africa/Conakry',
    trace: 'retain-on-failure',
    // Le service worker (mode hors ligne) ferait ses propres appels à /api,
    // hors de la fausse API : il est coupé pendant les tests.
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'ordinateur', use: { ...devices['Desktop Chrome'] } },
    { name: 'telephone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: 'node e2e/mock-api.mjs',
      url: `http://127.0.0.1:${API_PORT}/__test/state`,
      env: { MOCK_API_PORT: String(API_PORT) },
      reuseExistingServer: false,
    },
    {
      command: 'node .output/server/index.mjs',
      url: `http://127.0.0.1:${SITE_PORT}`,
      env: {
        HOST: '127.0.0.1',
        PORT: String(SITE_PORT),
        NUXT_API_BASE: `http://127.0.0.1:${API_PORT}/api`,
        NUXT_ADMIN_PATH: ADMIN_PATH,
        NUXT_PUBLIC_I18N_BASE_URL: `http://127.0.0.1:${SITE_PORT}`,
        NUXT_PUBLIC_TURNSTILE_SITE_KEY: '',
      },
      reuseExistingServer: false,
    },
  ],
});
