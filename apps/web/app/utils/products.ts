import type { ProductSummary } from '#shared/types/site';

/** Adresse affichée dans la barre du navigateur : le domaine seul. */
export function productDomain(product: Pick<ProductSummary, 'slug' | 'websiteUrl'>) {
  if (product.websiteUrl) {
    try {
      return new URL(product.websiteUrl).host.replace(/^www\./, '');
    } catch {
      // Adresse mal formée : on retombe sur la page de la plateforme.
    }
  }
  return `pariso.tech/plateformes/${product.slug}`;
}
