import path from 'node:path';

/**
 * Base dédiée aux tests de bout en bout : le nom de la base de DATABASE_URL
 * suivi de « _test ». Les données de développement ne sont jamais touchées.
 */
export function testDatabaseUrl(): string {
  try {
    process.loadEnvFile(path.resolve(import.meta.dirname, '../../../.env'));
  } catch {
    // Pas de .env (CI) : DATABASE_URL vient de l'environnement.
  }
  const base =
    process.env.DATABASE_URL ??
    'postgresql://pariso:pariso@localhost:5432/pariso_tech';
  const url = new URL(base);
  url.pathname = `${url.pathname.replace(/_test$/, '')}_test`;
  return url.toString();
}
