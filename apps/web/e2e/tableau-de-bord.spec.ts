import { ADMIN_PATH, expect, test } from './fixtures';

test.describe('Tableau de bord', () => {
  test('quatre chiffres, suivi des demandes, visites, à traiter et services', async ({ page, mock, isMobile }) => {
    await mock.login();
    await page.goto(`/${ADMIN_PATH}`);
    await expect(page.getByRole('heading', { name: 'Tableau de bord', level: 1 })).toBeVisible();

    const visites = page.locator('[data-chiffre="visites"]');
    await expect(visites).toContainText('Visites');
    await expect(visites).toContainText('vs 30 j avant');
    await expect(page.locator('[data-chiffre="demandes"]')).toContainText('Demandes reçues');
    // Médiane 5 h, contre 7 h sur la période d'avant.
    await expect(page.locator('[data-chiffre="reponse"]')).toContainText('5 h');
    await expect(page.locator('[data-chiffre="reponse"]')).toContainText('2 h plus vite');
    await expect(page.locator('[data-chiffre="gagnees"]')).toContainText(/\d+ %/);
    await expect(page.locator('[data-chiffre="gagnees"]')).toContainText('clôturées');

    // Une étape du suivi mène à la liste filtrée.
    await expect(page.locator('[data-etape="NEW"]')).toContainText('Nouvelles 5');
    await expect(page.locator('[data-etape="NEW"]')).toHaveAttribute('href', `/${ADMIN_PATH}/demandes?statut=NEW`);
    await expect(page.getByRole('heading', { name: 'Visites par jour' })).toBeVisible();
    await expect(page.getByText(/pic : \d+/)).toBeVisible();

    const todo = page.getByRole('region', { name: 'À traiter' });
    await expect(todo.locator('[data-a-traiter="demandes"]')).toContainText('Nouvelles demandes');
    await expect(todo.locator('[data-a-traiter="messages"]')).toContainText('Messages non lus');
    await expect(todo.locator('[data-a-traiter="avis"]')).toContainText('Avis à valider');
    await expect(todo.locator('[data-a-traiter="demos"]')).toContainText('Prochaine démo');
    await expect(page.getByRole('region', { name: 'Demandes par service' })).toContainText('Site web');

    // Changer de période recharge les chiffres.
    const before = await visites.textContent();
    await page.getByRole('button', { name: '7 derniers jours' }).click();
    await expect(page.getByRole('button', { name: '7 derniers jours' })).toHaveAttribute('aria-pressed', 'true');
    await expect(visites).toContainText('vs 7 j avant');
    expect(await visites.textContent()).not.toBe(before);

    // Sur ordinateur, tout tient dans l'écran.
    if (!isMobile) {
      await page.getByRole('button', { name: '30 derniers jours' }).click();
      const { scroll, view } = await page.evaluate(() => ({
        scroll: document.documentElement.scrollHeight,
        view: window.innerHeight,
      }));
      expect(scroll).toBeLessThanOrEqual(view);
    }
  });

  test('un administrateur sans les demandes ne voit que ce qu’il peut traiter', async ({ page, mock }) => {
    await mock.member(['reviews', 'posts']);
    await page.goto(`/${ADMIN_PATH}`);
    await expect(page.locator('[data-chiffre]')).toHaveCount(0);
    await expect(page.getByRole('button', { name: '7 derniers jours' })).toHaveCount(0);
    const todo = page.getByRole('region', { name: 'À traiter' });
    await expect(todo.locator('[data-a-traiter]')).toHaveCount(1);
    await expect(todo.locator('[data-a-traiter="avis"]')).toContainText('Avis à valider');
  });
});
