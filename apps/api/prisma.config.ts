import path from 'node:path';
import { config as loadEnv } from 'dotenv';
import { defineConfig } from 'prisma/config';

// Les variables sont centralisées dans le .env à la racine du dépôt.
loadEnv({ path: path.resolve(import.meta.dirname, '../../.env'), quiet: true });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // Absente en CI pour « prisma generate », qui n'a pas besoin de la base.
    url: process.env.DATABASE_URL,
  },
});
