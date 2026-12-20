import { requestReference } from './reference.js';

describe('requestReference', () => {
  it('distingue deux demandes reçues au même moment', () => {
    // Même horodatage (début de l'UUID v7), partie aléatoire différente.
    const a = requestReference('019b3c4d-5e6f-7a1b-8c2d-3e4f5a6b7c8d');
    const b = requestReference('019b3c4d-5e6f-7d9e-9f01-23456789abcd');
    expect(a).toBe('5A6B7C8D');
    expect(b).toBe('6789ABCD');
  });
});
