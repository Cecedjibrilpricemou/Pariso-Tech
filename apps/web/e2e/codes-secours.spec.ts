import { ADMIN_PATH, MOCK_API, expect, test } from './fixtures';

const randomPassword = () => `test-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

test.describe('Codes de secours', () => {
  test('connexion sans téléphone avec un code de secours', async ({ page, mock }) => {
    await page.goto(`/${ADMIN_PATH}/connexion`);
    await page.getByLabel('Adresse e-mail').fill('admin@exemple.test');
    await page.getByLabel('Mot de passe', { exact: true }).fill(randomPassword());
    await page.getByRole('button', { name: 'Continuer' }).click();
    await page.getByRole('button', { name: /Utiliser un code de secours/ }).click();
    await expect(page.getByRole('heading', { name: 'Code de secours' })).toBeFocused();

    const field = page.getByRole('textbox', { name: 'Code de secours' });
    const submit = page.getByRole('button', { name: 'Se connecter' });
    await field.fill('ZZZZZ-ZZZZ');
    await expect(submit).toBeDisabled();
    await field.fill('ZZZZZ-ZZZZZ');
    await submit.click();
    await expect(page.getByRole('alert')).toHaveText('Code incorrect ou déjà utilisé.');

    // Retour possible vers le code de l'application.
    await page.getByRole('button', { name: 'Utiliser le code de l’application' }).click();
    await expect(page.getByRole('heading', { name: 'Code de vérification' })).toBeVisible();
    await page.getByRole('button', { name: /Utiliser un code de secours/ }).click();

    await field.fill('abcde fghjk');
    await submit.click();
    await expect(page.getByRole('heading', { name: 'Tableau de bord', level: 1 })).toBeVisible();
    expect((await mock.state()).received['POST /api/auth/totp/recovery']).toEqual({ code: 'abcde fghjk' });
  });

  test('le tableau de bord prévient quand il ne reste aucun code', async ({ page, mock, request }) => {
    await mock.login();
    await request.post(`${MOCK_API}/__test/no-codes`);
    await page.goto(`/${ADMIN_PATH}`);
    const warning = page.getByRole('link', { name: /Vous n’avez aucun code de secours/ });
    await expect(warning).toBeVisible();
    await warning.click();
    await expect(page).toHaveURL(new RegExp(`/${ADMIN_PATH}/compte$`));
  });

  test('le profil crée 10 codes, affichés une fois, puis le bandeau disparaît', async ({ page, mock, request }) => {
    await mock.login();
    await request.post(`${MOCK_API}/__test/no-codes`);
    await page.goto(`/${ADMIN_PATH}/compte`);
    const section = page.getByRole('region', { name: 'Codes de secours' });
    await expect(section.getByRole('status')).toContainText('Vous n’avez aucun code de secours.');

    const password = randomPassword();
    await section.getByLabel('Mot de passe actuel').fill(password);
    await section.getByRole('textbox', { name: 'Chiffre 1 sur 6' }).click();
    await page.keyboard.type('123456');
    await section.getByRole('button', { name: 'Créer 10 codes de secours' }).click();

    await expect(page.locator('[data-toast="success"]')).toContainText('Codes créés.');
    expect((await mock.state()).received['POST /api/admin/recovery-codes']).toEqual({ currentPassword: password, code: '123456' });
    const list = section.getByRole('list', { name: 'Codes de secours' });
    await expect(list.getByRole('listitem')).toHaveCount(10);
    await expect(section.getByRole('button', { name: 'Copier' })).toBeVisible();
    await expect(section.getByRole('button', { name: 'Télécharger (.txt)' })).toBeVisible();

    // Les champs sont vidés et les codes disparaissent une fois gardés.
    await section.getByRole('button', { name: 'J’ai gardé mes codes' }).click();
    await expect(list).toHaveCount(0);
    await expect(section.getByRole('status')).toHaveText('Il vous reste 10 codes de secours.');
    await expect(section.getByLabel('Mot de passe actuel')).toHaveValue('');

    await page.goto(`/${ADMIN_PATH}`);
    await expect(page.getByRole('heading', { name: 'Tableau de bord', level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: /Vous n’avez aucun code de secours/ })).toHaveCount(0);
  });
});
