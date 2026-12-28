import { ADMIN_PATH, expect, test } from './fixtures';

const randomPassword = () => `test-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

test.describe('Profil de la personne connectée', () => {
  test('le menu en haut à droite mène au profil, aux paramètres et à la déconnexion', async ({ page, mock }) => {
    await mock.login();
    await page.goto(`/${ADMIN_PATH}`);

    const trigger = page.getByRole('button', { name: /Menu du profil/ });
    await expect(trigger).toBeVisible();
    const box = await trigger.boundingBox();
    const width = page.viewportSize()!.width;
    expect(box!.x + box!.width).toBeGreaterThan(width - 80);

    await trigger.click();
    const menu = page.locator('[data-menu-profil]').filter({ visible: true });
    await expect(menu.getByText('admin@exemple.test')).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Paramètres' })).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Voir le site' })).toBeVisible();
    await expect(menu.getByRole('button', { name: 'Se déconnecter' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();

    await trigger.click();
    await menu.getByRole('link', { name: 'Mon profil' }).click();
    await expect(page).toHaveURL(new RegExp(`/${ADMIN_PATH}/compte$`));
    await expect(page.getByRole('heading', { name: 'Mon profil', level: 1 })).toBeVisible();
  });

  test('le nom choisi s’affiche sous « Pariso Tech » et dans le menu', async ({ page, mock, isMobile }) => {
    test.skip(isMobile, 'Le menu latéral est replié sur téléphone.');
    await mock.login();
    await page.goto(`/${ADMIN_PATH}/compte`);
    const sidebar = page.locator('#menu-admin');
    // Sans nom : l'adresse e-mail.
    await expect(sidebar.getByText('admin@exemple.test')).toBeVisible();
    await expect(sidebar.getByText('Back office')).toHaveCount(0);

    await page.getByLabel('Nom affiché').fill('  Awa Camara ');
    await page.getByRole('button', { name: 'Enregistrer le nom' }).click();
    await expect(page.locator('[data-toast="success"]')).toContainText('Nom enregistré.');
    expect((await mock.state()).received['PATCH /api/admin/profile']).toEqual({ name: '  Awa Camara ' });
    await expect(sidebar.getByText('Awa Camara')).toBeVisible();
    // En haut à droite : la silhouette seule, le nom est dans le menu.
    const trigger = page.getByRole('button', { name: /Menu du profil/ }).filter({ visible: true });
    await expect(trigger).not.toContainText('Awa Camara');
    await trigger.click();
    await expect(page.locator('[data-menu-profil]').filter({ visible: true })).toContainText('Awa Camara');
  });

  test('un clic sur le logo replie puis déplie le menu latéral', async ({ page, mock, isMobile }) => {
    test.skip(isMobile, 'Sur téléphone, le menu s’ouvre par le bouton Menu.');
    await mock.login();
    await page.goto(`/${ADMIN_PATH}`);
    const logo = page.getByRole('button', { name: 'Réduire le menu' });
    await expect(logo).toHaveAttribute('aria-expanded', 'true');
    const before = (await page.locator('#menu-admin').boundingBox())!.width;

    await logo.click();
    const expand = page.getByRole('button', { name: 'Agrandir le menu' });
    await expect(expand).toHaveAttribute('aria-expanded', 'false');
    await expect.poll(async () => (await page.locator('#menu-admin').boundingBox())!.width).toBeLessThan(before);

    await expand.click();
    await expect(page.getByRole('button', { name: 'Réduire le menu' })).toHaveAttribute('aria-expanded', 'true');
  });

  test('mot de passe : ancien, nouveau et confirmation, chacun avec un œil', async ({ page, mock }) => {
    await mock.login();
    await page.goto(`/${ADMIN_PATH}/compte`);
    const section = page.getByRole('region', { name: 'Changer le mot de passe' });
    const current = section.getByLabel('Mot de passe actuel', { exact: true });
    const next = section.getByLabel('Nouveau mot de passe', { exact: true });
    const confirm = section.getByLabel('Confirmer le nouveau mot de passe', { exact: true });
    await expect(section.getByRole('button', { name: 'Afficher le mot de passe' })).toHaveCount(3);

    await current.fill(randomPassword());
    await expect(current).toHaveAttribute('type', 'password');
    await section.getByRole('button', { name: 'Afficher le mot de passe' }).first().click();
    await expect(current).toHaveAttribute('type', 'text');
    await section.getByRole('button', { name: 'Masquer le mot de passe' }).click();
    await expect(current).toHaveAttribute('type', 'password');

    await next.fill(randomPassword());
    await confirm.fill(randomPassword());
    await section.getByLabel('Chiffre 1 sur 6').fill('123456');
    await section.getByRole('button', { name: 'Changer le mot de passe' }).click();
    await expect(page.locator('[data-toast="error"]')).toContainText('Les deux nouveaux mots de passe ne sont pas identiques.');
    expect((await mock.state()).received['PATCH /api/admin/password']).toBeUndefined();
  });

  test('changer d’adresse e-mail envoie un lien et peut être annulé', async ({ page, mock }) => {
    await mock.login();
    await page.goto(`/${ADMIN_PATH}/compte`);
    const section = page.getByRole('region', { name: 'Adresse e-mail' });
    await section.getByLabel('Nouvelle adresse e-mail').fill('nouvelle@exemple.test');
    const password = randomPassword();
    await section.getByLabel('Mot de passe actuel', { exact: true }).fill(password);
    await section.getByLabel('Chiffre 1 sur 6').fill('123456');
    await section.getByRole('button', { name: 'Envoyer le lien de confirmation' }).click();

    await expect(section.getByText('En attente de confirmation')).toContainText('nouvelle@exemple.test');
    expect((await mock.state()).received['POST /api/admin/profile/email']).toEqual({
      newEmail: 'nouvelle@exemple.test',
      currentPassword: password,
      code: '123456',
    });

    await section.getByRole('button', { name: 'Annuler le changement' }).click();
    await expect(section.getByText('En attente de confirmation')).toHaveCount(0);
  });
});

test.describe('Déconnexion et toasts', () => {
  test('se déconnecter demande une confirmation', async ({ page, mock }) => {
    await mock.login();
    await page.goto(`/${ADMIN_PATH}`);
    const trigger = page.getByRole('button', { name: /Menu du profil/ });
    await trigger.click();
    await page.locator('[data-menu-profil]').filter({ visible: true }).getByRole('button', { name: 'Se déconnecter' }).click();

    const dialog = page.getByRole('dialog', { name: 'Se déconnecter ?' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Annuler' }).click();
    await expect(dialog).toBeHidden();
    expect((await mock.state()).loggedIn).toBe(true);

    await trigger.click();
    await page.locator('[data-menu-profil]').filter({ visible: true }).getByRole('button', { name: 'Se déconnecter' }).click();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    expect((await mock.state()).loggedIn).toBe(true);

    await trigger.click();
    await page.locator('[data-menu-profil]').filter({ visible: true }).getByRole('button', { name: 'Se déconnecter' }).click();
    await dialog.getByRole('button', { name: 'Se déconnecter' }).click();
    await expect(page).toHaveURL(new RegExp(`/${ADMIN_PATH}/connexion`));
    expect((await mock.state()).loggedIn).toBe(false);
  });

  test('un enregistrement réussi affiche un toast de validation', async ({ page, mock }) => {
    await mock.login();
    await page.goto(`/${ADMIN_PATH}/compte`);
    await page.getByLabel('Nom affiché').fill('Awa Camara');
    await page.getByRole('button', { name: 'Enregistrer le nom' }).click();
    const toast = page.locator('[data-toast="success"]');
    await expect(toast).toContainText('Nom enregistré.');
    await toast.getByRole('button', { name: 'Fermer la notification' }).click();
    await expect(toast).toHaveCount(0);
  });

  test('serveur injoignable : toast « Connexion impossible »', async ({ page, mock }) => {
    await mock.login();
    await page.goto(`/${ADMIN_PATH}/compte`);
    await page.route('**/api/admin/profile', (route) =>
      route.request().method() === 'PATCH' ? route.abort('internetdisconnected') : route.fallback(),
    );
    await page.getByLabel('Nom affiché').fill('Awa Camara');
    await page.getByRole('button', { name: 'Enregistrer le nom' }).click();
    const toast = page.locator('[data-toast="network"]');
    await expect(toast).toContainText('Connexion impossible');
    await expect(toast).toContainText('Le serveur ne répond pas.');
  });

  test('erreur du serveur : message clair, jamais le texte technique', async ({ page, mock }) => {
    await mock.login();
    await page.goto(`/${ADMIN_PATH}/compte`);
    await page.route('**/api/admin/profile', (route) =>
      route.request().method() === 'PATCH'
        ? route.fulfill({ status: 500, json: { statusCode: 500, message: 'Internal server error' } })
        : route.fallback(),
    );
    await page.getByLabel('Nom affiché').fill('Awa Camara');
    await page.getByRole('button', { name: 'Enregistrer le nom' }).click();
    const toast = page.locator('[data-toast="error"]');
    await expect(toast).toContainText('Le serveur a rencontré une erreur. Réessayez dans un instant.');
    await expect(toast).not.toContainText('Internal');
  });

  test('champ obligatoire vide : un toast nomme le champ', async ({ page, mock }) => {
    await mock.login();
    await page.goto(`/${ADMIN_PATH}/compte`);
    await page.getByRole('button', { name: 'Envoyer le lien de confirmation' }).click();
    await expect(page.locator('[data-toast="error"]')).toContainText('Le champ « Nouvelle adresse e-mail » est à remplir.');
    expect((await mock.state()).received['POST /api/admin/profile/email']).toBeUndefined();
  });
});

test.describe('Paramètres', () => {
  test('onglet Notifications : adresse des alertes et adresse de réponse', async ({ page, mock }) => {
    await mock.login();
    await page.goto(`/${ADMIN_PATH}/parametres`);
    await page.getByRole('tab', { name: 'Notifications' }).click();
    await expect(page).toHaveURL(/onglet=notifications/);
    await page.getByLabel('Recevoir les nouvelles demandes').fill('equipe@exemple.test');
    await page.getByLabel('Adresse de réponse des clients').fill('reponses@exemple.test');
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await expect(page.locator('[data-toast="success"]')).toContainText('Réglages enregistrés.');

    const { received } = await mock.state();
    expect(received['PUT /api/admin/settings/notifications']).toEqual({
      alertEmail: 'equipe@exemple.test',
      replyTo: 'reponses@exemple.test',
    });
    // Seul l'onglet ouvert est enregistré.
    expect(received['PUT /api/admin/settings/contact']).toBeUndefined();
  });
});
