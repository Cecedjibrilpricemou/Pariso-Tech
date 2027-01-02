import { ADMIN_PATH, MOCK_API, expect, test } from './fixtures';

const noOverflow = async (page: import('@playwright/test').Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);

test.describe('Écrivez-nous (accueil)', () => {
  // Après la remise à zéro de la fausse API (fixture « mock »).
  test.beforeEach(async ({ request, mock }) => {
    void mock;
    await request.post(`${MOCK_API}/__test/sections`, { data: [{ key: 'contact', title: null, subtitle: null }] });
  });

  test('le message part avec la langue et le numéro au format international', async ({ page, mock }) => {
    await page.goto('/');
    const section = page.locator('#contact');
    await expect(section.getByRole('heading', { name: 'Écrivez-nous' })).toBeVisible();
    const send = section.getByRole('button', { name: 'Envoyer le message' });
    await expect(send).toBeDisabled();

    await section.getByLabel('Votre nom').fill('Fanta Diallo');
    await section.getByLabel('Votre e-mail').fill('fanta@exemple.test');
    await section.getByLabel(/Téléphone/).fill('620 00 00 01');
    // Sujet : des puces à cocher, « Une question » par défaut.
    const subject = section.getByRole('radiogroup', { name: 'Sujet' });
    await expect(subject.getByRole('radio', { name: 'Une question' })).toBeChecked();
    await subject.getByText('Un projet').click();
    await expect(subject.getByRole('radio', { name: 'Un projet' })).toBeChecked();
    await expect(section.getByText('0 / 2000')).toBeVisible();
    await section.getByLabel('Votre message').fill('Nous voulons une application de livraison.');
    await expect(section.getByText('42 / 2000')).toBeVisible();
    await noOverflow(page);
    await send.click();

    await expect(section.getByRole('status')).toContainText('Votre message est bien arrivé');
    const body = (await mock.state()).received['POST /api/public/messages'] as Record<string, string>;
    expect(body).toMatchObject({
      fullName: 'Fanta Diallo',
      email: 'fanta@exemple.test',
      phone: '+224620000001',
      subject: 'PROJECT',
      locale: 'fr',
      website: '',
    });
  });

  test('un numéro non reconnu bloque l’envoi et le dit', async ({ page }) => {
    await page.goto('/');
    const section = page.locator('#contact');
    await section.getByLabel('Votre nom').fill('Fanta');
    await section.getByLabel('Votre e-mail').fill('fanta@exemple.test');
    await section.getByLabel('Votre message').fill('Un message assez long.');
    await section.getByLabel(/Téléphone/).fill('12');
    await section.getByLabel('Votre message').focus();
    await expect(section.getByText('Numéro non reconnu')).toBeVisible();
    await expect(section.getByRole('button', { name: 'Envoyer le message' })).toBeDisabled();
  });

  test('en anglais, le formulaire et la langue envoyée suivent', async ({ page, mock }) => {
    await page.goto('/en');
    const section = page.locator('#contact');
    await expect(section.getByRole('heading', { name: 'Write to us' })).toBeVisible();
    await section.getByLabel('Your name').fill('John Smith');
    await section.getByLabel('Your email').fill('john@exemple.test');
    await section.getByLabel('Your message').fill('Is Kalan available in English?');
    await section.getByRole('button', { name: 'Send the message' }).click();
    await expect(section.getByRole('status')).toContainText('Your message has arrived');
    expect((await mock.state()).received['POST /api/public/messages']).toMatchObject({ locale: 'en', subject: 'QUESTION' });
  });
});

test.describe('Lien de réponse (conversation)', () => {
  test('l’internaute lit l’échange et répond', async ({ page, mock }) => {
    await page.goto('/conversation/bon-lien');
    await expect(page.getByRole('heading', { name: 'Votre échange avec Pariso Tech' })).toBeVisible();
    await expect(page.getByText('Un projet')).toBeVisible();
    await expect(page.getByText('combien de livreurs')).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await noOverflow(page);

    await page.getByLabel('Votre réponse').fill('Nous avons douze livreurs.');
    await page.getByRole('button', { name: 'Envoyer ma réponse' }).click();
    await expect(page.getByText('Votre réponse est envoyée')).toBeVisible();
    await expect(page.getByText('Nous avons douze livreurs.')).toBeVisible();
    expect((await mock.state()).received['POST /api/public/conversations/bon-lien/replies']).toMatchObject({
      content: 'Nous avons douze livreurs.',
    });
  });

  test('un lien expiré ou remplacé renvoie vers l’accueil', async ({ page, mock }) => {
    void mock;
    await page.goto('/en/conversation/vieux-lien');
    await expect(page.getByRole('heading', { name: 'This link is no longer valid' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Write from the home page' })).toHaveAttribute('href', '/en#contact');
  });
});

test.describe('Messages (back office)', () => {
  test('liste, lecture, réponse par e-mail et archivage', async ({ page, mock }) => {
    await mock.login();
    await page.goto(`/${ADMIN_PATH}/messages`);
    const list = page.getByRole('main');
    await expect(list.getByText('Fanta Diallo')).toBeVisible();
    await expect(list.getByText('John Smith')).toBeVisible();
    // Les archivés sont à part.
    await expect(list.getByText('Ancien contact')).toHaveCount(0);
    await noOverflow(page);

    await list.getByRole('button', { name: 'Archivé' }).click();
    await expect(list.getByText('Ancien contact')).toBeVisible();
    await list.getByRole('button', { name: 'À traiter' }).click();

    await list.getByRole('link', { name: /Fanta Diallo/ }).click();
    await expect(page.getByRole('heading', { name: 'Fanta Diallo' })).toBeVisible();
    await expect(page.getByLabel('Statut')).toHaveValue('READ');
    await noOverflow(page);

    await page.getByLabel('Votre réponse').fill('Bonjour Fanta, nous vous appelons demain.');
    await page.getByRole('button', { name: 'Envoyer par e-mail' }).click();
    await expect(page.getByText('Réponse envoyée à fanta@exemple.test.')).toBeVisible();
    await expect(page.getByText('Bonjour Fanta, nous vous appelons demain.')).toBeVisible();
    await expect(page.getByLabel('Statut')).toHaveValue('ANSWERED');

    await page.getByRole('button', { name: 'Archiver' }).click();
    await expect(page.getByLabel('Statut')).toHaveValue('ARCHIVED');
    expect((await mock.state()).received['PATCH /api/admin/messages/m1/status']).toEqual({ status: 'ARCHIVED' });
  });

  test('le propriétaire supprime après confirmation', async ({ page, mock }) => {
    await mock.login();
    await page.goto(`/${ADMIN_PATH}/messages/m3`);
    await page.getByRole('button', { name: 'Supprimer' }).click();
    await page.getByRole('button', { name: 'Supprimer définitivement' }).click();
    await expect(page).toHaveURL(new RegExp(`/${ADMIN_PATH}/messages$`));
    expect((await mock.state()).received['DELETE /api/admin/messages/m3']).toBeDefined();
  });

  test('un membre avec le droit « Messages » répond mais ne supprime pas', async ({ page, mock, isMobile }) => {
    await mock.member(['messages']);
    await page.goto(`/${ADMIN_PATH}/messages/m2`);
    await expect(page.getByRole('heading', { name: 'John Smith' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Envoyer par e-mail' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Supprimer' })).toHaveCount(0);
    if (isMobile) await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
    const nav = page.getByRole('navigation', { name: 'Back office' });
    await expect(nav.getByRole('link', { name: /^Messages/ })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Demandes' })).toHaveCount(0);
  });

  test('sans le droit « Messages », le menu ne montre pas la rubrique', async ({ page, mock, isMobile }) => {
    await mock.member(['requests']);
    await page.goto(`/${ADMIN_PATH}/demandes`);
    if (isMobile) await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
    const nav = page.getByRole('navigation', { name: 'Back office' });
    await expect(nav.getByRole('link', { name: /^Demandes/ })).toBeVisible();
    await expect(nav.getByRole('link', { name: /^Messages/ })).toHaveCount(0);
  });
});

test.describe('Réponse à une demande (back office)', () => {
  test('la réponse de l’internaute est signalée, et l’équipe répond par e-mail', async ({ page, mock }) => {
    await mock.login();
    await page.goto(`/${ADMIN_PATH}/demandes`);
    await expect(page.getByRole('link', { name: /Ibrahima Sow/ })).toContainText('Nouvelle réponse');

    await page.getByRole('link', { name: /Ibrahima Sow/ }).click();
    const exchanges = page.getByRole('region', { name: 'Échanges par e-mail' });
    await expect(exchanges).toContainText('Cinq pages environ');
    await noOverflow(page);
    await exchanges.getByLabel('Votre réponse').fill('Très bien, nous préparons le devis.');
    await exchanges.getByRole('button', { name: 'Envoyer par e-mail' }).click();
    await expect(exchanges).toContainText('Très bien, nous préparons le devis.');
    expect((await mock.state()).received['POST /api/admin/requests/r1/replies']).toEqual({
      content: 'Très bien, nous préparons le devis.',
    });
  });
});
