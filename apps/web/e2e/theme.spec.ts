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

  test('le back office a le bouton en bas du menu, avec la déconnexion', async ({ page, mock, isMobile }) => {
    test.skip(isMobile, 'Sur téléphone, le menu latéral est replié.');
    await mock.login();
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(`/${ADMIN_PATH}`);
    const sidebar = page.locator('#menu-admin');
    const toggle = sidebar.getByRole('switch', { name: 'Mode sombre' });
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await toggle.click();
    expect(await isDark(page)).toBe(true);
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await expect(sidebar.getByRole('button', { name: 'Se déconnecter' })).toBeVisible();
  });
});
