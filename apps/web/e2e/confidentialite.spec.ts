import { ADMIN_PATH, expect, test } from './fixtures';

test.describe('Mentions légales et confidentialité', () => {
  test('sans texte saisi, la page affiche le texte par défaut, en français et en anglais', async ({ page, mock }) => {
    void mock;
    await page.goto('/confidentialite');
    await expect(page.getByRole('heading', { name: 'Mentions légales et confidentialité', level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ce que nous recevons' })).toBeVisible();
    // L'adresse e-mail des coordonnées sert pour « Vos droits ».
    await expect(page.getByText('écrivez-nous à contact@exemple.test')).toBeVisible();

    await page.goto('/en/privacy');
    await expect(page.getByRole('heading', { name: 'What we receive' })).toBeVisible();
  });

  test('le lien du pied de page mène à la page', async ({ page, mock }) => {
    void mock;
    await page.goto('/');
    await page.getByRole('contentinfo').getByRole('link', { name: 'Mentions légales et confidentialité' }).click();
    await expect(page).toHaveURL(/\/confidentialite$/);
  });
});

test.describe('Page légale dans le back office', () => {
  test('le texte enregistré remplace le texte par défaut sur le site', async ({ page, mock }) => {
    await mock.login();
    // L'ancienne adresse mène à « Paramètres ».
    await page.goto(`/${ADMIN_PATH}/coordonnees`);
    await expect(page).toHaveURL(new RegExp(`/${ADMIN_PATH}/parametres$`));
    await expect(page.getByRole('heading', { name: 'Paramètres', level: 1 })).toBeVisible();

    await page.getByLabel('Téléphone').fill('+224 620 00 00 00');
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(page.locator('[data-toast="success"]').last()).toContainText('Enregistré');

    await page.getByRole('tab', { name: 'Page légale' }).click();
    await page.locator('#legal-privacy-fr').fill('### Nos engagements\n\nVos données restent en Guinée.');
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(page.locator('[data-toast="success"]').last()).toContainText('Enregistré');

    const { received } = await mock.state();
    expect(received['PUT /api/admin/settings/contact']).toEqual({ email: 'contact@exemple.test', phone: '+224 620 00 00 00' });
    expect(received['PUT /api/admin/settings/legal']).toEqual({ privacy: { fr: '### Nos engagements\n\nVos données restent en Guinée.' } });

    await page.goto('/confidentialite');
    await expect(page.getByRole('heading', { name: 'Nos engagements' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ce que nous recevons' })).toHaveCount(0);
    // Les mentions légales, non saisies, gardent le texte par défaut.
    await expect(page.getByRole('heading', { name: 'Éditeur' })).toBeVisible();
  });

  test('le français est obligatoire quand l’anglais est rempli', async ({ page, mock }) => {
    await mock.login();
    await page.goto(`/${ADMIN_PATH}/parametres?onglet=legal`);
    await page.locator('#legal-notice-en').fill('English only');
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();

    await expect(page.locator('[data-toast="error"]')).toContainText('Mentions légales : le texte en français est obligatoire.');
    expect((await mock.state()).received['PUT /api/admin/settings/legal']).toBeUndefined();
  });
});
