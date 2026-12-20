/** Champs d'une image renvoyés avec un contenu. */
export const MEDIA_SELECT = {
  select: { id: true, variants: true, alt: true, width: true, height: true },
} as const;

/** Galerie ordonnée (captures, photos d'une réalisation). */
export const GALLERY_INCLUDE = {
  orderBy: { position: 'asc' },
  include: { media: MEDIA_SELECT },
} as const;

/** Liste d'images d'une galerie : [mediaId…] → lignes de la table de liaison. */
export const galleryRows = (ids: string[]) =>
  ids.map((mediaId, position) => ({ mediaId, position }));
