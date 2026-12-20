import { randomBytes } from 'node:crypto';
import { SecretBox } from './secret-box.js';

describe('SecretBox', () => {
  const box = new SecretBox(randomBytes(32).toString('base64'));

  it('chiffre puis déchiffre', () => {
    const encrypted = box.encrypt('JBSWY3DPEHPK3PXP');
    expect(encrypted).not.toContain('JBSWY3DPEHPK3PXP');
    expect(encrypted.startsWith('v1.')).toBe(true);
    expect(box.decrypt(encrypted)).toBe('JBSWY3DPEHPK3PXP');
  });

  it('produit un résultat différent à chaque fois', () => {
    expect(box.encrypt('a')).not.toBe(box.encrypt('a'));
  });

  it('détecte une altération', () => {
    const parts = box.encrypt('secret').split('.');
    parts[3] = Buffer.from('autre').toString('base64url');
    expect(() => box.decrypt(parts.join('.'))).toThrow();
  });

  it('refuse une autre clé', () => {
    const other = new SecretBox(randomBytes(32).toString('base64'));
    expect(() => other.decrypt(box.encrypt('secret'))).toThrow();
  });

  it('refuse une clé de mauvaise taille', () => {
    expect(() => new SecretBox(randomBytes(16).toString('base64'))).toThrow();
  });
});
