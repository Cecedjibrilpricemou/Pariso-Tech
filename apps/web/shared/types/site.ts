/** Réponses de l'API publique utilisées par le site. */

export type Locale = 'fr' | 'en';

export interface SiteSettings {
  contact: { email?: string; phone?: string; address?: string };
  whatsapp: { number?: string };
  socials: Partial<Record<SocialNetwork, string>>;
}

/** Photos d'en-tête des pages intérieures. */
export type PageImageSlot = 'request' | 'news' | 'careers';

/** Réponse de /public/settings : coordonnées et photos des pages. */
export interface PublicSettings extends SiteSettings {
  /** null : photo par défaut du site. */
  images: Record<PageImageSlot, Media | null>;
  /** Logo choisi dans le back office, avec son icône PNG carrée. null : le P du site. */
  logo?: (Media & { icon: string }) | null;
  /** Plateformes visibles, pour les liens du pied de page. */
  platforms?: { slug: string; name: string }[];
}

export type SocialNetwork =
  'facebook' | 'linkedin' | 'instagram' | 'x' | 'youtube' | 'tiktok';

/** Image avec plusieurs largeurs (voir AppImage). */
export interface Media {
  src: string;
  srcset: string;
  width: number | null;
  height: number | null;
  alt: string;
}

export type ProductKind = 'PLATFORM' | 'APPLICATION';

export interface ProductSummary {
  slug: string;
  kind: ProductKind;
  name: string;
  tagline: string | null;
  logo: Media | null;
  /** Première capture, sur la carte de l'accueil. */
  preview?: Media | null;
  /** Capture au format téléphone, posée devant l'ordinateur. */
  mobilePreview?: Media | null;
  /** Adresse du site de la plateforme, si elle en a un. */
  websiteUrl?: string | null;
}

export interface ProductDetail extends ProductSummary {
  description: string | null;
  websiteUrl: string | null;
  screenshots: Media[];
  updatedAt: string;
}

export interface Service {
  slug: string;
  title: string | null;
  description: string | null;
  icon: string | null;
}

export interface ProjectSummary {
  slug: string;
  title: string | null;
  clientName: string;
  sector: string | null;
  cover: Media | null;
}

export interface ProjectDetail extends ProjectSummary {
  description: string | null;
  completedAt: string | null;
  images: Media[];
}

export interface Testimonial {
  id: string;
  authorName: string;
  authorRole: string | null;
  companyName: string | null;
  quote: string | null;
  photo: Media | null;
  companyLogo: Media | null;
  videoUrl: string | null;
}

export interface Review {
  id: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface ReviewsSummary {
  average: number | null;
  count: number;
  items: Review[];
}

export interface Partner {
  id: string;
  name: string;
  websiteUrl: string | null;
  logo: Media | null;
}

export interface CompanyValue {
  id: string;
  title: string | null;
  description: string | null;
  icon: string | null;
}

export interface PostSummary {
  slug: string;
  title: string | null;
  excerpt: string | null;
  publishedAt: string;
  cover: Media | null;
}

export interface PostDetail extends PostSummary {
  content: string | null;
  updatedAt: string;
}

export interface PostsPage {
  items: PostSummary[];
  total: number;
  page: number;
  limit: number;
}

export interface Faq {
  id: string;
  question: string | null;
  answer: string | null;
}

export interface JobSummary {
  slug: string;
  title: string | null;
  location: string | null;
  contractType: string | null;
  publishedAt: string | null;
}

export interface JobDetail extends JobSummary {
  description: string | null;
}

export interface KeyFigure {
  id: string;
  value: string;
  label: string | null;
}

export type HomeSectionKey =
  | 'hero'
  | 'key_figures'
  | 'products'
  | 'services'
  | 'process'
  | 'projects'
  | 'team'
  | 'testimonials'
  | 'reviews'
  | 'partners'
  | 'values'
  | 'posts'
  | 'faq'
  | 'contact';

export type HomeImageSlot = 'hero' | 'process' | 'team';

export interface HomeSection {
  key: HomeSectionKey;
  title: string | null;
  subtitle: string | null;
}

/** Chaque liste vaut null quand son bloc est masqué dans le back office. */
export interface HomeResponse {
  locale: Locale;
  settings: SiteSettings & {
    hero: { headline: string | null; subheadline: string | null };
    /** Photos choisies dans le back office ; null : photo par défaut du site. */
    images: Record<HomeImageSlot, Media | null>;
  };
  sections: HomeSection[];
  keyFigures: KeyFigure[] | null;
  products: ProductSummary[] | null;
  services: Service[] | null;
  projects: ProjectSummary[] | null;
  testimonials: Testimonial[] | null;
  reviews: ReviewsSummary | null;
  partners: Partner[] | null;
  values: CompanyValue[] | null;
  posts: PostSummary[] | null;
  faqs: Faq[] | null;
}

/** Mentions légales et confidentialité (null : texte par défaut du site). */
export interface LegalContent {
  notice: string | null;
  privacy: string | null;
  updatedAt: string | null;
}

export interface SitemapResponse {
  homeUpdatedAt: string | null;
  products: { slug: string; updatedAt: string }[];
  projects: { slug: string; updatedAt: string }[];
  posts: { slug: string; updatedAt: string }[];
  jobs: { slug: string; updatedAt: string }[];
}

/** Listes proposées dans le formulaire « Faire une demande ». */
export interface RequestOptions {
  products: { id: string; slug: string; name: string; kind: ProductKind }[];
  services: { id: string; slug: string; title: string | null }[];
  jobs: { id: string; slug: string; title: string | null }[];
}

export type RequestType =
  'DEMO' | 'QUOTE' | 'PARTNERSHIP' | 'SUPPORT' | 'APPLICATION';

export type ContactChannel = 'WHATSAPP' | 'EMAIL';

/** Créneau de démo libre (heures UTC, celles de Conakry). */
export interface DemoSlot {
  id: string;
  startsAt: string;
  endsAt: string;
}

export interface RequestReceipt {
  reference: string;
  status: 'received';
  appointment: { startsAt: string } | null;
}
