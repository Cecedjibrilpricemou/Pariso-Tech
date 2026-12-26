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

test.describe('Accueil : grille des plateformes', () => {
  /** Boîtes des cartes visibles de la section. */
  async function cards(page: import('@playwright/test').Page) {
    const items = page.locator('#liste-plateformes > li:visible');
    const boxes = [];
    for (const item of await items.all()) boxes.push((await item.boundingBox())!);
    return boxes;
  }

  test('7 plateformes : 3 par ligne sur ordinateur, 1 sur téléphone, les suivantes repliées', async ({ page, mock, request, isMobile }) => {
    void mock;
    await request.post('http://127.0.0.1:3101/__test/products', { data: { count: 7 } });
    await page.goto('/');
    const section = page.locator('#plateformes');
    await expect(section.getByRole('heading', { name: 'Kalan École' })).toBeVisible();

    let boxes = await cards(page);
    expect(boxes).toHaveLength(6);
    const perRow = boxes.filter((b) => Math.abs(b.y - boxes[0]!.y) < 2).length;
    expect(perRow).toBe(isMobile ? 1 : 3);
    // Même hauteur sur une ligne, même si une description est longue.
    for (const b of boxes.slice(0, perRow)) expect(Math.abs(b.height - boxes[0]!.height)).toBeLessThan(2);
    // Description longue coupée : la carte ne s'allonge pas sans fin.
    await expect(section.getByText(/Une description volontairement très longue/).first()).toHaveCSS('-webkit-line-clamp', '3');

    const more = section.getByRole('button', { name: 'Tout afficher (7)' });
    await expect(more).toHaveAttribute('aria-expanded', 'false');
    await expect(section.getByRole('heading', { name: 'Plateforme 7' })).toBeHidden();
    await more.click();
    await expect(section.getByRole('heading', { name: 'Plateforme 7' })).toBeVisible();
    boxes = await cards(page);
    expect(boxes).toHaveLength(7);
    // Dernière ligne incomplète : la carte seule est centrée.
    if (!isMobile) {
      const list = (await page.locator('#liste-plateformes').boundingBox())!;
      const last = boxes.at(-1)!;
      expect(Math.abs(last.x + last.width / 2 - (list.x + list.width / 2))).toBeLessThan(2);
    }
    await section.getByRole('button', { name: 'Afficher moins' }).click();
    await expect(section.getByRole('heading', { name: 'Plateforme 7' })).toBeHidden();

    // Rien ne déborde sur le côté.
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('2 plateformes : côte à côte, sans colonne vide', async ({ page, mock, request, isMobile }) => {
    test.skip(isMobile, 'Sur téléphone, une carte par ligne.');
    void mock;
    await request.post('http://127.0.0.1:3101/__test/products', { data: { count: 2 } });
    await page.goto('/');
    await expect(page.locator('#plateformes').getByRole('heading', { name: 'Plateforme 2' })).toBeVisible();
    const [a, b] = await cards(page);
    const list = (await page.locator('#liste-plateformes').boundingBox())!;
    expect(Math.abs(a!.y - b!.y)).toBeLessThan(2);
    expect(Math.abs(a!.height - b!.height)).toBeLessThan(2);
    // Les deux cartes remplissent la largeur.
    expect(b!.x + b!.width).toBeGreaterThan(list.x + list.width - 2);
    await expect(page.locator('#plateformes').getByRole('button', { name: /Tout afficher/ })).toHaveCount(0);
  });
});
