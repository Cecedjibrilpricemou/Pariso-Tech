/**
 * Consignes aux robots. Le back office n'est volontairement pas cité (son
 * adresse doit rester secrète) : ses pages portent elles-mêmes « noindex ».
 */
export default defineEventHandler((event) => {
  const config = useRuntimeConfig(event);
  const siteUrl = String(config.public.i18n.baseUrl ?? '').replace(/\/$/, '');
  setResponseHeaders(event, {
    'content-type': 'text/plain; charset=utf-8',
    'cache-control': 'public, max-age=86400',
  });
  return `User-agent: *
Disallow: /api/
Allow: /api/uploads/

Sitemap: ${siteUrl}/sitemap.xml
`;
});
