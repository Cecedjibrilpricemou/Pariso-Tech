import { SLUG_PATTERN, slugify } from './slug.js';

describe('slugify', () => {
  it('produit une adresse lisible sans accents ni ponctuation', () => {
    expect(slugify("Afrika School : l'école")).toBe('afrika-school-l-ecole');
    expect(slugify('  Keneya  Santé!! ')).toBe('keneya-sante');
  });

  it('respecte le format des slugs', () => {
    expect(slugify('Développement Web & Mobile')).toMatch(SLUG_PATTERN);
  });

  it('limite la longueur à 80 caractères', () => {
    expect(slugify('a '.repeat(100)).length).toBeLessThanOrEqual(80);
  });
});
