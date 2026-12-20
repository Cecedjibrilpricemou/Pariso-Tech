import { normalizePath } from './analytics.js';

describe('normalizePath', () => {
  it('regroupe les chemins avec et sans barre finale', () => {
    expect(normalizePath('/actualites/')).toBe('/actualites');
    expect(normalizePath('/actualites')).toBe('/actualites');
    expect(normalizePath('/')).toBe('/');
  });
});
