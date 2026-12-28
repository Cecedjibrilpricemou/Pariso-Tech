import type { INestApplication } from '@nestjs/common';
import { access } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import type { App } from 'supertest/types.js';
import { brandIconName } from '../src/media/media.constants.js';
import { MediaService } from '../src/media/media.service.js';
import { MailerService } from '../src/notifications/mailer.service.js';
import { layout } from '../src/notifications/templates.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import {
  client,
  createTestApp,
  deleteAdmin,
  signedInAdmin,
} from './helpers.js';

const png = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 4, background: '#F28C28' } })
    .png()
    .toBuffer();

const exists = (file: string) =>
  access(file).then(
    () => true,
    () => false,
  );

describe('Logo du site (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let api: ReturnType<typeof client>;
  let visitor: ReturnType<typeof client>;
  let adminId: string;
  const others: string[] = [];

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    await prisma.setting.deleteMany({ where: { key: 'brand' } });
    const signedIn = await signedInAdmin(app, prisma);
    api = signedIn.api;
    adminId = signedIn.admin.id;
    visitor = client(app);
  });

  afterEach(async () => {
    await prisma.setting.deleteMany({ where: { key: 'brand' } });
  });

  afterAll(async () => {
    for (const id of others) await deleteAdmin(prisma, id);
    await deleteAdmin(prisma, adminId);
    await app.close();
  });

  it('sans logo : le site et les e-mails gardent le P', async () => {
    const site = await visitor.get('/api/public/settings').expect(200);
    expect(site.body.logo).toBeNull();
    const brand = await api.get('/api/admin/brand').expect(200);
    expect(brand.body).toEqual({ logo: null });

    const html = layout('Titre', '<p>Bonjour</p>');
    expect(await app.get(MailerService).withLogo(html)).toBe(html);
  });

  it('logo choisi : servi au site avec son icône PNG, et mis dans les e-mails', async () => {
    const media = await api
      .post('/api/admin/media')
      .attach('file', await png(600, 300), 'logo.png')
      .expect(201);
    const id: string = media.body.id;

    await api.put('/api/admin/settings/brand').send({ logo: id }).expect(200);

    const brand = await api.get('/api/admin/brand').expect(200);
    expect(brand.body.logo.id).toBe(id);

    const site = await visitor.get('/api/public/settings').expect(200);
    expect(site.body.logo.src).toContain('/api/uploads/');
    expect(site.body.logo.icon).toBe(`/api/uploads/${brandIconName(id)}`);

    // L'icône est un PNG carré de 256 px.
    const iconPath = path.join(
      app.get(MediaService).publicDir,
      brandIconName(id),
    );
    const meta = await sharp(iconPath).metadata();
    expect(meta).toMatchObject({ format: 'png', width: 256, height: 256 });

    const html = await app
      .get(MailerService)
      .withLogo(layout('Titre', '<p>Bonjour</p>'));
    expect(html).toContain(`/api/uploads/${brandIconName(id)}" width="28"`);
    expect(html).not.toContain('<!--logo-->');
    expect(html).toContain('Pariso Tech');

    const log = await prisma.auditLog.findFirst({
      where: { adminId, action: 'setting.update', entityId: 'brand' },
    });
    expect(log).not.toBeNull();

    // Image supprimée : le site et les e-mails reviennent au P, l'icône part avec.
    await api.delete(`/api/admin/media/${id}`).expect(204);
    expect(await exists(iconPath)).toBe(false);
    const after = await visitor.get('/api/public/settings').expect(200);
    expect(after.body.logo).toBeNull();
    const plain = layout('Titre', '<p>Bonjour</p>');
    expect(await app.get(MailerService).withLogo(plain)).toBe(plain);
  });

  it('retirer le logo : retour au P', async () => {
    const media = await api
      .post('/api/admin/media')
      .attach('file', await png(256, 256), 'logo.png')
      .expect(201);
    await api
      .put('/api/admin/settings/brand')
      .send({ logo: media.body.id })
      .expect(200);
    await api.put('/api/admin/settings/brand').send({ logo: null }).expect(200);
    const site = await visitor.get('/api/public/settings').expect(200);
    expect(site.body.logo).toBeNull();
    await api.delete(`/api/admin/media/${media.body.id}`).expect(204);
  });

  it('refuse une image inconnue ou privée, et un champ en trop', async () => {
    await api
      .put('/api/admin/settings/brand')
      .send({ logo: '0190a6f4-0000-7000-8000-000000000000' })
      .expect(400);
    const prive = await prisma.media.create({
      data: {
        fileName: `cv-${Date.now()}.pdf`,
        originalName: 'cv.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 10,
        isPrivate: true,
      },
    });
    await api
      .put('/api/admin/settings/brand')
      .send({ logo: prive.id })
      .expect(400);
    await prisma.media.delete({ where: { id: prive.id } });
    await api
      .put('/api/admin/settings/brand')
      .send({ logo: null, autre: 'x' })
      .expect(400);
  });

  it('droit « Paramètres » requis pour lire et changer le logo', async () => {
    const sansDroit = await signedInAdmin(app, prisma, {
      role: 'MEMBER',
      permissions: ['media'],
    });
    const avecDroit = await signedInAdmin(app, prisma, {
      role: 'MEMBER',
      permissions: ['settings'],
    });
    others.push(sansDroit.admin.id, avecDroit.admin.id);

    await sansDroit.api.get('/api/admin/brand').expect(403);
    await sansDroit.api
      .put('/api/admin/settings/brand')
      .send({ logo: null })
      .expect(403);
    await avecDroit.api.get('/api/admin/brand').expect(200);
    await avecDroit.api
      .put('/api/admin/settings/brand')
      .send({ logo: null })
      .expect(200);
  });
});
