import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import type { MockInstance } from 'vitest';
import { TurnstileService } from '../src/common/anti-spam/turnstile.service.js';
import { MailerService } from '../src/notifications/mailer.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  client,
  createTestApp,
  deleteAdmin,
  signedInAdmin,
} from './helpers.js';

const PDF = Buffer.from('%PDF-1.7\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF');

/** Date de demain au format AAAA-MM-JJ (UTC). */
const tomorrow = () =>
  new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

describe('Demandes, créneaux et statistiques (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let api: ReturnType<typeof client>;
  let visitor: ReturnType<typeof client>;
  let adminId: string;
  let send: MockInstance<MailerService['send']>;
  let serviceId: string;
  let productId: string;
  let hiddenProductId: string;
  let jobOfferId: string;

  const submit = (body: object) =>
    visitor.post('/api/public/requests').send(body);

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    await prisma.$transaction([
      prisma.appointment.deleteMany(),
      prisma.requestNote.deleteMany(),
      prisma.request.deleteMany(),
      prisma.demoSlot.deleteMany(),
      prisma.pageView.deleteMany(),
      prisma.media.deleteMany({ where: { isPrivate: true } }),
      prisma.service.deleteMany(),
      prisma.productScreenshot.deleteMany(),
      prisma.product.deleteMany(),
      prisma.jobOffer.deleteMany(),
    ]);
    const [service, product, hidden, job] = await Promise.all([
      prisma.service.create({
        data: {
          slug: 'dev-web',
          title: { fr: 'Développement web', en: 'Web development' },
          description: { fr: 'd' },
        },
      }),
      prisma.product.create({
        data: {
          slug: 'keneya',
          kind: 'APPLICATION',
          name: 'Keneya',
          tagline: { fr: 't' },
          description: { fr: 'd' },
        },
      }),
      prisma.product.create({
        data: {
          slug: 'cache',
          kind: 'APPLICATION',
          name: 'Caché',
          tagline: { fr: 't' },
          description: { fr: 'd' },
          isVisible: false,
        },
      }),
      prisma.jobOffer.create({
        data: {
          slug: 'dev-vue',
          title: { fr: 'Développeur Vue' },
          description: { fr: 'd' },
        },
      }),
    ]);
    serviceId = service.id;
    productId = product.id;
    hiddenProductId = hidden.id;
    jobOfferId = job.id;

    const signedIn = await signedInAdmin(app, prisma);
    api = signedIn.api;
    adminId = signedIn.admin.id;
    visitor = client(app);
    send = vi.spyOn(app.get(MailerService), 'send');
  });

  afterEach(() => send.mockClear());

  afterAll(async () => {
    await deleteAdmin(prisma, adminId);
    await app.close();
  });

  it('donne au formulaire les listes à proposer, sans les éléments masqués', async () => {
    const res = await visitor
      .get('/api/public/request-options?locale=en')
      .expect(200);
    expect(res.body.products).toEqual([
      { id: productId, slug: 'keneya', name: 'Keneya', kind: 'APPLICATION' },
    ]);
    expect(res.body.services).toEqual([
      { id: serviceId, slug: 'dev-web', title: 'Web development' },
    ]);
    expect(res.body.jobs).toEqual([
      { id: jobOfferId, slug: 'dev-vue', title: 'Développeur Vue' },
    ]);
  });

  describe('démo avec réservation de créneau', () => {
    let slots: { id: string; startsAt: string }[];
    let requestId: string;

    it("l'administrateur ouvre des créneaux sur une plage horaire", async () => {
      const res = await api
        .post('/api/admin/demo-slots/day')
        .send({
          date: tomorrow(),
          from: '09:00',
          to: '11:00',
          durationMinutes: 30,
        })
        .expect(201);
      expect(res.body).toEqual({ created: 4, skipped: 0 });

      const again = await api
        .post('/api/admin/demo-slots/day')
        .send({
          date: tomorrow(),
          from: '09:00',
          to: '10:00',
          durationMinutes: 30,
        })
        .expect(201);
      expect(again.body).toEqual({ created: 0, skipped: 2 });

      slots = (await visitor.get('/api/public/demo-slots').expect(200)).body;
      expect(slots).toHaveLength(4);
    });

    it('réserve un créneau, envoie l’alerte et la confirmation', async () => {
      const res = await submit({
        type: 'DEMO',
        fullName: '<b>Awa</b> Camara',
        companyName: 'École Horizon',
        channel: 'EMAIL',
        email: 'Awa@Exemple.com',
        productId,
        slotId: slots[0].id,
        locale: 'en',
        answers: { organizationSize: '11-50' },
      }).expect(201);
      expect(res.body.status).toBe('received');
      expect(res.body.reference).toMatch(/^[0-9A-F]{8}$/);
      expect(res.body.appointment.startsAt).toBe(slots[0].startsAt);

      const saved = await prisma.request.findFirstOrThrow({
        where: { type: 'DEMO' },
      });
      requestId = saved.id;
      expect(saved.email).toBe('awa@exemple.com');

      await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2));
      const [alert, confirmation] = send.mock.calls.map((call) => call[0]);
      expect(alert.to).toBe('alertes@pariso.test');
      expect(alert.subject).toContain('Démo');
      expect(alert.html).toContain('&lt;b&gt;Awa&lt;/b&gt;'); // HTML échappé
      expect(alert.html).not.toContain('<b>Awa</b>');
      expect(alert.replyTo).toBe('awa@exemple.com');
      expect(confirmation.to).toBe('awa@exemple.com');
      expect(confirmation.subject).toMatch(/demo request was received/); // langue de l'internaute

      const free = (await visitor.get('/api/public/demo-slots').expect(200))
        .body;
      expect(free.map((s: { id: string }) => s.id)).not.toContain(slots[0].id);
    });

    it('refuse un créneau déjà pris', async () => {
      const res = await submit({
        type: 'DEMO',
        fullName: 'Moussa',
        channel: 'WHATSAPP',
        phone: '+224620000000',
        slotId: slots[0].id,
      }).expect(409);
      expect(res.body.message).toMatch(/vient d’être réservé/);
    });

    it("protège un créneau réservé et le libère à l'annulation de la démo", async () => {
      await api.delete(`/api/admin/demo-slots/${slots[0].id}`).expect(409);
      await api
        .patch(`/api/admin/requests/${requestId}/appointment`)
        .send({ status: 'CANCELLED' })
        .expect(204);
      const free = (await visitor.get('/api/public/demo-slots').expect(200))
        .body;
      expect(free.map((s: { id: string }) => s.id)).toContain(slots[0].id);
      await api
        .patch(`/api/admin/requests/${requestId}/appointment`)
        .send({ status: 'DONE' })
        .expect(404);
      await api.delete(`/api/admin/demo-slots/${slots[3].id}`).expect(204);
    });
  });

  describe('règles du formulaire', () => {
    it('exige le contact du canal choisi', async () => {
      await submit({ type: 'DEMO', fullName: 'A', channel: 'WHATSAPP' }).expect(
        400,
      );
      await submit({ type: 'DEMO', fullName: 'A', channel: 'EMAIL' }).expect(
        400,
      );
      await submit({
        type: 'DEMO',
        fullName: 'A',
        channel: 'WHATSAPP',
        phone: '620 00 00 00',
      }).expect(400);
    });

    it('pose les questions propres au type de demande', async () => {
      const base = {
        type: 'QUOTE',
        fullName: 'Fatou',
        channel: 'WHATSAPP',
        phone: '+224621000000',
      };
      await submit({ ...base, message: 'Un site vitrine' }).expect(400); // projectType manquant
      await submit({
        ...base,
        message: 'x',
        answers: { projectType: 'site_web', inconnu: 1 },
      }).expect(400);
      await submit({ ...base, answers: { projectType: 'site_web' } }).expect(
        400,
      ); // message manquant
      await submit({
        ...base,
        message: 'Un site vitrine bilingue',
        serviceId,
        answers: {
          projectType: 'site_web',
          budget: '20 à 50 millions GNF',
          deadline: '1_3_mois',
        },
      }).expect(201);
    });

    it('vérifie la cohérence des choix', async () => {
      const support = {
        type: 'SUPPORT',
        fullName: 'B',
        channel: 'EMAIL',
        email: 'b@exemple.com',
        message: 'Bug',
        answers: { urgency: 'haute' },
      };
      await submit(support).expect(400); // application manquante
      await submit({ ...support, productId: hiddenProductId }).expect(400); // application masquée
      await submit({ ...support, productId }).expect(201);
      await submit({
        type: 'QUOTE',
        fullName: 'C',
        channel: 'EMAIL',
        email: 'c@exemple.com',
        message: 'x',
        answers: { projectType: 'autre' },
        slotId: '0195f1a0-0000-7000-8000-000000000000',
      }).expect(400);
    });

    it('fait semblant de réussir quand le champ piège est rempli', async () => {
      const before = await prisma.request.count();
      await submit({
        type: 'DEMO',
        fullName: 'Robot',
        channel: 'EMAIL',
        email: 'r@spam.com',
        website: 'http://spam.example',
      }).expect(201);
      expect(await prisma.request.count()).toBe(before);
      // L'alerte du test précédent part en arrière-plan et peut arriver ici :
      // seul compte qu'aucun e-mail ne parle du robot.
      const robot = send.mock.calls.filter(([mail]) =>
        JSON.stringify(mail).includes('Robot'),
      );
      expect(robot).toHaveLength(0);
    });

    it('refuse une demande si la vérification anti-robot échoue', async () => {
      vi.spyOn(app.get(TurnstileService), 'verify').mockResolvedValueOnce(
        false,
      );
      await submit({
        type: 'DEMO',
        fullName: 'A',
        channel: 'EMAIL',
        email: 'a@exemple.com',
      }).expect(403);
    });
  });

  describe('candidatures', () => {
    it('reçoit un CV en PDF, téléchargeable depuis le back office seulement', async () => {
      const res = await visitor
        .post('/api/public/requests')
        .field(
          'payload',
          JSON.stringify({
            type: 'APPLICATION',
            fullName: 'Ibrahima',
            channel: 'EMAIL',
            email: 'ibrahima@exemple.com',
            jobOfferId,
          }),
        )
        .attach('cv', PDF, {
          filename: 'cv.pdf',
          contentType: 'application/pdf',
        })
        .expect(201);
      expect(res.body.status).toBe('received');

      const saved = await prisma.request.findFirstOrThrow({
        where: { type: 'APPLICATION' },
        include: { attachment: true },
      });
      expect(saved.attachment?.isPrivate).toBe(true);
      await visitor
        .get(`/api/uploads/${saved.attachment!.fileName}`)
        .expect(404);

      const file = await api
        .get(`/api/admin/requests/${saved.id}/attachment`)
        .buffer(true)
        .expect(200);
      expect(file.headers['content-disposition']).toContain('cv.pdf');
      expect(Buffer.from(file.body).subarray(0, 5).toString()).toBe('%PDF-');
      await visitor
        .get(`/api/admin/requests/${saved.id}/attachment`)
        .expect(401);
    });

    it('refuse un faux PDF et exige un CV ou un lien', async () => {
      await visitor
        .post('/api/public/requests')
        .field(
          'payload',
          JSON.stringify({
            type: 'APPLICATION',
            fullName: 'X',
            channel: 'EMAIL',
            email: 'x@exemple.com',
          }),
        )
        .attach('cv', Buffer.from('MZ exécutable'), {
          filename: 'cv.pdf',
          contentType: 'application/pdf',
        })
        .expect(400);
      await submit({
        type: 'APPLICATION',
        fullName: 'X',
        channel: 'EMAIL',
        email: 'x@exemple.com',
      }).expect(400);
      await submit({
        type: 'APPLICATION',
        fullName: 'X',
        channel: 'EMAIL',
        email: 'x@exemple.com',
        answers: { linkedinUrl: 'https://linkedin.com/in/x' },
      }).expect(201);
      await visitor
        .post('/api/public/requests')
        .field('payload', '{pas du json')
        .expect(400);
    });
  });

  describe('suivi dans le back office', () => {
    it('filtre, recherche, change le statut et ajoute des notes', async () => {
      const quotes = await api
        .get('/api/admin/requests?type=QUOTE')
        .expect(200);
      expect(quotes.body.total).toBe(1);
      const found = await api.get('/api/admin/requests?q=fatou').expect(200);
      expect(found.body.items[0].fullName).toBe('Fatou');
      const id = found.body.items[0].id;

      // La référence donnée au visiteur suffit à retrouver sa demande.
      const { reference } = found.body.items[0];
      expect(reference).toMatch(/^[0-9A-F]{8}$/);
      const byReference = await api
        .get(`/api/admin/requests?q=${reference.toLowerCase()}`)
        .expect(200);
      expect(byReference.body.items.map((r: { id: string }) => r.id)).toEqual([
        id,
      ]);

      await api
        .patch(`/api/admin/requests/${id}/status`)
        .send({ status: 'QUOTE_SENT' })
        .expect(200);
      await api
        .patch(`/api/admin/requests/${id}/status`)
        .send({ status: 'ARCHIVED' })
        .expect(400);
      const note = await api
        .post(`/api/admin/requests/${id}/notes`)
        .send({ content: 'Devis envoyé par WhatsApp.' })
        .expect(201);

      const detail = await api.get(`/api/admin/requests/${id}`).expect(200);
      expect(detail.body.status).toBe('QUOTE_SENT');
      expect(detail.body.notes).toHaveLength(1);
      expect(detail.body.contact.whatsapp).toBe('https://wa.me/224621000000');
      expect(detail.body.answers.projectType).toBe('site_web');

      await api
        .delete(`/api/admin/requests/${id}/notes/${note.body.id}`)
        .expect(204);
      await api
        .patch(`/api/admin/requests/${id}/status`)
        .send({ status: 'WON' })
        .expect(200);
    });
  });

  describe('statistiques', () => {
    it('compte les pages vues sans les robots, et calcule le tableau de bord', async () => {
      for (let i = 0; i < 3; i++) {
        await visitor
          .post('/api/public/analytics/pageview')
          .set('User-Agent', 'Mozilla/5.0')
          .send({ path: '/', locale: 'fr' })
          .expect(204);
      }
      await visitor
        .post('/api/public/analytics/pageview')
        .set('User-Agent', 'Mozilla/5.0')
        .send({ path: '/applications/keneya/', locale: 'en' })
        .expect(204);
      await visitor
        .post('/api/public/analytics/pageview')
        .set('User-Agent', 'Googlebot/2.1')
        .send({ path: '/', locale: 'fr' })
        .expect(204);
      await visitor
        .post('/api/public/analytics/pageview')
        .set('User-Agent', 'Mozilla/5.0')
        .send({ path: 'javascript:alert(1)', locale: 'fr' })
        .expect(400);

      // Visites de la période précédente (7 jours avant les 7 derniers jours).
      const tenDaysAgo = new Date(
        `${new Date(Date.now() - 10 * 86_400_000).toISOString().slice(0, 10)}T00:00:00Z`,
      );
      await prisma.pageView.create({
        data: { day: tenDaysAgo, path: '/', locale: 'fr', views: 5 },
      });

      await visitor.get('/api/admin/analytics/summary').expect(401);
      const summary = await api
        .get('/api/admin/analytics/summary?days=7')
        .expect(200);
      expect(summary.body.visits.total).toBe(4);
      expect(summary.body.previous.visits).toBe(5);
      expect(summary.body.previous.requests).toBe(0);
      expect(summary.body.visits.byDay).toHaveLength(7);
      expect(summary.body.visits.topPages[0]).toEqual({ path: '/', views: 3 });
      expect(summary.body.visits.topPages[1].path).toBe('/applications/keneya');
      expect(summary.body.requests.byType.QUOTE).toBe(1);
      expect(summary.body.requests.won).toBe(1);
      expect(summary.body.requests.winRate).toBe(100);
      expect(summary.body.requests.byService[0]).toMatchObject({
        title: 'Sans service',
      });
      expect(
        summary.body.requests.byService.some(
          (s: { title: string }) => s.title === 'Développement web',
        ),
      ).toBe(true);

      // Demandes et gagnées jour par jour, sur toute la période.
      const byDay = summary.body.requests.byDay as {
        day: string;
        count: number;
        won: number;
      }[];
      expect(byDay).toHaveLength(7);
      expect(byDay.reduce((n, d) => n + d.count, 0)).toBe(
        summary.body.requests.total,
      );
      expect(byDay.reduce((n, d) => n + d.won, 0)).toBe(1);
    });

    it('délai de la première réponse : médiane des réponses envoyées depuis le back office', async () => {
      const at = (minutesAgo: number) =>
        new Date(Date.now() - minutesAgo * 60_000);
      // Une demande à laquelle personne n'a répondu ne compte pas.
      await prisma.request.create({
        data: {
          type: 'QUOTE',
          fullName: 'Sans réponse',
          channel: 'EMAIL',
          email: 'a@exemple.test',
          createdAt: at(600),
        },
      });
      const before = await api
        .get('/api/admin/analytics/summary?days=7')
        .expect(200);
      const answeredBefore: number =
        before.body.requests.firstResponse.answered;

      for (const [created, replied] of [
        [600, 480],
        [300, 290],
      ]) {
        await prisma.request.create({
          data: {
            type: 'QUOTE',
            fullName: 'Avec réponse',
            channel: 'EMAIL',
            email: 'b@exemple.test',
            createdAt: at(created),
            replies: {
              create: [
                // Le message de l'internaute ne compte pas : seule la réponse de l'équipe.
                {
                  author: 'VISITOR',
                  content: 'Bonjour',
                  createdAt: at(created - 1),
                },
                { author: 'TEAM', content: 'Réponse', createdAt: at(replied) },
                {
                  author: 'TEAM',
                  content: 'Relance',
                  createdAt: at(replied - 60),
                },
              ],
            },
          },
        });
      }
      const summary = await api
        .get('/api/admin/analytics/summary?days=7')
        .expect(200);
      const first = summary.body.requests.firstResponse;
      expect(first.answered).toBe(answeredBefore + 2);
      expect(typeof first.medianMinutes).toBe('number');
      expect(first.trend).toHaveLength(7);
      expect(
        first.trend.some((t: { minutes: number | null }) => t.minutes !== null),
      ).toBe(true);

      // 30 jours : une tranche par semaine.
      const month = await api
        .get('/api/admin/analytics/summary?days=30')
        .expect(200);
      expect(month.body.requests.firstResponse.trend).toHaveLength(5);
    });
  });
});
