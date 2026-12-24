import { INestApplication } from '@nestjs/common';
import argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import { generate } from 'otplib';
import sharp from 'sharp';
import type { App } from 'supertest/types.js';
import type { MockInstance } from 'vitest';
import { SessionsService } from '../src/auth/sessions.service.js';
import { TotpService } from '../src/auth/totp.service.js';
import { MailerService } from '../src/notifications/mailer.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { client, createTestApp, deleteAdmin } from './helpers.js';

describe('Profil de l’administrateur (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let send: MockInstance<MailerService['send']>;
  const password = `test-${randomUUID()}`;
  let adminId: string;
  let secret: string;
  let api: ReturnType<typeof client>;

  async function freshCode() {
    await prisma.admin.update({
      where: { id: adminId },
      data: { totpLastUsedStep: null },
    });
    return generate({ secret });
  }

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    const totp = app.get(TotpService).createSecret();
    secret = totp.secret;
    const admin = await prisma.admin.create({
      data: {
        email: `e2e-${randomUUID()}@pariso.test`,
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

  it('enregistre le nom, renvoyé aussi par /auth/me', async () => {
    const res = await api.patch('/api/admin/profile').send({ name: '  Cécé  ' }).expect(200);
    expect(res.body.name).toBe('Cécé');
    const me = await api.get('/api/auth/me').expect(200);
    expect(me.body).toMatchObject({ name: 'Cécé', avatarUrl: null });
  });

  it('enregistre une photo carrée en WebP, puis la retire', async () => {
    const png = await sharp({
      create: { width: 600, height: 400, channels: 3, background: '#f28c28' },
    })
      .png()
      .toBuffer();
    const res = await api
      .post('/api/admin/profile/avatar')
      .attach('file', png, { filename: 'photo.png', contentType: 'image/png' })
      .expect(201);
    expect(res.body.avatarUrl).toMatch(/^\/api\/uploads\/avatar-.+\.webp$/);
    const image = await client(app).get(res.body.avatarUrl).expect(200);
    const meta = await sharp(image.body as Buffer).metadata();
    expect([meta.width, meta.height, meta.format]).toEqual([256, 256, 'webp']);

    const removed = await api.delete('/api/admin/profile/avatar').expect(200);
    expect(removed.body.avatarUrl).toBeNull();
  });

  it('refuse un changement d’e-mail sans le bon mot de passe', async () => {
    await api
      .post('/api/admin/profile/email')
      .send({ newEmail: 'nouveau@pariso.test', currentPassword: 'faux', code: await freshCode() })
      .expect(401);
    expect(send).not.toHaveBeenCalled();
  });

  it('change l’e-mail seulement après le clic sur le lien de confirmation', async () => {
    const before = await prisma.admin.findUniqueOrThrow({ where: { id: adminId } });
    const newEmail = `e2e-${randomUUID()}@pariso.test`;

    const res = await api
      .post('/api/admin/profile/email')
      .send({ newEmail, currentPassword: password, code: await freshCode() })
      .expect(201);
    expect(res.body).toMatchObject({ email: before.email, pendingEmail: newEmail });

    // Lien à la nouvelle adresse, alerte à l'ancienne.
    const recipients = send.mock.calls.map(([mail]) => mail.to);
    expect(recipients).toEqual([newEmail, before.email]);
    const link = /token=([\w-]+)/.exec(send.mock.calls[0][0].text)?.[1];
    expect(link).toBeTruthy();

    // Ouvrir le lien ne change rien (messageries qui ouvrent les liens).
    await client(app).get(`/api/auth/email/confirm?token=${link}`).expect(200);
    expect((await prisma.admin.findUniqueOrThrow({ where: { id: adminId } })).email).toBe(before.email);

    // Le bouton applique le changement et ferme les sessions.
    await client(app).post(`/api/auth/email/confirm?token=${link}`).expect(200);
    const after = await prisma.admin.findUniqueOrThrow({ where: { id: adminId } });
    expect(after.email).toBe(newEmail);
    expect(after.emailTokenHash).toBeNull();
    await api.get('/api/admin/profile').expect(401);

    // Le lien ne sert qu'une fois.
    await client(app).post(`/api/auth/email/confirm?token=${link}`).expect(400);
  });

  it('les réglages des notifications ne sont pas publics', async () => {
    const { token } = await app
      .get(SessionsService)
      .create(adminId, { ipAddress: null, userAgent: 'e2e' });
    api = client(app, token);
    await api
      .put('/api/admin/settings/notifications')
      .send({ alertEmail: 'alertes@pariso.test', replyTo: 'contact@pariso.test' })
      .expect(200);
    await api.put('/api/admin/settings/notifications').send({ alertEmail: 'pas-un-email' }).expect(400);
    const site = await client(app).get('/api/public/settings').expect(200);
    expect(JSON.stringify(site.body)).not.toContain('alertes@pariso.test');
    await prisma.setting.deleteMany({ where: { key: 'notifications' } });
  });
});
