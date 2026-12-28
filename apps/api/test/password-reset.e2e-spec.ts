import { INestApplication } from '@nestjs/common';
import argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import { generate } from 'otplib';
import type { App } from 'supertest/types.js';
import type { MockInstance } from 'vitest';
import { hashRecoveryCode } from '../src/auth/recovery-codes.js';
import { SessionsService } from '../src/auth/sessions.service.js';
import { TotpService } from '../src/auth/totp.service.js';
import { MailerService } from '../src/notifications/mailer.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { client, createTestApp, deleteAdmin } from './helpers.js';

describe('Mot de passe oublié (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let send: MockInstance<MailerService['send']>;
  const cleanup: string[] = [];
  const loginPath = '/espace-e2e/connexion';
  const oldPassword = `ancien-${randomUUID()}`;

  /** Un compte et une session ouverte. */
  async function account(
    data: {
      role?: 'OWNER' | 'MEMBER';
      totpSecret?: string;
      totpEnabled?: boolean;
      disabledAt?: Date;
      invitationTokenHash?: string;
    } = {},
  ) {
    const admin = await prisma.admin.create({
      data: {
        email: `e2e-${randomUUID()}@pariso.test`,
        passwordHash: await argon2.hash(oldPassword, { type: argon2.argon2id }),
        role: data.role ?? 'MEMBER',
        totpSecret: data.totpSecret,
        totpEnabled: data.totpEnabled ?? false,
        disabledAt: data.disabledAt,
        invitationTokenHash: data.invitationTokenHash,
      },
    });
    cleanup.push(admin.id);
    const { token } = await app
      .get(SessionsService)
      .create(admin.id, { ipAddress: null, userAgent: 'e2e' });
    return { admin, session: client(app, token) };
  }

  /** Demande un lien et renvoie le jeton de l'e-mail. */
  async function askLink(email: string) {
    send.mockClear();
    await client(app)
      .post('/api/auth/password-reset/request')
      .send({ email, loginPath })
      .expect(204);
    // L'envoi part sans attendre la réponse.
    await vi.waitFor(() => expect(send).toHaveBeenCalled());
    const mail = send.mock.calls[0][0];
    expect(mail.to).toBe(email);
    return { mail, token: /jeton=([\w-]+)/.exec(mail.text)?.[1] ?? '' };
  }

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });
  beforeEach(() => {
    send = vi.spyOn(app.get(MailerService), 'send').mockResolvedValue();
  });
  afterEach(() => send.mockRestore());
  afterAll(async () => {
    for (const id of cleanup) await deleteAdmin(prisma, id);
    await app.close();
  });

  it('membre : lien par e-mail, nouveau mot de passe, sessions fermées, lien a usage unique', async () => {
    const { admin, session } = await account();
    const { mail, token } = await askLink(admin.email);
    expect(token).toBeTruthy();
    expect(mail.text).toContain('/mot-de-passe?jeton=');
    expect(mail.text).toContain('30 minutes');
    // L'adresse secrète du back office n'est jamais dans l'e-mail.
    expect(mail.text).not.toContain('espace-e2e');
    expect(mail.html).not.toContain('espace-e2e');
    const row = await prisma.admin.findUniqueOrThrow({
      where: { id: admin.id },
    });
    expect(row.resetTokenHash).not.toBe(token);

    await client(app)
      .get(`/api/auth/password-reset?token=${token}`)
      .expect(200, { email: admin.email, needsCode: false });
    await client(app)
      .post('/api/auth/password-reset')
      .send({ token, password: 'court' })
      .expect(400);
    await client(app)
      .post('/api/auth/password-reset')
      .send({ token, password: oldPassword })
      .expect(400);

    send.mockClear();
    const chosen = `nouveau-${randomUUID()}`;
    const done = await client(app)
      .post('/api/auth/password-reset')
      .send({ token, password: chosen })
      .expect(200);
    expect(done.body).toEqual({ loginPath, email: admin.email });

    // La session ouverte avant est fermée ; un e-mail confirme le changement.
    await session.get('/api/auth/me').expect(401);
    await vi.waitFor(() => expect(send).toHaveBeenCalled());
    expect(send.mock.calls[0][0].subject).toContain(
      'mot de passe a été changé',
    );

    // Le lien ne sert qu'une fois.
    await client(app)
      .post('/api/auth/password-reset')
      .send({ token, password: `autre-${randomUUID()}` })
      .expect(400);
    await client(app)
      .get(`/api/auth/password-reset?token=${token}`)
      .expect(404);

    // L'ancien mot de passe ne marche plus, le nouveau oui.
    await client(app)
      .post('/api/auth/login')
      .send({ email: admin.email, password: oldPassword })
      .expect(401);
    await client(app)
      .post('/api/auth/login')
      .send({ email: admin.email, password: chosen })
      .expect(200, { next: 'email_code' });

    const journal = await prisma.auditLog.findMany({
      where: {
        adminId: admin.id,
        action: { startsWith: 'auth.password_reset' },
      },
    });
    expect(journal.map((j) => j.action).sort()).toEqual([
      'auth.password_reset.done',
      'auth.password_reset.requested',
    ]);
  });

  it('meme reponse sans compte, compte bloque ou invitation en attente, et aucun e-mail', async () => {
    const blocked = await account({ disabledAt: new Date() });
    const invited = await account({ invitationTokenHash: `x-${randomUUID()}` });
    for (const email of [
      `inconnu-${randomUUID()}@pariso.test`,
      blocked.admin.email,
      invited.admin.email,
    ]) {
      await client(app)
        .post('/api/auth/password-reset/request')
        .send({ email, loginPath })
        .expect(204);
    }
    await new Promise((r) => setTimeout(r, 200));
    expect(send).not.toHaveBeenCalled();
  });

  it('trois e-mails par heure au plus pour une adresse', async () => {
    const { admin } = await account();
    for (let i = 0; i < 4; i++) {
      await client(app)
        .post('/api/auth/password-reset/request')
        .send({ email: admin.email, loginPath })
        .expect(204);
    }
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(3));
    await new Promise((r) => setTimeout(r, 200));
    expect(send).toHaveBeenCalledTimes(3);
  });

  it('refuse une adresse de connexion qui n est pas celle du back office', async () => {
    await client(app)
      .post('/api/auth/password-reset/request')
      .send({ email: 'a@pariso.test', loginPath: 'https://ailleurs.test' })
      .expect(400);
  });

  it('lien expire', async () => {
    const { admin } = await account();
    const { token } = await askLink(admin.email);
    await prisma.admin.update({
      where: { id: admin.id },
      data: { resetTokenExpires: new Date(Date.now() - 1000) },
    });
    await client(app)
      .get(`/api/auth/password-reset?token=${token}`)
      .expect(404);
    await client(app)
      .post('/api/auth/password-reset')
      .send({ token, password: `nouveau-${randomUUID()}` })
      .expect(400);
  });

  it('compte a application : le code est exige, ou un code de secours', async () => {
    const totp = app.get(TotpService).createSecret();
    const { admin } = await account({
      role: 'OWNER',
      totpSecret: totp.encrypted,
      totpEnabled: true,
    });
    const { token } = await askLink(admin.email);
    await client(app)
      .get(`/api/auth/password-reset?token=${token}`)
      .expect(200, { email: admin.email, needsCode: true });

    const chosen = `nouveau-${randomUUID()}`;
    await client(app)
      .post('/api/auth/password-reset')
      .send({ token, password: chosen })
      .expect(400);
    await client(app)
      .post('/api/auth/password-reset')
      .send({ token, password: chosen, code: '000000' })
      .expect(401);
    // Le lien reste valable apres un code faux.
    await client(app)
      .get(`/api/auth/password-reset?token=${token}`)
      .expect(200);
    await client(app)
      .post('/api/auth/password-reset')
      .send({
        token,
        password: chosen,
        code: await generate({ secret: totp.secret }),
      })
      .expect(200, { loginPath, email: admin.email });

    // Telephone perdu : un code de secours remplace le code a 6 chiffres.
    await prisma.admin.update({
      where: { id: admin.id },
      data: { totpRecoveryCodes: [hashRecoveryCode('K7MXQ-3PZRD')] },
    });
    const second = await askLink(admin.email);
    await client(app)
      .post('/api/auth/password-reset')
      .send({
        token: second.token,
        password: `encore-${randomUUID()}`,
        code: 'k7mxq3pzrd',
      })
      .expect(200);
    const row = await prisma.admin.findUniqueOrThrow({
      where: { id: admin.id },
    });
    expect(row.totpRecoveryCodes).toEqual([]);
  });
});
