import type { AdminMedia, ContentItem, Localized } from '#shared/types/admin';
import type { Collection, ContentField } from './content';

/**
 * Passage d'un contenu au formulaire, et du formulaire à l'API.
 * Valeurs du formulaire : texte '' plutôt que null, bilingue { fr, en },
 * image AdminMedia | null, galerie AdminMedia[].
 */

export type FormValue = string | boolean | { fr: string; en: string } | AdminMedia | AdminMedia[] | null;
export type FormState = Record<string, FormValue>;

/** Valeur d'un champ pour un nouveau contenu. */
function emptyValue(field: ContentField): FormValue {
  switch (field.type) {
    case 'localized':
      return { fr: '', en: '' };
    case 'select':
      return field.options[0]!.value;
    case 'toggle':
      return true;
    case 'image':
      return null;
    case 'gallery':
      return [];
    default:
      return '';
  }
}

/** Valeur d'un champ à partir du contenu enregistré. */
function valueFrom(field: ContentField, item: ContentItem): FormValue {
  const raw = item[field.key];
  switch (field.type) {
    case 'localized': {
      const text = raw as Localized | null;
      return { fr: text?.fr ?? '', en: text?.en ?? '' };
    }
    case 'date':
      return raw ? String(raw).slice(0, 10) : '';
    case 'toggle':
      return raw !== false;
    case 'image':
      return (item[field.relation] as AdminMedia | null) ?? null;
    case 'gallery':
      return ((item[field.relation] as { media: AdminMedia }[] | undefined) ?? []).map((row) => row.media);
    default:
      return raw == null ? '' : String(raw);
  }
}

export function formStateFor(collection: Collection, item: ContentItem | null): FormState {
  const state: FormState = item ? { slug: String(item.slug ?? '') } : { slug: '' };
  for (const field of collection.fields) state[field.key] = item ? valueFrom(field, item) : emptyValue(field);
  return state;
}

/** Valeur envoyée à l'API ; undefined = ne rien envoyer. */
function payloadValue(field: ContentField, value: FormValue): unknown {
  switch (field.type) {
    case 'localized': {
      const text = value as { fr: string; en: string };
      if (!text.fr.trim()) return null;
      return text.en.trim() ? { fr: text.fr.trim(), en: text.en.trim() } : { fr: text.fr.trim() };
    }
    case 'image':
      return (value as AdminMedia | null)?.id ?? null;
    case 'gallery':
      return (value as AdminMedia[]).map((m) => m.id);
    case 'toggle':
      return value === true;
    case 'select':
      return value;
    default: {
      const text = String(value ?? '').trim();
      return text === '' ? null : text;
    }
  }
}

/**
 * Données à envoyer. À la création : tout ce qui est rempli. À la
 * modification : seulement les champs changés (une date de publication
 * inchangée garde ainsi son heure exacte).
 */
export function payloadFor(collection: Collection, state: FormState, initial: FormState | null): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  const slug = String(state.slug ?? '').trim();
  if (collection.publicPrefix && slug && slug !== initial?.slug) body.slug = slug;

  for (const field of collection.fields) {
    const value = payloadValue(field, state[field.key] ?? null);
    if (initial) {
      const before = payloadValue(field, initial[field.key] ?? null);
      if (JSON.stringify(before) === JSON.stringify(value)) continue;
      // Date de publication effacée : l'API la fixe elle-même à la publication.
      if (field.type === 'date' && value === null && field.key === 'publishedAt') continue;
    } else if (value === null || (Array.isArray(value) && value.length === 0)) {
      continue;
    }
    body[field.key] = value;
  }
  return body;
}
