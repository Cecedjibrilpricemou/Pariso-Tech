import { expect, test } from './fixtures';

test.describe('Accueil', () => {
  test('une plateforme seule : grande carte avec ses deux boutons', async ({ page, mock }) => {
    void mock;
    await page.goto('/');
    const card = page.locator('#plateformes').getByRole('listitem').first();
    await expect(card.getByRole('heading', { name: 'Kalan École' })).toBeVisible();
    await expect(card.getByText('kalan.exemple.test')).toBeVisible();
    await expect(card.getByRole('link', { name: 'Découvrir Kalan École' })).toHaveAttribute('href', '/plateformes/kalan-ecole');
    await expect(card.getByRole('link', { name: 'Visiter le site Kalan École' })).toHaveAttribute('href', 'https://kalan.exemple.test');
  });

  test('le changement de langue est un globe dans l’en-tête', async ({ page, mock, isMobile }) => {
    test.skip(isMobile, 'Sur téléphone, la langue est dans le menu.');
    void mock;
    await page.goto('/');
    const lang = page.getByRole('banner').getByRole('link', { name: 'English' });
    await expect(lang).toHaveText('EN');
    await lang.click();
    await expect(page).toHaveURL(/\/en$/);
  });
});
