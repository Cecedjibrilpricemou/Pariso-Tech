import type { INestApplication } from '@nestjs/common';
import sharp from 'sharp';
import type { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  client,
  createTestApp,
  deleteAdmin,
  signedInAdmin,
} from './helpers.js';

const HOME_KEYS = [
  'hero',
  'key_figures',
  'products',
  'services',
  'process',
  'projects',
  'team',
  'testimonials',
  'reviews',
  'partners',
  'values',
  'posts',
  'faq',
];

/** Image PNG de test, aux dimensions voulues. */
const png = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: '#0b1d3a' } })
    .png()
    .toBuffer();

describe('Contenus et médias (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let api: ReturnType<typeof client>;
  let visitor: ReturnType<typeof client>;
  let adminId: string;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());

    // Base de test dédiée : on repart de contenus vides à chaque exécution.
    await prisma.$transaction([
      prisma.productScreenshot.deleteMany(),
      prisma.projectImage.deleteMany(),
      prisma.product.deleteMany(),
      prisma.project.deleteMany(),
      prisma.partner.deleteMany(),
      prisma.testimonial.deleteMany(),
      prisma.post.deleteMany(),
      prisma.media.deleteMany(),
      prisma.service.deleteMany(),
      prisma.keyFigure.deleteMany(),
      prisma.companyValue.deleteMany(),
      prisma.faq.deleteMany(),
      prisma.review.deleteMany(),
      prisma.jobOffer.deleteMany(),
      prisma.setting.deleteMany(),
      prisma.homeSection.deleteMany(),
      prisma.homeSection.createMany({
        data: HOME_KEYS.map((key, position) => ({ key, position })),
      }),
    ]);

    const signedIn = await signedInAdmin(app, prisma);
    api = signedIn.api;
    adminId = signedIn.admin.id;
    visitor = client(app);
  });

  afterAll(async () => {
    await deleteAdmin(prisma, adminId);
    await app.close();
  });

  it('réserve les routes d’administration à une session admin', async () => {
    await visitor.get('/api/admin/services').expect(401);
    await visitor.post('/api/admin/media').expect(401);
    await visitor.get('/api/public/home').expect(200);
  });

  describe('collections (exemple : services)', () => {
    let a: { id: string };
    let b: { id: string };

    it('crée avec un slug dérivé du titre et place en dernier', async () => {
      const resA = await api
        .post('/api/admin/services')
        .send({
          title: { fr: 'Développement web', en: 'Web development' },
          description: { fr: 'Sites et plateformes' },
        })
        .expect(201);
      a = resA.body;
      expect(resA.body.slug).toBe('developpement-web');
      expect(resA.body.position).toBe(0);
      expect(resA.body.isVisible).toBe(true);

      const resB = await api
        .post('/api/admin/services')
        .send({
          title: { fr: 'Applications mobiles' },
          description: { fr: 'iOS et Android' },
          icon: 'smartphone',
        })
        .expect(201);
      b = resB.body;
      expect(resB.body.position).toBe(1);
    });

    it('refuse un formulaire invalide ou un slug déjà pris', async () => {
      await api
        .post('/api/admin/services')
        .send({ title: { en: 'Only english' }, description: { fr: 'x' } })
        .expect(400);
      await api
        .post('/api/admin/services')
        .send({ title: { fr: 'X' }, description: { fr: 'x' }, position: 99 })
        .expect(400);
      await api
        .post('/api/admin/services')
        .send({
          title: { fr: 'Autre' },
          description: { fr: 'x' },
          slug: 'Pas Un Slug',
        })
        .expect(400);
      const dup = await api
        .post('/api/admin/services')
        .send({
          title: { fr: 'Copie' },
          description: { fr: 'x' },
          slug: 'developpement-web',
        })
        .expect(409);
      expect(dup.body.message).toBe('Cette valeur existe déjà.');
    });

    it("change l'ordre d'affichage, seulement avec la liste complète", async () => {
      await api
        .put('/api/admin/services/order')
        .send({ ids: [b.id, a.id] })
        .expect(204);
      const list = await api.get('/api/admin/services').expect(200);
      expect(list.body.map((s: { id: string }) => s.id)).toEqual([b.id, a.id]);

      await api
        .put('/api/admin/services/order')
        .send({ ids: [a.id] })
        .expect(400);
    });

    it('masque un élément : absent du site, présent dans le back office', async () => {
      await api
        .patch(`/api/admin/services/${a.id}`)
        .send({ isVisible: false })
        .expect(200);
      const home = await visitor.get('/api/public/home').expect(200);
      expect(home.body.services.map((s: { slug: string }) => s.slug)).toEqual([
        'applications-mobiles',
      ]);
      const admin = await api.get('/api/admin/services').expect(200);
      expect(admin.body).toHaveLength(2);
    });

    it('supprime un élément', async () => {
      await api.delete(`/api/admin/services/${b.id}`).expect(204);
      await api.get(`/api/admin/services/${b.id}`).expect(404);
      await api.delete(`/api/admin/services/${b.id}`).expect(404);
    });

    it('inscrit les modifications au journal', async () => {
      const actions = await prisma.auditLog.findMany({
        where: { adminId, entity: 'service' },
        select: { action: true },
      });
      expect(actions.map((x) => x.action)).toEqual(
        expect.arrayContaining([
          'service.create',
          'service.reorder',
          'service.update',
          'service.delete',
        ]),
      );
    });
  });

  describe('médias', () => {
    it('convertit une image en WebP en trois largeurs', async () => {
      const res = await api
        .post('/api/admin/media')
        .attach('file', await png(2000, 1000), 'photo.png')
        .expect(201);
      expect(res.body.mimeType).toBe('image/webp');
      expect(res.body.variants.map((v: { width: number }) => v.width)).toEqual([
        480, 960, 1600,
      ]);
      expect(res.body.variants[2].height).toBe(800);

      const file = await visitor
        .get(`/api/uploads/${res.body.variants[0].file}`)
        .expect(200);
      expect(file.headers['content-type']).toBe('image/webp');
      expect(file.headers['cache-control']).toContain('immutable');
    });

    it("n'agrandit jamais une petite image", async () => {
      const res = await api
        .post('/api/admin/media')
        .attach('file', await png(300, 300), 'logo.png')
        .expect(201);
      expect(res.body.variants.map((v: { width: number }) => v.width)).toEqual([
        300,
      ]);
    });

    it('convertit un SVG en image, sans script possible', async () => {
      const svg = Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><script>alert(1)</script><rect width="200" height="100" fill="#F28C28"/></svg>',
      );
      const res = await api
        .post('/api/admin/media')
        .attach('file', svg, {
          filename: 'logo.svg',
          contentType: 'image/svg+xml',
        })
        .expect(201);
      expect(res.body.variants[0].file).toMatch(/\.webp$/);
    });

    it('refuse un format non accepté ou un faux fichier image', async () => {
      await api
        .post('/api/admin/media')
        .attach('file', Buffer.from('%PDF-1.7'), {
          filename: 'cv.pdf',
          contentType: 'application/pdf',
        })
        .expect(400);
      const fake = await api
        .post('/api/admin/media')
        .attach('file', Buffer.from('ceci n’est pas une image'), {
          filename: 'x.png',
          contentType: 'image/png',
        })
        .expect(400);
      expect(fake.body.message).toMatch(/illisible/);
      await api.post('/api/admin/media').expect(400);
    });

    it('supprime une image et ses fichiers', async () => {
      const res = await api
        .post('/api/admin/media')
        .attach('file', await png(600, 400), 'x.png')
        .expect(201);
      await api.delete(`/api/admin/media/${res.body.id}`).expect(204);
      await visitor
        .get(`/api/uploads/${res.body.variants[0].file}`)
        .expect(404);
    });
  });

  it('gère une application avec logo et captures ordonnées, et sa fiche publique', async () => {
    const [logo, shot1, shot2, phone] = await Promise.all(
      [400, 1200, 1300, 390].map(
        async (w) =>
          (
            await api
              .post('/api/admin/media')
              .attach('file', await png(w, 600), 'i.png')
          ).body,
      ),
    );

    const created = await api
      .post('/api/admin/products')
      .send({
        kind: 'PLATFORM',
        name: 'Afrika School',
        tagline: {
          fr: 'La gestion scolaire simplifiée',
          en: 'School management made simple',
        },
        description: { fr: 'Description complète.' },
        logoId: logo.id,
        mobilePreviewId: phone.id,
        screenshotIds: [shot2.id, shot1.id],
      })
      .expect(201);
    expect(created.body.mobilePreview.id).toBe(phone.id);
    expect(created.body.slug).toBe('afrika-school');
    expect(
      created.body.screenshots.map((s: { mediaId: string }) => s.mediaId),
    ).toEqual([shot2.id, shot1.id]);

    const updated = await api
      .patch(`/api/admin/products/${created.body.id}`)
      .send({ screenshotIds: [shot1.id] })
      .expect(200);
    expect(
      updated.body.screenshots.map((s: { mediaId: string }) => s.mediaId),
    ).toEqual([shot1.id]);

    const page = await visitor
      .get('/api/public/products/afrika-school?locale=en')
      .expect(200);
    expect(page.body.tagline).toBe('School management made simple');
    expect(page.body.description).toBe('Description complète.'); // repli sur le français
    expect(page.body.logo.src).toMatch(/^\/api\/uploads\/.+\.webp$/);
    expect(page.body.screenshots).toHaveLength(1);
    expect(page.body.screenshots[0].srcset).toContain('480w');
    expect(page.body.mobilePreview.src).toMatch(/^\/api\/uploads\/.+\.webp$/);

    // Le pied de page liste les plateformes visibles, vers leur fiche.
    const settings = await visitor.get('/api/public/settings').expect(200);
    expect(settings.body.platforms).toContainEqual({
      slug: 'afrika-school',
      name: 'Afrika School',
    });

    // Sur l'accueil, la carte montre la première capture en aperçu.
    const home = await visitor.get('/api/public/home').expect(200);
    const card = home.body.products.find(
      (p: { slug: string }) => p.slug === 'afrika-school',
    );
    expect(card.preview.srcset).toContain('480w');
    // Et l'aperçu mobile, pour le téléphone posé devant l'ordinateur.
    expect(card.mobilePreview.src).toMatch(/^\/api\/uploads\/.+\.webp$/);

    await api
      .patch(`/api/admin/products/${created.body.id}`)
      .send({ isVisible: false })
      .expect(200);
    await visitor.get('/api/public/products/afrika-school').expect(404);
    const after = await visitor.get('/api/public/settings').expect(200);
    expect(
      after.body.platforms.map((p: { slug: string }) => p.slug),
    ).not.toContain('afrika-school');

    // Un identifiant d'image inexistant est refusé proprement.
    await api
      .post('/api/admin/products')
      .send({
        kind: 'APPLICATION',
        name: 'Test',
        tagline: { fr: 't' },
        description: { fr: 'd' },
        logoId: '0195f1a0-0000-7000-8000-000000000000',
      })
      .expect(409);
  });

  it('avis : dépôt public en attente, validation, puis affichage avec la moyenne', async () => {
    await visitor
      .post('/api/public/reviews')
      .send({ authorName: 'Awa', rating: 6, comment: 'Très bon service !' })
      .expect(400);
    await visitor
      .post('/api/public/reviews')
      .send({ authorName: 'Awa', rating: 5, comment: 'court' })
      .expect(400);

    await visitor
      .post('/api/public/reviews')
      .send({
        authorName: 'Awa',
        rating: 5,
        comment: 'Équipe réactive et compétente.',
      })
      .expect(201, { status: 'pending' });
    await visitor
      .post('/api/public/reviews')
      .send({
        authorName: 'Moussa',
        rating: 4,
        comment: 'Bon accompagnement du projet.',
      })
      .expect(201);

    let home = await visitor.get('/api/public/home').expect(200);
    expect(home.body.reviews.count).toBe(0);

    const pending = await api
      .get('/api/admin/reviews?status=PENDING')
      .expect(200);
    expect(pending.body.total).toBe(2);
    for (const review of pending.body.items) {
      await api
        .patch(`/api/admin/reviews/${review.id}`)
        .send({ status: 'PUBLISHED' })
        .expect(200);
    }
    await api
      .patch(`/api/admin/reviews/${pending.body.items[0].id}`)
      .send({ status: 'DELETED' })
      .expect(400);

    home = await visitor.get('/api/public/home').expect(200);
    expect(home.body.reviews.count).toBe(2);
    expect(home.body.reviews.average).toBe(4.5);
  });

  it('actualités : brouillon invisible, date fixée à la publication', async () => {
    const draft = await api
      .post('/api/admin/posts')
      .send({
        title: { fr: 'Lancement de Keneya' },
        content: { fr: '## Bonjour\n\nNouvelle application.' },
      })
      .expect(201);
    expect(draft.body.status).toBe('DRAFT');
    expect(draft.body.publishedAt).toBeNull();
    await visitor.get('/api/public/posts/lancement-de-keneya').expect(404);

    const published = await api
      .patch(`/api/admin/posts/${draft.body.id}`)
      .send({ status: 'PUBLISHED' })
      .expect(200);
    expect(published.body.publishedAt).not.toBeNull();

    const post = await visitor
      .get('/api/public/posts/lancement-de-keneya?locale=en')
      .expect(200);
    expect(post.body.content).toContain('Nouvelle application.');
    const list = await visitor.get('/api/public/posts').expect(200);
    expect(list.body.total).toBe(1);

    await api
      .put('/api/admin/posts/order')
      .send({ ids: [draft.body.id] })
      .expect(404);
  });

  it('réglages : chaque clé a son format', async () => {
    await api
      .put('/api/admin/settings/hero')
      .send({
        headline: {
          fr: 'Le numérique au service de votre croissance',
          en: 'Digital for your growth',
        },
      })
      .expect(200);
    await api
      .put('/api/admin/settings/whatsapp')
      .send({ number: '620 00 00 00' })
      .expect(400);
    await api
      .put('/api/admin/settings/whatsapp')
      .send({ number: '+224620000000' })
      .expect(200);
    await api
      .put('/api/admin/settings/socials')
      .send({ facebook: 'pas-une-url' })
      .expect(400);
    await api
      .put('/api/admin/settings/socials')
      .send({ facebook: '', linkedin: 'https://linkedin.com/company/pariso' })
      .expect(200);
    await api.put('/api/admin/settings/inconnu').send({}).expect(404);

    const home = await visitor.get('/api/public/home?locale=en').expect(200);
    expect(home.body.settings.hero.headline).toBe('Digital for your growth');
    expect(home.body.settings.whatsapp.number).toBe('+224620000000');

    const site = await visitor.get('/api/public/settings').expect(200);
    expect(site.body.whatsapp.number).toBe('+224620000000');
    expect(site.body.socials.linkedin).toBe(
      'https://linkedin.com/company/pariso',
    );
    expect(site.body).not.toHaveProperty('hero');
  });

  it('mentions légales et confidentialité : texte par défaut, puis texte du back office', async () => {
    let legal = await visitor.get('/api/public/legal').expect(200);
    expect(legal.body).toEqual({
      notice: null,
      privacy: null,
      updatedAt: null,
    });

    await api
      .put('/api/admin/settings/legal')
      .send({ privacy: { en: 'Sans français' } })
      .expect(400);
    await api
      .put('/api/admin/settings/legal')
      .send({ notice: 'texte simple' })
      .expect(400);
    await api
      .put('/api/admin/settings/legal')
      .send({ privacy: { fr: '## Vos données\n\nTexte.', en: '## Your data' } })
      .expect(200);

    legal = await visitor.get('/api/public/legal?locale=en').expect(200);
    expect(legal.body.privacy).toBe('## Your data');
    expect(legal.body.notice).toBeNull();
    expect(legal.body.updatedAt).toEqual(expect.any(String));
    legal = await visitor.get('/api/public/legal').expect(200);
    expect(legal.body.privacy).toBe('## Vos données\n\nTexte.');

    await prisma.setting.delete({ where: { key: 'legal' } });
  });

  it("photos de l'accueil : choisies dans la médiathèque, jamais un fichier privé", async () => {
    const photo = await api
      .post('/api/admin/media')
      .attach('file', await png(1200, 800), 'equipe.png')
      .expect(201);
    const prive = await prisma.media.create({
      data: {
        fileName: `cv-${photo.body.id}.pdf`,
        originalName: 'cv.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 10,
        isPrivate: true,
      },
    });

    await api
      .put('/api/admin/settings/home_images')
      .send({ hero: 'pas-un-identifiant' })
      .expect(400);
    await api
      .put('/api/admin/settings/home_images')
      .send({ team: prive.id })
      .expect(400);
    await api
      .put('/api/admin/settings/home_images')
      .send({ hero: '0190a0b0-0000-7000-8000-000000000000' })
      .expect(400);
    await api
      .put('/api/admin/settings/home_images')
      .send({ hero: photo.body.id, process: null })
      .expect(200);

    const chosen = await api.get('/api/admin/home-images').expect(200);
    expect(chosen.body.hero.id).toBe(photo.body.id);
    expect(chosen.body.process).toBeNull();
    expect(chosen.body.team).toBeNull();

    let home = await visitor.get('/api/public/home').expect(200);
    expect(home.body.settings.images.hero.src).toContain('/uploads/');
    expect(home.body.settings.images.team).toBeNull();

    // Photos des pages intérieures : même règle, servies avec les coordonnées.
    await api
      .put('/api/admin/settings/page_images')
      .send({ careers: prive.id })
      .expect(400);
    await api
      .put('/api/admin/settings/page_images')
      .send({ careers: photo.body.id })
      .expect(200);
    const pages = await api.get('/api/admin/page-images').expect(200);
    expect(pages.body.careers.id).toBe(photo.body.id);
    expect(pages.body.request).toBeNull();
    let site = await visitor.get('/api/public/settings?locale=en').expect(200);
    expect(site.body.images.careers.src).toContain('/uploads/');
    expect(site.body.images.news).toBeNull();

    // Photo supprimée de la médiathèque : le site revient à sa photo par défaut.
    await api.delete(`/api/admin/media/${photo.body.id}`).expect(204);
    home = await visitor.get('/api/public/home').expect(200);
    expect(home.body.settings.images.hero).toBeNull();
    site = await visitor.get('/api/public/settings').expect(200);
    expect(site.body.images.careers).toBeNull();
    await prisma.media.delete({ where: { id: prive.id } });
  });

  it("blocs de l'accueil : masquer un bloc retire ses données, l'ordre est respecté", async () => {
    await api
      .patch('/api/admin/home-sections/faq')
      .send({ isVisible: false })
      .expect(200);
    await api
      .patch('/api/admin/home-sections/services')
      .send({ title: { fr: 'Ce que nous faisons', en: 'What we do' } })
      .expect(200);
    const reversed = [...HOME_KEYS].reverse();
    await api
      .put('/api/admin/home-sections/order')
      .send({ keys: reversed })
      .expect(204);
    await api
      .put('/api/admin/home-sections/order')
      .send({ keys: ['hero'] })
      .expect(400);

    const home = await visitor.get('/api/public/home?locale=en').expect(200);
    expect(home.body.faqs).toBeNull();
    expect(home.body.sections.map((s: { key: string }) => s.key)).toEqual(
      reversed.filter((k) => k !== 'faq'),
    );
    expect(
      home.body.sections.find((s: { key: string }) => s.key === 'services')
        .title,
    ).toBe('What we do');
  });

  it('vide un champ facultatif en envoyant null', async () => {
    const project = await api
      .post('/api/admin/projects')
      .send({
        title: { fr: 'Portail élèves' },
        clientName: 'Lycée Donka',
        sector: { fr: 'Éducation', en: 'Education' },
        description: { fr: 'Un portail.' },
        completedAt: '2026-06-30',
      })
      .expect(201);
    const cleared = await api
      .patch(`/api/admin/projects/${project.body.id}`)
      .send({ sector: null, completedAt: null })
      .expect(200);
    expect(cleared.body.sector).toBeNull();
    expect(cleared.body.completedAt).toBeNull();

    // Titre d'un bloc de l'accueil : null rend le titre par défaut.
    await api
      .patch('/api/admin/home-sections/values')
      .send({ title: { fr: 'Nos engagements' } })
      .expect(200);
    const section = await api
      .patch('/api/admin/home-sections/values')
      .send({ title: null, subtitle: null })
      .expect(200);
    expect(section.body.title).toBeNull();
    expect(section.body.subtitle).toBeNull();

    await api.delete(`/api/admin/projects/${project.body.id}`).expect(204);
  });

  it("offres d'emploi : seules les offres ouvertes sont publiées", async () => {
    const job = await api
      .post('/api/admin/job-offers')
      .send({
        title: { fr: 'Développeur Vue.js' },
        description: { fr: 'Rejoignez-nous.' },
        location: 'Conakry',
        contractType: 'CDI',
      })
      .expect(201);
    expect(job.body.slug).toBe('developpeur-vue-js');
    expect(
      (await visitor.get('/api/public/jobs').expect(200)).body,
    ).toHaveLength(1);

    await api
      .patch(`/api/admin/job-offers/${job.body.id}`)
      .send({ isOpen: false })
      .expect(200);
    expect(
      (await visitor.get('/api/public/jobs').expect(200)).body,
    ).toHaveLength(0);
    await visitor.get('/api/public/jobs/developpeur-vue-js').expect(404);
  });

  it('sitemap : seulement les pages publiques, avec leur date', async () => {
    const res = await visitor.get('/api/public/sitemap').expect(200);
    const slugs = (list: { slug: string }[]) => list.map((x) => x.slug);
    expect(slugs(res.body.posts)).toContain('lancement-de-keneya');
    expect(slugs(res.body.jobs)).not.toContain('developpeur-vue-js');
    expect(res.body.posts[0].updatedAt).toBeTruthy();
    expect(res.body.homeUpdatedAt).toBeTruthy();
  });
});
