import { ADMIN_PATH, expect, test } from './fixtures';

const randomPassword = () => `test-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

test.describe('Mot de passe oublié', () => {
  test('depuis la connexion : un lien est demandé, sans dire si le compte existe', async ({ page, mock }) => {
    await page.goto(`/${ADMIN_PATH}/connexion`);
    await page.getByLabel('Adresse e-mail').fill('awa@exemple.test');
    await page.getByRole('button', { name: 'Mot de passe oublié ?' }).click();

    await expect(page.getByRole('heading', { name: 'Mot de passe oublié' })).toBeFocused();
    // L'adresse déjà tapée est reprise.
    await expect(page.getByLabel('Adresse e-mail')).toHaveValue('awa@exemple.test');
    await page.getByRole('button', { name: 'Recevoir le lien' }).click();

    await expect(page.getByRole('heading', { name: 'Vérifiez votre boîte e-mail' })).toBeVisible();
    await expect(page.getByText('Si un compte existe pour awa@exemple.test')).toBeVisible();
    // La page de connexion est donnée à l'API, qui ne la met jamais dans l'e-mail.
    expect((await mock.state()).received['POST /api/auth/password-reset/request']).toEqual({
      email: 'awa@exemple.test',
      loginPath: `/${ADMIN_PATH}/connexion`,
    });

    await page.getByRole('button', { name: 'Retour à la connexion' }).click();
    await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();
  });

  test('le lien de l’e-mail : nouveau mot de passe, puis la page de connexion', async ({ page, mock }) => {
    void mock;
    await page.goto('/mot-de-passe?jeton=bon-lien');
    await expect(page.getByRole('heading', { name: 'Nouveau mot de passe' })).toBeVisible();
    // Le jeton quitte la barre d'adresse.
    await expect(page).toHaveURL(/\/mot-de-passe$/);
    await expect(page.getByLabel('Adresse e-mail')).toHaveValue('awa@exemple.test');
    await expect(page.getByLabel('Code de vérification')).toHaveCount(0);

    const password = randomPassword();
    await page.getByLabel('Nouveau mot de passe').fill(password);
    await page.getByLabel('Confirmer le mot de passe').fill(`${password}x`);
    await page.getByRole('button', { name: 'Changer mon mot de passe' }).click();
    await expect(page.getByRole('alert')).toContainText('ne sont pas identiques');

    await page.getByLabel('Confirmer le mot de passe').fill(password);
    await page.getByRole('button', { name: 'Changer mon mot de passe' }).click();
    await expect(page).toHaveURL(new RegExp(`/${ADMIN_PATH}/connexion$`));
  });

  test('compte à application : le code est demandé', async ({ page, mock }) => {
    await page.goto('/mot-de-passe?jeton=lien-code');
    const password = randomPassword();
    await page.getByLabel('Nouveau mot de passe').fill(password);
    await page.getByLabel('Confirmer le mot de passe').fill(password);
    await page.getByLabel('Code de vérification').fill('000000');
    await page.getByRole('button', { name: 'Changer mon mot de passe' }).click();
    await expect(page.getByRole('alert')).toHaveText('Code incorrect ou déjà utilisé.');
    await expect(page.getByLabel('Code de vérification')).toHaveValue('');

    await page.getByLabel('Code de vérification').fill('123456');
    await page.getByRole('button', { name: 'Changer mon mot de passe' }).click();
    await expect(page).toHaveURL(new RegExp(`/${ADMIN_PATH}/connexion$`));
    expect((await mock.state()).received['POST /api/auth/password-reset']).toMatchObject({ token: 'lien-code', code: '123456' });
  });

  test('un lien expiré le dit clairement', async ({ page, mock }) => {
    void mock;
    await page.goto('/mot-de-passe?jeton=ancien');
    await expect(page.getByRole('heading', { name: 'Ce lien ne marche plus' })).toBeVisible();
    await expect(page.getByText('30 minutes')).toBeVisible();
  });
});
