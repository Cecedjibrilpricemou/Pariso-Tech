import type { Prisma } from '../../generated/prisma/client.js';

export const LOCALES = ['fr', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'fr';

/** Texte bilingue tel qu'il est stocké en base. */
export type LocalizedText = { fr: string; en?: string };

/** Langue demandée si elle est gérée, sinon le français. */
export function resolveLocale(value: unknown): Locale {
  return LOCALES.includes(value as Locale) ? (value as Locale) : DEFAULT_LOCALE;
}

/**
 * Texte dans la langue demandée, avec repli sur le français
 * quand la traduction anglaise est absente ou vide.
 */
export function localize(
  value: Prisma.JsonValue | undefined,
  locale: Locale,
): string | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const text = value as Record<string, unknown>;
  const wanted = text[locale];
  if (typeof wanted === 'string' && wanted.trim() !== '') return wanted;
  const fallback = text[DEFAULT_LOCALE];
  return typeof fallback === 'string' ? fallback : null;
}
