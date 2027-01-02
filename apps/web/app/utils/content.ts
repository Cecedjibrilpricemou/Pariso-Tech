import type { AdminMedia, ContentItem, Localized } from '#shared/types/admin';
import type { IconName } from './icons';

/**
 * Rubriques de contenu du back office. Chaque rubrique décrit son adresse
 * d'API, ses champs et sa présentation en liste : une seule page de liste et
 * une seule page de formulaire servent pour toutes.
 */

interface FieldBase {
  /** Nom du champ envoyé à l'API. */
  key: string;
  label: string;
  help?: string;
  required?: boolean;
}

export type ContentField =
  | (FieldBase & { type: 'text'; max: number; placeholder?: string })
  | (FieldBase & { type: 'localized'; max?: number; long?: boolean; markdown?: boolean })
  | (FieldBase & { type: 'select'; options: { value: string; label: string }[] })
  | (FieldBase & { type: 'url'; placeholder?: string; pattern?: string })
  | (FieldBase & { type: 'date' })
  | (FieldBase & { type: 'icon' })
  | (FieldBase & { type: 'toggle'; on: string; off: string })
  /** Image unique : `key` = identifiant envoyé (logoId), `relation` = objet renvoyé (logo). */
  | (FieldBase & { type: 'image'; relation: string })
  /** Galerie ordonnée : `key` = liste d'identifiants, `relation` = lignes renvoyées. */
  | (FieldBase & { type: 'gallery'; relation: string; max: number });

/** État affiché en liste et modifiable d'un clic. */
type Visibility =
  | { key: 'isVisible'; on: string; off: string }
  | { key: 'isOpen'; on: string; off: string }
  | { key: 'status'; on: string; off: string };

export interface Collection {
  /** Segment d'adresse dans le back office : /contenus/<segment>. */
  segment: string;
  endpoint: string;
  /** « Plateformes et applications ». */
  title: string;
  /** « une plateforme », pour « Ajouter une plateforme ». */
  one: string;
  /** Où le contenu apparaît sur le site. */
  where: string;
  /** Ordre manuel (sinon trié par date, le plus récent d'abord). */
  reorderable: boolean;
  visibility: Visibility;
  /** Adresse de la page publique (préfixe du slug), si le contenu en a une. */
  publicPrefix?: string;
  fields: ContentField[];
  /** Présentation en liste. */
  label: (item: ContentItem) => string;
  detail?: (item: ContentItem) => string | null;
  thumbnail?: (item: ContentItem) => AdminMedia | null;
}

const fr = (value: unknown) => (value as Localized | null)?.fr ?? '';

const VISIBLE = { key: 'isVisible', on: 'Affiché', off: 'Masqué' } as const;
const SHOWN_HELP = 'Décochez pour retirer du site sans supprimer.';

const visibleField = (help = SHOWN_HELP): ContentField => ({
  type: 'toggle',
  key: 'isVisible',
  label: 'Afficher sur le site',
  help,
  on: 'Affiché',
  off: 'Masqué',
});

export const COLLECTIONS: Collection[] = [
  {
    segment: 'plateformes',
    endpoint: 'products',
    title: 'Plateformes et applications',
    one: 'une plateforme ou application',
    where: 'Accueil, et une page par plateforme ou application.',
    reorderable: true,
    visibility: VISIBLE,
    publicPrefix: '/plateformes/',
    fields: [
      {
        type: 'select',
        key: 'kind',
        label: 'Type',
        required: true,
        options: [
          { value: 'PLATFORM', label: 'Plateforme' },
          { value: 'APPLICATION', label: 'Application' },
        ],
      },
      { type: 'text', key: 'name', label: 'Nom', required: true, max: 120, placeholder: 'Afrika School' },
      {
        type: 'localized',
        key: 'tagline',
        label: 'Phrase courte',
        help: 'Affichée sous le nom, en une ligne.',
        required: true,
        max: 160,
      },
      {
        type: 'localized',
        key: 'description',
        label: 'Présentation',
        help: 'Texte de la page. Laissez une ligne vide entre deux paragraphes.',
        required: true,
        long: true,
      },
      { type: 'image', key: 'logoId', relation: 'logo', label: 'Logo' },
      { type: 'url', key: 'websiteUrl', label: 'Site web', placeholder: 'https://' },
      {
        type: 'gallery',
        key: 'screenshotIds',
        relation: 'screenshots',
        label: 'Captures d’écran',
        help: 'Dans l’ordre d’affichage, 20 au plus. La première s’affiche dans l’ordinateur sur l’accueil : 1440 pixels de large ; plus haute que 900, elle défile au survol.',
        max: 20,
      },
      {
        type: 'image',
        key: 'mobilePreviewId',
        relation: 'mobilePreview',
        label: 'Aperçu mobile',
        help: 'Facultatif. Capture au format téléphone (390 × 844), posée devant l’ordinateur sur l’accueil.',
      },
      visibleField(),
    ],
    label: (item) => String(item.name ?? ''),
    detail: (item) =>
      `${item.kind === 'PLATFORM' ? tr('Plateforme') : tr('Application')}${fr(item.tagline) ? ` : ${fr(item.tagline)}` : ''}`,
    thumbnail: (item) => (item.logo as AdminMedia | null) ?? null,
  },
  {
    segment: 'services',
    endpoint: 'services',
    title: 'Services',
    one: 'un service',
    where: 'Accueil, et liste des services du formulaire de demande.',
    reorderable: true,
    visibility: VISIBLE,
    fields: [
      { type: 'localized', key: 'title', label: 'Titre', required: true, max: 120 },
      { type: 'localized', key: 'description', label: 'Description', required: true, long: true },
      { type: 'icon', key: 'icon', label: 'Icône' },
      visibleField('Décochez pour retirer de l’accueil et du formulaire de demande.'),
    ],
    label: (item) => fr(item.title),
    detail: (item) => fr(item.description),
  },
  {
    segment: 'realisations',
    endpoint: 'projects',
    title: 'Réalisations',
    one: 'une réalisation',
    where: 'Accueil, et une page par réalisation.',
    reorderable: true,
    visibility: VISIBLE,
    publicPrefix: '/realisations/',
    fields: [
      { type: 'localized', key: 'title', label: 'Titre', required: true, max: 160 },
      { type: 'text', key: 'clientName', label: 'Client', required: true, max: 120 },
      { type: 'localized', key: 'sector', label: 'Secteur', help: 'Facultatif. Exemple : Éducation.', max: 80 },
      {
        type: 'localized',
        key: 'description',
        label: 'Présentation',
        help: 'Le besoin, ce qui a été fait, le résultat. Une ligne vide entre deux paragraphes.',
        required: true,
        long: true,
      },
      { type: 'image', key: 'coverId', relation: 'cover', label: 'Image principale' },
      { type: 'gallery', key: 'imageIds', relation: 'images', label: 'Autres images', help: '30 au plus.', max: 30 },
      { type: 'date', key: 'completedAt', label: 'Date de livraison', help: 'Facultatif.' },
      visibleField(),
    ],
    label: (item) => fr(item.title),
    detail: (item) => [item.clientName, fr(item.sector)].filter(Boolean).join(', '),
    thumbnail: (item) => (item.cover as AdminMedia | null) ?? null,
  },
  {
    segment: 'temoignages',
    endpoint: 'testimonials',
    title: 'Témoignages',
    one: 'un témoignage',
    where: 'Accueil, bloc « Ils nous font confiance ».',
    reorderable: true,
    visibility: VISIBLE,
    fields: [
      { type: 'text', key: 'authorName', label: 'Nom', required: true, max: 120 },
      { type: 'localized', key: 'authorRole', label: 'Fonction', help: 'Facultatif. Exemple : Directrice.', max: 120 },
      { type: 'text', key: 'companyName', label: 'Entreprise', help: 'Facultatif.', max: 120 },
      { type: 'localized', key: 'quote', label: 'Témoignage', required: true, long: true },
      { type: 'image', key: 'photoId', relation: 'photo', label: 'Photo' },
      { type: 'image', key: 'companyLogoId', relation: 'companyLogo', label: 'Logo de l’entreprise' },
      {
        type: 'url',
        key: 'videoUrl',
        label: 'Vidéo',
        help: 'Facultatif. Lien YouTube ou Vimeo.',
        placeholder: 'https://www.youtube.com/watch?v=…',
        pattern: '^https://(www\\.)?(youtube\\.com/watch\\?v=|youtu\\.be/|vimeo\\.com/)[\\w\\-]+.*$',
      },
      visibleField(),
    ],
    label: (item) => String(item.authorName ?? ''),
    detail: (item) => [fr(item.authorRole), item.companyName].filter(Boolean).join(', ') || fr(item.quote),
    thumbnail: (item) => (item.photo as AdminMedia | null) ?? (item.companyLogo as AdminMedia | null) ?? null,
  },
  {
    segment: 'partenaires',
    endpoint: 'partners',
    title: 'Partenaires',
    one: 'un partenaire',
    where: 'Accueil, bandeau des logos.',
    reorderable: true,
    visibility: VISIBLE,
    fields: [
      { type: 'text', key: 'name', label: 'Nom', required: true, max: 120 },
      { type: 'image', key: 'logoId', relation: 'logo', label: 'Logo', help: 'Sans logo, le nom s’affiche à la place.' },
      { type: 'url', key: 'websiteUrl', label: 'Site web', help: 'Facultatif.', placeholder: 'https://' },
      visibleField(),
    ],
    label: (item) => String(item.name ?? ''),
    detail: (item) => (item.websiteUrl as string | null) ?? null,
    thumbnail: (item) => (item.logo as AdminMedia | null) ?? null,
  },
  {
    segment: 'chiffres-cles',
    endpoint: 'key-figures',
    title: 'Chiffres clés',
    one: 'un chiffre clé',
    where: 'Accueil, bloc « Pariso Tech en chiffres ».',
    reorderable: true,
    visibility: VISIBLE,
    fields: [
      { type: 'text', key: 'value', label: 'Chiffre', required: true, max: 20, placeholder: '50+' },
      { type: 'localized', key: 'label', label: 'Légende', required: true, max: 80 },
      visibleField(),
    ],
    label: (item) => `${String(item.value ?? '')} ${fr(item.label)}`.trim(),
  },
  {
    segment: 'valeurs',
    endpoint: 'values',
    title: 'Valeurs',
    one: 'une valeur',
    where: 'Accueil, bloc « Nos valeurs ».',
    reorderable: true,
    visibility: VISIBLE,
    fields: [
      { type: 'localized', key: 'title', label: 'Titre', required: true, max: 120 },
      { type: 'localized', key: 'description', label: 'Description', required: true, long: true },
      { type: 'icon', key: 'icon', label: 'Icône' },
      visibleField(),
    ],
    label: (item) => fr(item.title),
    detail: (item) => fr(item.description),
  },
  {
    segment: 'faq',
    endpoint: 'faqs',
    title: 'Questions fréquentes',
    one: 'une question',
    where: 'Accueil, bloc « Questions fréquentes ».',
    reorderable: true,
    visibility: VISIBLE,
    fields: [
      { type: 'localized', key: 'question', label: 'Question', required: true, max: 200 },
      { type: 'localized', key: 'answer', label: 'Réponse', required: true, long: true },
      visibleField(),
    ],
    label: (item) => fr(item.question),
    detail: (item) => fr(item.answer),
  },
  {
    segment: 'actualites',
    endpoint: 'posts',
    title: 'Actualités',
    one: 'un article',
    where: 'Page Actualités, une page par article, et les derniers articles sur l’accueil.',
    reorderable: false,
    visibility: { key: 'status', on: 'Publié', off: 'Brouillon' },
    publicPrefix: '/actualites/',
    fields: [
      { type: 'localized', key: 'title', label: 'Titre', required: true, max: 160 },
      {
        type: 'localized',
        key: 'excerpt',
        label: 'Résumé',
        help: 'Facultatif. Deux phrases au plus, affichées dans la liste des articles et sur Google.',
        max: 300,
        long: true,
      },
      { type: 'localized', key: 'content', label: 'Article', required: true, long: true, markdown: true },
      { type: 'image', key: 'coverId', relation: 'cover', label: 'Image de couverture' },
      {
        type: 'select',
        key: 'status',
        label: 'État',
        required: true,
        options: [
          { value: 'DRAFT', label: 'Brouillon : visible seulement ici' },
          { value: 'PUBLISHED', label: 'Publié sur le site' },
        ],
      },
      {
        type: 'date',
        key: 'publishedAt',
        label: 'Date de publication',
        help: 'Laissez vide : la date du jour est prise à la publication.',
      },
    ],
    label: (item) => fr(item.title),
    detail: (item) =>
      item.status === 'PUBLISHED' && item.publishedAt
        ? tr('Publié le {date}', { date: formatDateTime(String(item.publishedAt), { dateStyle: 'long' }) })
        : tr('Brouillon modifié le {date}', { date: formatDateTime(String(item.updatedAt), { dateStyle: 'long' }) }),
    thumbnail: (item) => (item.cover as AdminMedia | null) ?? null,
  },
  {
    segment: 'offres',
    endpoint: 'job-offers',
    title: 'Offres d’emploi',
    one: 'une offre',
    where: 'Page Carrières, une page par offre, et le formulaire de candidature.',
    reorderable: false,
    visibility: { key: 'isOpen', on: 'Ouverte', off: 'Fermée' },
    publicPrefix: '/carrieres/',
    fields: [
      { type: 'localized', key: 'title', label: 'Intitulé du poste', required: true, max: 160 },
      { type: 'text', key: 'contractType', label: 'Contrat', help: 'Facultatif. Exemple : CDI, stage.', max: 60 },
      { type: 'text', key: 'location', label: 'Lieu', help: 'Facultatif. Exemple : Conakry.', max: 120 },
      {
        type: 'localized',
        key: 'description',
        label: 'Description',
        help: 'Missions, profil recherché. Une ligne vide entre deux paragraphes.',
        required: true,
        long: true,
      },
      {
        type: 'toggle',
        key: 'isOpen',
        label: 'Offre ouverte aux candidatures',
        help: 'Une offre fermée disparaît du site ; les candidatures reçues restent dans Demandes.',
        on: 'Ouverte',
        off: 'Fermée',
      },
    ],
    label: (item) => fr(item.title),
    detail: (item) => [item.contractType, item.location].filter(Boolean).join(', ') || null,
  },
];

/** Rubrique avec ses textes dans la langue du back office. */
export const collectionFor = (segment: unknown) => {
  const collection = COLLECTIONS.find((c) => c.segment === segment);
  return collection && trDeep(collection);
};

/** Rubriques regroupées sous « Contenus » (les autres ont leur entrée de menu). */
export const PAGE_CONTENT_SEGMENTS = [
  'plateformes',
  'services',
  'realisations',
  'temoignages',
  'partenaires',
  'chiffres-cles',
  'valeurs',
  'faq',
];

/** Contenu visible sur le site (affiché, publié, ouvert). */
export function isShown(collection: Collection, item: ContentItem): boolean {
  const value = item[collection.visibility.key];
  return collection.visibility.key === 'status' ? value === 'PUBLISHED' : value !== false;
}

/** Adresse publique d'une image (plus petite largeur pour les vignettes). */
export function mediaUrl(media: AdminMedia | null | undefined, size: 'small' | 'large' = 'small'): string | null {
  const variants = media?.variants;
  if (!variants?.length) return null;
  const variant = size === 'small' ? variants[0]! : variants[variants.length - 1]!;
  return `/api/uploads/${variant.file}`;
}

/** Noms des icônes proposées, en français. */
export const ICON_LABELS: Record<IconName, string> = trRecord({
  code: 'Code',
  mobile: 'Mobile',
  web: 'Web',
  security: 'Sécurité',
  payment: 'Paiement',
  card: 'Carte bancaire',
  server: 'Serveur',
  cloud: 'Cloud',
  data: 'Données',
  chart: 'Statistiques',
  design: 'Design',
  support: 'Assistance',
  team: 'Équipe',
  partnership: 'Partenariat',
  idea: 'Idée',
  launch: 'Lancement',
  care: 'Attention',
  goal: 'Objectif',
  education: 'Éducation',
  health: 'Santé',
  privacy: 'Confidentialité',
  quality: 'Qualité',
  webapp: 'Application web',
  dashboard: 'Tableau de bord',
  responsive: 'Multi-écran',
  ai: 'Intelligence artificielle',
  assistant: 'Assistant virtuel',
  automation: 'Automatisation',
  integration: 'Intégration API',
  hosting: 'Hébergement',
  infrastructure: 'Infrastructure',
  maintenance: 'Maintenance',
  ecommerce: 'Boutique en ligne',
  mobileMoney: 'Mobile money',
  marketing: 'Marketing',
  seo: 'Référencement',
  training: 'Formation',
  performance: 'Performance',
});
