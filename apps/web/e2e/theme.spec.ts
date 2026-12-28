import { ADMIN_PATH, expect, test } from './fixtures';

const isDark = (page: import('@playwright/test').Page) =>
  page.evaluate(() => document.documentElement.classList.contains('dark'));

test.describe('Mode clair et mode sombre', () => {
  test('suit le réglage du système au premier passage', async ({ browser }) => {
    const context = await browser.newContext({ colorScheme: 'dark' });
    const page = await context.newPage();
    await page.goto('/');
    expect(await isDark(page)).toBe(true);
    await expect(page.getByRole('banner').getByRole('button', { name: 'Passer en mode clair' })).toBeVisible();
    await context.close();
  });

  test('le bouton bascule le site et le choix est gardé', async ({ page, mock }) => {
    void mock;
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    expect(await isDark(page)).toBe(false);
    await page.getByRole('banner').getByRole('button', { name: 'Passer en mode sombre' }).click();
    expect(await isDark(page)).toBe(true);

    await page.reload();
    expect(await isDark(page)).toBe(true);
    await page.getByRole('banner').getByRole('button', { name: 'Passer en mode clair' }).click();
    expect(await isDark(page)).toBe(false);
  });

  test('le back office a le bouton en haut à droite, sans ouvrir le menu', async ({ page, mock }) => {
    await mock.login();
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(`/${ADMIN_PATH}`);
    const toggle = page.getByRole('switch', { name: 'Mode sombre' }).filter({ visible: true });
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    const box = (await toggle.boundingBox())!;
    expect(box.y).toBeLessThan(80);
    await toggle.click();
    expect(await isDark(page)).toBe(true);
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    // Le bas du menu latéral n'a plus de réglages : la déconnexion est dans le menu du profil.
    await expect(page.locator('#menu-admin').getByRole('button', { name: 'Se déconnecter' })).toHaveCount(0);
  });

  test('le menu latéral tient sur un petit écran sans défiler', async ({ page, mock, isMobile }) => {
    test.skip(isMobile, 'Sur téléphone, le menu s’ouvre en plein écran.');
    await mock.login();
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(`/${ADMIN_PATH}`);
    const nav = page.locator('#menu-admin nav');
    await expect(nav.getByRole('link', { name: 'Journal d’activité' })).toBeVisible();
    expect(await nav.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);
  });
});
