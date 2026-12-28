import { INestApplication } from '@nestjs/common';
import argon2 from 'argon2';
import { randomInt, randomUUID } from 'node:crypto';
import { generate } from 'otplib';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import type { MockInstance } from 'vitest';
import { SECURITY_SETTING } from '../src/auth/auth.constants.js';
import { SessionsService } from '../src/auth/sessions.service.js';
import { TotpService } from '../src/auth/totp.service.js';
import { MailerService } from '../src/notifications/mailer.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { client, createTestApp, deleteAdmin, signedInAdmin } from './helpers.js';

const ip = () => `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;

/**
 * Onglet Sécurité du propriétaire : un interrupteur exige l'application
 * d'authentification pour tous les membres, à la place du code par e-mail.
 */
describe('Sécurité des connexions (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let send: MockInstance<MailerService['send']>;
  const password = `test-${randomUUID()}`;
  let ownerId: string;
  let ownerSecret: string;
  let owner: ReturnType<typeof client>;
  const cleanup: string[] = [];

  async function ownerCode() {
    await prisma.admin.update({ where: { id: ownerId }, data: { totpLastUsedStep: null } });
    return generate({ secret: ownerSecret });
  }
  const confirm = async () => ({ currentPassword: password, code: await ownerCode() });

  async function member() {
    const admin = await prisma.admin.create({
      data: {
        email: `e2e-${randomUUID()}@pariso.test`,
        role: 'MEMBER',
        permissions: ['requests', 'settings'],
        passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
      },
    });
    cleanup.push(admin.id);
    return admin;
  }

  async function login(email: string) {
    const agent = request.agent(app.getHttpServer());
    const res = await agent.post('/api/auth/login').set('X-Forwarded-For', ip()).send({ email, password }).expect(200);
    return { agent, next: res.body.next as string };
  }

  /** Premier QR code d'un membre : renvoie sa clé et l'agent connecté. */
  async function enroll(email: string) {
    const { agent, next } = await login(email);
    expect(next).toBe('totp_setup');
    const setup = await agent.get('/api/auth/totp/setup').set('X-Forwarded-For', ip()).expect(200);
    const secret = setup.body.secret as string;
    await agent
      .post('/api/auth/totp/setup')
      .set('X-Forwarded-For', ip())
      .send({ code: await generate({ secret }) })
      .expect(200);
    return { agent, secret };
  }

  const setSwitch = async (requireTotp: boolean) =>
    owner.put('/api/admin/security').send({ requireTotp, ...(await confirm()) }).expect(200, { requireTotp });

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    const totp = app.get(TotpService).createSecret();
    ownerSecret = totp.secret;
    const admin = await prisma.admin.create({
      data: {
        email: `e2e-${randomUUID()}@pariso.test`,
        passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
        totpSecret: totp.encrypted,
        totpEnabled: true,
        role: 'OWNER',
      },
    });
    ownerId = admin.id;
    const { token } = await app.get(SessionsService).create(admin.id, { ipAddress: null, userAgent: 'e2e' });
    owner = client(app, token);
  });

  beforeEach(() => {
    send = vi.spyOn(app.get(MailerService), 'send').mockResolvedValue();
  });
  afterEach(async () => {
    send.mockRestore();
    await prisma.setting.deleteMany({ where: { key: SECURITY_SETTING } });
  });

  afterAll(async () => {
    for (const id of cleanup) {
      await prisma.auditLog.deleteMany({ where: { adminId: id } });
      await prisma.admin.deleteMany({ where: { id } });
    }
    await deleteAdmin(prisma, ownerId);
    await app.close();
  });

  it('l’onglet est réservé au propriétaire, même pour un membre avec le droit Paramètres', async () => {
    await owner.get('/api/admin/security').expect(200, { requireTotp: false });
    const m = await signedInAdmin(app, prisma, { role: 'MEMBER', permissions: ['settings', 'home'] });
    cleanup.push(m.admin.id);
    await m.api.get('/api/admin/security').expect(403);
    await m.api.put('/api/admin/security').send({ requireTotp: false, currentPassword: 'x', code: '000000' }).expect(403);
    await m.api.put('/api/admin/settings/security').send({ requireTotp: false }).expect(404);

    await setSwitch(true);
    // Le réglage n'apparaît pas dans les paramètres lus par les membres.
    const settings = await m.api.get('/api/admin/settings').expect(200);
    expect(settings.body).not.toHaveProperty(SECURITY_SETTING);
  });

  it('sans le mot de passe et le code du propriétaire, rien ne change', async () => {
    await owner.put('/api/admin/security').send({ requireTotp: true, currentPassword: 'faux', code: await ownerCode() }).expect(401);
    await owner.put('/api/admin/security').send({ requireTotp: true, currentPassword: password, code: '000000' }).expect(401);
    await owner.get('/api/admin/security').expect(200, { requireTotp: false });
  });

  it('activé : le membre scanne un QR code, puis se connecte avec l’application', async () => {
    const m = await member();
    await setSwitch(true);
    const log = await prisma.auditLog.findFirst({ where: { adminId: ownerId, action: 'security.require_totp.enabled' } });
    expect(log).not.toBeNull();

    const { agent, secret } = await enroll(m.email);
    // Aucun code par e-mail à la connexion.
    expect(send).not.toHaveBeenCalled();
    const me = await agent.get('/api/auth/me').set('X-Forwarded-For', ip()).expect(200);
    expect(me.body).toMatchObject({ id: m.id, role: 'MEMBER', secondFactor: 'totp' });

    // Codes de secours et actions sensibles : l'application remplace l'e-mail.
    await agent.post('/api/admin/profile/code').set('X-Forwarded-For', ip()).expect(403);
    await prisma.admin.update({ where: { id: m.id }, data: { totpLastUsedStep: null } });
    const codes = await agent
      .post('/api/admin/recovery-codes')
      .set('X-Forwarded-For', ip())
      .send({ currentPassword: password, code: await generate({ secret }) })
      .expect(200);
    expect(codes.body.codes).toHaveLength(10);

    // Connexion suivante : code de l'application.
    const next = await login(m.email);
    expect(next.next).toBe('totp');
    await next.agent.post('/api/auth/email-code').set('X-Forwarded-For', ip()).send({ code: '123456' }).expect(401);
  });

  it('réinitialiser : nouveau QR code à la prochaine connexion, appareils déconnectés', async () => {
    const m = await member();
    await setSwitch(true);
    const { agent } = await enroll(m.email);

    const reset = await owner.post(`/api/admin/accounts/${m.id}/totp-reset`).send(await confirm()).expect(200);
    expect(reset.body.totpEnabled).toBe(false);
    await agent.get('/api/auth/me').set('X-Forwarded-For', ip()).expect(401);
    const stored = await prisma.admin.findUniqueOrThrow({ where: { id: m.id } });
    expect(stored).toMatchObject({ totpSecret: null, totpRecoveryCodes: [] });
    expect((await login(m.email)).next).toBe('totp_setup');
    expect(await prisma.auditLog.findFirst({ where: { adminId: ownerId, action: 'admin.account.totp_reset', entityId: m.id } })).not.toBeNull();

    // Jamais sur son propre compte.
    await owner.post(`/api/admin/accounts/${ownerId}/totp-reset`).send(await confirm()).expect(400);
  });

  it('désactivé : retour au code par e-mail', async () => {
    const m = await member();
    await setSwitch(true);
    await enroll(m.email);
    await setSwitch(false);
    const { next } = await login(m.email);
    expect(next).toBe('email_code');
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: m.email }));
  });
});
