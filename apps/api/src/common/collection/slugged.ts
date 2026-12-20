import { slugify } from '../slug.js';

/** Slug fourni, sinon dérivé d'un texte (titre français, nom…). */
export function slugFrom(
  slug: string | undefined,
  source: string | undefined,
): string | undefined {
  if (slug) return slug;
  return source ? slugify(source) || undefined : undefined;
}
