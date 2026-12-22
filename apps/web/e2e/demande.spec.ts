import { expect, test } from './fixtures';

test.describe('Faire une demande', () => {
  test('un formulaire incomplet affiche les erreurs et n’envoie rien', async ({ page, mock }) => {
    await page.goto('/demande?type=devis');
    await page.getByRole('button', { name: 'Envoyer ma demande' }).click();

    await expect(page.getByRole('alert').filter({ hasText: /Le formulaire contient \d+ erreurs/ })).toBeVisible();
    expect((await mock.state()).received['POST /api/public/requests']).toBeUndefined();
  });

  test('une demande de devis complète est envoyée et donne une référence', async ({ page, mock }) => {
    await page.goto('/demande?type=devis');
    await page.locator('#demande-projectType').selectOption({ index: 1 });
    await page.locator('#demande-message').fill('Un site pour présenter notre clinique et prendre des rendez-vous.');
    await page.locator('#demande-fullName').fill('Aïssatou Barry');
    await page.locator('#demande-phone').fill('+224620000000');
    await page.getByRole('button', { name: 'Envoyer ma demande' }).click();

    await expect(page.getByText('Demande envoyée')).toBeVisible();
    await expect(page.getByText('PT-2026-0099')).toBeVisible();
    const sent = (await mock.state()).received['POST /api/public/requests'] as Record<string, unknown>;
    expect(sent).toMatchObject({ type: 'QUOTE', fullName: 'Aïssatou Barry', channel: 'WHATSAPP' });
  });
});
