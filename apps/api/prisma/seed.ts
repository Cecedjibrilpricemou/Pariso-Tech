/**
 * Données de départ : compte administrateur, blocs de l'accueil et réglages.
 *
 * Relançable sans risque (npm run db:seed) : rien de ce qui existe déjà n'est
 * écrasé, le seed ne crée que ce qui manque.
 */
import argon2 from 'argon2';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error(
    'DATABASE_URL manquante : copiez .env.example en .env à la racine du dépôt.',
  );
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl }),
});

type SeedSection = {
  key: string;
  title: { fr: string; en: string } | null;
  subtitle?: { fr: string; en: string };
};

const HOME_SECTIONS: readonly SeedSection[] = [
  { key: 'hero', title: null },
  {
    key: 'key_figures',
    title: { fr: 'Pariso Tech en chiffres', en: 'Pariso Tech in numbers' },
  },
  {
    key: 'products',
    title: {
      fr: 'Nos plateformes et applications',
      en: 'Our platforms and apps',
    },
  },
  { key: 'services', title: { fr: 'Nos services', en: 'Our services' } },
  {
    key: 'process',
    title: { fr: 'Comment nous travaillons', en: 'How we work' },
  },
  { key: 'projects', title: { fr: 'Nos réalisations', en: 'Our work' } },
  {
    key: 'team',
    title: {
      fr: "Conçu en Guinée, pensé pour l'Afrique",
      en: 'Built in Guinea, designed for Africa',
    },
    subtitle: {
      fr: 'Nous concevons et développons vos outils depuis Conakry, et nous restons à vos côtés après la mise en ligne.',
      en: 'We design and build your tools from Conakry, and we stay by your side after launch.',
    },
  },
  {
    key: 'testimonials',
    title: { fr: 'Ils nous font confiance', en: 'They trust us' },
  },
  { key: 'reviews', title: { fr: 'Avis des internautes', en: 'Reviews' } },
  { key: 'partners', title: { fr: 'Nos partenaires', en: 'Our partners' } },
  { key: 'values', title: { fr: 'Nos valeurs', en: 'Our values' } },
  { key: 'posts', title: { fr: 'Actualités', en: 'News' } },
  { key: 'faq', title: { fr: 'Questions fréquentes', en: 'FAQ' } },
  {
    key: 'contact',
    title: { fr: 'Écrivez-nous', en: 'Write to us' },
    subtitle: {
      fr: 'Une question, un projet ? Laissez-nous un message : nous vous répondons par e-mail.',
      en: 'A question or a project? Leave us a message and we will reply by email.',
    },
  },
];

const SETTINGS: Record<string, unknown> = {
  hero: {
    headline: {
      fr: 'Des solutions numériques qui font grandir votre activité',
      en: 'Digital solutions that grow your business',
    },
    subheadline: {
      fr: 'Plateformes, applications et services sur mesure, conçus en Guinée.',
      en: 'Platforms, apps and tailored services, built in Guinea.',
    },
  },
  contact: { email: '', phone: '', address: '' },
  whatsapp: { number: '' },
  socials: {
    facebook: '',
    linkedin: '',
    instagram: '',
    x: '',
    youtube: '',
    tiktok: '',
  },
};

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.warn(
      'ADMIN_EMAIL ou ADMIN_PASSWORD absent : compte administrateur non créé.',
    );
    return;
  }
  if (password.length < 12) {
    throw new Error('ADMIN_PASSWORD doit contenir au moins 12 caractères.');
  }

  const existing = await prisma.admin.findUnique({ where: { email } });
  if (existing) {
    console.log(`Administrateur ${email} déjà présent : inchangé.`);
    return;
  }
  await prisma.admin.create({
    data: {
      email,
      // Le compte de l'installation est le propriétaire du back office.
      role: 'OWNER',
      passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
    },
  });
  console.log(`Administrateur ${email} créé.`);
}

async function seedHomeSections() {
  for (const [position, section] of HOME_SECTIONS.entries()) {
    await prisma.homeSection.upsert({
      where: { key: section.key },
      update: {},
      create: {
        key: section.key,
        position,
        title: section.title ?? undefined,
        subtitle: section.subtitle,
      },
    });
  }
  console.log(`${HOME_SECTIONS.length} blocs de l'accueil prêts.`);
}

async function seedSettings() {
  for (const [key, value] of Object.entries(SETTINGS)) {
    await prisma.setting.upsert({
      where: { key },
      update: {},
      create: { key, value: value as object },
    });
  }
  console.log(`${Object.keys(SETTINGS).length} réglages prêts.`);
}

try {
  await seedAdmin();
  await seedHomeSections();
  await seedSettings();
} finally {
  await prisma.$disconnect();
}
