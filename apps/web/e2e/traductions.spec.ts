import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ADMIN_PATH, expect, test } from './fixtures';

const here = dirname(fileURLToPath(import.meta.url));

/** Toutes les phrases tr('…') et trn(n, '…', '…') du code de l'application. */
function phrases(dir: string, found = new Set<string>()) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) phrases(path, found);
    else if (/\.(vue|ts)$/.test(name)) {
      const source = readFileSync(path, 'utf8');
      const literal = String.raw`'((?:[^'\\\n]|\\.)*)'`;
      for (const m of source.matchAll(new RegExp(String.raw`\btr\(` + literal, 'g'))) found.add(m[1]!.replace(/\\'/g, "'"));
      for (const m of source.matchAll(new RegExp(String.raw`\btrn\([^,]+,\s*` + literal + String.raw`,\s*` + literal, 'g'))) {
        found.add(m[1]!.replace(/\\'/g, "'"));
        found.add(m[2]!.replace(/\\'/g, "'"));
      }
    }
  }
  return found;
}

/** Messages d'erreur de l'API (exceptions et règles des formulaires). */
function apiMessages(dir: string, found = new Set<string>()) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (name !== 'generated') apiMessages(path, found);
    } else if (name.endsWith('.ts') && !name.endsWith('.spec.ts') && name !== 'env.validation.ts') {
      const source = readFileSync(path, 'utf8');
      for (const m of source.matchAll(/new \w+Exception\(\s*(['"])((?:(?!\1).)+)\1/g)) found.add(m[2]!);
      for (const m of source.matchAll(/message: (['"])((?:(?!\1).)+)\1/g)) found.add(m[2]!);
    }
  }
  return found;
}

test.describe('Back office en anglais', () => {
  test('chaque message d’erreur de l’API a sa traduction anglaise', ({ isMobile }) => {
    test.skip(isMobile, 'Vérification des fichiers : une fois suffit.');
    const english = JSON.parse(readFileSync(join(here, '../i18n/back-office.en.json'), 'utf8')) as Record<string, string>;
    const missing = [...apiMessages(join(here, '../../api/src'))].filter((p) => !english[p]);
    expect(missing).toEqual([]);
  });

  test('chaque phrase du back office a sa traduction anglaise', ({ isMobile }) => {
    test.skip(isMobile, 'Vérification des fichiers : une fois suffit.');
    const english = JSON.parse(readFileSync(join(here, '../i18n/back-office.en.json'), 'utf8')) as Record<string, string>;
    const missing = [...phrases(join(here, '../app'))].filter((p) => !english[p]);
    expect(missing).toEqual([]);
  });

  test('le bouton du bas du menu passe le back office en anglais, et le choix reste', async ({ page, mock, isMobile }) => {
    await mock.login();
    await page.goto(`/${ADMIN_PATH}`);
    if (isMobile) await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
    const sidebar = page.locator('#menu-admin');
    await sidebar.getByRole('button', { name: 'English' }).click();

    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
    // Le menu reste ouvert (téléphone) : ses textes sont déjà en anglais.
    await expect(sidebar.getByRole('link', { name: 'Requests' })).toBeVisible();
    await expect(sidebar.getByRole('switch', { name: 'Dark mode' })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
    if (isMobile) await page.getByRole('button', { name: 'Open menu' }).click();
    await sidebar.getByRole('button', { name: 'Français' }).click();
    await expect(page.getByRole('heading', { name: 'Tableau de bord', level: 1 })).toBeVisible();
  });
});
