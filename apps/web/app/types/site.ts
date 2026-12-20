/** Réponses de l'API publique utilisées par le site. */

export interface SiteSettings {
  contact: { email?: string; phone?: string; address?: string };
  whatsapp: { number?: string };
  socials: Partial<Record<SocialNetwork, string>>;
}

export type SocialNetwork =
  | 'facebook'
  | 'linkedin'
  | 'instagram'
  | 'x'
  | 'youtube'
  | 'tiktok';

export interface HomeHero {
  headline: string | null;
  subheadline: string | null;
}

export interface HomeResponse {
  locale: 'fr' | 'en';
  settings: SiteSettings & { hero: HomeHero };
  sections: { key: string; title: string | null; subtitle: string | null }[];
}
