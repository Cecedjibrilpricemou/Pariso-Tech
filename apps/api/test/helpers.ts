import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomInt, randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { SESSION_COOKIE } from '../src/auth/auth.constants.js';
import { SessionsService } from '../src/auth/sessions.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

export async function createTestApp() {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  configureApp(app);
  await app.init();
  return { app, prisma: app.get(PrismaService) };
}

/** Adresse IP aléatoire : chaque requête échappe aux limites par IP. */
const randomIp = () =>
  `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;

/** Client HTTP de test, avec ou sans session admin. */
export function client(app: INestApplication<App>, sessionToken?: string) {
  const server = app.getHttpServer();
  const prepare = (req: request.Test) => {
    req.set('X-Forwarded-For', randomIp());
    if (sessionToken) req.set('Cookie', `${SESSION_COOKIE}=${sessionToken}`);
    return req;
  };
  return {
    get: (url: string) => prepare(request(server).get(url)),
    post: (url: string) => prepare(request(server).post(url)),
    put: (url: string) => prepare(request(server).put(url)),
    patch: (url: string) => prepare(request(server).patch(url)),
    delete: (url: string) => prepare(request(server).delete(url)),
  };
}

/**
 * Administrateur de test déjà connecté, sans passer par l'écran de connexion
 * (propriétaire avec l'application activée, ou membre à code par e-mail).
 */
export async function signedInAdmin(
  app: INestApplication<App>,
  prisma: PrismaService,
  options: { role?: 'OWNER' | 'MEMBER'; permissions?: string[] } = {},
) {
  const role = options.role ?? 'OWNER';
  const admin = await prisma.admin.create({
    data: {
      email: `e2e-${randomUUID()}@pariso.test`,
      passwordHash: 'non-utilisé',
      totpEnabled: role === 'OWNER',
      // Par défaut propriétaire : les tests existants gardent tous les droits.
      role,
      permissions: options.permissions ?? [],
    },
  });
  const { token } = await app
    .get(SessionsService)
    .create(admin.id, { ipAddress: null, userAgent: 'e2e' });
  return { admin, api: client(app, token) };
}

export async function deleteAdmin(prisma: PrismaService, adminId: string) {
  await prisma.auditLog.deleteMany({ where: { adminId } });
  await prisma.admin.delete({ where: { id: adminId } });
}
