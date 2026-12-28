/**
 * Droits du back office, à garder en phase avec apps/api/src/auth/permissions.ts.
 *
 * Le propriétaire a accès à tout. Un autre administrateur ne voit que les
 * rubriques cochées par le propriétaire (le serveur refuse les autres).
 */
export const PERMISSIONS = ['requests', 'messages', 'slots', 'reviews', 'home', 'content', 'posts', 'jobs', 'media', 'settings'] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const PERMISSION_GROUPS: { label: string; items: { key: Permission; label: string; hint: string }[] }[] = [
  {
    label: 'Suivi',
    items: [
      { key: 'requests', label: 'Demandes', hint: 'Lire les demandes, y répondre, voir les chiffres.' },
      { key: 'messages', label: 'Messages', hint: 'Lire les messages « Écrivez-nous » et y répondre.' },
      { key: 'slots', label: 'Créneaux de démo', hint: 'Ouvrir et fermer les créneaux.' },
      { key: 'reviews', label: 'Avis', hint: 'Publier ou refuser les avis.' },
    ],
  },
  {
    label: 'Site',
    items: [
      { key: 'home', label: 'Page d’accueil', hint: 'Grand titre, ordre et photos des blocs.' },
      { key: 'content', label: 'Contenus', hint: 'Plateformes, services, réalisations, témoignages…' },
      { key: 'posts', label: 'Actualités', hint: 'Écrire et publier les articles.' },
      { key: 'jobs', label: 'Offres d’emploi', hint: 'Publier les offres.' },
      { key: 'media', label: 'Images', hint: 'Gérer et supprimer toutes les images.' },
    ],
  },
  {
    label: 'Réglages',
    items: [{ key: 'settings', label: 'Paramètres', hint: 'Coordonnées, réseaux, page légale, notifications.' }],
  },
];

export const PERMISSION_LABELS = trRecord(Object.fromEntries(
  PERMISSION_GROUPS.flatMap((g) => g.items.map((i) => [i.key, i.label])),
) as Record<Permission, string>);

/** Choix rapides à l'invitation. */
export const PERMISSION_PRESETS: { label: string; permissions: Permission[] }[] = [
  { label: 'Commercial', permissions: ['requests', 'messages', 'slots', 'reviews'] },
  { label: 'Rédaction', permissions: ['home', 'content', 'posts', 'jobs', 'media'] },
  { label: 'Tout', permissions: [...PERMISSIONS] },
];

/** Droit demandé par une page du back office : null = ouverte à tous, 'owner' = propriétaire seul. */
export function pagePermission(name: unknown, params: Record<string, unknown>): Permission | 'owner' | null {
  const page = String(name ?? '');
  if (page.startsWith('espace-administrateurs') || page === 'espace-journal') return 'owner';
  if (page.startsWith('espace-demandes')) return 'requests';
  if (page.startsWith('espace-messages')) return 'messages';
  if (page === 'espace-creneaux') return 'slots';
  if (page === 'espace-avis') return 'reviews';
  if (page === 'espace-accueil') return 'home';
  if (page === 'espace-images') return 'media';
  if (page === 'espace-parametres' || page === 'espace-coordonnees') return 'settings';
  if (page.startsWith('espace-contenus')) {
    if (params.type === 'actualites') return 'posts';
    if (params.type === 'offres') return 'jobs';
    return 'content';
  }
  return null;
}
