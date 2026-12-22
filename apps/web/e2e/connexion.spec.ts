import { ADMIN_PATH, expect, test } from './fixtures';

/** Saisie au clavier dans les 6 cases, comme une personne. */
async function typeCode(page: import('@playwright/test').Page, code: string) {
  await page.getByRole('textbox', { name: 'Chiffre 1 sur 6' }).click();
  await page.keyboard.type(code);
}

test.describe('Connexion au back office', () => {
  test.beforeEach(async ({ page, mock }) => {
    void mock;
    await page.goto(`/${ADMIN_PATH}/connexion`);
    await page.getByLabel('Adresse e-mail').fill('admin@exemple.test');
    await page.getByLabel('Mot de passe').fill(`test-${Math.random().toString(36).slice(2)}`);
    await page.getByRole('button', { name: 'Continuer' }).click();
    await expect(page.getByRole('heading', { name: 'Code de vérification' })).toBeVisible();
  });

  test('un code faux est refusé et les cases sont vidées', async ({ page }) => {
    await typeCode(page, '000000');

    await expect(page.getByRole('alert')).toHaveText('Code incorrect ou expiré.');
    for (let i = 1; i <= 6; i++) {
      await expect(page.getByRole('textbox', { name: `Chiffre ${i} sur 6` })).toHaveValue('');
    }
    await expect(page.getByRole('textbox', { name: 'Chiffre 1 sur 6' })).toBeFocused();
  });

  test('le bon code, saisi case par case, ouvre le tableau de bord', async ({ page, mock }) => {
    await typeCode(page, '123456');

    await expect(page.getByRole('heading', { name: 'Tableau de bord', level: 1 })).toBeVisible();
    expect((await mock.state()).received['POST /api/auth/totp']).toEqual({ code: '123456' });
  });

  test('un code collé d’un coup remplit les 6 cases', async ({ page, mock }) => {
    await page.getByRole('textbox', { name: 'Chiffre 1 sur 6' }).focus();
    await page.evaluate(() => {
      const data = new DataTransfer();
      data.setData('text', '123 456');
      document.activeElement?.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    });

    await expect(page.getByRole('heading', { name: 'Tableau de bord', level: 1 })).toBeVisible();
    expect((await mock.state()).received['POST /api/auth/totp']).toEqual({ code: '123456' });
  });
});
