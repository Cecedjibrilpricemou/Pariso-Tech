import { ADMIN_PATH, expect, test } from './fixtures';

const randomPassword = () => `test-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

test.describe('Administrateurs et droits', () => {
  test('un administrateur ne voit que ses rubriques', async ({ page, mock, isMobile }) => {
    await mock.member(['posts', 'media']);
    await page.goto(`/${ADMIN_PATH}`);
    if (isMobile) await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
    const nav = page.getByRole('navigation', { name: 'Back office' });
    await expect(nav.getByRole('link', { name: 'Actualités' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Images' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Demandes' })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'Paramètres' })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'Administrateurs' })).toHaveCount(0);
    await expect(page.getByLabel('Rechercher une demande')).toHaveCount(0);
    // Tableau de bord : raccourcis vers ses rubriques, pas les chiffres des demandes.
    await expect(page.getByRole('heading', { name: 'Bienvenue' })).toBeVisible();
    await expect(page.locator('[data-chiffre]')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Suivi des demandes' })).toHaveCount(0);
  });

  test('une rubrique fermée renvoie au tableau de bord avec un message', async ({ page, mock }) => {
    await mock.member(['posts']);
    await page.goto(`/${ADMIN_PATH}/administrateurs`);
    await expect(page).toHaveURL(new RegExp(`/${ADMIN_PATH}$`));
    await expect(page.locator('[data-toast="error"]')).toContainText('Vous n’avez pas accès à cette rubrique.');
  });

  test('le propriétaire invite un administrateur avec un choix rapide', async ({ page, mock }) => {
    await mock.login();
    await page.goto(`/${ADMIN_PATH}/administrateurs`);
    await expect(page.locator('[data-compte="admin@exemple.test"]')).toContainText('Propriétaire');
    await expect(page.locator('[data-compte="awa@exemple.test"]')).toContainText('Demandes');

    await page.getByRole('button', { name: 'Inviter un administrateur' }).click();
    await page.getByLabel('Adresse e-mail').fill('fanta@exemple.test');
    await page.getByLabel('Nom (facultatif)').fill('Fanta');
    await page.getByRole('button', { name: 'Rédaction' }).click();
    await expect(page.getByLabel('Actualités')).toBeChecked();
    await expect(page.getByLabel('Demandes')).not.toBeChecked();
    await page.getByLabel('Votre mot de passe').fill(randomPassword());
    await page.getByRole('textbox', { name: 'Chiffre 1 sur 6' }).click();
    await page.keyboard.type('123456');
    await page.getByRole('button', { name: 'Envoyer l’invitation' }).click();

    await expect(page.locator('[data-toast="success"]')).toContainText('Invitation envoyée à fanta@exemple.test');
    const sent = (await mock.state()).received['POST /api/admin/accounts'] as Record<string, unknown>;
    expect(sent).toMatchObject({
      email: 'fanta@exemple.test',
      name: 'Fanta',
      permissions: ['home', 'content', 'posts', 'jobs', 'media'],
      loginPath: `/${ADMIN_PATH}/connexion`,
      code: '123456',
    });
    await expect(page.locator('[data-compte="fanta@exemple.test"]')).toContainText('Invitation envoyée');
  });

  test('le propriétaire retire un droit puis bloque un compte', async ({ page, mock }) => {
    await mock.login();
    await page.goto(`/${ADMIN_PATH}/administrateurs`);
    const awa = page.locator('[data-compte="awa@exemple.test"]');
    await awa.getByRole('button', { name: 'Modifier les droits' }).click();
    await awa.getByLabel('Avis').uncheck();
    await awa.getByRole('button', { name: 'Enregistrer les droits' }).click();
    await expect(page.locator('[data-toast="success"]')).toContainText('Ils comptent tout de suite');
    expect((await mock.state()).received['PATCH /api/admin/accounts/a2/permissions']).toEqual({
      permissions: ['requests', 'slots'],
    });

    await awa.getByRole('button', { name: 'Bloquer' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Bloquer' }).click();
    await expect(awa).toContainText('Bloqué');
    await expect(awa.getByRole('button', { name: 'Débloquer' })).toBeVisible();
  });

  test('le journal d’activité dit qui a fait quoi', async ({ page, mock }) => {
    await mock.login();
    await page.goto(`/${ADMIN_PATH}/journal`);
    await expect(page.getByText('Awa Camara a ajouté un service')).toBeVisible();
    await expect(page.getByText(/a invité un administrateur/)).toBeVisible();
  });

  test('le lien d’invitation permet de choisir son mot de passe', async ({ page, mock }) => {
    void mock;
    await page.goto('/invitation?jeton=bon-jeton');
    await expect(page.getByRole('heading', { name: 'Bienvenue, Moussa' })).toBeVisible();
    // Le jeton quitte la barre d'adresse.
    await expect(page).toHaveURL(/\/invitation$/);
    const password = randomPassword();
    await page.getByLabel('Mot de passe', { exact: true }).fill(password);
    await page.getByLabel('Confirmer le mot de passe').fill(`${password}x`);
    await page.getByRole('button', { name: 'Enregistrer mon mot de passe' }).click();
    await expect(page.getByRole('alert')).toContainText('ne sont pas identiques');

    await page.getByLabel('Confirmer le mot de passe').fill(password);
    await page.getByRole('button', { name: 'Enregistrer mon mot de passe' }).click();
    await expect(page).toHaveURL(new RegExp(`/${ADMIN_PATH}/connexion$`));
  });

  test('un lien expiré le dit clairement', async ({ page, mock }) => {
    void mock;
    await page.goto('/invitation?jeton=ancien');
    await expect(page.getByRole('heading', { name: 'Ce lien ne marche plus' })).toBeVisible();
  });
});
