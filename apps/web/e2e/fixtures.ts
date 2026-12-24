import { test as base, expect } from '@playwright/test';

/** Adresse du back office pour les tests seulement (jamais celle du vrai site). */
export const ADMIN_PATH = 'espace-tests-e2e';

/** Fausse API lancée par playwright.config.ts. */
export const MOCK_API = 'http://127.0.0.1:3101';

interface MockState {
  loggedIn: boolean;
  settings: Record<string, unknown>;
  received: Record<string, unknown>;
}

/**
 * Chaque test part d'une fausse API remise à zéro. Les appels du navigateur
 * vers /api (relayés par Caddy en production) lui sont transmis.
 */
export const test = base.extend<{ mock: { state: () => Promise<MockState>; login: () => Promise<void>; member: (permissions: string[]) => Promise<void> } }>({
  mock: async ({ page, request }, use) => {
    await request.post(`${MOCK_API}/__test/reset`);
    await page.route(
      (url) => url.pathname.startsWith('/api/'),
      async (route) => {
        const url = new URL(route.request().url());
        const response = await route.fetch({ url: `${MOCK_API}${url.pathname}${url.search}` });
        await route.fulfill({ response });
      },
    );
    await use({
      state: async () => (await (await request.get(`${MOCK_API}/__test/state`)).json()) as MockState,
      login: async () => void (await request.post(`${MOCK_API}/__test/login`)),
      /** Connecté comme administrateur (non propriétaire) avec ces droits. */
      member: async (permissions: string[]) => {
        await request.post(`${MOCK_API}/__test/login`);
        await request.post(`${MOCK_API}/__test/member`, { data: { permissions } });
      },
    });
  },
});

export { expect };
