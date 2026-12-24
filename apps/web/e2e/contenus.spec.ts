import { ADMIN_PATH, expect, test } from './fixtures';

test.describe('Contenus du site', () => {
  test('après un ajout, le formulaire se vide pour publier le suivant', async ({ page, mock }) => {
    await mock.login();
    await page.goto(`/${ADMIN_PATH}/contenus/services/nouveau`);
    await expect(page.getByRole('heading', { name: 'Ajouter un service', level: 1 })).toBeVisible();

    for (const [title, description] of [
      ['Création d’applications mobiles', 'Applications iOS et Android sur mesure.'],
      ['Sites internet', 'Sites rapides, faciles à mettre à jour.'],
    ]) {
      await page.locator('#champ-title-fr').fill(title!);
      await page.locator('#champ-description-fr').fill(description!);
      await page.getByRole('button', { name: 'Ajouter', exact: true }).click();
      await expect(page.locator('[data-toast="success"]').filter({ hasText: title! })).toBeVisible();
      // Champs vides, on reste sur « Ajouter un service ».
      await expect(page.locator('#champ-title-fr')).toHaveValue('');
      await expect(page.locator('#champ-description-fr')).toHaveValue('');
      await expect(page).toHaveURL(/\/contenus\/services\/nouveau$/);
    }

    const recent = page.getByRole('region', { name: /Ajoutés à l’instant/ });
    await expect(recent).toContainText('(2)');
    await expect(recent.getByRole('link', { name: /Sites internet/ })).toHaveAttribute('href', `/${ADMIN_PATH}/contenus/services/c2`);
    expect((await mock.state()).received['POST /api/admin/services']).toMatchObject({ title: { fr: 'Sites internet' } });
  });
});
