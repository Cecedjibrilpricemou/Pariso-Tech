import { expect, test } from './fixtures';

test.describe('Référencement et vitesse', () => {
  test('la page d’accueil part compressée, sans l’en-tête X-Powered-By', async ({ request, mock, isMobile }) => {
    test.skip(isMobile, 'Vérification du serveur : une fois suffit.');
    void mock;
    const br = await request.get('/', { headers: { 'Accept-Encoding': 'br' } });
    expect(br.status()).toBe(200);
    expect(br.headers()['content-encoding']).toBe('br');
    expect(br.headers()['vary']).toContain('Accept-Encoding');
    expect(br.headers()['x-powered-by']).toBeUndefined();
    expect(await br.text()).toContain('</html>');

    const gzip = await request.get('/', { headers: { 'Accept-Encoding': 'gzip' } });
    expect(gzip.headers()['content-encoding']).toBe('gzip');
    expect(await gzip.text()).toContain('</html>');

    const plain = await request.get('/', { headers: { 'Accept-Encoding': 'identity' } });
    expect(plain.headers()['content-encoding']).toBeUndefined();
    expect(await plain.text()).toContain('</html>');
  });

  test('l’accueil décrit l’entreprise et le site pour Google', async ({ page, mock, isMobile }) => {
    test.skip(isMobile, 'Données invisibles : une fois suffit.');
    void mock;
    await page.goto('/');
    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
    const data = blocks.map((b) => JSON.parse(b) as Record<string, unknown>);
    const organisation = data.find((d) => d['@type'] === 'Organization');
    expect(organisation).toMatchObject({ name: 'Pariso Tech', address: { addressCountry: 'GN' } });
    expect(data.find((d) => d['@type'] === 'WebSite')).toMatchObject({ name: 'Pariso Tech', inLanguage: 'fr' });
  });
});
