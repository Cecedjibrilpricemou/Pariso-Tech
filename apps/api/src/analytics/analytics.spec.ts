import { median, normalizePath } from './analytics.js';

describe('normalizePath', () => {
  it('regroupe les chemins avec et sans barre finale', () => {
    expect(normalizePath('/actualites/')).toBe('/actualites');
    expect(normalizePath('/actualites')).toBe('/actualites');
    expect(normalizePath('/')).toBe('/');
  });
});

describe('median', () => {
  it('rend la valeur du milieu, la moyenne arrondie des deux du milieu, ou null', () => {
    expect(median([])).toBeNull();
    expect(median([30])).toBe(30);
    expect(median([120, 10, 30])).toBe(30);
    expect(median([10, 30, 45, 120])).toBe(38);
  });
});
