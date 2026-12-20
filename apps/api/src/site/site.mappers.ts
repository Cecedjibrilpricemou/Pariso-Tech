import { type Locale, localize } from '../common/i18n/localize.js';
import type { Prisma } from '../generated/prisma/client.js';
import { UPLOADS_URL_PREFIX } from '../media/media.constants.js';
import { variantsOf } from '../media/media.service.js';

type MediaLike = {
  variants: Prisma.JsonValue;
  alt: Prisma.JsonValue;
  width: number | null;
  height: number | null;
} | null;

/** Image prête pour <img src srcset> : plusieurs largeurs, texte alternatif. */
export function publicMedia(media: MediaLike, locale: Locale) {
  if (!media) return null;
  const variants = variantsOf(media);
  if (variants.length === 0) return null;
  const url = (file: string) => `${UPLOADS_URL_PREFIX}/${file}`;
  const medium =
    variants.find((v) => v.width >= 960) ?? variants[variants.length - 1];
  return {
    src: url(medium.file),
    srcset: variants.map((v) => `${url(v.file)} ${v.width}w`).join(', '),
    width: media.width,
    height: media.height,
    alt: localize(media.alt, locale) ?? '',
  };
}

export const publicGallery = (rows: { media: MediaLike }[], locale: Locale) =>
  rows.map((row) => publicMedia(row.media, locale)).filter((m) => m !== null);
