import { INestApplication } from '@nestjs/common';
import argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import { generate } from 'otplib';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import type { MockInstance } from 'vitest';
import { SessionsService } from '../src/auth/sessions.service.js';
import { TotpService } from '../src/auth/totp.service.js';
import { MailerService } from '../src/notifications/mailer.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { client, createTestApp, deleteAdmin } from './helpers.js';

/** Codes de secours : création depuis le profil, connexion sans téléphone. */
describe('Codes de secours (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let send: MockInstance<MailerService['send']>;
  const email = `e2e-${randomUUID()}@pariso.test`;
  const password = `test-${randomUUID()}`;
  let adminId: string;
  let secret: string;
  let api: ReturnType<typeof client>;
  let ipCounter = 10;
  const nextIp = () => `10.0.24.${ipCounter++}`;

  async function freshCode() {
    await prisma.admin.update({
      where: { id: adminId },
      data: { totpLastUsedStep: null },
    });
    return generate({ secret });
  }

  /** Étape 1 de la connexion ; renvoie l'agent et son adresse IP. */
  async function passwordStep() {
    const ip = nextIp();
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ email, password })
      .expect(200, { next: 'totp' });
    return { agent, ip };
  }

  async function generateCodes() {
    const res = await api
      .post('/api/admin/recovery-codes')
      .send({ currentPassword: password, code: await freshCode() })
      .expect(200);
    return res.body.codes as string[];
  }

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    const totp = app.get(TotpService).createSecret();
    secret = totp.secret;
    const admin = await prisma.admin.create({
      data: {
        email,
        passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
        totpSecret: totp.encrypted,
        totpEnabled: true,
        role: 'OWNER',
      },
    });
    adminId = admin.id;
    const { token } = await app
      .get(SessionsService)
      .create(admin.id, { ipAddress: null, userAgent: 'e2e' });
    api = client(app, token);
  });

  beforeEach(() => {
    send = vi.spyOn(app.get(MailerService), 'send').mockResolvedValue();
  });

  afterEach(() => send.mockRestore());

  afterAll(async () => {
    await deleteAdmin(prisma, adminId);
    await app.close();
  });

  it('crée 10 codes, affichés une fois, stockés sous forme d’empreinte', async () => {
    const before = await api.get('/api/admin/profile').expect(200);
    expect(before.body.recoveryCodesLeft).toBe(0);

    await api
      .post('/api/admin/recovery-codes')
      .send({ currentPassword: 'faux-mot-de-passe', code: await freshCode() })
      .expect(401);

    const res = await api
      .post('/api/admin/recovery-codes')
      .send({ currentPassword: password, code: await freshCode() })
      .expect(200);
    expect(res.headers['cache-control']).toBe('no-store');
    const codes = res.body.codes as string[];
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    for (const c of codes) expect(c).toMatch(/^[2-9A-HJKMNP-Z]{5}-[2-9A-HJKMNP-Z]{5}$/);

    const row = await prisma.admin.findUniqueOrThrow({ where: { id: adminId } });
    expect(row.totpRecoveryCodes).toHaveLength(10);
    expect(row.totpRecoveryCodes.join()).not.toContain(codes[0].slice(0, 5));

    const after = await api.get('/api/admin/profile').expect(200);
    expect(after.body.recoveryCodesLeft).toBe(10);
    const me = await api.get('/api/auth/me').expect(200);
    expect(me.body.recoveryCodesLeft).toBe(10);
  });

  it('connecte avec un code de secours, une seule fois, et prévient par e-mail', async () => {
    const codes = await generateCodes();

    const { agent, ip } = await passwordStep();
    // Saisie tolérante : minuscules, sans tiret.
    const ok = await agent
      .post('/api/auth/totp/recovery')
      .set('X-Forwarded-For', ip)
      .send({ code: codes[0].replace('-', '').toLowerCase() })
      .expect(200);
    expect(ok.body.recoveryCodesLeft).toBe(9);
    await agent.get('/api/auth/me').set('X-Forwarded-For', ip).expect(200);

    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].to).toBe(email);
    expect(send.mock.calls[0][0].text).toContain('Il vous reste 9 codes');

    const logs = await prisma.auditLog.findMany({
      where: { adminId, action: 'auth.recovery_code.used' },
    });
    expect(logs).toHaveLength(1);

    // Le même code ne sert plus.
    const second = await passwordStep();
    await second.agent
      .post('/api/auth/totp/recovery')
      .set('X-Forwarded-For', second.ip)
      .send({ code: codes[0] })
      .expect(401);
    await second.agent
      .get('/api/auth/me')
      .set('X-Forwarded-For', second.ip)
      .expect(401);
    await prisma.admin.update({
      where: { id: adminId },
      data: { failedLoginCount: 0 },
    });
  });

  it('refuse un code de secours sans l’étape du mot de passe', async () => {
    const codes = await generateCodes();
    await request(app.getHttpServer())
      .post('/api/auth/totp/recovery')
      .set('X-Forwarded-For', nextIp())
      .send({ code: codes[1] })
      .expect(401);
    const row = await prisma.admin.findUniqueOrThrow({ where: { id: adminId } });
    expect(row.totpRecoveryCodes).toHaveLength(10);
  });

  it('remplace les anciens codes à chaque nouvelle création', async () => {
    const old = await generateCodes();
    await generateCodes();
    const { agent, ip } = await passwordStep();
    await agent
      .post('/api/auth/totp/recovery')
      .set('X-Forwarded-For', ip)
      .send({ code: old[2] })
      .expect(401);
    await prisma.admin.update({
      where: { id: adminId },
      data: { failedLoginCount: 0 },
    });
  });
});
