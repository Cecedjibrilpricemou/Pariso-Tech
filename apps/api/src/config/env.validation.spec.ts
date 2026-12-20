import { validateEnv } from './env.validation.js';

const base = { DATABASE_URL: 'postgresql://u:p@localhost:5432/db' };

describe('validateEnv', () => {
  it('applique les valeurs par défaut', () => {
    const env = validateEnv({ ...base });
    expect(env.PORT).toBe(3001);
    expect(env.NODE_ENV).toBe('development');
    expect(env.CORS_ORIGINS).toBe('http://localhost:3000');
    expect(env.TRUST_PROXY).toBe(false);
    expect(env.SWAGGER_ENABLED).toBe(true);
  });

  it('convertit les nombres et les booléens reçus en texte', () => {
    const env = validateEnv({ ...base, PORT: '4000', TRUST_PROXY: 'true', SWAGGER_ENABLED: 'false' });
    expect(env.PORT).toBe(4000);
    expect(env.TRUST_PROXY).toBe(true);
    expect(env.SWAGGER_ENABLED).toBe(false);
  });

  it('désactive Swagger par défaut en production', () => {
    expect(validateEnv({ ...base, NODE_ENV: 'production' }).SWAGGER_ENABLED).toBe(false);
  });

  it('refuse une configuration sans DATABASE_URL', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
  });

  it('refuse un port invalide et un NODE_ENV inconnu', () => {
    expect(() => validateEnv({ ...base, PORT: 'abc' })).toThrow(/PORT/);
    expect(() => validateEnv({ ...base, NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
  });
});
