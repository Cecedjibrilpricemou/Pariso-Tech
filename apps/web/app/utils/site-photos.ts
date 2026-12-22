import type { HomeImageSlot, Media, PageImageSlot } from '#shared/types/site';

/**
 * Photos par défaut du site (public/images), affichées tant qu'aucune photo
 * n'est choisie dans le back office : accueil (Page d'accueil, « Photos de
 * l'accueil ») et pages intérieures (Images, « Photos des pages »).
 * Photos Pexels, licence libre : voir le README, section « Photos ».
 */
const DEFAULTS: Record<HomeImageSlot | PageImageSlot, { file: string; widths: number[]; ratio: number }> = {
  hero: { file: 'accueil/bandeau', widths: [640, 960, 1440], ratio: 3 / 4 },
  process: { file: 'accueil/methode', widths: [480, 720, 960], ratio: 5 / 4 },
  team: { file: 'accueil/equipe', widths: [640, 960, 1440], ratio: 2 / 3 },
  request: { file: 'pages/demande', widths: [480, 720, 960], ratio: 3 / 4 },
  news: { file: 'pages/actualites', widths: [640, 960, 1440], ratio: 2 / 3 },
  careers: { file: 'pages/carrieres', widths: [640, 960, 1440], ratio: 2 / 3 },
};

/** Photo choisie dans le back office, sinon photo par défaut. */
export function sitePhoto(
  slot: HomeImageSlot | PageImageSlot,
  chosen: Media | null | undefined,
  alt: string,
): Media {
  if (chosen) return chosen;
  const { file, widths, ratio } = DEFAULTS[slot];
  const url = (w: number) => `/images/${file}-${w}.webp`;
  const largest = widths[widths.length - 1]!;
  return {
    src: url(widths[1]!),
    srcset: widths.map((w) => `${url(w)} ${w}w`).join(', '),
    width: largest,
    height: Math.round(largest * ratio),
    alt,
  };
}
