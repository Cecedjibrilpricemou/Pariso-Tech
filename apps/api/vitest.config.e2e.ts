import os from 'node:os';
import path from 'node:path';
import { defineConfig } from 'vitest/config';
import { testDatabaseUrl } from './test/test-env.js';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    globalSetup: ['./test/global-setup.ts'],
    hookTimeout: 60_000,
    // Les fichiers partagent la base de test : ils passent l'un après l'autre.
    fileParallelism: false,
    // La configuration est validée au chargement d'AppModule : ces valeurs
    // doivent exister avant. Les tests utilisent une base séparée (_test).
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDatabaseUrl(),
      CORS_ORIGINS: 'http://localhost:3000',
      JWT_SECRET: 'secret-de-test-uniquement-pour-les-tests-e2e',
      TOTP_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
      TRUST_PROXY: 'true',
      ALERT_EMAIL: 'alertes@pariso.test',
      // Images des tests dans un dossier temporaire, jamais dans storage/.
      UPLOADS_DIR: path.join(os.tmpdir(), 'pariso-tech-e2e-uploads'),
    },
  },
});
