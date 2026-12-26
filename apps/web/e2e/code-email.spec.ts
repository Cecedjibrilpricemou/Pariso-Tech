import { ADMIN_PATH, expect, test } from './fixtures';

const randomPassword = () => `test-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;

/** Saisie au clavier dans les 6 cases, comme une personne. */
async function typeCode(page: import('@playwright/test').Page, code: string) {
  await page.getByRole('textbox', { name: 'Chiffre 1 sur 6' }).click();
  await page.keyboard.type(code);
}

/**
 * Administrateurs invités par le propriétaire : code reçu par e-mail, sans
 * application d'authentification. Le propriétaire garde son application.
 */
test.describe('Connexion avec un code reçu par e-mail', () => {
  test('un administrateur invité reçoit un code par e-mail et se connecte avec', async ({ page, mock }) => {
    await page.clock.install();
    await page.goto(`/${ADMIN_PATH}/connexion`);
    await page.getByLabel('Adresse e-mail').fill('membre@exemple.test');
    await page.getByLabel('Mot de passe', { exact: true }).fill(randomPassword());
    await page.getByRole('button', { name: 'Continuer' }).click();

    await expect(page.getByRole('heading', { name: 'Code reçu par e-mail' })).toBeVisible();
    await expect(page.getByText(/Nous venons d’envoyer un code à 6 chiffres/)).toBeVisible();
    // Ni QR code ni code de secours : pas d'application à installer.
    await expect(page.getByRole('img', { name: /QR code/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /code de secours/ })).toHaveCount(0);

    // « Renvoyer le code » : possible après une minute seulement.
    await expect(page.getByRole('button', { name: /Renvoyer le code dans \d+ s/ })).toBeDisabled();
    await page.clock.fastForward(61_000);
    const resend = page.getByRole('button', { name: 'Renvoyer le code', exact: true });
    await expect(resend).toBeEnabled();
    await resend.click();
    await expect(page.getByRole('status').filter({ hasText: 'Nouveau code envoyé.' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Renvoyer le code dans \d+ s/ })).toBeDisabled();
    expect((await mock.state()) as unknown as { resent?: number }).toMatchObject({ resent: 1 });

    await typeCode(page, '000000');
    await expect(page.getByRole('alert')).toHaveText('Code incorrect ou déjà utilisé.');
    await expect(page.getByRole('textbox', { name: 'Chiffre 1 sur 6' })).toHaveValue('');

    await typeCode(page, '123456');
    await expect(page.getByRole('heading', { name: 'Tableau de bord', level: 1 })).toBeVisible();
    const state = await mock.state();
    expect(state.received['POST /api/auth/email-code']).toEqual({ code: '123456' });
    expect(state.received['POST /api/auth/totp']).toBeUndefined();
  });

  test('profil d’un administrateur invité : code par e-mail pour changer le mot de passe', async ({ page, mock }) => {
    await mock.member(['requests']);
    await page.goto(`/${ADMIN_PATH}/compte`);
    await expect(page.getByRole('heading', { name: 'Mon profil', level: 1 })).toBeVisible();
    await expect(page.getByText(', code par e-mail à chaque connexion')).toBeVisible();
    // Pas de codes de secours sans application d'authentification.
    await expect(page.getByRole('region', { name: 'Codes de secours' })).toHaveCount(0);

    const section = page.getByRole('region', { name: 'Changer le mot de passe' });
    await section.getByRole('button', { name: 'Recevoir un code par e-mail' }).click();
    await expect(page.locator('[data-toast="success"]')).toContainText('Code envoyé à admin@exemple.test.');
    await expect(section.getByRole('button', { name: /Nouveau code dans \d+ s/ })).toBeDisabled();
    expect((await mock.state()) as unknown as { codesSent?: number }).toMatchObject({ codesSent: 1 });

    const current = randomPassword();
    const next = randomPassword();
    await section.getByLabel('Mot de passe actuel').fill(current);
    await section.getByLabel('Nouveau mot de passe', { exact: true }).fill(next);
    await section.getByLabel('Confirmer le nouveau mot de passe').fill(next);
    await expect(section.getByText('Code reçu par e-mail')).toBeVisible();
    await section.getByRole('textbox', { name: 'Chiffre 1 sur 6' }).click();
    await page.keyboard.type('123456');
    await section.getByRole('button', { name: 'Changer le mot de passe' }).click();

    await expect(page.locator('[data-toast="success"]').last()).toContainText('Mot de passe changé.');
    expect((await mock.state()).received['PATCH /api/admin/password']).toEqual({ currentPassword: current, newPassword: next, code: '123456' });
  });

  test('le propriétaire garde l’application d’authentification', async ({ page, mock }) => {
    void mock;
    await page.goto(`/${ADMIN_PATH}/connexion`);
    await page.getByLabel('Adresse e-mail').fill('admin@exemple.test');
    await page.getByLabel('Mot de passe', { exact: true }).fill(randomPassword());
    await page.getByRole('button', { name: 'Continuer' }).click();
    await expect(page.getByRole('heading', { name: 'Code de vérification' })).toBeVisible();
    await expect(page.getByText('Saisissez le code à 6 chiffres affiché par votre application d’authentification.')).toBeVisible();
    await expect(page.getByRole('button', { name: /Renvoyer le code/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Utiliser un code de secours/ })).toBeVisible();

    await typeCode(page, '123456');
    await expect(page.getByRole('heading', { name: 'Tableau de bord', level: 1 })).toBeVisible();
    await page.goto(`/${ADMIN_PATH}/compte`);
    await expect(page.getByRole('region', { name: 'Codes de secours' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Recevoir un code par e-mail' })).toHaveCount(0);
  });
});
