import type { MaybeRefOrGetter } from 'vue';
import type { Media } from '#shared/types/site';

/** Adresse publique du site, sans barre finale (NUXT_PUBLIC_I18N_BASE_URL). */
export function useSiteUrl() {
  const baseUrl = useRuntimeConfig().public.i18n.baseUrl;
  return (typeof baseUrl === 'string' ? baseUrl : '').replace(/\/$/, '');
}

/** Transforme un chemin (/api/uploads/…) en adresse complète. */
export function useAbsoluteUrl() {
  const siteUrl = useSiteUrl();
  return (path: string) => (/^https?:\/\//.test(path) ? path : `${siteUrl}${path}`);
}

interface PageSeo {
  title: MaybeRefOrGetter<string | null | undefined>;
  description?: MaybeRefOrGetter<string | null | undefined>;
  image?: MaybeRefOrGetter<Media | null | undefined>;
  type?: 'website' | 'article';
  /** Page provisoire ou sans intérêt pour les moteurs de recherche. */
  noindex?: boolean;
}

/**
 * Titre, description et aperçu de partage (Open Graph, X) d'une page.
 * Sans image propre, l'aperçu utilise /og-image.png.
 */
export function usePageSeo(seo: PageSeo) {
  // og:url, og:locale et le lien canonique viennent de useLocaleHead (app.vue).
  const absolute = useAbsoluteUrl();

  const title = computed(() => toValue(seo.title) ?? 'Pariso Tech');
  const description = computed(() => summary(toValue(seo.description)));
  const image = computed(() => {
    const media = toValue(seo.image);
    return media
      ? { url: absolute(media.src), width: media.width, height: media.height, alt: media.alt }
      : { url: absolute('/og-image.png'), width: 1200, height: 630, alt: 'Pariso Tech' };
  });

  useSeoMeta({
    title,
    description: () => description.value || undefined,
    ogTitle: title,
    ogDescription: () => description.value || undefined,
    ogType: seo.type ?? 'website',
    ogSiteName: 'Pariso Tech',
    ogImage: () => image.value.url,
    ogImageWidth: () => image.value.width ?? undefined,
    ogImageHeight: () => image.value.height ?? undefined,
    ogImageAlt: () => image.value.alt || undefined,
    twitterCard: 'summary_large_image',
    robots: seo.noindex ? 'noindex' : undefined,
  });
}

/** Date lisible dans la langue de la page : « 3 décembre 2026 ». */
export function useFormatDate() {
  const { locale } = useI18n();
  return (iso: string | null | undefined) =>
    iso
      ? new Intl.DateTimeFormat(locale.value === 'en' ? 'en-GB' : 'fr-FR', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          timeZone: 'UTC',
        }).format(new Date(iso))
      : '';
}
