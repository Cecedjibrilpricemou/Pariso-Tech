import type { SitemapResponse } from '#shared/types/site';

/** Adresse d'une page dans chaque langue (voir i18n.pages de nuxt.config.ts). */
const PATHS = {
  home: { fr: '/', en: '/en' },
  posts: { fr: '/actualites', en: '/en/news' },
  careers: { fr: '/carrieres', en: '/en/careers' },
  legal: { fr: '/confidentialite', en: '/en/privacy' },
  product: { fr: '/plateformes/', en: '/en/platforms/' },
  project: { fr: '/realisations/', en: '/en/projects/' },
  post: { fr: '/actualites/', en: '/en/news/' },
  job: { fr: '/carrieres/', en: '/en/careers/' },
} as const;

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Plan du site pour les moteurs de recherche, en français et en anglais.
 * Les pages provisoires et le back office n'y figurent pas.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event);
  const siteUrl = String(config.public.i18n.baseUrl ?? '').replace(/\/$/, '');
  const data = await $fetch<SitemapResponse>('/public/sitemap', { baseURL: config.apiBase });

  const entries: { paths: { fr: string; en: string }; updatedAt?: string | null }[] = [
    { paths: PATHS.home, updatedAt: data.homeUpdatedAt },
    { paths: PATHS.posts, updatedAt: data.posts[0]?.updatedAt },
    { paths: PATHS.careers, updatedAt: data.jobs[0]?.updatedAt },
    { paths: PATHS.legal },
  ];
  const add = (prefix: { fr: string; en: string }, items: { slug: string; updatedAt: string }[]) => {
    for (const item of items) {
      entries.push({
        paths: { fr: prefix.fr + item.slug, en: prefix.en + item.slug },
        updatedAt: item.updatedAt,
      });
    }
  };
  add(PATHS.product, data.products);
  add(PATHS.project, data.projects);
  add(PATHS.post, data.posts);
  add(PATHS.job, data.jobs);

  const urls = entries.flatMap(({ paths, updatedAt }) =>
    (['fr', 'en'] as const).map((locale) => {
      const alternates = (['fr', 'en'] as const)
        .map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${escape(siteUrl + paths[l])}"/>`)
        .concat(`<xhtml:link rel="alternate" hreflang="x-default" href="${escape(siteUrl + paths.fr)}"/>`)
        .join('');
      const lastmod = updatedAt ? `<lastmod>${new Date(updatedAt).toISOString()}</lastmod>` : '';
      return `<url><loc>${escape(siteUrl + paths[locale])}</loc>${lastmod}${alternates}</url>`;
    }),
  );

  setResponseHeaders(event, {
    'content-type': 'application/xml; charset=utf-8',
    'cache-control': 'public, max-age=3600',
  });
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join('\n')}
</urlset>
`;
});
