import { localize, resolveLocale } from './localize.js';

describe('localize', () => {
  it('renvoie la langue demandée', () => {
    expect(localize({ fr: 'Bonjour', en: 'Hello' }, 'en')).toBe('Hello');
    expect(localize({ fr: 'Bonjour', en: 'Hello' }, 'fr')).toBe('Bonjour');
  });

  it("se replie sur le français si l'anglais manque ou est vide", () => {
    expect(localize({ fr: 'Bonjour' }, 'en')).toBe('Bonjour');
    expect(localize({ fr: 'Bonjour', en: '  ' }, 'en')).toBe('Bonjour');
  });

  it('renvoie null pour une valeur absente ou mal formée', () => {
    expect(localize(null, 'fr')).toBeNull();
    expect(localize('texte', 'fr')).toBeNull();
    expect(localize(['fr'], 'fr')).toBeNull();
  });
});

describe('resolveLocale', () => {
  it('accepte fr et en, sinon français', () => {
    expect(resolveLocale('en')).toBe('en');
    expect(resolveLocale('de')).toBe('fr');
    expect(resolveLocale(undefined)).toBe('fr');
  });
});
