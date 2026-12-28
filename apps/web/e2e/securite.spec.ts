import { ADMIN_PATH, expect, test } from './fixtures';

const password = () => `test-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

async function confirmWithCode(page: import('@playwright/test').Page) {
  await page.getByLabel('Votre mot de passe').fill(password());
  await page.getByRole('textbox', { name: 'Chiffre 1 sur 6' }).click();
  await page.keyboard.type('123456');
  await page.getByRole('button', { name: 'Confirmer' }).click();
}

test.describe('Sécurité des connexions (propriétaire)', () => {
  test('l’interrupteur exige l’application pour tous, après mot de passe et code', async ({ page, mock }) => {
    await mock.login();
    await page.goto(`/${ADMIN_PATH}/administrateurs`);
    await page.getByRole('link', { name: 'Sécurité' }).click();
    await expect(page).toHaveURL(new RegExp(`/${ADMIN_PATH}/administrateurs/securite$`));

    const toggle = page.getByRole('switch', { name: 'Exiger l’application d’authentification pour tous les administrateurs' });
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    const awa = page.getByRole('listitem').filter({ hasText: 'Awa Camara' });
    await expect(awa).toContainText('Code par e-mail');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBe(0);

    await toggle.click();
    await expect(page.getByRole('heading', { name: 'Exiger l’application pour tous ?' })).toBeVisible();
    await confirmWithCode(page);
    await expect(page.locator('[data-toast="success"]')).toContainText('scannera un QR code');
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await expect(awa).toContainText('Application configurée');
    expect((await mock.state()).received['PUT /api/admin/security']).toMatchObject({ requireTotp: true, code: '123456' });

    // Téléphone perdu : nouveau QR code à la prochaine connexion.
    await awa.getByRole('button', { name: 'Réinitialiser' }).click();
    await expect(page.getByRole('heading', { name: 'Réinitialiser l’application de Awa Camara ?' })).toBeVisible();
    await confirmWithCode(page);
    await expect(awa).toContainText('Scannera le QR code à sa prochaine connexion');
    await expect(awa.getByRole('button', { name: 'Réinitialiser' })).toHaveCount(0);
  });

  test('« Annuler » referme la confirmation sans rien changer', async ({ page, mock }) => {
    await mock.login();
    await page.goto(`/${ADMIN_PATH}/administrateurs/securite`);
    await page.getByRole('switch', { name: /Exiger l’application/ }).click();
    await page.getByRole('button', { name: 'Annuler' }).click();
    await expect(page.getByRole('heading', { name: 'Exiger l’application pour tous ?' })).toHaveCount(0);
    expect((await mock.state()).received['PUT /api/admin/security']).toBeUndefined();
  });

  test('un administrateur créé par le propriétaire ne voit pas l’onglet', async ({ page, mock }) => {
    await mock.member(['requests', 'settings', 'home']);
    await page.goto(`/${ADMIN_PATH}/administrateurs/securite`);
    await expect(page).toHaveURL(new RegExp(`/${ADMIN_PATH}$`));
    await expect(page.locator('[data-toast="error"]')).toContainText('Vous n’avez pas accès à cette rubrique.');
    await expect(page.getByRole('link', { name: 'Sécurité' })).toHaveCount(0);
  });
});
