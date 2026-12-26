import { INestApplication } from '@nestjs/common';
import argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import { generate } from 'otplib';
import type { App } from 'supertest/types.js';
import type { MockInstance } from 'vitest';
import { SessionsService } from '../src/auth/sessions.service.js';
import { TotpService } from '../src/auth/totp.service.js';
import { MailerService } from '../src/notifications/mailer.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { client, createTestApp, deleteAdmin, signedInAdmin } from './helpers.js';

describe('Comptes administrateurs et droits (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let send: MockInstance<MailerService['send']>;
  const password = `test-${randomUUID()}`;
  let ownerId: string;
  let secret: string;
  let owner: ReturnType<typeof client>;
  const cleanup: string[] = [];

  async function freshCode() {
    await prisma.admin.update({ where: { id: ownerId }, data: { totpLastUsedStep: null } });
    return generate({ secret });
  }

  async function member(permissions: string[]) {
    const m = await signedInAdmin(app, prisma, { role: 'MEMBER', permissions });
    cleanup.push(m.admin.id);
    return m;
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
    ownerId = admin.id;
    const { token } = await app.get(SessionsService).create(admin.id, { ipAddress: null, userAgent: 'e2e' });
    owner = client(app, token);
  });

  beforeEach(() => {
    send = vi.spyOn(app.get(MailerService), 'send').mockResolvedValue();
  });
  afterEach(() => send.mockRestore());

  afterAll(async () => {
    for (const id of cleanup) await prisma.admin.deleteMany({ where: { id } });
    await deleteAdmin(prisma, ownerId);
    await app.close();
  });

  it('un membre n’accède qu’aux rubriques cochées', async () => {
    const { api, admin } = await member(['requests']);
    await api.get('/api/admin/requests').expect(200);
    await api.get('/api/admin/reviews').expect(403);
    await api.get('/api/admin/services').expect(403);
    await api.get('/api/admin/accounts').expect(403);
    await api.get('/api/admin/audit-logs').expect(403);
    // Son profil reste accessible.
    await api.get('/api/admin/profile').expect(200);
    const me = await api.get('/api/auth/me').expect(200);
    expect(me.body).toMatchObject({ id: admin.id, role: 'MEMBER', permissions: ['requests'] });
  });

  it('un droit retiré compte tout de suite, sans reconnexion', async () => {
    const { api, admin } = await member(['reviews']);
    await api.get('/api/admin/reviews').expect(200);
    // Les chiffres du tableau de bord viennent des demandes.
    await api.get('/api/admin/analytics/summary').expect(403);
    await owner.patch(`/api/admin/accounts/${admin.id}/permissions`).send({ permissions: [] }).expect(200);
    await api.get('/api/admin/reviews').expect(403);
    await owner.patch(`/api/admin/accounts/${admin.id}/permissions`).send({ permissions: ['inconnu'] }).expect(400);
  });

  it('réglages : chaque clé demande le droit de sa rubrique', async () => {
    const { api } = await member(['home']);
    await api.get('/api/admin/settings').expect(200);
    await api.put('/api/admin/settings/contact').send({ email: 'x@pariso.test' }).expect(403);
    const { api: settings } = await member(['settings']);
    await settings.put('/api/admin/settings/hero').send({}).expect(403);
  });

  it('images : choisir pour un contenu, mais supprimer seulement avec le droit Images', async () => {
    const { api } = await member(['content']);
    await api.get('/api/admin/media').expect(200);
    await api.delete(`/api/admin/media/${randomUUID()}`).expect(403);
    const { api: media } = await member(['media']);
    await media.delete(`/api/admin/media/${randomUUID()}`).expect(404);
  });

  it('invitation : lien par e-mail, mot de passe choisi, sans l’adresse secrète dans l’e-mail', async () => {
    const email = `e2e-${randomUUID()}@pariso.test`;
    const loginPath = '/espace-e2e/connexion';
    // Sans le bon mot de passe du propriétaire : refusé, aucun e-mail.
    await owner
      .post('/api/admin/accounts')
      .send({ email, permissions: ['posts'], loginPath, currentPassword: 'faux', code: await freshCode() })
      .expect(401);
    expect(send).not.toHaveBeenCalled();

    const res = await owner
      .post('/api/admin/accounts')
      .send({ email, name: 'Awa', permissions: ['posts'], loginPath, currentPassword: password, code: await freshCode() })
      .expect(201);
    cleanup.push(res.body.id);
    expect(res.body).toMatchObject({ email, status: 'INVITED', role: 'MEMBER', permissions: ['posts'] });
    await owner
      .post('/api/admin/accounts')
      .send({ email, permissions: [], loginPath, currentPassword: password, code: await freshCode() })
      .expect(409);

    const mail = send.mock.calls[0][0];
    expect(mail.to).toBe(email);
    expect(mail.text).not.toContain('espace-e2e');
    const token = /jeton=([\w-]+)/.exec(mail.text)?.[1];
    expect(token).toBeTruthy();

    // Tant que l'invitation n'est pas acceptée, pas de connexion possible.
    await client(app).get(`/api/auth/invitation?token=${token}`).expect(200, { email, name: 'Awa' });
    await client(app).post('/api/auth/invitation').send({ token, password: 'court' }).expect(400);
    const chosen = `choisi-${randomUUID()}`;
    const accepted = await client(app).post('/api/auth/invitation').send({ token, password: chosen }).expect(200);
    expect(accepted.body).toEqual({ loginPath, email });
    // Le lien ne sert qu'une fois.
    await client(app).post('/api/auth/invitation').send({ token, password: chosen }).expect(400);
    await client(app).get(`/api/auth/invitation?token=${token}`).expect(404);

    expect(mail.text).toContain('code à 6 chiffres');
    expect(mail.text).not.toContain('application d’authentification');

    // Première connexion : mot de passe accepté, puis code envoyé par e-mail
    // (pas d'application d'authentification pour un membre).
    send.mockClear();
    await client(app).post('/api/auth/login').send({ email, password: chosen }).expect(200, { next: 'email_code' });
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].to).toBe(email);
    const list = await owner.get('/api/admin/accounts').expect(200);
    expect(list.body.find((a: { id: string }) => a.id === res.body.id).status).toBe('ACTIVE');
  });

  it('bloquer déconnecte tout de suite et empêche la connexion', async () => {
    const { api, admin } = await member(['requests']);
    await api.get('/api/admin/requests').expect(200);
    await owner.post(`/api/admin/accounts/${admin.id}/disable`).expect(201);
    await api.get('/api/admin/requests').expect(401);
    const after = await prisma.admin.findUniqueOrThrow({ where: { id: admin.id } });
    expect(after.disabledAt).not.toBeNull();
    await owner.post(`/api/admin/accounts/${admin.id}/enable`).expect(201);
    expect((await prisma.admin.findUniqueOrThrow({ where: { id: admin.id } })).disabledAt).toBeNull();
  });

  it('le propriétaire ne peut ni se bloquer ni se supprimer', async () => {
    await owner.post(`/api/admin/accounts/${ownerId}/disable`).expect(400);
    await owner.delete(`/api/admin/accounts/${ownerId}`).expect(400);
    const { admin } = await member([]);
    await owner.delete(`/api/admin/accounts/${admin.id}`).expect(204);
    const journal = await owner.get('/api/admin/audit-logs?limit=1').expect(200);
    expect(journal.body.items[0]).toMatchObject({ action: 'admin.account.deleted', details: { email: admin.email } });
  });
});
