import { ADMIN_PATH, expect, test } from './fixtures';

test.describe('Logo du site', () => {
  test('sans logo, le site garde le P et son icône d’onglet', async ({ page, mock }) => {
    void mock;
    await page.goto('/');
    await expect(page.locator('[data-logo-site]')).toHaveCount(0);
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/favicon.svg');
  });

  test('le logo choisi dans Paramètres remplace le P partout', async ({ page, mock }) => {
    await mock.login();
    await page.goto(`/${ADMIN_PATH}/parametres?onglet=logo`);
    await expect(page.getByRole('tab', { name: 'Logo du site' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('heading', { name: 'Logo du site', level: 2 })).toBeVisible();

    await page.getByRole('button', { name: 'Choisir une image' }).click();
    const picker = page.getByRole('dialog');
    await picker.getByRole('button', { name: 'Logo' }).click();
    await picker.getByRole('button', { name: 'Choisir cette image' }).click();
    // L'aperçu montre le logo sur fond clair et sur fond sombre.
    await expect(page.locator('[data-apercu] img')).toHaveCount(2);

    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(page.locator('[data-toast="success"]').last()).toContainText('Enregistré');
    const { received } = await mock.state();
    expect(received['PUT /api/admin/settings/brand']).toEqual({ logo: 'm-logo' });

    // Le menu du back office montre tout de suite le nouveau logo.
    await expect(page.locator('[data-logo-site]').first()).toHaveAttribute('src', '/api/uploads/brand-m-logo.png');

    // Le site : en-tête, pied de page et icône de l'onglet.
    await page.goto('/');
    await expect(page.getByRole('banner').locator('[data-logo-site]')).toBeVisible();
    await expect(page.getByRole('contentinfo').locator('[data-logo-site]')).toBeVisible();
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/api/uploads/brand-m-logo.png');
    await expect(page.locator('link[rel="icon"]')).toHaveCount(1);

    // Retirer le logo : retour au P.
    await page.goto(`/${ADMIN_PATH}/parametres?onglet=logo`);
    await page.getByRole('button', { name: 'Retirer : Image du logo' }).click();
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(page.locator('[data-toast="success"]').last()).toContainText('Enregistré');
    expect((await mock.state()).received['PUT /api/admin/settings/brand']).toEqual({ logo: null });
    await expect(page.locator('[data-logo-site]')).toHaveCount(0);
  });
});
