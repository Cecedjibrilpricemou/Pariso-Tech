import { MOCK_API, expect, test } from './fixtures';

const noOverflow = async (page: import('@playwright/test').Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);

test.describe('Fiche d’une plateforme', () => {
  test('en-tête avec l’ordinateur et le téléphone, carte « En bref », un paragraphe par ligne', async ({ page, mock, request }) => {
    void mock;
    await request.post(`${MOCK_API}/__test/products`, { data: { count: 1, preview: true, mobile: true } });
    await page.goto('/plateformes/kalan-ecole');

    await expect(page.getByRole('heading', { level: 1, name: 'Kalan École' })).toBeVisible();
    await expect(page.locator('.ordinateur img')).toHaveAttribute('src', '/api/uploads/capture-1440.webp');
    await expect(page.locator('.telephone img')).toHaveAttribute('src', '/api/uploads/capture-390.webp');

    const brief = page.getByRole('complementary', { name: 'En bref' });
    await expect(brief).toContainText('Plateforme');
    await expect(brief.getByRole('link', { name: 'kalan.exemple.test' })).toHaveAttribute('href', 'https://kalan.exemple.test');
    await expect(brief).toContainText('20 décembre 2026');
    await expect(brief.getByRole('link', { name: 'Demander une démo' })).toHaveAttribute(
      'href',
      '/demande?type=demo&produit=kalan-ecole',
    );

    const text = page.locator('.prose p');
    await expect(text).toHaveCount(2);
    await expect(text.nth(1)).toHaveText('Elle prépare aussi les bulletins.');
    await noOverflow(page);
  });

  test('une capture s’agrandit, se parcourt au clavier et se referme avec Échap', async ({ page, mock }) => {
    void mock;
    await page.goto('/plateformes/kalan-ecole');
    const open = page.getByRole('button', { name: 'Agrandir la capture 2' });
    await open.click();

    const viewer = page.getByRole('dialog', { name: 'Captures de Kalan École' });
    await expect(viewer).toBeVisible();
    await expect(viewer).toContainText('2 / 3');
    await expect(viewer.locator('img')).toHaveAttribute('src', '/api/uploads/capture-1440.webp');

    await page.keyboard.press('ArrowRight');
    await expect(viewer).toContainText('3 / 3');
    await viewer.getByRole('button', { name: 'Capture précédente' }).click();
    await expect(viewer).toContainText('2 / 3');

    await page.keyboard.press('Escape');
    await expect(viewer).toBeHidden();
    await expect(open).toBeFocused();
  });
});

test.describe('Pied de page', () => {
  test('réseaux en icônes, numéro groupé, e-mail entier et liens vers les plateformes', async ({ page, mock, request }) => {
    void mock;
    await request.post(`${MOCK_API}/__test/public-extras`, {
      data: {
        phone: '+224620000001',
        socials: { facebook: 'https://facebook.com/exemple', linkedin: 'https://linkedin.com/company/exemple' },
      },
    });
    await page.goto('/');
    const footer = page.getByRole('contentinfo');

    const facebook = footer.getByRole('link', { name: 'Facebook' });
    await expect(facebook).toHaveAttribute('href', 'https://facebook.com/exemple');
    await expect(facebook.locator('svg')).toBeVisible();
    await expect(footer.getByRole('link', { name: 'LinkedIn' })).toBeVisible();

    await expect(footer.getByRole('link', { name: '+224 620 00 00 01' })).toHaveAttribute('href', 'tel:+224620000001');
    await expect(footer.getByRole('link', { name: 'contact@exemple.test' })).toHaveAttribute('href', 'mailto:contact@exemple.test');

    const platforms = footer.getByRole('region', { name: 'Nos plateformes' });
    await expect(platforms.getByRole('link', { name: 'Kalan École' })).toHaveAttribute('href', '/plateformes/kalan-ecole');

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await footer.getByRole('button', { name: 'Haut de page' }).click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await noOverflow(page);
  });
});

test('3 captures : la dernière, seule sur sa ligne, est centrée', async ({ page, mock, isMobile }) => {
  test.skip(isMobile, 'Sur téléphone, une capture par ligne.');
  void mock;
  await page.goto('/plateformes/kalan-ecole');
  const list = (await page.locator('#captures + ul').boundingBox())!;
  const last = (await page.locator('#captures + ul > li').last().boundingBox())!;
  expect(Math.abs(last.x + last.width / 2 - (list.x + list.width / 2))).toBeLessThan(2);
});
