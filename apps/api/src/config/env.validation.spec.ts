import { validateEnv } from './env.validation.js';

const base = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
  JWT_SECRET: 'x'.repeat(32),
  TOTP_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
};

/** Variables exigées en production. */
const production = {
  NODE_ENV: 'production',
  SMTP_HOST: 'smtp.exemple.com',
  ALERT_EMAIL: 'alertes@exemple.com',
  TURNSTILE_SECRET: 'secret',
};

describe('validateEnv', () => {
  it('exige en production les e-mails et l’anti-robots', () => {
    expect(() => validateEnv({ ...base, NODE_ENV: 'production' })).toThrow(
      /SMTP_HOST.*\n.*ALERT_EMAIL.*\n.*TURNSTILE_SECRET/s,
    );
    expect(() => validateEnv({ ...base, ...production })).not.toThrow();
  });

  it('applique les valeurs par défaut', () => {
    const env = validateEnv({ ...base });
    expect(env.PORT).toBe(3001);
    expect(env.NODE_ENV).toBe('development');
    expect(env.CORS_ORIGINS).toBe('http://localhost:3000');
    expect(env.TRUST_PROXY).toBe(false);
    expect(env.SWAGGER_ENABLED).toBe(true);
    expect(env.COOKIE_SECURE).toBe(false);
  });

  it('convertit les nombres et les booléens reçus en texte', () => {
    const env = validateEnv({
      ...base,
      PORT: '4000',
      TRUST_PROXY: 'true',
      SWAGGER_ENABLED: 'false',
    });
    expect(env.PORT).toBe(4000);
    expect(env.TRUST_PROXY).toBe(true);
    expect(env.SWAGGER_ENABLED).toBe(false);
  });

  it('désactive Swagger et impose les cookies HTTPS par défaut en production', () => {
    const env = validateEnv({ ...base, ...production });
    expect(env.SWAGGER_ENABLED).toBe(false);
    expect(env.COOKIE_SECURE).toBe(true);
  });

  it('refuse des secrets trop faibles', () => {
    expect(() => validateEnv({ ...base, JWT_SECRET: 'court' })).toThrow(
      /JWT_SECRET/,
    );
    expect(() => validateEnv({ ...base, TOTP_ENCRYPTION_KEY: 'abc' })).toThrow(
      /TOTP_ENCRYPTION_KEY/,
    );
  });

  it('refuse une configuration sans DATABASE_URL', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL/);
  });

  it('refuse un port invalide et un NODE_ENV inconnu', () => {
    expect(() => validateEnv({ ...base, PORT: 'abc' })).toThrow(/PORT/);
    expect(() => validateEnv({ ...base, NODE_ENV: 'staging' })).toThrow(
      /NODE_ENV/,
    );
  });
});
