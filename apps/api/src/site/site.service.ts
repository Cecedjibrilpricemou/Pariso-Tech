import { Injectable, NotFoundException } from '@nestjs/common';
import {
  GALLERY_INCLUDE,
  MEDIA_SELECT,
} from '../common/collection/media-include.js';
import { type Locale, localize } from '../common/i18n/localize.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PostStatus, ReviewStatus } from '../generated/prisma/enums.js';
import {
  IMAGE_SETTINGS,
  type ImageSettingKey,
} from '../content/dto/settings.dto.js';
import { brandIconName, UPLOADS_URL_PREFIX } from '../media/media.constants.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { publicGallery, publicMedia } from './site.mappers.js';

const VISIBLE = {
  where: { isVisible: true },
  orderBy: { position: 'asc' },
} as const;
const publishedPosts = () => ({
  status: PostStatus.PUBLISHED,
  publishedAt: { lte: new Date() },
});

type SettingRow = { key: string; value: unknown };

function contactSettings(rows: SettingRow[]) {
  const get = (key: string) =>
    (rows.find((r) => r.key === key)?.value ?? {}) as Record<string, string>;
  return {
    contact: get('contact'),
    whatsapp: get('whatsapp'),
    socials: get('socials'),
  };
}

/**
 * Lecture des contenus pour le site public : uniquement ce qui est visible
 * ou publié, textes dans la langue demandée (repli sur le français).
 */
@Injectable()
export class SiteService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Coordonnées et réseaux, affichés sur toutes les pages du site,
   * photos d'en-tête des pages intérieures et logo du site.
   */
  async settings(locale: Locale) {
    const [rows, platforms] = await Promise.all([
      this.prisma.setting.findMany({
        where: {
          key: { in: ['contact', 'whatsapp', 'socials', 'page_images', 'brand'] },
        },
      }),
      // Liens du pied de page vers les fiches des plateformes.
      this.prisma.product.findMany({
        ...VISIBLE,
        select: { slug: true, name: true },
      }),
    ]);
    const value = (key: string) =>
      rows.find((r) => r.key === key)?.value as
        Record<string, unknown> | undefined;
    const brand = value('brand');
    const { logo } = await this.images('brand', brand, locale);
    return {
      ...contactSettings(rows),
      platforms,
      images: await this.images('page_images', value('page_images'), locale),
      // Logo absent, supprimé ou privé : null, le site garde son P.
      logo:
        logo && typeof brand?.logo === 'string'
          ? {
              ...logo,
              icon: `${UPLOADS_URL_PREFIX}/${brandIconName(brand.logo)}`,
            }
          : null,
    };
  }

  /**
   * Mentions légales et confidentialité dans la langue demandée.
   * null : le site affiche son texte par défaut.
   */
  async legal(locale: Locale) {
    const row = await this.prisma.setting.findUnique({
      where: { key: 'legal' },
    });
    const value = (row?.value ?? {}) as Record<string, Prisma.JsonValue>;
    return {
      notice: localize(value.notice, locale),
      privacy: localize(value.privacy, locale),
      updatedAt: row?.updatedAt ?? null,
    };
  }

  /** Tout l'accueil en une requête, dans l'ordre des blocs visibles. */
  async home(locale: Locale) {
    const t = (value: Parameters<typeof localize>[0]) =>
      localize(value, locale);
    const sections = await this.prisma.homeSection.findMany(VISIBLE);
    const visible = new Set(sections.map((s) => s.key));
    const when = <T>(key: string, load: () => Promise<T>) =>
      visible.has(key) ? load() : Promise.resolve(null);

    const [
      settings,
      keyFigures,
      products,
      services,
      projects,
      testimonials,
      reviews,
      partners,
      values,
      posts,
      faqs,
    ] = await Promise.all([
      this.prisma.setting.findMany(),
      when('key_figures', () => this.prisma.keyFigure.findMany(VISIBLE)),
      when('products', () =>
        this.prisma.product.findMany({
          ...VISIBLE,
          include: {
            logo: MEDIA_SELECT,
            mobilePreview: MEDIA_SELECT,
            // Première capture : aperçu de la plateforme sur sa carte.
            screenshots: { ...GALLERY_INCLUDE, take: 1 },
          },
        }),
      ),
      when('services', () => this.prisma.service.findMany(VISIBLE)),
      when('projects', () =>
        this.prisma.project.findMany({
          ...VISIBLE,
          include: { cover: MEDIA_SELECT },
        }),
      ),
      when('testimonials', () =>
        this.prisma.testimonial.findMany({
          ...VISIBLE,
          include: { photo: MEDIA_SELECT, companyLogo: MEDIA_SELECT },
        }),
      ),
      when('reviews', () => this.reviewsSummary()),
      when('partners', () =>
        this.prisma.partner.findMany({
          ...VISIBLE,
          include: { logo: MEDIA_SELECT },
        }),
      ),
      when('values', () => this.prisma.companyValue.findMany(VISIBLE)),
      when('posts', () =>
        this.prisma.post.findMany({
          where: publishedPosts(),
          orderBy: { publishedAt: 'desc' },
          take: 3,
          include: { cover: MEDIA_SELECT },
        }),
      ),
      when('faq', () => this.prisma.faq.findMany(VISIBLE)),
    ]);

    const setting = (key: string) =>
      settings.find((s) => s.key === key)?.value as
        Record<string, any> | undefined;
    const hero = setting('hero');
    const images = await this.images(
      'home_images',
      setting('home_images'),
      locale,
    );

    return {
      locale,
      settings: {
        hero: {
          headline: t(hero?.headline),
          subheadline: t(hero?.subheadline),
        },
        images,
        ...contactSettings(settings),
      },
      sections: sections.map((s) => ({
        key: s.key,
        title: t(s.title),
        subtitle: t(s.subtitle),
      })),
      keyFigures:
        keyFigures?.map((f) => ({
          id: f.id,
          value: f.value,
          label: t(f.label),
        })) ?? null,
      products:
        products?.map((p) => ({
          slug: p.slug,
          kind: p.kind,
          name: p.name,
          tagline: t(p.tagline),
          logo: publicMedia(p.logo, locale),
          websiteUrl: p.websiteUrl,
          preview: publicMedia(p.screenshots[0]?.media ?? null, locale),
          mobilePreview: publicMedia(p.mobilePreview, locale),
        })) ?? null,
      services:
        services?.map((s) => ({
          slug: s.slug,
          title: t(s.title),
          description: t(s.description),
          icon: s.icon,
        })) ?? null,
      projects:
        projects?.map((p) => ({
          slug: p.slug,
          title: t(p.title),
          clientName: p.clientName,
          sector: t(p.sector),
          cover: publicMedia(p.cover, locale),
        })) ?? null,
      testimonials:
        testimonials?.map((x) => ({
          id: x.id,
          authorName: x.authorName,
          authorRole: t(x.authorRole),
          companyName: x.companyName,
          quote: t(x.quote),
          photo: publicMedia(x.photo, locale),
          companyLogo: publicMedia(x.companyLogo, locale),
          videoUrl: x.videoUrl,
        })) ?? null,
      reviews,
      partners:
        partners?.map((p) => ({
          id: p.id,
          name: p.name,
          websiteUrl: p.websiteUrl,
          logo: publicMedia(p.logo, locale),
        })) ?? null,
      values:
        values?.map((v) => ({
          id: v.id,
          title: t(v.title),
          description: t(v.description),
          icon: v.icon,
        })) ?? null,
      posts:
        posts?.map((p) => ({
          slug: p.slug,
          title: t(p.title),
          excerpt: t(p.excerpt),
          publishedAt: p.publishedAt,
          cover: publicMedia(p.cover, locale),
        })) ?? null,
      faqs:
        faqs?.map((f) => ({
          id: f.id,
          question: t(f.question),
          answer: t(f.answer),
        })) ?? null,
    };
  }

  /** Listes du formulaire « Faire une demande » (identifiants à renvoyer). */
  async requestOptions(locale: Locale) {
    const [products, services, jobs] = await Promise.all([
      this.prisma.product.findMany({
        ...VISIBLE,
        select: { id: true, slug: true, name: true, kind: true },
      }),
      this.prisma.service.findMany({
        ...VISIBLE,
        select: { id: true, slug: true, title: true },
      }),
      this.prisma.jobOffer.findMany({
        where: { isOpen: true },
        orderBy: { publishedAt: 'desc' },
        select: { id: true, slug: true, title: true },
      }),
    ]);
    return {
      products,
      services: services.map((s) => ({
        id: s.id,
        slug: s.slug,
        title: localize(s.title, locale),
      })),
      jobs: jobs.map((j) => ({
        id: j.id,
        slug: j.slug,
        title: localize(j.title, locale),
      })),
    };
  }

  /** Pages publiques à déclarer aux moteurs de recherche (sitemap.xml). */
  async sitemap() {
    const slugAndDate = { slug: true, updatedAt: true } as const;
    const [home, products, projects, posts, jobs] = await Promise.all([
      this.prisma.homeSection.aggregate({ _max: { updatedAt: true } }),
      this.prisma.product.findMany({
        where: { isVisible: true },
        select: slugAndDate,
      }),
      this.prisma.project.findMany({
        where: { isVisible: true },
        select: slugAndDate,
      }),
      this.prisma.post.findMany({
        where: publishedPosts(),
        orderBy: { publishedAt: 'desc' },
        select: slugAndDate,
      }),
      this.prisma.jobOffer.findMany({
        where: { isOpen: true },
        select: slugAndDate,
      }),
    ]);
    return {
      homeUpdatedAt: home._max.updatedAt,
      products,
      projects,
      posts,
      jobs,
    };
  }

  /**
   * Photos choisies dans le back office. Une photo absente (jamais choisie,
   * supprimée ou privée) vaut null : le site garde la sienne.
   */
  private async images(
    key: ImageSettingKey,
    value: Record<string, unknown> | undefined,
    locale: Locale,
  ) {
    const slots: readonly string[] = IMAGE_SETTINGS[key];
    const ids = slots
      .map((slot) => value?.[slot])
      .filter((id): id is string => typeof id === 'string');
    const found = ids.length
      ? await this.prisma.media.findMany({
          where: { id: { in: ids }, isPrivate: false },
          select: MEDIA_SELECT.select,
        })
      : [];
    return Object.fromEntries(
      slots.map((slot) => [
        slot,
        publicMedia(found.find((m) => m.id === value?.[slot]) ?? null, locale),
      ]),
    );
  }

  /** Note moyenne, nombre d'avis publiés et les 6 plus récents. */
  async reviewsSummary() {
    const where = { status: ReviewStatus.PUBLISHED };
    const [stats, items] = await Promise.all([
      this.prisma.review.aggregate({
        where,
        _avg: { rating: true },
        _count: true,
      }),
      this.prisma.review.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: {
          id: true,
          authorName: true,
          rating: true,
          comment: true,
          createdAt: true,
        },
      }),
    ]);
    const average = stats._avg.rating;
    return {
      average: average === null ? null : Math.round(average * 10) / 10,
      count: stats._count,
      items,
    };
  }

  async product(slug: string, locale: Locale) {
    const p = await this.prisma.product.findFirst({
      where: { slug, isVisible: true },
      include: {
        logo: MEDIA_SELECT,
        mobilePreview: MEDIA_SELECT,
        screenshots: GALLERY_INCLUDE,
      },
    });
    if (!p) throw new NotFoundException('Application introuvable.');
    return {
      slug: p.slug,
      kind: p.kind,
      name: p.name,
      tagline: localize(p.tagline, locale),
      description: localize(p.description, locale),
      websiteUrl: p.websiteUrl,
      logo: publicMedia(p.logo, locale),
      mobilePreview: publicMedia(p.mobilePreview, locale),
      screenshots: publicGallery(p.screenshots, locale),
      updatedAt: p.updatedAt,
    };
  }

  async project(slug: string, locale: Locale) {
    const p = await this.prisma.project.findFirst({
      where: { slug, isVisible: true },
      include: { cover: MEDIA_SELECT, images: GALLERY_INCLUDE },
    });
    if (!p) throw new NotFoundException('Réalisation introuvable.');
    return {
      slug: p.slug,
      title: localize(p.title, locale),
      clientName: p.clientName,
      sector: localize(p.sector, locale),
      description: localize(p.description, locale),
      completedAt: p.completedAt,
      cover: publicMedia(p.cover, locale),
      images: publicGallery(p.images, locale),
    };
  }

  async posts(locale: Locale, page: number, limit: number) {
    const where = publishedPosts();
    const [items, total] = await Promise.all([
      this.prisma.post.findMany({
        where,
        orderBy: { publishedAt: 'desc' },
        take: limit,
        skip: (page - 1) * limit,
        include: { cover: MEDIA_SELECT },
      }),
      this.prisma.post.count({ where }),
    ]);
    return {
      items: items.map((p) => ({
        slug: p.slug,
        title: localize(p.title, locale),
        excerpt: localize(p.excerpt, locale),
        publishedAt: p.publishedAt,
        cover: publicMedia(p.cover, locale),
      })),
      total,
      page,
      limit,
    };
  }

  async post(slug: string, locale: Locale) {
    const p = await this.prisma.post.findFirst({
      where: { slug, ...publishedPosts() },
      include: { cover: MEDIA_SELECT },
    });
    if (!p) throw new NotFoundException('Article introuvable.');
    return {
      slug: p.slug,
      title: localize(p.title, locale),
      excerpt: localize(p.excerpt, locale),
      content: localize(p.content, locale),
      publishedAt: p.publishedAt,
      updatedAt: p.updatedAt,
      cover: publicMedia(p.cover, locale),
    };
  }

  async faqs(locale: Locale) {
    const faqs = await this.prisma.faq.findMany(VISIBLE);
    return faqs.map((f) => ({
      id: f.id,
      question: localize(f.question, locale),
      answer: localize(f.answer, locale),
    }));
  }

  async jobs(locale: Locale) {
    const jobs = await this.prisma.jobOffer.findMany({
      where: { isOpen: true },
      orderBy: { publishedAt: 'desc' },
    });
    return jobs.map((j) => ({
      slug: j.slug,
      title: localize(j.title, locale),
      location: j.location,
      contractType: j.contractType,
      publishedAt: j.publishedAt,
    }));
  }

  async job(slug: string, locale: Locale) {
    const j = await this.prisma.jobOffer.findFirst({
      where: { slug, isOpen: true },
    });
    if (!j) throw new NotFoundException('Offre introuvable ou fermée.');
    return {
      slug: j.slug,
      title: localize(j.title, locale),
      description: localize(j.description, locale),
      location: j.location,
      contractType: j.contractType,
      publishedAt: j.publishedAt,
    };
  }
}
