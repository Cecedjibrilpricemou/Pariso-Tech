import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import type { MockInstance } from 'vitest';
import { MailerService } from '../src/notifications/mailer.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  client,
  createTestApp,
  deleteAdmin,
  signedInAdmin,
} from './helpers.js';

/** Jeton du lien « Répondre en ligne » trouvé dans le texte d'un e-mail. */
const tokenIn = (text: string) =>
  /\/conversation\/([A-Za-z0-9_-]{43})/.exec(text)?.[1] ?? '';

describe('Messages « Écrivez-nous » et réponses par e-mail (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let owner: ReturnType<typeof client>;
  let visitor: ReturnType<typeof client>;
  const adminIds: string[] = [];
  let send: MockInstance<MailerService['send']>;

  const message = {
    fullName: 'Aïssatou Diallo',
    email: 'Aissatou@Exemple.gn',
    phone: '+224620000000',
    subject: 'PROJECT',
    message: 'Nous voulons une application de suivi des stocks.',
    locale: 'fr',
  };

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    await prisma.$transaction([
      prisma.reply.deleteMany(),
      prisma.contactMessage.deleteMany(),
    ]);
    const signedIn = await signedInAdmin(app, prisma);
    owner = signedIn.api;
    adminIds.push(signedIn.admin.id);
    visitor = client(app);
    // Envoi factice qui réussit tout de suite (le transport de test ne rend pas toujours la main).
    send = vi.spyOn(app.get(MailerService), 'send').mockResolvedValue();
  });

  afterEach(() => {
    send.mockClear();
  });

  afterAll(async () => {
    await prisma.$transaction([
      prisma.reply.deleteMany(),
      prisma.contactMessage.deleteMany(),
    ]);
    for (const id of adminIds) await deleteAdmin(prisma, id);
    await app.close();
  });

  it('enregistre le message, alerte l’équipe et envoie un accusé de réception', async () => {
    await visitor.post('/api/public/messages').send(message).expect(201);

    const saved = await prisma.contactMessage.findFirstOrThrow({
      where: { email: 'aissatou@exemple.gn' },
    });
    expect(saved).toMatchObject({ status: 'NEW', subject: 'PROJECT' });

    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    const alert = send.mock.calls.find(
      (c) => c[0].to === 'alertes@pariso.test',
    )![0];
    // Répondre au mail d'alerte écrit directement à l'internaute.
    expect(alert.replyTo).toBe('aissatou@exemple.gn');
    expect(alert.text).toContain('application de suivi des stocks');
    const ack = send.mock.calls.find(
      (c) => c[0].to === 'aissatou@exemple.gn',
    )![0];
    expect(ack.subject).toContain('bien reçu');
    await vi.waitFor(async () =>
      expect(
        (
          await prisma.contactMessage.findUniqueOrThrow({
            where: { id: saved.id },
          })
        ).acknowledgedAt,
      ).not.toBeNull(),
    );
  });

  it('un seul accusé de réception par heure pour une même adresse', async () => {
    await visitor
      .post('/api/public/messages')
      .send({ ...message, message: 'Un second message, avec une précision.' })
      .expect(201);
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 100));
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]![0].to).toBe('alertes@pariso.test');
  });

  it('refuse un message invalide et ignore les robots', async () => {
    await visitor
      .post('/api/public/messages')
      .send({ ...message, message: 'court' })
      .expect(400);
    await visitor
      .post('/api/public/messages')
      .send({ ...message, subject: 'INCONNU' })
      .expect(400);
    const before = await prisma.contactMessage.count();
    await visitor
      .post('/api/public/messages')
      .send({ ...message, website: 'https://spam.example' })
      .expect(201);
    expect(await prisma.contactMessage.count()).toBe(before);
  });

  describe('boîte du back office et conversation', () => {
    let id: string;
    let token: string;

    it('liste les messages à lire ; ouvrir un message le marque comme lu', async () => {
      const list = await owner.get('/api/admin/messages').expect(200);
      expect(list.body.total).toBe(2);
      expect(list.body.unread).toBe(2);
      expect(list.body.items[0]).not.toHaveProperty('replyTokenHash');
      id = list.body.items.at(-1).id;

      const detail = await owner.get(`/api/admin/messages/${id}`).expect(200);
      expect(detail.body.status).toBe('READ');
      expect(
        (await owner.get('/api/admin/messages/unread').expect(200)).body,
      ).toEqual({
        count: 1,
      });
    });

    it('répond par e-mail avec un lien de réponse valable 30 jours', async () => {
      const res = await owner
        .post(`/api/admin/messages/${id}/replies`)
        .send({ content: 'Merci ! Quand pouvons-nous en parler ?' })
        .expect(201);
      expect(res.body.author).toBe('TEAM');

      expect(send).toHaveBeenCalledTimes(1);
      const mail = send.mock.calls[0]![0];
      expect(mail.to).toBe('aissatou@exemple.gn');
      expect(mail.text).toContain('Quand pouvons-nous en parler ?');
      token = tokenIn(mail.text);
      expect(token).toHaveLength(43);

      const saved = await prisma.contactMessage.findUniqueOrThrow({
        where: { id },
      });
      expect(saved.status).toBe('ANSWERED');
      expect(saved.replyTokenHash).not.toContain(token);
      expect(saved.replyTokenExpiresAt!.getTime()).toBeGreaterThan(
        Date.now() + 29 * 86_400_000,
      );
      expect(
        await prisma.auditLog.count({
          where: { action: 'message.reply', entityId: id },
        }),
      ).toBe(1);
    });

    it('l’internaute lit l’échange et répond depuis son lien', async () => {
      const view = await visitor
        .get(`/api/public/conversations/${token}`)
        .expect(200);
      expect(view.body).toMatchObject({
        kind: 'message',
        topic: 'PROJECT',
        original: message.message,
      });
      expect(view.body.replies).toEqual([
        expect.objectContaining({
          author: 'TEAM',
          content: 'Merci ! Quand pouvons-nous en parler ?',
        }),
      ]);
      // Rien sur l'équipe : ni adresse, ni identifiant.
      expect(JSON.stringify(view.body)).not.toContain('@pariso.test');

      await visitor
        .post(`/api/public/conversations/${token}/replies`)
        .send({ content: 'Jeudi à 10 h, c’est possible ?' })
        .expect(201);
      expect(
        (await prisma.contactMessage.findUniqueOrThrow({ where: { id } }))
          .status,
      ).toBe('NEW');
      await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
      expect(send.mock.calls[0]![0]).toMatchObject({
        to: 'alertes@pariso.test',
        replyTo: 'aissatou@exemple.gn',
      });
    });

    it('une nouvelle réponse remplace le lien ; un lien expiré ne marche plus', async () => {
      await owner
        .post(`/api/admin/messages/${id}/replies`)
        .send({ content: 'Parfait, à jeudi.' })
        .expect(201);
      const newToken = tokenIn(send.mock.calls[0]![0].text);
      await visitor.get(`/api/public/conversations/${token}`).expect(404);
      const view = await visitor
        .get(`/api/public/conversations/${newToken}`)
        .expect(200);
      expect(
        view.body.replies.map((r: { author: string }) => r.author),
      ).toEqual(['TEAM', 'VISITOR', 'TEAM']);

      await prisma.contactMessage.update({
        where: { id },
        data: { replyTokenExpiresAt: new Date(Date.now() - 1000) },
      });
      await visitor.get(`/api/public/conversations/${newToken}`).expect(404);
      await visitor
        .post(`/api/public/conversations/${newToken}/replies`)
        .send({ content: 'Encore là ?' })
        .expect(404);
      await visitor.get('/api/public/conversations/pas-un-jeton').expect(404);
    });

    it('si l’e-mail ne part pas, la réponse n’est pas enregistrée', async () => {
      send.mockRejectedValueOnce(new Error('SMTP indisponible'));
      const before = await prisma.reply.count({ where: { messageId: id } });
      await owner
        .post(`/api/admin/messages/${id}/replies`)
        .send({ content: 'Ce message ne partira pas.' })
        .expect(503);
      expect(await prisma.reply.count({ where: { messageId: id } })).toBe(
        before,
      );
    });

    it('archive par défaut ; seul le propriétaire supprime pour de bon', async () => {
      await owner
        .patch(`/api/admin/messages/${id}/status`)
        .send({ status: 'ARCHIVED' })
        .expect(200);
      const list = await owner.get('/api/admin/messages').expect(200);
      expect(list.body.items.map((m: { id: string }) => m.id)).not.toContain(
        id,
      );
      const archived = await owner
        .get('/api/admin/messages?status=ARCHIVED')
        .expect(200);
      expect(archived.body.items.map((m: { id: string }) => m.id)).toContain(
        id,
      );

      const member = await signedInAdmin(app, prisma, {
        role: 'MEMBER',
        permissions: ['messages'],
      });
      adminIds.push(member.admin.id);
      await member.api.get('/api/admin/messages').expect(200);
      await member.api.delete(`/api/admin/messages/${id}`).expect(403);

      const other = await signedInAdmin(app, prisma, {
        role: 'MEMBER',
        permissions: ['requests'],
      });
      adminIds.push(other.admin.id);
      await other.api.get('/api/admin/messages').expect(403);

      await owner.delete(`/api/admin/messages/${id}`).expect(204);
      expect(await prisma.reply.count({ where: { messageId: id } })).toBe(0);
      expect(
        await prisma.auditLog.count({
          where: { action: 'message.delete', entityId: id },
        }),
      ).toBe(1);
    });
  });

  describe('répondre à une demande', () => {
    it('par e-mail : la demande passe en cours et l’internaute peut répondre', async () => {
      const request = await prisma.request.create({
        data: {
          type: 'QUOTE',
          fullName: 'Mamadou Bah',
          email: 'mamadou@exemple.gn',
          channel: 'EMAIL',
          message: 'Devis pour un site vitrine.',
          locale: 'en',
        },
      });
      await owner
        .post(`/api/admin/requests/${request.id}/replies`)
        .send({ content: 'Here is our quote.' })
        .expect(201);
      const mail = send.mock.calls[0]![0];
      expect(mail.subject).toBe('Pariso Tech: reply to your request');
      expect(mail.text).toContain('/en/conversation/');
      const token = tokenIn(mail.text);
      expect(
        (await prisma.request.findUniqueOrThrow({ where: { id: request.id } }))
          .status,
      ).toBe('IN_PROGRESS');

      const view = await visitor
        .get(`/api/public/conversations/${token}`)
        .expect(200);
      expect(view.body).toMatchObject({ kind: 'request', topic: 'QUOTE' });

      await visitor
        .post(`/api/public/conversations/${token}/replies`)
        .send({ content: 'Thank you, it works for us.' })
        .expect(201);
      expect(
        (await prisma.request.findUniqueOrThrow({ where: { id: request.id } }))
          .unreadReply,
      ).toBe(true);

      const detail = await owner
        .get(`/api/admin/requests/${request.id}`)
        .expect(200);
      expect(detail.body.replies).toHaveLength(2);
      expect(detail.body).not.toHaveProperty('replyTokenHash');
      expect(
        (await prisma.request.findUniqueOrThrow({ where: { id: request.id } }))
          .unreadReply,
      ).toBe(false);

      await prisma.request.delete({ where: { id: request.id } });
    });

    it('sans adresse e-mail, la réponse est refusée', async () => {
      const request = await prisma.request.create({
        data: {
          type: 'DEMO',
          fullName: 'Fatou Camara',
          phone: '+224621000000',
          channel: 'WHATSAPP',
        },
      });
      await owner
        .post(`/api/admin/requests/${request.id}/replies`)
        .send({ content: 'Bonjour' })
        .expect(400);
      expect(send).not.toHaveBeenCalled();
      await prisma.request.delete({ where: { id: request.id } });
    });
  });
});
