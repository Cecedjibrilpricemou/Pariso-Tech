import { ForbiddenException, SetMetadata } from '@nestjs/common';
import type { AuthenticatedAdmin } from '../common/decorators/current-admin.decorator.js';

/**
 * Droits d'un administrateur, rubrique par rubrique du back office.
 * Le propriétaire (OWNER) les a tous, plus la gestion des comptes et le
 * journal. Pour ajouter un rôle plus tard : un nouveau jeu de droits,
 * sans toucher aux contrôles.
 */
export const PERMISSIONS = [
  'requests', // Demandes (statut, notes, démos réservées, réponses)
  'messages', // Messages « Écrivez-nous »
  'slots', // Créneaux de démo
  'reviews', // Avis
  'home', // Page d'accueil
  'content', // Contenus (plateformes, services, réalisations…)
  'posts', // Actualités
  'jobs', // Offres d'emploi
  'media', // Images
  'settings', // Paramètres
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const PERMISSIONS_KEY = 'permissions';
export const OWNER_ONLY_KEY = 'ownerOnly';

/** La route exige au moins un de ces droits (le propriétaire passe toujours). */
export const RequirePermission = (...permissions: Permission[]) =>
  SetMetadata(PERMISSIONS_KEY, permissions);

/** Route réservée au propriétaire du back office. */
export const OwnerOnly = () => SetMetadata(OWNER_ONLY_KEY, true);

export const NO_ACCESS = 'Vous n’avez pas accès à cette rubrique. Demandez-le au propriétaire du back office.';

export function can(admin: Pick<AuthenticatedAdmin, 'role' | 'permissions'>, ...any: Permission[]) {
  return admin.role === 'OWNER' || any.some((p) => admin.permissions.includes(p));
}

/** Contrôle dans le code, quand le droit dépend d'un paramètre de la route. */
export function assertCan(admin: AuthenticatedAdmin, ...any: Permission[]) {
  if (!can(admin, ...any)) throw new ForbiddenException(NO_ACCESS);
}
