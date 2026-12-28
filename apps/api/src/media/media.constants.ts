/** Adresse publique des images : /api/uploads/<fichier>.webp */
export const UPLOADS_URL_PREFIX = '/api/uploads';

/** Icône PNG du logo du site, servie avec les images publiques. */
export const brandIconName = (mediaId: string) => `brand-${mediaId}.png`;

/** Sous-dossiers : « public » est servi tel quel, « private » jamais (CV…). */
export const PUBLIC_SUBDIR = 'public';
export const PRIVATE_SUBDIR = 'private';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const ACCEPTED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
  'image/svg+xml',
];

/** Largeurs produites pour chaque image (affichage mobile, tablette, grand écran). */
export const VARIANT_WIDTHS = [480, 960, 1600] as const;
export const WEBP_QUALITY = 80;

/** Taille maximale d'un CV (PDF). */
export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
