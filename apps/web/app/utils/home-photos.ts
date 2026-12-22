import type { HomeImageSlot, Media } from '#shared/types/site';

/**
 * Photos par défaut de l'accueil (public/images/accueil), affichées tant
 * qu'aucune photo n'est choisie dans le back office (Page d'accueil).
 * Photos Pexels, licence libre : voir le README, section « Photos ».
 */
const DEFAULTS: Record<HomeImageSlot, { file: string; widths: number[]; ratio: number }> = {
  hero: { file: 'bandeau', widths: [640, 960, 1440], ratio: 3 / 4 },
  process: { file: 'methode', widths: [480, 720, 960], ratio: 5 / 4 },
  team: { file: 'equipe', widths: [640, 960, 1440], ratio: 2 / 3 },
};

/** Photo choisie dans le back office, sinon photo par défaut. */
export function homePhoto(slot: HomeImageSlot, chosen: Media | null | undefined, alt: string): Media {
  if (chosen) return chosen;
  const { file, widths, ratio } = DEFAULTS[slot];
  const url = (w: number) => `/images/accueil/${file}-${w}.webp`;
  const largest = widths[widths.length - 1]!;
  return {
    src: url(widths[1]!),
    srcset: widths.map((w) => `${url(w)} ${w}w`).join(', '),
    width: largest,
    height: Math.round(largest * ratio),
    alt,
  };
}
