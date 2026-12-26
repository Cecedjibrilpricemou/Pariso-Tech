import { INestApplication } from '@nestjs/common';
import argon2 from 'argon2';
import { randomInt, randomUUID } from 'node:crypto';
import { generate } from 'otplib';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import type { MockInstance } from 'vitest';
import { EmailCodeService } from '../src/auth/email-code.service.js';
import { SessionsService } from '../src/auth/sessions.service.js';
import { TotpService } from '../src/auth/totp.service.js';
import { MailerService } from '../src/notifications/mailer.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { client, createTestApp, deleteAdmin } from './helpers.js';

const INVALID = 'Code incorrect ou déjà utilisé.';
const EXPIRED = 'Ce code a expiré ou a déjà servi. Demandez un nouveau code.';
const TOO_MANY = 'Trop d’essais avec ce code. Demandez un nouveau code.';

/** Adresse IP neuve : chaque requête échappe à la limite de 5 par minute. */
const ip = () => `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;

/**
 * Les membres (comptes invités par le propriétaire) se connectent avec un
 * code reçu par e-mail ; le propriétaire garde l'application.
 */
describe('Code de connexion par e-mail des membres (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let send: MockInstance<MailerService['send']>;
  const password = `test-${randomUUID()}`;
  const cleanup: string[] = [];

  /** Membre actif avec un mot de passe connu. */
  async function member() {
    const admin = await prisma.admin.create({
      data: {
        email: `e2e-${randomUUID()}@pariso.test`,
        role: 'MEMBER',
        permissions: ['requests'],
        passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
      },
    });
    cleanup.push(admin.id);
    return admin;
  }

  /** Dernier code envoyé par e-mail (lu dans le texte du message). */
  function lastCode() {
    const mail = send.mock.calls.at(-1)?.[0];
    const code = /: (\d{6})\n/.exec(mail?.text ?? '')?.[1];
    expect(code).toBeTruthy();
    return code!;
  }

  /** Étape du mot de passe : renvoie un agent qui garde le cookie temporaire. */
  async function passwordStep(email: string) {
    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/login')
      .set('X-Forwarded-For', ip())
      .send({ email, password })
      .expect(200, { next: 'email_code' });
    return agent;
  }

  const submit = (agent: ReturnType<typeof request.agent>, code: string) =>
    agent.post('/api/auth/email-code').set('X-Forwarded-For', ip()).send({ code });

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });

  beforeEach(() => {
    send = vi.spyOn(app.get(MailerService), 'send').mockResolvedValue();
  });
  afterEach(() => send.mockRestore());

  afterAll(async () => {
    for (const id of cleanup) await deleteAdmin(prisma, id).catch(() => {});
    await app.close();
  });

  it('un membre reçoit un code par e-mail et se connecte avec', async () => {
    const admin = await member();
    const agent = await passwordStep(admin.email);

    expect(send).toHaveBeenCalledTimes(1);
    const mail = send.mock.calls[0][0];
    expect(mail.to).toBe(admin.email);
    const code = lastCode();
    // Le code n'est ni dans l'objet du message ni en clair en base.
    expect(mail.subject).not.toContain(code);
    const row = await prisma.admin.findUniqueOrThrow({ where: { id: admin.id } });
    expect(row.emailCodeHash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.emailCodeHash).not.toContain(code);
    expect(row.emailCodeExpires!.getTime() - Date.now()).toBeGreaterThan(9 * 60_000);
    expect(row.emailCodeExpires!.getTime() - Date.now()).toBeLessThanOrEqual(10 * 60_000);

    // Le mot de passe seul ne donne accès à rien ; l'appli n'est pas proposée.
    await agent.get('/api/auth/me').set('X-Forwarded-For', ip()).expect(401);
    await agent.get('/api/auth/totp/setup').set('X-Forwarded-For', ip()).expect(401);
    await agent.post('/api/auth/totp').set('X-Forwarded-For', ip()).send({ code }).expect(401);

    const res = await submit(agent, code).expect(200);
    expect(res.body).toMatchObject({ id: admin.id, role: 'MEMBER', secondFactor: 'email' });
    expect(String(res.headers['set-cookie'])).toMatch(/pt_session=/);
    await agent.get('/api/auth/me').set('X-Forwarded-For', ip()).expect(200);
    await agent.get('/api/admin/requests').set('X-Forwarded-For', ip()).expect(200);

    const after = await prisma.admin.findUniqueOrThrow({ where: { id: admin.id } });
    expect(after.emailCodeHash).toBeNull();
    expect(after.totpEnabled).toBe(false);
    expect(after.lastLoginAt).not.toBeNull();
  });

  it('refuse un code faux, expiré ou déjà utilisé', async () => {
    const admin = await member();
    const first = await passwordStep(admin.email);
    const code = lastCode();
    const wrong = code === '000000' ? '111111' : '000000';

    expect((await submit(first, wrong).expect(401)).body.message).toBe(INVALID);

    // Deuxième onglet dans la minute : même code, pas de nouvel e-mail.
    const second = await passwordStep(admin.email);
    expect(send).toHaveBeenCalledTimes(1);

    await submit(first, code).expect(200);
    // Déjà utilisé : refusé, même avec une étape du mot de passe valable.
    expect((await submit(second, code).expect(401)).body.message).toBe(EXPIRED);

    // Expiré : 10 minutes passées.
    await prisma.admin.update({
      where: { id: admin.id },
      data: { emailCodeSentAt: new Date(Date.now() - 11 * 60_000), failedLoginCount: 0 },
    });
    const third = await passwordStep(admin.email);
    const fresh = lastCode();
    await prisma.admin.update({
      where: { id: admin.id },
      data: { emailCodeExpires: new Date(Date.now() - 1000) },
    });
    expect((await submit(third, fresh).expect(401)).body.message).toBe(EXPIRED);

    // Sans l'étape du mot de passe : refusé.
    await client(app).post('/api/auth/email-code').send({ code: fresh }).expect(401);
  });

  it('bloque après 5 essais ratés, même envoyés en même temps', async () => {
    const admin = await member();
    const agent = await passwordStep(admin.email);
    const code = lastCode();
    const wrong = code === '000000' ? '111111' : '000000';

    // Chaque comparaison au code calcule une empreinte : on les compte.
    const hashes = vi.spyOn(app.get(EmailCodeService) as unknown as { hash: () => string }, 'hash');
    const answers = await Promise.all(
      Array.from({ length: 8 }, () => submit(agent, wrong)),
    );
    // Au plus 5 essais comparés au code : les autres sont refusés d'office.
    expect(hashes.mock.calls.length).toBeGreaterThan(0);
    expect(hashes.mock.calls.length).toBeLessThanOrEqual(5);
    hashes.mockRestore();
    const messages = answers.map((r) => r.body.message as string);
    expect(messages.filter((m) => m === INVALID).length).toBeLessThanOrEqual(4);
    expect(answers.every((r) => r.status === 401 || r.status === 429)).toBe(true);

    // Le bon code ne marche plus : il faut en demander un autre.
    const last = await submit(agent, code);
    expect([401, 429]).toContain(last.status);
    const row = await prisma.admin.findUniqueOrThrow({ where: { id: admin.id } });
    expect(row.emailCodeHash).toBeNull();
  });

  it('5 essais ratés d’affilée : le 5e annonce qu’il faut un nouveau code', async () => {
    const admin = await member();
    const agent = await passwordStep(admin.email);
    const code = lastCode();
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 1; i <= 4; i++) {
      expect((await submit(agent, wrong).expect(401)).body.message).toBe(INVALID);
    }
    expect((await submit(agent, wrong).expect(429)).body.message).toBe(TOO_MANY);
    // Le compte est aussi bloqué 15 minutes (5 échecs consécutifs).
    const row = await prisma.admin.findUniqueOrThrow({ where: { id: admin.id } });
    expect(row.lockedUntil!.getTime()).toBeGreaterThan(Date.now());
    await submit(agent, code).expect(429);
  });

  it('« Renvoyer le code » : une fois par minute, et l’ancien code ne marche plus', async () => {
    const admin = await member();
    const agent = await passwordStep(admin.email);
    const old = lastCode();

    const tooSoon = await agent
      .post('/api/auth/email-code/resend')
      .set('X-Forwarded-For', ip())
      .expect(429);
    expect(tooSoon.body.message).toBe('Patientez une minute avant de demander un nouveau code.');
    expect(send).toHaveBeenCalledTimes(1);

    await prisma.admin.update({
      where: { id: admin.id },
      data: { emailCodeSentAt: new Date(Date.now() - 61_000) },
    });
    // La date lue doit correspondre exactement à celle en base.
    await agent.post('/api/auth/email-code/resend').set('X-Forwarded-For', ip()).expect(204);
    expect(send).toHaveBeenCalledTimes(2);
    const fresh = lastCode();
    if (fresh !== old) await submit(agent, old).expect(401);
    await submit(agent, fresh).expect(200);

    // Pas plus de 5 envois par quart d'heure.
    await prisma.admin.update({
      where: { id: admin.id },
      data: { emailCodeSentAt: new Date(Date.now() - 61_000), emailCodeSendCount: 5, failedLoginCount: 0 },
    });
    const capped = await request(app.getHttpServer())
      .post('/api/auth/login')
      .set('X-Forwarded-For', ip())
      .send({ email: admin.email, password })
      .expect(429);
    expect(capped.body.message).toBe('Trop de codes demandés. Réessayez dans un quart d’heure.');
  });

  it('profil d’un membre : code par e-mail pour changer le mot de passe, pas de codes de secours', async () => {
    const admin = await member();
    const { token } = await app.get(SessionsService).create(admin.id, { ipAddress: null, userAgent: 'e2e' });
    const api = client(app, token);

    const profile = await api.get('/api/admin/profile').expect(200);
    expect(profile.body.secondFactor).toBe('email');

    await api.post('/api/admin/profile/code').expect(204);
    const code = lastCode();
    expect(send.mock.calls.at(-1)![0].to).toBe(admin.email);
    await api.post('/api/admin/profile/code').expect(429);

    const newPassword = `nouveau-${randomUUID()}`;
    await api
      .patch('/api/admin/password')
      .send({ currentPassword: password, newPassword, code: code === '000000' ? '111111' : '000000' })
      .expect(401);
    await api.patch('/api/admin/password').send({ currentPassword: password, newPassword, code }).expect(204);
    // Usage unique.
    await api
      .patch('/api/admin/password')
      .send({ currentPassword: newPassword, newPassword: `autre-${randomUUID()}`, code })
      .expect(401);

    await api.post('/api/admin/recovery-codes').send({ currentPassword: newPassword, code: '123456' }).expect(403);
  });

  it('un code de connexion ne sert pas pour une action du profil', async () => {
    const admin = await member();
    await passwordStep(admin.email);
    const code = lastCode();
    const { token } = await app.get(SessionsService).create(admin.id, { ipAddress: null, userAgent: 'e2e' });
    await client(app, token)
      .patch('/api/admin/password')
      .send({ currentPassword: password, newPassword: `nouveau-${randomUUID()}`, code })
      .expect(401);
  });

  it('le propriétaire garde l’application d’authentification', async () => {
    const totp = app.get(TotpService).createSecret();
    const owner = await prisma.admin.create({
      data: {
        email: `e2e-${randomUUID()}@pariso.test`,
        role: 'OWNER',
        passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
        totpSecret: totp.encrypted,
        totpEnabled: true,
      },
    });
    cleanup.push(owner.id);

    const agent = request.agent(app.getHttpServer());
    await agent
      .post('/api/auth/login')
      .set('X-Forwarded-For', ip())
      .send({ email: owner.email, password })
      .expect(200, { next: 'totp' });
    // Aucun code par e-mail pour le propriétaire.
    expect(send).not.toHaveBeenCalled();
    await submit(agent, '123456').expect(401);
    await agent.post('/api/auth/email-code/resend').set('X-Forwarded-For', ip()).expect(401);

    const res = await agent
      .post('/api/auth/totp')
      .set('X-Forwarded-For', ip())
      .send({ code: await generate({ secret: totp.secret }) })
      .expect(200);
    expect(res.body).toMatchObject({ role: 'OWNER', secondFactor: 'totp' });

    const { token } = await app.get(SessionsService).create(owner.id, { ipAddress: null, userAgent: 'e2e' });
    await client(app, token).post('/api/admin/profile/code').expect(403);
    expect(send).not.toHaveBeenCalled();
  });

  it('un propriétaire sans application activée reste à l’écran du QR code', async () => {
    const owner = await prisma.admin.create({
      data: {
        email: `e2e-${randomUUID()}@pariso.test`,
        role: 'OWNER',
        passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
      },
    });
    cleanup.push(owner.id);
    await client(app).post('/api/auth/login').send({ email: owner.email, password }).expect(200, { next: 'totp_setup' });
    expect(send).not.toHaveBeenCalled();
    // Sa session ne vaut rien tant que l'application n'est pas activée.
    const { token } = await app.get(SessionsService).create(owner.id, { ipAddress: null, userAgent: 'e2e' });
    await client(app, token).get('/api/auth/me').expect(401);
  });
});
