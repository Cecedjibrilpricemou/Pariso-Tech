import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import { generate } from 'otplib';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/**
 * Parcours complet de connexion sur une vraie base (base _test).
 * Chaque groupe de requêtes utilise sa propre adresse IP (X-Forwarded-For)
 * pour ne pas être freiné par la limite de 5 essais par minute.
 */
describe('Connexion admin (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const email = `e2e-${randomUUID()}@pariso.test`;
  const password = 'mot-de-passe-de-test-solide';
  let adminId: string;
  let totpSecret: string;
  let ipCounter = 10;
  const nextIp = () => `10.0.0.${ipCounter++}`;

  /** Code valide pour maintenant, en effaçant l'anti-rejeu (test seulement). */
  async function freshCode() {
    await prisma.admin.update({
      where: { id: adminId },
      data: { totpLastUsedStep: null },
    });
    return generate({ secret: totpSecret });
  }

  /** Connexion complète, renvoie un agent qui garde le cookie de session. */
  async function signIn() {
    const ip = nextIp();
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ email, password })
      .expect(200, { next: 'totp' });
    await agent
      .post('/api/auth/totp')
      .set('X-Forwarded-For', ip)
      .send({ code: await freshCode() })
      .expect(200);
    return agent;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    const admin = await prisma.admin.create({
      data: {
        email,
        role: 'OWNER',
        passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
      },
    });
    adminId = admin.id;
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { adminId } });
    await prisma.admin.delete({ where: { id: adminId } });
    await app.close();
  });

  it('protège les routes du back office et laisse /api/health public', async () => {
    await request(app.getHttpServer()).get('/api/auth/me').expect(401);
    await request(app.getHttpServer()).get('/api/admin/profile').expect(401);
    await request(app.getHttpServer()).get('/api/health').expect(200);
  });

  it('refuse un mauvais mot de passe ou un e-mail inconnu, avec le même message', async () => {
    const ip = nextIp();
    const wrong = await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ email, password: 'pas-le-bon-mot-de-passe' })
      .expect(401);
    const unknown = await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ email: 'inconnu@pariso.test', password })
      .expect(401);
    expect(wrong.body.message).toBe(unknown.body.message);
    await prisma.admin.update({
      where: { id: adminId },
      data: { failedLoginCount: 0 },
    });
  });

  it('première connexion : enrôle la 2FA par QR code puis ouvre la session', async () => {
    const ip = nextIp();
    const agent = request.agent(app.getHttpServer());

    await agent
      .post('/api/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ email, password })
      .expect(200, { next: 'totp_setup' });

    // Le mot de passe seul ne donne accès à rien.
    await agent.get('/api/auth/me').set('X-Forwarded-For', ip).expect(401);
    // Le jeton d'enrôlement ne permet pas de sauter l'étape.
    await agent
      .post('/api/auth/totp')
      .set('X-Forwarded-For', ip)
      .send({ code: '000000' })
      .expect(401);

    const setup = await agent
      .get('/api/auth/totp/setup')
      .set('X-Forwarded-For', ip)
      .expect(200);
    expect(setup.body.qrCode).toMatch(/^data:image\/png;base64,/);
    expect(setup.body.otpauthUrl).toContain('otpauth://totp/');
    totpSecret = setup.body.secret;

    const stored = await prisma.admin.findUniqueOrThrow({
      where: { id: adminId },
    });
    expect(stored.totpSecret).not.toContain(totpSecret); // chiffrée en base

    const confirm = await agent
      .post('/api/auth/totp/setup')
      .set('X-Forwarded-For', ip)
      .send({ code: await generate({ secret: totpSecret }) })
      .expect(200);
    expect(confirm.body.email).toBe(email);

    const cookie = String(confirm.headers['set-cookie']);
    expect(cookie).toMatch(/pt_session=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    expect(cookie).toMatch(/Path=\/api/);

    await agent
      .get('/api/auth/me')
      .set('X-Forwarded-For', ip)
      .expect(200, { id: adminId, email, name: null, avatarUrl: null, role: 'OWNER', permissions: [], secondFactor: 'totp', recoveryCodesLeft: 0 });
    const profile = await agent
      .get('/api/admin/profile')
      .set('X-Forwarded-For', ip)
      .expect(200);
    expect(profile.body.totpEnabled).toBe(true);

    // L'enrôlement ne peut pas être refait une fois la 2FA active.
    await agent.post('/api/auth/logout').set('X-Forwarded-For', ip).expect(204);
    await agent.get('/api/auth/me').set('X-Forwarded-For', ip).expect(401);
  });

  it("connexion habituelle : un code ne sert qu'une fois", async () => {
    const ip = nextIp();
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ email, password })
      .expect(200, { next: 'totp' });
    await agent
      .post('/api/auth/totp')
      .set('X-Forwarded-For', ip)
      .send({ code: '12' })
      .expect(400);

    const code = await freshCode();
    await agent
      .post('/api/auth/totp')
      .set('X-Forwarded-For', ip)
      .send({ code })
      .expect(200);

    // Même code, nouvelle tentative : refusé.
    const second = request.agent(app.getHttpServer());
    const ip2 = nextIp();
    await second
      .post('/api/auth/login')
      .set('X-Forwarded-For', ip2)
      .send({ email, password })
      .expect(200);
    await second
      .post('/api/auth/totp')
      .set('X-Forwarded-For', ip2)
      .send({ code })
      .expect(401);
    await prisma.admin.update({
      where: { id: adminId },
      data: { failedLoginCount: 0 },
    });
  });

  it('bloque le compte 15 minutes après 5 échecs', async () => {
    const ip = nextIp();
    for (let i = 0; i < 5; i++) {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .set('X-Forwarded-For', ip)
        .send({ email, password: `faux-${i}` })
        .expect(401);
    }
    const locked = await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('X-Forwarded-For', nextIp())
      .send({ email, password })
      .expect(429);
    expect(locked.body.message).toMatch(/Trop de tentatives/);

    const logs = await prisma.auditLog.count({
      where: { adminId, action: 'auth.locked' },
    });
    expect(logs).toBe(1);
    await prisma.admin.update({
      where: { id: adminId },
      data: { lockedUntil: null, failedLoginCount: 0 },
    });
  });

  it('limite à 5 essais par minute et par IP', async () => {
    const ip = nextIp();
    for (let i = 0; i < 5; i++) {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .set('X-Forwarded-For', ip)
        .send({ email: 'inconnu@pariso.test', password: 'x' })
        .expect(401);
    }
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ email: 'inconnu@pariso.test', password: 'x' })
      .expect(429);
  });

  it('change le mot de passe avec un code 2FA et ferme les autres sessions', async () => {
    const other = await signIn();
    const current = await signIn();
    const ip = nextIp();

    // Sans code valide : refusé.
    await current
      .patch('/api/admin/password')
      .set('X-Forwarded-For', ip)
      .send({
        currentPassword: password,
        newPassword: 'nouveau-mot-de-passe-1',
        code: '000000',
      })
      .expect(401);
    await prisma.admin.update({
      where: { id: adminId },
      data: { failedLoginCount: 0 },
    });

    await current
      .patch('/api/admin/password')
      .set('X-Forwarded-For', ip)
      .send({
        currentPassword: password,
        newPassword: 'nouveau-mot-de-passe-1',
        code: await freshCode(),
      })
      .expect(204);

    await current.get('/api/auth/me').set('X-Forwarded-For', ip).expect(200);
    await other.get('/api/auth/me').set('X-Forwarded-For', ip).expect(401);

    // Remet le mot de passe d'origine pour les autres tests.
    await prisma.admin.update({
      where: { id: adminId },
      data: {
        passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
      },
    });
  });

  it('liste les appareils connectés et en déconnecte un', async () => {
    await prisma.session.updateMany({
      where: { adminId },
      data: { revokedAt: new Date() },
    });
    const other = await signIn();
    const current = await signIn();
    const ip = nextIp();

    const list = await current
      .get('/api/admin/sessions')
      .set('X-Forwarded-For', ip)
      .expect(200);
    const mine = list.body.find((s: { current: boolean }) => s.current);
    const theirs = list.body.find((s: { current: boolean }) => !s.current);
    expect(mine).toBeDefined();
    expect(theirs).toBeDefined();

    await current
      .delete(`/api/admin/sessions/${theirs.id}`)
      .set('X-Forwarded-For', ip)
      .expect(204);
    await current
      .delete(`/api/admin/sessions/${randomUUID()}`)
      .set('X-Forwarded-For', ip)
      .expect(404);
    await other.get('/api/auth/me').set('X-Forwarded-For', ip).expect(401);

    const audit = await current
      .get('/api/admin/audit-logs?limit=5')
      .set('X-Forwarded-For', ip)
      .expect(200);
    expect(audit.body.items[0].action).toBe('admin.session.revoked');
  });
});
